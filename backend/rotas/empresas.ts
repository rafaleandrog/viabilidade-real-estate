import { Router, type Request, type Response } from 'express';
import { exigirEditor } from '../permissoes-estudo.js';
import { recalcularDosEstudos } from '../terreno-situacao.js';
import { idDeRota } from './coercao-numerica.js';
import { validarCampos } from './validacao-campos.js';
import { Recusa, erro, erroInesperado, exigirCorpo } from './resposta-erro.js';

// Empresa: o agrupamento de estudos do consolidado. Um estudo fica em no máximo uma
// (`estudos.empresa_id`), em qualquer status; só o aprovado soma e torna o terreno `usado`.
//
// Toda escrita trava primeiro a Empresa e depois o estudo, para que alocar e excluir ao mesmo tempo
// não deixem estudo apontando para Empresa excluída, nem desfaçam a troca para outra Empresa.

export const rotasEmpresas: ReturnType<typeof Router> = Router();

type Linha = Record<string, any>;

const podeEscrever = (req: Request): boolean => ['escrita', 'admin'].includes(String(req.contexto?.nivelApp));

const naoEncontrada = (res: Response): void => erro(res, 404, 'EMPRESA_NAO_ENCONTRADA', 'Empresa não encontrada');

/** O que sai para a tela. As contagens são de todos os estudos vivos, inclusive os que a pessoa não abre. */
function publicar(e: Linha, estudos: ReadonlyArray<Linha>): Linha {
  return {
    id: Number(e.id),
    nome: e.nome,
    descricao: e.descricao ?? null,
    autor_id: e.autor_id ?? null,
    autor_nome: e.autor_nome ?? null,
    criado_em: e.criado_em ?? null,
    atualizado_em: e.atualizado_em ?? null,
    estudos_alocados: estudos.length,
    estudos_aprovados: estudos.filter((x) => x.status === 'aprovado').length,
  };
}

/** `nome` e `descricao` do corpo, conferidos contra o schema. Texto em branco vira vazio, que o nome recusa. */
function camposDoCorpo(corpo: Linha): ReturnType<typeof validarCampos> {
  const dados: Linha = {};
  for (const campo of ['nome', 'descricao']) {
    const v = corpo[campo];
    if (v !== undefined) dados[campo] = typeof v === 'string' ? v.trim() || null : v;
  }
  return validarCampos('empresas', dados);
}

// GET /empresas — as Empresas, por nome, com a contagem de estudos alocados e de aprovados
rotasEmpresas.get('/empresas', async (req: Request, res: Response) => {
  try {
    if (req.contexto?.nivelApp !== 'leitura' && !podeEscrever(req)) {
      erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para ver as Empresas');
      return;
    }
    const empresas = await req.dados!.varrerTudo('empresas');
    const ids = empresas.map((e) => Number(e.id));
    // Lista vazia não vira condição no SDK: leria todos os estudos.
    const estudos = ids.length === 0 ? [] : await req.dados!.varrerTudo('estudos', { filtros: { empresa_id: ids } });
    const dados = empresas
      .map((e) => publicar(e, estudos.filter((x) => Number(x.empresa_id) === Number(e.id))))
      .sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR') || a.id - b.id);
    res.json({ dados, total: dados.length });
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// POST /empresas — criar (nível de escrita no app)
rotasEmpresas.post('/empresas', exigirCorpo, async (req: Request, res: Response) => {
  try {
    if (!podeEscrever(req)) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para criar Empresas'); return; }
    const conferido = camposDoCorpo({ ...req.body, nome: req.body.nome ?? null });
    if ('mensagem' in conferido) { erro(res, 400, 'CAMPO_INVALIDO', conferido.mensagem); return; }
    const criada = await req.dados!.criar('empresas', { ...conferido.dados, autor_id: req.contexto!.usuario.id });
    res.status(201).json(publicar(criada, []));
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// PATCH /empresas/:id — renomear e editar a descrição (nível de escrita no app)
rotasEmpresas.patch('/empresas/:id', exigirCorpo, async (req: Request, res: Response) => {
  try {
    if (!podeEscrever(req)) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para editar Empresas'); return; }
    const id = idDeRota(req.params.id);
    if (isNaN(id)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    // `atualizar` grava também em registro excluído: a existência se confere antes.
    if (!(await req.dados!.buscar('empresas', id))) { naoEncontrada(res); return; }
    const conferido = camposDoCorpo(req.body);
    if ('mensagem' in conferido) { erro(res, 400, 'CAMPO_INVALIDO', conferido.mensagem); return; }
    if (Object.keys(conferido.dados).length === 0) {
      erro(res, 400, 'NENHUM_CAMPO', 'Envie o nome ou a descrição da Empresa');
      return;
    }
    const atualizada = await req.dados!.atualizar('empresas', id, conferido.dados);
    if (!atualizada) { naoEncontrada(res); return; }
    res.json(publicar(atualizada, await req.dados!.varrerTudo('estudos', { filtros: { empresa_id: id } })));
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// PATCH /empresas/:id/remover (e DELETE) — excluir (nível de escrita no app). Os estudos ficam sem Empresa.
async function removerEmpresa(req: Request, res: Response): Promise<void> {
  try {
    if (!podeEscrever(req)) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para excluir Empresas'); return; }
    const id = idDeRota(req.params.id);
    if (isNaN(id)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }

    const desalocados = await req.dados!.transaction(async (trx) => {
      if (!(await trx.buscar('empresas', id, { travar: true }))) return null;
      // A exclusão é reversível, então o banco não anula a referência: quem anula é esta rota. Vale também
      // para estudo na Lixeira, que voltaria apontando para uma Empresa excluída.
      const candidatos = await trx.varrerTudo('estudos', { filtros: { empresa_id: id }, removidos: 'incluir' });
      const vivos: Linha[] = [];
      for (const c of candidatos) {
        const estudo = await trx.buscar('estudos', Number(c.id), { travar: true, incluir_removidos: true });
        // Entre a leitura e a trava, o estudo pode ter ido para outra Empresa.
        if (!estudo || Number(estudo.empresa_id) !== id) continue;
        await trx.atualizar('estudos', Number(estudo.id), { empresa_id: null });
        if (!estudo.removido_em) vivos.push(estudo);
      }
      await trx.remover('empresas', id, req.contexto!.usuario.id);
      await recalcularDosEstudos(trx, vivos);
      return vivos.length;
    });
    if (desalocados === null) { naoEncontrada(res); return; }
    res.json({ ok: true, estudos_desalocados: desalocados });
  } catch (e) {
    erroInesperado(req, res, e);
  }
}
// O shell só deixa `admin` usar DELETE (SDK, permissoes.md): quem tem escrita exclui pelo PATCH …/remover.
rotasEmpresas.patch('/empresas/:id/remover', removerEmpresa);
rotasEmpresas.delete('/empresas/:id', removerEmpresa);

// PUT /estudos/:id/empresa — alocar (`empresa_id`) ou desalocar (`empresa_id: null`).
// Editor, aprovador ou admin do app, em QUALQUER status: alocar não muda o estudo, e o caso principal
// é o aprovado, que a edição comum reserva ao aprovador.
rotasEmpresas.put('/estudos/:id/empresa', exigirCorpo, async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    if (!(await req.dados!.buscar('estudos', estudoId))) { erro(res, 404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado'); return; }
    if (!(await exigirEditor(req, estudoId))) {
      erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para alocar este estudo a uma Empresa');
      return;
    }
    // Campo ausente não é "desalocar": só o nulo escrito tira o estudo da Empresa.
    if (req.body.empresa_id === undefined) {
      erro(res, 400, 'CAMPO_INVALIDO', 'Envie o campo "Empresa" (empresa_id): o número da Empresa, ou nulo para tirar o estudo dela.');
      return;
    }
    const conferido = validarCampos('estudos', { empresa_id: req.body.empresa_id });
    if ('mensagem' in conferido) { erro(res, 400, 'CAMPO_INVALIDO', conferido.mensagem); return; }
    const empresaId: number | null = conferido.dados.empresa_id;

    await req.dados!.transaction(async (trx) => {
      if (empresaId !== null && !(await trx.buscar('empresas', empresaId, { travar: true }))) {
        throw new Recusa(400, 'EMPRESA_INVALIDA', 'O campo "Empresa" aceita só uma Empresa cadastrada.');
      }
      const estudo = await trx.buscar('estudos', estudoId, { travar: true });
      if (!estudo) throw new Recusa(404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado');
      await trx.atualizar('estudos', estudoId, { empresa_id: empresaId });
      await recalcularDosEstudos(trx, [estudo]);
    });
    res.json({ estudo_id: estudoId, empresa_id: empresaId });
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

import { Router, type Request, type Response } from 'express';
import { exigirEditor, acessoLeituraEstudo, acessoNegado, leituraBloqueadaPorStatus } from '../permissoes-estudo.js';
import { funcaoEfetivaDoMembro } from '../../frontend/membros-regras.js';
import {
  lerSituacoes, marcarSituacao, recalcularSituacoes, terrenoDoVinculo, voltarAoAutomatico, type SituacaoTerreno, type Terreno,
} from '../terreno-situacao.js';
import { idDeRota } from './coercao-numerica.js';
import { erro, erroInesperado, exigirCorpo } from './resposta-erro.js';
import { lerImovelNoModulo, type HelperImobiliario as HelperDeLeitura } from './terrenos-imobiliario.js';
import { validarCampos } from './validacao-campos.js';

export const rotasImoveisEstudo: ReturnType<typeof Router> = Router();

// Vínculo imóvel ↔ estudo (§4.3). A seleção só é editável em Rascunho.
// Loteamento → exatamente 1 gleba. Incorporação → 1+ lotes.
// imovel_nucleo_id é referência lógica, sem FK, a um imóvel (gleba/lote) do
// módulo imobiliário da plataforma — a tela o lê pelas rotas `/terrenos/*`.

// ── Situação dos terrenos (regra e gravação em `../terreno-situacao.ts`) ──

/**
 * Quais estudos a pessoa pode abrir, pela mesma regra de `GET /estudos` e do detalhe: ser membro não
 * basta, o leitor não abre rascunho nem arquivado.
 */
async function quemPodeAbrir(req: Request): Promise<(estudo: Record<string, any>) => boolean> {
  const nivel = req.contexto?.nivelApp;
  if (nivel === 'admin') return () => true;
  const membros = await req.dados!.varrerTudo('estudo_membros', { filtros: { usuario_id: req.contexto!.usuario.id } });
  const funcoes = new Map(membros.map((m) => [Number(m.estudo_id), funcaoEfetivaDoMembro(String(m.funcao), nivel)]));
  return (estudo) => {
    const funcao = funcoes.get(Number(estudo.id));
    return !!funcao && !leituraBloqueadaPorStatus(estudo.status, { ehLeitor: funcao === 'leitor', ehAdminApp: false });
  };
}

/** Pessoa só com leitura, ou token somente leitura, recebe a situação certa sem gravar nada. */
const podeGravarSituacao = (req: Request): boolean =>
  ['escrita', 'admin'].includes(String(req.contexto?.nivelApp)) && !req.contexto?.tokenSomenteLeitura;

// GET /imoveis/situacao — por terreno, a situação e os estudos que o citam. Quem não pode abrir um
// estudo não recebe nome, id nem status dele: só a contagem.
rotasImoveisEstudo.get('/imoveis/situacao', async (req: Request, res: Response) => {
  try {
    if (!['leitura', 'escrita', 'admin'].includes(String(req.contexto?.nivelApp))) {
      erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para ler a situação dos terrenos');
      return;
    }
    const podeAbrir = await quemPodeAbrir(req);
    const dados = (await lerSituacoes(req.dados!, podeGravarSituacao(req))).map(({ terreno, linha, estudos }) => {
      const visiveis = estudos.filter(podeAbrir);
      return {
        ...terreno,
        situacao: linha?.situacao ?? null, // nulo = livre
        origem: linha?.origem ?? null,
        observacao: linha?.observacao ?? null,
        // Quem marcou à mão, para a tela dizer de quem é a marcação antes de apagá-la.
        ...(linha?.origem === 'manual' ? { autor_id: linha.autor_id ?? null, autor_nome: linha.autor_nome ?? null } : {}),
        estudos: visiveis.map((e) => ({ id: Number(e.id), nome: e.nome, status: e.status })),
        estudos_sem_acesso: estudos.length - visiveis.length,
      };
    });
    res.json({ dados, total: dados.length });
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// POST /imoveis/situacao/recalcular — refaz a situação de todos os terrenos (admin do app)
rotasImoveisEstudo.post('/imoveis/situacao/recalcular', async (req: Request, res: Response) => {
  try {
    if (req.contexto?.nivelApp !== 'admin') {
      erro(res, 403, 'SEM_PERMISSAO', 'Só o administrador do app recalcula a situação dos terrenos');
      return;
    }
    const alterados = await req.dados!.transaction((trx) => recalcularSituacoes(trx, 'todos'));
    res.json({ ok: true, alterados });
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// ── Marcação à mão: quem tem nível de escrita marca Comprometido ou Usado, e desfaz ──

/** O terreno da URL. Já responde a recusa e devolve `null` quando a pessoa não pode ou o endereço é inválido. */
function terrenoParaMarcar(req: Request, res: Response): Terreno | null {
  if (!podeGravarSituacao(req)) {
    erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para marcar a situação do terreno');
    return null;
  }
  const id = idDeRota(req.params.id);
  if (isNaN(id)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return null; }
  const v = validarCampos('terreno_situacoes', { tipo_imovel: req.params.tipo });
  if ('mensagem' in v) { erro(res, 400, 'CAMPO_INVALIDO', v.mensagem); return null; }
  return { tipo_imovel: v.dados.tipo_imovel, imovel_nucleo_id: id };
}

const MARCAVEIS: readonly unknown[] = ['comprometido', 'usado'] satisfies SituacaoTerreno[];

// PUT /imoveis/situacao/:tipo/:id — { situacao, observacao? }
rotasImoveisEstudo.put('/imoveis/situacao/:tipo/:id', exigirCorpo, async (req: Request, res: Response) => {
  try {
    const terreno = terrenoParaMarcar(req, res);
    if (!terreno) return;
    const { situacao } = req.body;
    // `em_estudo` é do schema, mas só a regra o põe: à mão valem as duas situações que os estudos não dizem.
    if (!MARCAVEIS.includes(situacao)) {
      erro(res, 400, 'CAMPO_INVALIDO', 'O campo "Situação" aceita: Comprometido ou Usado.');
      return;
    }
    const v = validarCampos('terreno_situacoes', { observacao: req.body.observacao ?? null });
    if ('mensagem' in v) { erro(res, 400, 'CAMPO_INVALIDO', v.mensagem); return; }
    // Sem a resposta do módulo nada é gravado: marca em terreno que não existe não teria tela para desfazer.
    const imovel = await lerImovelNoModulo(req.modulos?.imobiliario as HelperDeLeitura | undefined, terreno.imovel_nucleo_id);
    if (!imovel.ok) { erro(res, imovel.http, imovel.codigo, imovel.mensagem); return; }
    if (imovel.tipo !== terreno.tipo_imovel) {
      erro(res, 422, 'TIPO_IMOVEL_INVALIDO', `O imóvel ${terreno.imovel_nucleo_id} não é ${terreno.tipo_imovel}; nada foi gravado`);
      return;
    }
    await req.dados!.transaction((trx) => marcarSituacao(trx, terreno, {
      situacao, observacao: v.dados.observacao?.trim() || null, autorId: req.contexto!.usuario.id,
    }));
    res.json({ ok: true });
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

async function desfazerMarcacao(req: Request, res: Response): Promise<void> {
  try {
    const terreno = terrenoParaMarcar(req, res);
    if (!terreno) return;
    await req.dados!.transaction((trx) => voltarAoAutomatico(trx, terreno));
    res.json({ ok: true });
  } catch (e) {
    erroInesperado(req, res, e);
  }
}

// Volta ao automático. A tela usa o PATCH: o shell só deixa `DELETE` passar para o administrador do app.
rotasImoveisEstudo.patch('/imoveis/situacao/:tipo/:id/remover', desfazerMarcacao);
rotasImoveisEstudo.delete('/imoveis/situacao/:tipo/:id', desfazerMarcacao);

// GET /estudos/:id/imoveis
rotasImoveisEstudo.get('/estudos/:id/imoveis', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const acesso = await acessoLeituraEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }
    // Sem teto de página: a tela soma as áreas desta lista, e lista cortada seria soma a menos.
    const imoveis = await req.dados!.varrerTudo('estudo_imoveis', { filtros: { estudo_id: estudoId } });
    res.json({ dados: imoveis, total: imoveis.length });
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// POST /estudos/:id/imoveis — vincular imóvel (editor+, apenas Rascunho)
rotasImoveisEstudo.post('/estudos/:id/imoveis', exigirCorpo, async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }

    const estudo = await req.dados!.buscar('estudos', estudoId);
    if (!estudo) { erro(res, 404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado'); return; }
    // #871: a permissão vem ANTES do status. Na ordem inversa, quem não é membro
    // recebia 422 IMOVEL_TRAVADO fora de Rascunho e 403 em Rascunho — e lia o
    // status de um estudo alheio pela diferença (o id é sequencial).
    const perm = await exigirEditor(req, estudoId);
    if (!perm) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para vincular imóveis'); return; }
    if (estudo.status !== 'rascunho') {
      erro(res, 422, 'IMOVEL_TRAVADO', 'O imóvel vinculado só pode ser alterado em Rascunho');
      return;
    }

    const imovelNucleoId = parseInt(req.body.imovel_nucleo_id);
    if (isNaN(imovelNucleoId)) {
      erro(res, 400, 'IMOVEL_INVALIDO', 'imovel_nucleo_id deve ser um número inteiro');
      return;
    }

    // Consistência tipo_imovel × tipo_empreendimento.
    const tipoEsperado = estudo.tipo_empreendimento === 'loteamento' ? 'gleba' : 'lote';
    const tipoImovel = req.body.tipo_imovel ?? tipoEsperado;
    if (tipoImovel !== tipoEsperado) {
      erro(res, 422, 'TIPO_IMOVEL_INCOMPATIVEL',
        `${estudo.tipo_empreendimento} exige imóvel do tipo "${tipoEsperado}"`);
      return;
    }

    // Loteamento: no máximo 1 gleba.
    // Todos os vínculos, sem teto de página: além dele, um repetido passaria.
    const existentes = await req.dados!.varrerTudo('estudo_imoveis', { filtros: { estudo_id: estudoId } });
    if (estudo.tipo_empreendimento === 'loteamento' && existentes.length >= 1) {
      erro(res, 422, 'GLEBA_UNICA', 'Loteamento admite exatamente 1 gleba; remova a atual antes de vincular outra');
      return;
    }
    if (existentes.some((im) => Number(im.imovel_nucleo_id) === imovelNucleoId)) {
      erro(res, 409, 'IMOVEL_DUPLICADO', 'Este imóvel já está vinculado ao estudo');
      return;
    }

    // O imóvel tem de existir no módulo imobiliário. Falha fechada: sem helper ou
    // com o módulo falhando, não vincula. Vem depois das regras locais (permissão,
    // status, id, tipo, gleba única e duplicado), logo antes de gravar.
    const conferido = await conferirImovelNoModulo(req.modulos?.imobiliario, tipoImovel, imovelNucleoId);
    if (!conferido.ok) { erro(res, conferido.http, conferido.codigo, conferido.mensagem); return; }

    const criado = await req.dados!.transaction(async (trx) => {
      const vinculo = await trx.criar('estudo_imoveis', {
        estudo_id: estudoId,
        imovel_nucleo_id: imovelNucleoId,
        tipo_imovel: tipoImovel,
      });
      await recalcularSituacoes(trx, [{ tipo_imovel: tipoImovel, imovel_nucleo_id: imovelNucleoId }]);
      return vinculo;
    });
    res.status(201).json(criado);
  } catch (e) {
    erroInesperado(req, res, e);
  }
});

// PATCH …/remover (e DELETE) /estudos/:id/imoveis/:vinculoId — desvincular (editor+, apenas Rascunho)
async function desvincularImovel(req: Request, res: Response): Promise<void> {
  try {
    const estudoId = idDeRota(req.params.id);
    const vinculoId = idDeRota(req.params.vinculoId);
    if (isNaN(estudoId) || isNaN(vinculoId)) { erro(res, 400, 'ID_INVALIDO', 'IDs devem ser números'); return; }

    const estudo = await req.dados!.buscar('estudos', estudoId);
    if (!estudo) { erro(res, 404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado'); return; }
    // #871: permissão antes do status, pelo mesmo motivo do POST acima.
    const perm = await exigirEditor(req, estudoId);
    if (!perm) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para desvincular imóveis'); return; }
    if (estudo.status !== 'rascunho') {
      erro(res, 422, 'IMOVEL_TRAVADO', 'O imóvel vinculado só pode ser alterado em Rascunho');
      return;
    }

    const vinculo = await req.dados!.buscar('estudo_imoveis', vinculoId);
    if (!vinculo || Number(vinculo.estudo_id) !== estudoId) {
      erro(res, 404, 'VINCULO_NAO_ENCONTRADO', 'Vínculo não encontrado neste estudo');
      return;
    }
    await req.dados!.transaction(async (trx) => {
      await trx.deletar('estudo_imoveis', vinculoId);
      const terreno = terrenoDoVinculo(vinculo, estudo);
      if (terreno) await recalcularSituacoes(trx, [terreno]);
    });
    res.json({ ok: true });
  } catch (e) {
    erroInesperado(req, res, e);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasImoveisEstudo.patch('/estudos/:id/imoveis/:vinculoId/remover', desvincularImovel);
rotasImoveisEstudo.delete('/estudos/:id/imoveis/:vinculoId', desvincularImovel);

// Confere, pelo helper do módulo imobiliário (`req.modulos.imobiliario`), que o imóvel
// existe. Não usa `instanceof` nem importa o SDK: o erro de flag se reconhece pelo
// `name`, que atravessa o bundle.
type HelperImobiliario = {
  buscarPorChave(tabela: string, camposChave: readonly string[], valores: ReadonlyArray<Record<string, any>>):
    Promise<{ achados: Map<string, Record<string, any>> }>;
};
export type ConferenciaImovel = { ok: true } | { ok: false; http: number; codigo: string; mensagem: string };

export async function conferirImovelNoModulo(
  helper: HelperImobiliario | undefined,
  tipoImovel: 'gleba' | 'lote',
  imovelId: number,
): Promise<ConferenciaImovel> {
  if (!helper) {
    return { ok: false, http: 502, codigo: 'MODULO_INDISPONIVEL', mensagem: 'Módulo imobiliário indisponível; o imóvel não foi vinculado' };
  }
  const tabela = tipoImovel === 'gleba' ? 'glebas' : 'lotes';
  try {
    const { achados } = await helper.buscarPorChave(tabela, ['id'], [{ id: imovelId }]);
    if (!achados || achados.size === 0) {
      return { ok: false, http: 404, codigo: 'IMOVEL_NAO_ENCONTRADO', mensagem: 'Imóvel não encontrado no módulo imobiliário' };
    }
    return { ok: true };
  } catch (e: any) {
    if (e && e.name === 'ErroFlagNucleoApp' && Number.isInteger(e.status) && e.status >= 400 && e.status < 600) {
      return { ok: false, http: e.status, codigo: String(e.codigo ?? 'NUCLEO_FLAG_NEGADA'), mensagem: String(e.message ?? 'Acesso ao módulo imobiliário negado') };
    }
    console.error('Falha ao consultar o módulo imobiliário:', e);
    return { ok: false, http: 502, codigo: 'MODULO_FALHOU', mensagem: 'Falha ao consultar o módulo imobiliário; o imóvel não foi vinculado' };
  }
}

import { Router, type Request, type Response } from 'express';
import { acessoLeituraEstudo, acessoEscritaEstudo, acessoNegado } from '../permissoes-estudo.js';
import { idDeRota } from './coercao-numerica.js';
import { comUrl } from './url-arquivo.js';
import { capaDoEstudo, capaVemAntes, ehSecao, validarLink, validarNome } from '../../frontend/documento-regras.js';

// Rotas dos documentos do estudo (`estudo_documentos`): os itens do Data room, que são
// arquivo ou link, e a imagem principal. O upload cru vai pelo endpoint genérico do
// framework de arquivos (/api/dados/viabilidade/estudo_documentos/__upload), e estas
// rotas associam o upload ao estudo. Um upload que nunca é associado fica provisório e a
// plataforma o apaga sozinha; a associação e a linha são gravadas na mesma transação.
//
// Matrícula e descrição vivem na própria tabela `estudos` e são gravadas pelo
// PATCH /estudos/:id (blocklist — passam direto).

export const rotasEmpreendimento: ReturnType<typeof Router> = Router();

function erro(res: Response, http: number, codigo: string, mensagem: string) {
  res.status(http).json({ erro: true, codigo, mensagem });
}

/** Recusa decidida dentro da transação: desfaz tudo e sai com o status próprio. */
class Recusa extends Error {
  constructor(readonly http: number, readonly codigo: string, mensagem: string) { super(mensagem); }
}

/** O que a pessoa pode fazer. O texto da plataforma é escrito para quem programa. */
const MENSAGEM_DO_ARQUIVO: Record<string, string> = {
  ARQUIVOS_NAO_ENCONTRADO: 'O arquivo não existe mais. Escolha o arquivo de novo.',
  ARQUIVOS_UPLOAD_EXPIRADO: 'O arquivo enviado não está mais disponível. Escolha o arquivo de novo.',
  ARQUIVOS_UPLOAD_DE_OUTRO_USUARIO: 'Este arquivo foi enviado por outra pessoa. Escolha o arquivo de novo.',
  ARQUIVOS_DESTINO_INVALIDO: 'Este arquivo foi enviado para outro lugar do app. Escolha o arquivo de novo.',
};

/**
 * A plataforma recusa um upload (vencido, de outro usuário, de outro destino) lançando um
 * erro com `codigo` `ARQUIVOS_…` e `status`. É recusa do pedido, não falha do servidor.
 */
function responderFalha(res: Response, onde: string, e: any): void {
  const http = Number(e?.http ?? e?.status);
  if (typeof e?.codigo === 'string' && http >= 400 && (e.http || http < 500) && (e.http || e.codigo.startsWith('ARQUIVOS_'))) {
    erro(res, http, e.codigo, MENSAGEM_DO_ARQUIVO[e.codigo] ?? e.message);
    return;
  }
  console.error(`Erro em ${onde}:`, e);
  erro(res, 500, 'ERRO_INTERNO', e?.message);
}

const CATEGORIAS = ['imagem_principal', 'render', 'planta'];

/** Só imagem pode ser a principal; sem conseguir conferir o tipo, recusa, com o motivo de cada caso. */
async function exigirImagem(req: Request, arquivoId: unknown): Promise<void> {
  if (arquivoId != null) {
    if (!req.arquivos) throw new Recusa(503, 'ARQUIVOS_INDISPONIVEL', 'Não foi possível conferir a imagem agora. Tente de novo.');
    const meta = await req.arquivos.lerMetadados(Number(arquivoId));
    if (!meta) throw new Recusa(404, 'ARQUIVOS_NAO_ENCONTRADO', MENSAGEM_DO_ARQUIVO.ARQUIVOS_NAO_ENCONTRADO);
    if (typeof meta.mime === 'string' && meta.mime.startsWith('image/')) return;
  }
  throw new Recusa(400, 'NAO_E_IMAGEM', 'A imagem principal precisa ser um arquivo de imagem.');
}

/**
 * Uma imagem principal por estudo: tira a marca das outras. Chame na transação que marca a
 * nova, com a linha do estudo travada (`travarEstudo`), senão dois pedidos simultâneos
 * deixam duas marcadas. O arquivo desmarcado continua no Data room; com `apagar`, a linha
 * sai junto com o arquivo.
 */
async function desmarcarCapas(tx: any, docs: any[], menos: number | null, apagar = false): Promise<void> {
  for (const d of docs) {
    if (d.categoria !== 'imagem_principal' || Number(d.id) === menos) continue;
    if (apagar) await tx.deletar('estudo_documentos', Number(d.id));
    else await tx.atualizar('estudo_documentos', Number(d.id), { categoria: null });
  }
}

async function travarEstudo(tx: any, estudoId: number): Promise<any> {
  const estudo = await tx.buscar('estudos', estudoId, { travar: true });
  if (!estudo) throw new Recusa(404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado');
  return estudo;
}

// GET /estudos/:id/empreendimento/documentos — lista os documentos do estudo
rotasEmpreendimento.get('/estudos/:id/empreendimento/documentos', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const acesso = await acessoLeituraEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    // `varrerTudo`: a lista não tem teto, e o `listar` corta em 100 por página.
    const linhas = await req.dados!.varrerTudo('estudo_documentos', { filtros: { estudo_id: estudoId } }) as any[];
    linhas.sort((a, b) => (capaVemAntes(a, b) ? -1 : 1));
    const capa = capaDoEstudo(linhas);
    const docs = await Promise.all(linhas.map(async (d) => ({ ...await comUrl(req, d), principal: d === capa })));
    res.json({ dados: docs });
  } catch (e: any) {
    responderFalha(res, 'GET empreendimento/documentos', e);
  }
});

// POST /estudos/:id/empreendimento/documentos — cria um item: arquivo (upload_id) ou link
rotasEmpreendimento.post('/estudos/:id/empreendimento/documentos', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const acesso = await acessoEscritaEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    const { upload_id, link, secao, nome, categoria, nome_arquivo } = req.body ?? {};
    if ((upload_id == null) === (link == null)) {
      erro(res, 400, 'ARQUIVO_OU_LINK', 'Informe um arquivo ou um link, e só um dos dois.');
      return;
    }
    if (!ehSecao(secao)) { erro(res, 400, 'SECAO_INVALIDA', 'Seção inválida'); return; }
    const nomeOk = validarNome(nome);
    if ('erro' in nomeOk) { erro(res, 400, 'NOME_INVALIDO', nomeOk.erro); return; }
    if (categoria != null && (link != null || !CATEGORIAS.includes(categoria))) {
      erro(res, 400, 'CATEGORIA_INVALIDA', 'Categoria inválida'); return;
    }

    let conteudo: Record<string, any>;
    if (link != null) {
      const linkOk = validarLink(link);
      if ('erro' in linkOk) { erro(res, 400, 'LINK_INVALIDO', linkOk.erro); return; }
      conteudo = { link: linkOk.valor };
    } else {
      if (!Number.isInteger(upload_id) || upload_id <= 0) { erro(res, 400, 'UPLOAD_INVALIDO', 'Arquivo inválido'); return; }
      conteudo = { documento: upload_id, nome_arquivo: typeof nome_arquivo === 'string' ? nome_arquivo.slice(0, 255) : null };
    }
    const marcarCapa = categoria === 'imagem_principal';
    if (marcarCapa) await exigirImagem(req, upload_id);

    const doc = await req.dados!.transaction(async (tx: any) => {
      const estudo = await travarEstudo(tx, estudoId);
      const docs = await tx.varrerTudo('estudo_documentos', { filtros: { estudo_id: estudoId } }) as any[];
      // O Preliminar não tem Data room: a anterior só desmarcada ficaria guardada sem tela
      // que a mostre. Lá, a imagem nova substitui as que estavam marcadas.
      if (marcarCapa) await desmarcarCapas(tx, docs, null, estudo.nivel_analise !== 'avancado');
      return tx.criar('estudo_documentos', {
        estudo_id: estudoId,
        secao,
        nome: nomeOk.valor,
        // Explícita mesmo quando nula: omitida, a coluna cairia no padrão `render`.
        categoria: categoria ?? null,
        ...conteudo,
        ordem: docs.reduce((m, d) => Math.max(m, (Number(d.ordem) || 0) + 1), 0),
      });
    });
    res.status(201).json({ ...await comUrl(req, doc), principal: marcarCapa });
  } catch (e: any) {
    responderFalha(res, 'POST empreendimento/documentos', e);
  }
});

// PATCH /estudos/:id/empreendimento/documentos/:docId — renomeia, muda de seção e marca
// ou desmarca a imagem principal. Arquivo e endereço não mudam: para trocá-los, remova e
// adicione de novo.
rotasEmpreendimento.patch('/estudos/:id/empreendimento/documentos/:docId', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    const docId = idDeRota(req.params.docId);
    if (isNaN(estudoId) || isNaN(docId)) { erro(res, 400, 'ID_INVALIDO', 'IDs devem ser números'); return; }
    const acesso = await acessoEscritaEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    const { nome, secao, imagem_principal } = req.body ?? {};
    const mudancas: Record<string, any> = {};
    if (nome !== undefined) {
      const nomeOk = validarNome(nome);
      if ('erro' in nomeOk) { erro(res, 400, 'NOME_INVALIDO', nomeOk.erro); return; }
      mudancas.nome = nomeOk.valor;
    }
    if (secao !== undefined) {
      if (!ehSecao(secao)) { erro(res, 400, 'SECAO_INVALIDA', 'Seção inválida'); return; }
      mudancas.secao = secao;
    }
    if (imagem_principal !== undefined && typeof imagem_principal !== 'boolean') {
      erro(res, 400, 'IMAGEM_PRINCIPAL_INVALIDA', 'imagem_principal deve ser verdadeiro ou falso'); return;
    }
    if (Object.keys(mudancas).length === 0 && imagem_principal === undefined) {
      erro(res, 400, 'NADA_A_ALTERAR', 'Informe nome, seção ou imagem principal'); return;
    }

    const naoEncontrado = () => new Recusa(404, 'DOCUMENTO_NAO_ENCONTRADO', 'Documento não encontrado neste estudo');
    const atual = await req.dados!.buscar('estudo_documentos', docId);
    if (!atual || Number(atual.estudo_id) !== estudoId) throw naoEncontrado();
    if (imagem_principal === true) await exigirImagem(req, atual.documento ?? null);

    const doc = await req.dados!.transaction(async (tx: any) => {
      const estudo = await travarEstudo(tx, estudoId);
      const docs = await tx.varrerTudo('estudo_documentos', { filtros: { estudo_id: estudoId } }) as any[];
      const vigente = docs.find((d) => Number(d.id) === docId);
      if (!vigente) throw naoEncontrado();
      if (imagem_principal === true) {
        await desmarcarCapas(tx, docs, docId, estudo.nivel_analise !== 'avancado');
        mudancas.categoria = 'imagem_principal';
      } else if (imagem_principal === false && vigente.categoria === 'imagem_principal') {
        mudancas.categoria = null;
      }
      if (Object.keys(mudancas).length === 0) return vigente;
      const salvo = await tx.atualizar('estudo_documentos', docId, mudancas);
      if (!salvo) throw naoEncontrado();
      return salvo;
    });
    res.json(await comUrl(req, doc));
  } catch (e: any) {
    responderFalha(res, 'PATCH empreendimento/documento', e);
  }
});

// PATCH …/remover (e DELETE) /estudos/:id/empreendimento/documentos/:docId
async function removerDocumentoEmpreendimento(req: Request, res: Response): Promise<void> {
  try {
    const estudoId = idDeRota(req.params.id);
    const docId = idDeRota(req.params.docId);
    if (isNaN(estudoId) || isNaN(docId)) { erro(res, 400, 'ID_INVALIDO', 'IDs devem ser números'); return; }
    const acesso = await acessoEscritaEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    const doc = await req.dados!.buscar('estudo_documentos', docId);
    if (!doc || Number(doc.estudo_id) !== estudoId) {
      erro(res, 404, 'DOCUMENTO_NAO_ENCONTRADO', 'Documento não encontrado neste estudo');
      return;
    }
    await req.dados!.deletar('estudo_documentos', docId);
    res.json({ ok: true });
  } catch (e: any) {
    responderFalha(res, 'remover (PATCH …/remover ou DELETE) empreendimento/documento', e);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasEmpreendimento.patch('/estudos/:id/empreendimento/documentos/:docId/remover', removerDocumentoEmpreendimento);
rotasEmpreendimento.delete('/estudos/:id/empreendimento/documentos/:docId', removerDocumentoEmpreendimento);

// O único lugar que responde o erro que a rota não previu. A pessoa lê uma frase em
// português; o erro original vai só para o log do servidor, com o método e o padrão da rota.
//
// As causas reconhecidas saem por `codigo`, `status` ou SQLSTATE (`code`) documentados no
// SDK, nunca por pedaço da mensagem. O que o SDK lança sem código — a recusa por tipo ou
// por opção do `req.dados`, "Erros de validação: …" — fica no erro genérico.

import type { NextFunction, Request, Response } from 'express';

export function erro(res: Response, http: number, codigo: string, mensagem: string): void {
  res.status(http).json({ erro: true, codigo, mensagem });
}

/** Recusa decidida no meio do trabalho (numa transação, desfaz tudo): sai com a própria mensagem. */
export class Recusa extends Error {
  constructor(readonly http: number, readonly codigo: string, mensagem: string) { super(mensagem); }
}

class FalhaDaIA extends Error {
  constructor(readonly original: unknown) { super('falha na chamada de IA'); }
}

/** Faz uma chamada ao `req.ia`, para a falha dela ser dita como falha da IA. */
export async function daIA<T>(chamada: () => Promise<T>): Promise<T> {
  try { return await chamada(); } catch (e) { throw new FalhaDaIA(e); }
}

type Resposta = { http: number; codigo: string; mensagem: string };

const LER = 'Não foi possível concluir o pedido. Tente de novo; se continuar, avise quem cuida da plataforma.';
// A rota pode ter gravado uma parte antes de falhar: a frase não afirma que nada foi gravado.
const GRAVAR = 'O servidor não conseguiu concluir esta ação. Antes de repetir, abra esta tela de novo para ver '
  + 'se algo foi gravado; se continuar, avise quem cuida da plataforma.';

/** O que a pessoa pode fazer. O texto da plataforma é escrito para quem programa. */
export const MENSAGEM_DO_ARQUIVO: Record<string, string> = {
  ARQUIVOS_NAO_ENCONTRADO: 'O arquivo não existe mais. Escolha o arquivo de novo.',
  ARQUIVOS_UPLOAD_EXPIRADO: 'O arquivo enviado não está mais disponível. Escolha o arquivo de novo.',
  ARQUIVOS_UPLOAD_DE_OUTRO_USUARIO: 'Este arquivo foi enviado por outra pessoa. Escolha o arquivo de novo.',
  ARQUIVOS_DESTINO_INVALIDO: 'Este arquivo foi enviado para outro lugar do app. Escolha o arquivo de novo.',
};

const IA_FORA: Resposta = {
  http: 503, codigo: 'IA_INDISPONIVEL', mensagem: 'A IA não está configurada para este app. Peça ao administrador da plataforma para configurá-la.',
};
const MATERIAL_GRANDE: Resposta = {
  http: 413, codigo: 'IA_MATERIAL_GRANDE', mensagem: 'O material é grande demais para a IA analisar de uma vez. Use documentos ou textos menores.',
};
const CAUSAS_DA_IA: Record<string, Resposta> = {
  SLOT_NAO_CONFIGURADO: IA_FORA,
  SLOT_INVALIDO: IA_FORA,
  IA_NAO_HABILITADA: IA_FORA,
  ENTRADA_MUITO_GRANDE: MATERIAL_GRANDE,
  JANELA_EXCEDIDA: MATERIAL_GRANDE,
  RESPOSTA_TRUNCADA: { http: 502, codigo: 'IA_FALHOU', mensagem: 'A resposta da IA veio cortada. Use documentos ou textos menores.' },
};
const IA_FALHOU: Resposta = { http: 502, codigo: 'IA_FALHOU', mensagem: 'A IA não respondeu agora. Tente de novo em alguns minutos.' };

const VALOR: Resposta = { http: 400, codigo: 'VALOR_RECUSADO', mensagem: 'Um dos valores não cabe no campo: texto longo demais, número grande demais, formato errado ou campo obrigatório vazio. Confira o que foi preenchido.' };
const AO_MESMO_TEMPO: Resposta = { http: 409, codigo: 'GRAVACAO_SIMULTANEA', mensagem: 'Outra gravação aconteceu ao mesmo tempo. Tente de novo.' };

/** SQLSTATE: no `req.dados` o erro do PostgreSQL chega cru, com o código em `code`. */
const CAUSAS_DO_BANCO: Record<string, Resposta> = {
  '22001': VALOR, // texto maior que a coluna
  '22003': VALOR, // número fora da faixa
  '22007': VALOR, // data ou hora malformada
  '22008': VALOR, // data ou hora fora da faixa
  '22P02': VALOR, // texto que não é do tipo da coluna
  '23502': VALOR, // campo obrigatório vazio
  '23514': VALOR, // `opcoes`, `formato` ou `intervalo`
  '23503': { http: 409, codigo: 'REGISTRO_LIGADO', mensagem: 'Este item está ligado a outro que não existe mais ou que ainda depende dele. Atualize a página e confira.' },
  '23505': { http: 409, codigo: 'JA_EXISTE', mensagem: 'Já existe um cadastro com estes mesmos dados, como o mesmo nome. Mude o que se repete e tente de novo.' },
  '40001': AO_MESMO_TEMPO,
  '40P01': AO_MESMO_TEMPO,
};

// O código não termina em `_NAO_ENCONTRADO`: a tela lê esse final como "a linha editada foi
// removida" e descarta o que a pessoa digitou. Aqui quem falta é um registro que ela aponta.
const REFERENCIA: Resposta = {
  http: 404, codigo: 'REFERENCIA_INVALIDA', mensagem: 'Um item escolhido aqui não existe mais, ou não pôde ser conferido agora. Atualize a página e tente de novo.',
};

/** A resposta de uma causa que o SDK deixa distinguir com segurança, ou `null`. */
function causaConhecida(e: any, escrita: boolean): Resposta | null {
  if (e instanceof Recusa) return { http: e.http, codigo: e.codigo, mensagem: e.message };
  if (e instanceof FalhaDaIA) return daTabela(CAUSAS_DA_IA, (e.original as any)?.codigo) ?? doArquivo(e.original) ?? IA_FALHOU;
  if (e?.name === 'ErroFlagNucleoApp') {
    if (Number(e.status) === 403) {
      return { http: 403, codigo: String(e.codigo ?? 'SEM_PERMISSAO'), mensagem: 'O app não tem permissão para usar o módulo imobiliário. Peça ao administrador da plataforma.' };
    }
    // Os outros 4xx não dizem que o módulo está fora do ar: a rota que os espera os trata, e o resto é o genérico.
    return Number(e.status) >= 500
      ? { http: 502, codigo: 'MODULO_FALHOU', mensagem: 'O módulo imobiliário não respondeu. Tente de novo em alguns minutos.' }
      : null;
  }
  const arquivo = doArquivo(e);
  if (arquivo) return arquivo;
  // Numa leitura, o valor recusado não é da pessoa, e a tela lê 404 como "não existe".
  if (!escrita) return null;
  return e?.codigo === 'DADOS_REFERENCIA_INVALIDA' ? REFERENCIA : daTabela(CAUSAS_DO_BANCO, e?.code);
}

const daTabela = (tabela: Record<string, Resposta>, chave: unknown): Resposta | null =>
  typeof chave === 'string' && Object.hasOwn(tabela, chave) ? tabela[chave] : null;

/** A plataforma recusa um arquivo lançando `codigo` `ARQUIVOS_…` e `status` 4xx: é recusa do pedido, não falha. */
function doArquivo(e: any): Resposta | null {
  const http = Number(e?.status);
  if (typeof e?.codigo !== 'string' || !e.codigo.startsWith('ARQUIVOS_') || !(http >= 400 && http < 500)) return null;
  return { http, codigo: e.codigo, mensagem: MENSAGEM_DO_ARQUIVO[e.codigo] ?? 'O arquivo não pôde ser usado. Escolha o arquivo de novo.' };
}

/** Tira do texto o que não pode ir ao log: credencial, e-mail, CPF e o valor que o banco repete na recusa. */
function semSegredo(texto: string, sqlstate: unknown): string {
  const t = /^22/.test(String(sqlstate ?? '')) ? texto.replace(/"[\s\S]*"/, '"[valor]"') : texto;
  return t
    .replace(/\bBearer\s+\S+/gi, 'Bearer [oculto]')
    .replace(/\beyJ[\w-]+\.[\w-]+(\.[\w-]+)?/g, '[oculto]')
    .replace(/\b(sk|pk|ghp|xox[a-z])[-_][\w-]{8,}/g, '[oculto]')
    .replace(/((?:token|senha|password|secret|signature|api[_-]?key|key)["']?\s*[=:]\s*["']?)[^\s"'&,;]+/gi, '$1[oculto]')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[e-mail]')
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[CPF]');
}

/**
 * O erro no log: tipo, códigos, mensagem e pilha. Por lista do que entra, e não do que sai:
 * o erro do banco traz a linha recusada em `detail` e os valores em `parameters`.
 */
export function registrarErro(onde: string, falha: unknown): void {
  const e: any = falha instanceof FalhaDaIA ? falha.original : falha;
  const texto = (v: unknown) => semSegredo(String(v), e?.code);
  const dados: Record<string, unknown> = {};
  for (const campo of ['name', 'codigo', 'code', 'status', 'schema', 'table', 'column', 'constraint']) {
    if (e?.[campo] != null) dados[campo] = e[campo];
  }
  dados.message = texto(e?.message ?? e);
  if (e?.stack) dados.stack = texto(e.stack);
  console.error(`Erro em ${onde}:`, dados);
}

const ehEscrita = (req: Request): boolean => req.method !== 'GET' && req.method !== 'HEAD';

/** O `catch` de toda rota termina aqui. */
export function erroInesperado(req: Request, res: Response, e: unknown): void {
  const causa = causaConhecida(e, ehEscrita(req));
  if (!(e instanceof Recusa)) registrarErro(`${req.method} ${req.route?.path ?? '(rota)'}`, e);
  if (res.headersSent) return;
  if (causa) { erro(res, causa.http, causa.codigo, causa.mensagem); return; }
  erro(res, 500, 'ERRO_INTERNO', ehEscrita(req) ? GRAVAR : LER);
}

/** O texto de uma falha que não derruba o pedido inteiro (um item da lista): a causa conhecida, ou `padrao`. */
export function textoDaFalha(onde: string, e: unknown, padrao: string): string {
  registrarErro(onde, e);
  const causa = causaConhecida(e, true);
  return !causa || causa === IA_FALHOU ? padrao : causa.mensagem;
}

/** Antes do handler que lê o corpo: ausente, lista ou texto é pedido malformado, e não falha do servidor. */
export function exigirCorpo(req: Request, res: Response, next: NextFunction): void {
  const c = req.body;
  if (c === null || typeof c !== 'object' || Array.isArray(c)) {
    erro(res, 400, 'CORPO_INVALIDO', 'O pedido chegou sem os dados. Envie um objeto com os campos.');
    return;
  }
  next();
}

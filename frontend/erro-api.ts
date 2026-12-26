// A falha de um pedido ao servidor, na frase que a tela mostra. Quem chama é o ponto único de saída de
// `viabilidade-api.ts`; aqui não há pedido nenhum.
//
// O que `urbiVerso.api()` lança (SDK, `overview.md` § `urbiVerso.fetch()` e § Restart da instância):
//   · resposta fora de 2xx: `Error` com `status`, `message` e, quando o corpo traz, `codigo`. Sem corpo do
//     app nem da plataforma (o proxy responde no lugar dela), a mensagem é `Erro 502`;
//   · reinício da plataforma durante uma escrita: `codigo` `PLATAFORMA_REINICIOU`, com frase própria;
//   · rede: depois de cerca de 60 s de tentativa, o erro do `fetch` do navegador, intacto e em inglês;
//   · corpo que não é JSON: o `SyntaxError` do navegador.
// A sessão vencida chega como 401 e o SDK não documenta aviso do shell para ela: a frase é daqui.
//
// `codigo` e `status` seguem como vieram: telas decidem por eles.

/** `envio` é o upload provisório: sem o anexo, que vem depois, ele não muda nada no estudo. */
export type TipoPedido = 'leitura' | 'escrita' | 'envio';

const CONFERIR = 'antes de repetir, abra esta tela de novo para ver se ela já foi feita.';

const FRASES: Record<'SEM_CONEXAO' | 'SERVIDOR_FORA' | 'FALHA_NO_PEDIDO', Record<TipoPedido, string>> = {
  SEM_CONEXAO: {
    leitura: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
    escrita: `Sem conexão com o servidor: não deu para confirmar se a ação foi concluída. Confira a internet e, ${CONFERIR}`,
    envio: 'O arquivo não foi anexado: sem conexão com o servidor. Confira a internet e tente de novo.',
  },
  SERVIDOR_FORA: {
    leitura: 'O servidor não respondeu. Tente de novo em instantes.',
    escrita: `O servidor não respondeu: não deu para confirmar se a ação foi concluída. Espere alguns instantes e, ${CONFERIR}`,
    envio: 'O arquivo não foi anexado: o servidor não respondeu. Tente de novo em instantes.',
  },
  FALHA_NO_PEDIDO: {
    leitura: 'Não foi possível concluir o pedido. Tente de novo; se continuar, avise quem cuida da plataforma.',
    escrita: `Não deu para confirmar se a ação foi concluída. A${CONFERIR.slice(1)}`,
    envio: 'O arquivo não foi anexado. Tente de novo; se continuar, avise quem cuida da plataforma.',
  },
};

const SESSAO = 'Sua sessão terminou. Entre de novo em outra aba e repita a ação aqui, para não perder o que está na tela.';
const GRANDE_DEMAIS = 'O que foi enviado é grande demais para o servidor.';

/** O que cada navegador escreve no `TypeError` da rede. Texto fora da lista não é dado como queda de internet. */
const REDE = /failed to fetch|networkerror|network error|load failed|fetch failed|network connection was lost|internet connection|could not connect|connection to the server|request timed out/i;

/** A mensagem que o `api()` monta quando a resposta não traz uma. */
const SEM_MENSAGEM = /^\s*(erro \d{3})?\s*$/i;

const novo = (causa: any, message: string, campos: Record<string, unknown>): Error => {
  const e: any = new Error(message, { cause: causa });
  for (const [k, v] of Object.entries(campos)) if (v !== undefined) e[k] = v;
  return e;
};

/**
 * O erro que segue para a tela. O que o app ou a plataforma escreveu passa intacto; o que o navegador ou o
 * proxy escreveu vira uma das frases acima, com o original em `cause`. `saiu: false`: o pedido nem foi feito.
 */
export function traduzirErro(e: any, tipo: TipoPedido, { saiu = true } = {}): any {
  // Cancelado pela própria tela: não é falha.
  if (e?.name === 'AbortError') return e;
  const status = typeof e?.status === 'number' ? e.status : undefined;
  const codigo = e?.codigo;
  const incerto = tipo === 'escrita' || undefined;
  if (status === 401 && (!codigo || /^AUTH_/.test(codigo))) return novo(e, SESSAO, { status, codigo });
  if (codigo) return e;
  if (status !== undefined) {
    // 502, 503 e 504 sem código são do proxy, digam o que disserem.
    if ([502, 503, 504].includes(status)) return novo(e, FRASES.SERVIDOR_FORA[tipo], { status, semConfirmacao: incerto });
    if (!SEM_MENSAGEM.test(String(e?.message ?? ''))) return e;
    if (status >= 500) return novo(e, FRASES.SERVIDOR_FORA[tipo], { status, semConfirmacao: incerto });
    return novo(e, status === 413 ? GRANDE_DEMAIS : `O servidor recusou o pedido sem dizer o motivo (erro ${status}).`, { status });
  }
  if (saiu && ((e?.name === 'TypeError' && REDE.test(String(e.message))) || ['NetworkError', 'TimeoutError'].includes(e?.name))) {
    return novo(e, FRASES.SEM_CONEXAO[tipo], { semConfirmacao: incerto });
  }
  if (saiu && e?.name === 'SyntaxError') return novo(e, FRASES.SERVIDOR_FORA[tipo], { semConfirmacao: incerto });
  // `Error` simples é frase de quem o escreveu (o app ou o shell): o navegador usa os nomes próprios dele.
  if (e?.name === 'Error' && e.message) return e;
  console.error('[viabilidade] falha não prevista num pedido ao servidor:', e);
  return novo(e, FRASES.FALHA_NO_PEDIDO[tipo], { semConfirmacao: saiu ? incerto : undefined });
}

/** Texto no lugar do JSON não veio do app (página do proxy): vira falha, em vez de passar por lista vazia. */
export function conferirResposta<T>(r: T): T {
  if (typeof r === 'string') throw new SyntaxError('resposta em texto, e não em JSON');
  return r;
}

/** O erro do upload, na forma do que `api()` lança: os dois envelopes da plataforma, `{ codigo }` e `{ erro: { codigo } }`. */
export function erroDoEnvio(status: number | undefined, corpo: any): Error {
  const dentro = typeof corpo?.erro === 'object' ? corpo.erro : null;
  const mensagem = corpo?.mensagem || dentro?.mensagem || (typeof corpo?.erro === 'string' ? corpo.erro : '') || `Erro ${status ?? ''}`;
  return novo(corpo, mensagem, { status, codigo: corpo?.codigo ?? dentro?.codigo });
}

/** A escrita ficou sem resposta (queda, servidor fora, reinício da plataforma): pode ter gravado. */
export const semConfirmacao = (e: any): boolean => e?.semConfirmacao === true || e?.codigo === 'PLATAFORMA_REINICIOU';

/** Para o `catch` de quem não fala com o servidor: a frase do app, ou `padrao` se o texto é do navegador. */
export function mensagemDaFalha(e: any, padrao: string): string {
  if (e?.name === 'Error' && e.message) return e.message;
  console.error(`[viabilidade] ${padrao}`, e);
  return padrao;
}

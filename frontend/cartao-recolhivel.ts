// Cartão recolhível de Resultados (Rodada 18, fase 10).
//
// O `urbi-card` abre e fecha o `detalhe` sozinho, mas não declara prop para
// nascer aberto nem avisa quando o estado muda (só `urbi:card-click`, com
// `clicavel`, que aqui não se usa). O que existe é o estado interno que o
// próprio clique liga, `_expandido` — o mesmo caminho de `tela-fluxo-receitas.ts`.
// Se o primitivo mudar o nome do estado, o cartão nasce recolhido e o gráfico
// continua à mão: nada quebra, só não se lembra. Pedido à plataforma: prop
// `aberto` e evento de mudança (P9 em `historico/rodada-18/fidelidade.md`).

const PREFIXO = 'viab:resultados-aberto:';

export interface ArmazenamentoCartao {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
}

function armazenamentoPadrao(): ArmazenamentoCartao | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Estado lembrado do cartão; sem registro (ou sem armazenamento), `padrao`. */
export function lerCartaoAberto(
  id: string, padrao = true, armazenamento: ArmazenamentoCartao | null = armazenamentoPadrao(),
): boolean {
  if (!armazenamento) return padrao;
  try {
    const v = armazenamento.getItem(PREFIXO + id);
    return v === 'aberto' ? true : v === 'fechado' ? false : padrao;
  } catch {
    return padrao;
  }
}

/** Lembra o estado. Falha do armazenamento (cota, bloqueio) não quebra a tela. */
export function gravarCartaoAberto(
  id: string, aberto: boolean, armazenamento: ArmazenamentoCartao | null = armazenamentoPadrao(),
): void {
  if (!armazenamento) return;
  try {
    armazenamento.setItem(PREFIXO + id, aberto ? 'aberto' : 'fechado');
  } catch {
    /* sem cota ou bloqueado: o cartão segue funcionando, só não lembra */
  }
}

/**
 * Liga o estado inicial do cartão. Devolve `false` quando o primitivo ainda não
 * foi atualizado pelo navegador (sem o estado interno): a próxima renderização
 * tenta de novo.
 */
export function definirCartaoAberto(card: any, aberto: boolean): boolean {
  if (!card || !('_expandido' in card)) return false;
  card._expandido = aberto;
  card.requestUpdate?.();
  return true;
}

/**
 * Depois de um clique no cartão, lê o estado que o primitivo passou a ter e o
 * lembra. Cliques no conteúdo do `detalhe` não chegam aqui (a tela os para).
 */
export function aoClicarCartao(e: Event, id: string): void {
  const card = e.currentTarget as any;
  const antes = card && '_expandido' in card ? !!card._expandido : null;
  if (antes === null) return;
  Promise.resolve(card.updateComplete).then(() => {
    if ('_expandido' in card) gravarCartaoAberto(id, !!card._expandido);
  });
}

/**
 * Aplica, uma vez por elemento, o estado inicial dos cartões da raiz:
 * `data-recolhivel="<id>"` usa o estado lembrado (aberto se não houver registro, ou
 * fechado se o cartão leva `data-padrao-fechado` — Premissas do Preliminar, fase 15);
 * `data-nasce-aberto="sim|nao"` não lembra nada — o estado vem do que o cartão
 * mostra (a Reconciliação abre com divergência de erro e se reabre/recolhe se isso mudar).
 */
export function iniciarCartoes(raiz: ParentNode, feitos: WeakMap<object, string>): void {
  raiz.querySelectorAll('urbi-card[data-recolhivel], urbi-card[data-nasce-aberto]').forEach((card) => {
    const id = card.getAttribute('data-recolhivel');
    // Cartão lembrado: aplica uma vez. Cartão derivado do conteúdo: reaplica quando
    // o que ele mostra muda (a Reconciliação abre se um erro surge ao trocar o filtro
    // de fase), e deixa quieto enquanto não muda — o clique do usuário vale até lá.
    const chave = id !== null ? `r:${id}` : `n:${card.getAttribute('data-nasce-aberto')}`;
    if (feitos.get(card) === chave) return;
    const aberto = id !== null ? lerCartaoAberto(id, !card.hasAttribute('data-padrao-fechado')) : card.getAttribute('data-nasce-aberto') === 'sim';
    if (definirCartaoAberto(card, aberto)) feitos.set(card, chave);
  });
}

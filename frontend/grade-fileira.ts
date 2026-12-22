/**
 * `min` do `urbi-grid` para uma fileira de quantidade conhecida de itens.
 *
 * O primitivo monta `repeat(auto-fill, minmax(min(<min>, 100%), 1fr))` e
 * reserva TODAS as colunas que cabem, com ou sem item: com poucos cartões e a
 * página larga, as colunas a mais ficam vazias e os cartões, espremidos à
 * esquerda. Ele não tem prop de número máximo de colunas, mas `min` aceita
 * qualquer comprimento CSS: com `100% / (colunas + 1)`, uma coluna além do teto
 * nunca cabe (faltaria o espaço entre elas), e as que restam dividem a largura.
 * Enquanto a página é estreita vale `minimo`, e a grade quebra como antes.
 *
 * `colunas` é o teto: a quantidade de itens, ou menos quando a fileira cheia
 * partiria valores em reais ou deixaria um item sozinho na segunda linha.
 */
export function minDaFileira(minimo: string, colunas: number): string {
  return `max(${minimo}, 100% / ${Math.max(1, Math.trunc(colunas)) + 1})`;
}

// 044_coletas_preco_m2.js — #1121: a coleta de mercado guarda o preço por m².
//
// Coluna aditiva e opcional, sem default:
//   - `mercado_coletas.preco_m2` (decimal 12,2) — preço de venda por m² do item
//     coletado, quando o item o traz (pronto, ou preço e área).
//
// Forward-only e NO-OP DOCUMENTADO, no padrão de `040_produtos_pct_alv.js`: a
// coluna é materializada pelo sincronizador de schema do SDK a partir do
// `schema.json`; esta migração não transforma dado nenhum e carrega o degrau de
// `versao`. Não há backfill: as coletas antigas não guardaram preço nem área, e
// preencher seria estimar. Elas ficam vazias e não entram na faixa do medidor.

export default async function ({ dados }) {
  void dados;
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consolidarCustos, GRUPOS_CUSTO } from './custos-consolidado.js';

const CTX = { areaPrivativaTotal: 1000, areaTerreno: 500, vgvTotal: 10_000_000, vgvVendavel: 10_000_000 };
const linha = (grupo: string, orcamento_valor: number, orcamento_unidade = 'rs') =>
  ({ grupo, categoria: 'x', orcamento_valor, orcamento_unidade });

// Fixture: uma linha em cada grupo, em unidades diferentes (R$, R$/m², % do VGV).
const CUSTOS = [
  linha('terreno', 1_000_000),
  linha('obra', 3_000, 'rs_m2_priv'),        // 3.000 × 1.000 m² = 3.000.000
  linha('obra', 500_000),
  linha('diretos', 2, 'pct_vgv'),            // 2% × 10.000.000 = 200.000
  linha('indireto', 300_000),
  linha('financeiro', 100_000),
];

test('cada grupo soma as próprias linhas, com a mesma resolução do rodapé', () => {
  const c = consolidarCustos(CUSTOS, CTX, 10_000_000, 1000);
  assert.equal(c.terreno.total, 1_000_000);
  assert.equal(c.obra.total, 3_500_000);
  assert.equal(c.diretos.total, 200_000);
  assert.equal(c.indireto.total, 300_000);
  assert.equal(c.financeiro.total, 100_000);
});

test('a soma dos "% do custo total" das cinco sub-abas dá 100%', () => {
  const c = consolidarCustos(CUSTOS, CTX, 10_000_000, 1000);
  const soma = GRUPOS_CUSTO.reduce((s, id) => s + (c[id].pctDoCusto ?? 0), 0);
  assert.ok(Math.abs(soma - 100) < 1e-9, `soma = ${soma}`);
  assert.ok(Math.abs((c.obra.pctDoCusto ?? 0) - (3_500_000 / 5_100_000) * 100) < 1e-9);
});

test('custo sobre o VGV e R$ por m² privativo saem das bases informadas', () => {
  const c = consolidarCustos(CUSTOS, CTX, 10_000_000, 1000);
  assert.ok(Math.abs((c.obra.pctVgv ?? 0) - 35) < 1e-9);
  assert.equal(c.obra.porM2Privativo, 3_500);
});

test('base ausente vira null, nunca zero', () => {
  const c = consolidarCustos(CUSTOS, CTX, 0, 0);
  assert.equal(c.obra.pctVgv, null);
  assert.equal(c.obra.porM2Privativo, null);
  const vazio = consolidarCustos([], CTX, 10_000_000, 1000);
  for (const id of GRUPOS_CUSTO) {
    assert.equal(vazio[id].total, 0);
    assert.equal(vazio[id].pctDoCusto, null);
  }
});

test('mudar o valor de uma linha muda o consolidado do grupo e as frações', () => {
  const antes = consolidarCustos(CUSTOS, CTX, 10_000_000, 1000);
  const depois = consolidarCustos(CUSTOS.map((c, i) => (i === 0 ? { ...c, orcamento_valor: 2_000_000 } : c)), CTX, 10_000_000, 1000);
  assert.equal(depois.terreno.total, 2_000_000);
  assert.ok((depois.terreno.pctDoCusto ?? 0) > (antes.terreno.pctDoCusto ?? 0));
  assert.ok((depois.obra.pctDoCusto ?? 0) < (antes.obra.pctDoCusto ?? 0));
});

test('linha de grupo desconhecido não entra na base das frações', () => {
  const c = consolidarCustos([...CUSTOS, linha('outro', 9_999_999)], CTX, 10_000_000, 1000);
  const soma = GRUPOS_CUSTO.reduce((s, id) => s + (c[id].pctDoCusto ?? 0), 0);
  assert.ok(Math.abs(soma - 100) < 1e-9);
});

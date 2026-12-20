import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularFluxo, receitasDoFiltroComPermuta, type FluxoConfig } from './fluxo-caixa-motor.js';
import { validarProduto, validarContratacao } from './fluxo-invariantes.js';
import type { EventoCrono } from './fluxo-shared.js';

// #792 — semântica da permuta física, decisão do autor pela opção (b): as
// unidades permutadas são PARTE das alocadas. O motor já as lia assim
// (`reservarPermutasFisicas` reserva de dentro das alocações de Receitas); o
// backend e as invariantes as liam como ADICIONAIS, e a tela só deixava alocar
// `catálogo − permutadas`, sobre as quais o motor tirava as permutadas de novo.
// Estes testes são os da issue, ajustados à opção (b): o motor não muda; o
// estado B (catálogo inteiro alocado, parte permutada) passa a ser aceito.

const CRONO: EventoCrono[] = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 17, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 41, duracao_meses: 12 },
];
const permuta = [{ id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física',
  permuta_tipologia_id: 1, permuta_quantidade: 20, orcamento_valor: null }];
const catalogo = [{ id: 1, nome: 'Studio', quantidade: 200, area_privativa_m2: 25 }];
const config = (alocadas: number): FluxoConfig => ({
  dataInicio: 'jan/2027', taxaDescontoAa: 12, cronograma: CRONO, jurosTabelaAaEstudo: 0,
  linhasReceita: [{ id: 1, nome: 'G', fase_label: 'G',
    tipologias: [{ id: 1, tipologia_id: 1, nome: 'Studio', quantidade: alocadas, area_privativa_m2: 25, preco_m2: 12_000 }],
    absorcao: { modo: 'distribuido', blocos: [{ evento: 'lancamento', pct: 100 }] },
    fluxo_pagamento: { componentes: [{ tipo: 'imediato', participacaoPct: 100, descontoPct: 0 }] } }],
  linhasCusto: permuta, areaTerreno: 1000,
} as FluxoConfig);
const produto = (alocadas: number) =>
  validarProduto(config(alocadas).linhasReceita as any[], permuta as any[], catalogo as any[], CRONO, 60);
const codigos = (alocadas: number, codigo: string) => produto(alocadas).filter((d) => d.codigo === codigo);

test('#792 1 — (b) estado B: catálogo 200 = 200 alocadas, 20 delas permutadas, é aceito sem erro nenhum', () => {
  assert.deepEqual(produto(200).filter((d) => d.severidade === 'erro'), []);
  assert.deepEqual(codigos(200, 'PRODUTO_SUBALOCADO'), []);
});

test('#792 2 — o motor não muda: 200 alocadas com 20 permutadas rendem 180 vendáveis', () => {
  const calc = calcularFluxo(config(200));
  assert.equal(calc.vgvTotal, 200 * 25 * 12_000);
  assert.equal(calc.vgvPermutaFisica, 20 * 25 * 12_000);
  assert.equal(calc.vgvVendavel, 180 * 25 * 12_000);
});

test('#792 3 — estado A (regra antiga, 180 + 20 = 200) calcula igual e passa a mostrar PRODUTO_SUBALOCADO (alerta) de 20', () => {
  assert.equal(calcularFluxo(config(180)).vgvVendavel, 160 * 25 * 12_000);
  const sub = codigos(180, 'PRODUTO_SUBALOCADO');
  assert.equal(sub.length, 1);
  assert.equal(sub[0].severidade, 'alerta');
  assert.equal(sub[0].diferenca, 20);
  assert.deepEqual(produto(180).filter((d) => d.severidade === 'erro'), []);
});

test('#792 4 — o catálogo continua o teto: 201 alocadas é PRODUTO_EXCEDE_ESTOQUE', () => {
  assert.equal(codigos(201, 'PRODUTO_EXCEDE_ESTOQUE').length, 1);
  assert.deepEqual(codigos(200, 'PRODUTO_EXCEDE_ESTOQUE'), []);
});

// Filtro por Grupo — a permuta física é reservada sobre o estudo INTEIRO antes
// de filtrar. Antes, o filtro tirava os outros Grupos e o motor reservava de
// novo as 20 unidades inteiras dentro do Grupo que sobrava: filtrando G2 o
// VGV vendável saía 80 unidades em vez de 100, e G1 + G2 filtrados somavam
// 160 vendáveis em vez de 180.
const dois = (): FluxoConfig => {
  const base = config(200);
  const l0 = base.linhasReceita[0];
  const grupo = (id: number, nome: string) => ({
    ...l0, id, nome, fase_label: nome,
    tipologias: [{ ...l0.tipologias[0], id: id * 10, quantidade: 100 }],
  });
  return { ...base, linhasReceita: [grupo(1, 'G1'), grupo(2, 'G2')] } as FluxoConfig;
};
const filtrado = (fase: string) => {
  const cfg = dois();
  const f = receitasDoFiltroComPermuta(cfg.linhasReceita, cfg.linhasCusto, fase);
  return calcularFluxo({ ...cfg, linhasReceita: f.linhasReceita, permutaJaReservada: f.permutaJaReservada });
};

test('filtro por Grupo: a permuta não é descontada de novo no Grupo que sobra', () => {
  const unit = 25 * 12_000;
  assert.equal(calcularFluxo(dois()).vgvVendavel, 180 * unit, 'estudo inteiro');
  // A reserva consome primeiro o G1 (ordem das linhas), então o G2 vende as 100.
  assert.equal(filtrado('G1').vgvVendavel, 80 * unit);
  assert.equal(filtrado('G1').vgvPermutaFisica, 20 * unit);
  assert.equal(filtrado('G2').vgvVendavel, 100 * unit);
  assert.equal(filtrado('G2').vgvPermutaFisica, 0);
  // A soma dos Grupos filtrados fecha com o estudo inteiro.
  assert.equal(filtrado('G1').vgvVendavel + filtrado('G2').vgvVendavel, calcularFluxo(dois()).vgvVendavel);
  assert.equal(filtrado('G1').receitaBruta + filtrado('G2').receitaBruta, calcularFluxo(dois()).receitaBruta);
});

test('filtro por Grupo: sem filtro, nada muda e o motor reserva sozinho', () => {
  const cfg = dois();
  const f = receitasDoFiltroComPermuta(cfg.linhasReceita, cfg.linhasCusto, '');
  assert.equal(f.linhasReceita, cfg.linhasReceita);
  assert.equal(f.permutaJaReservada, false);
});

test('filtro por Grupo: as duas telas com filtro usam o filtro com permuta (fiação)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const arq of ['./tela-fluxo-ver.ts', './tela-cenarios.ts']) {
    const fonte = readFileSync(new URL(arq, import.meta.url), 'utf8');
    assert.match(fonte, /receitasDoFiltroComPermuta\(/, arq);
    assert.match(fonte, /permutaJaReservada: filtro\.permutaJaReservada/, arq);
    assert.doesNotMatch(fonte, /\.filter\(\(l(: any)?\) => \(l\.fase_label \|\| ''\) === this\.faseFiltro\)/, `${arq} ainda filtra as receitas cru`);
  }
});

test('filtro por Grupo: a reconciliação de contratação concorda com o motor (sem VENDA_BRUTA falso)', () => {
  const cfg = dois();
  for (const fase of ['G1', 'G2']) {
    const f = receitasDoFiltroComPermuta(cfg.linhasReceita, cfg.linhasCusto, fase);
    const calc = calcularFluxo({ ...cfg, linhasReceita: f.linhasReceita, permutaJaReservada: true });
    // A tela passa custos vazios quando a reserva já veio feita.
    const div = validarContratacao(f.linhasReceita, CRONO, calc.prazo, calc.vendaBrutaContratada, undefined, []);
    assert.deepEqual(div, [], `${fase}: ${JSON.stringify(div)}`);
  }
});

test('filtro por Grupo: a tela não deixa as invariantes reservarem de novo (fiação)', async () => {
  const { readFileSync } = await import('node:fs');
  const fonte = readFileSync(new URL('./tela-fluxo-ver.ts', import.meta.url), 'utf8');
  assert.match(fonte, /const custosDaReserva = filtro\.permutaJaReservada \? \[\] : d\.custos;/);
  // Rodada 18, fase 4: a lista das divergências saiu para `divergencias-estudo.ts`.
  // A tela passa as linhas do filtro e os custos da reserva; a lista os entrega às
  // duas invariantes de receita.
  assert.match(fonte, /receitasDoCalculo: receitas,/);
  assert.match(fonte, /custosDaReserva, tipologias:/);
  const lista = readFileSync(new URL('./divergencias-estudo.ts', import.meta.url), 'utf8');
  assert.match(lista, /validarContratacao\(e\.receitasDoCalculo,[^\n]*\n[^\n]*e\.custosDaReserva\)/);
  assert.match(lista, /TOLERANCIA_PADRAO, e\.custosDaReserva,/);
});

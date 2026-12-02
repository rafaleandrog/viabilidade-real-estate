// #889: os três cenários clássicos da aba Cenários do Avançado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  faixaDoBenchmark, cenariosPadrao, indicadoresCenario, FAIXA_PADRAO_PCT,
  proximaOrdem, gravarCenariosPadrao, ordemDaTentativa, faixaDaVelocidade,
} from './cenarios-padrao.js';
import { calcularFluxo, aplicarCenario, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
// A configuração dos casos de render é usada só como um estudo qualquer com
// receita, custo e funding: os testes abaixo comparam duas contas do motor
// entre si, nunca contra um número fixo.
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, OPERACOES_FUNDING } from './render/casos/dados.js';

const CONFIG: FluxoConfig = {
  dataInicio: DATA_INICIO,
  taxaDescontoAa: 12,
  cronograma: CRONO,
  linhasReceita: RECEITAS,
  linhasCusto: CUSTOS,
  curvas: [],
  areaTerreno: 4_800,
  ret: { ativo: true, pct: 4 },
  jurosTabelaAaEstudo: 0,
  operacoesFunding: OPERACOES_FUNDING,
} as FluxoConfig;

test('faixaDoBenchmark: sem benchmark, ±15%', () => {
  assert.deepEqual(faixaDoBenchmark([], 'preco'), { min: -FAIXA_PADRAO_PCT, max: FAIXA_PADRAO_PCT });
  assert.deepEqual(faixaDoBenchmark(undefined as any, 'preco'), { min: -15, max: 15 });
});

test('faixaDoBenchmark: lê os dois lados do benchmark do campo pedido, em módulo e arredondados', () => {
  const bm = [
    { campo: 'preco', variacao_positiva_pct: 10.4, variacao_negativa_pct: -20.6 },
    { campo: 'custo_obras', variacao_positiva_pct: '8', variacao_negativa_pct: 5 },
  ];
  assert.deepEqual(faixaDoBenchmark(bm, 'preco'), { min: -21, max: 10 });
  assert.deepEqual(faixaDoBenchmark(bm, 'custo_obras'), { min: -5, max: 8 });
});

test('faixaDoBenchmark: lado ausente cai no padrão só daquele lado', () => {
  const bm = [{ campo: 'preco', variacao_positiva_pct: 12, variacao_negativa_pct: null }];
  assert.deepEqual(faixaDoBenchmark(bm, 'preco'), { min: -15, max: 12 });
});

test('cenariosPadrao: otimista sobe o preço e a velocidade e baixa a obra; pessimista o contrário; base zerada', () => {
  const [oti, base, pes] = cenariosPadrao({ min: -20, max: 10 }, { min: -5, max: 8 }, { min: -30, max: 25 });
  assert.deepEqual(oti, { nome: 'Otimista', precoVendaPct: 10, custoObraPct: -5, velocidadeVendasPct: 25 });
  assert.deepEqual(base, { nome: 'Base', precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 });
  assert.deepEqual(pes, { nome: 'Pessimista', precoVendaPct: -20, custoObraPct: 8, velocidadeVendasPct: -30 });
  // O sinal de cada alavanca, dito explicitamente.
  assert.ok(oti.precoVendaPct > 0 && oti.custoObraPct < 0 && oti.velocidadeVendasPct > 0);
  assert.ok(pes.precoVendaPct < 0 && pes.custoObraPct > 0 && pes.velocidadeVendasPct < 0);
});

test('#971 faixaDaVelocidade: do benchmark `velocidade`, ±15% sem ele, e nunca além da faixa do motor e da API', () => {
  assert.deepEqual(faixaDaVelocidade([]), { min: -15, max: 15 });
  assert.deepEqual(faixaDaVelocidade([{ campo: 'velocidade', variacao_positiva_pct: 40, variacao_negativa_pct: 25 }]), { min: -25, max: 40 });
  // Um benchmark de −95%/+900% não leva o controle aonde a gravação recusaria.
  assert.deepEqual(faixaDaVelocidade([{ campo: 'velocidade', variacao_positiva_pct: 900, variacao_negativa_pct: 95 }]), { min: -90, max: 500 });
});

test('cenariosPadrao: faixa sem um dos lados não gera -0', () => {
  const [oti, , pes] = cenariosPadrao({ min: -0, max: 10 }, { min: -0, max: 0 }, { min: -0, max: 0 });
  assert.ok(Object.is(pes.precoVendaPct, 0));
  assert.ok(Object.is(oti.custoObraPct, 0));
  assert.ok(Object.is(pes.custoObraPct, 0));
});

test('indicadoresCenario: margem nula sem VGV, exposição em módulo', () => {
  const c = {
    vgvTotal: 0, vgvVendavel: 0, fluxoAcumulado: [-50, 30], tir: null, vpl: -3, exposicaoMaxima: -50,
  } as unknown as FluxoCalc;
  const i = indicadoresCenario(c);
  assert.equal(i.margemPct, null);
  assert.equal(i.resultado, 30);
  assert.equal(i.exposicao, 50);
  const d = indicadoresCenario({ ...c, vgvTotal: 300, vgvVendavel: 300 } as FluxoCalc);
  assert.equal(d.margemPct, 10);
});

test('indicadoresCenario: o VGV exibido é o potencial e a margem divide pelo VGV do incorporador (sem a permuta física)', () => {
  // Decisão do dono: VGV potencial conta o projeto inteiro; as métricas de
  // resultado tiram dele o que sai de permuta física.
  const c = {
    vgvTotal: 400, vgvVendavel: 300, fluxoAcumulado: [-50, 30], tir: null, vpl: -3, exposicaoMaxima: -50,
  } as unknown as FluxoCalc;
  const i = indicadoresCenario(c);
  assert.equal(i.vgv, 400);
  assert.equal(i.margemPct, 10);
});

test('#889 critério 2: o cenário "Base" reproduz o estudo exatamente nos seis indicadores', () => {
  const real = indicadoresCenario(calcularFluxo(CONFIG));
  const [, base] = cenariosPadrao(faixaDoBenchmark([], 'preco'), faixaDoBenchmark([], 'custo_obras'), faixaDaVelocidade([]));
  const comoCenario = indicadoresCenario(calcularFluxo(aplicarCenario(CONFIG, base)));
  assert.deepEqual(comoCenario, real);
  // Controle: o estudo tem número de verdade, e um cenário alterado sai diferente.
  assert.ok(real.vgv > 0 && real.resultado !== 0);
  const [oti] = cenariosPadrao(faixaDoBenchmark([], 'preco'), faixaDoBenchmark([], 'custo_obras'), faixaDaVelocidade([]));
  const otimista = indicadoresCenario(calcularFluxo(aplicarCenario(CONFIG, oti)));
  assert.ok(otimista.vgv > real.vgv);
  assert.ok(otimista.resultado > real.resultado);
});

// Fiação (classe de defeito nº 1 do CLAUDE.md): a tela tem de usar as três
// funções. O caso de render `cenarios-gerar-padrao` cobre o que aparece na tela.
test('#889 fiação: a aba Cenários usa a régua, os padrões e os indicadores do módulo', () => {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const tela = readFileSync(join(raiz, 'frontend/tela-cenarios.ts'), 'utf8');
  assert.match(tela, /faixaDoBenchmark\(bm\?\.dados \|\| \[\], 'preco'\)/);
  assert.match(tela, /faixaDoBenchmark\(bm\?\.dados \|\| \[\], 'custo_obras'\)/);
  assert.match(tela, /cenariosPadrao\(this\.faixaPreco, this\.faixaCusto, this\.faixaVelocidade\)/);
  // #971: a velocidade chega ao motor, à gravação e ao controle.
  assert.match(tela, /this\.faixaVelocidade = faixaDaVelocidade\(bm\?\.dados \|\| \[\]\)/);
  assert.match(tela, /velocidadeVendasPct: this\.velPct \}\)/);
  assert.match(tela, /velocidadeVendasPct: n\(c\.velocidade_vendas_pct\)/);
  assert.match(tela, /velocidade_vendas_pct: this\.velPct,/);
  assert.match(tela, /this\._slider\('Velocidade de vendas', this\.velPct, this\.faixaVelocidade,/);
  assert.match(tela, /indicadoresCenario\(calc\)/);
  // Régua única de `ordem` para as duas gravações, que só cresce (lista velha não repete ordem).
  assert.match(tela, /gravarCenariosPadrao\(rascunho, this\._reservarOrdens\(rascunho\.length\),/);
  assert.match(tela, /ordem: this\._reservarOrdens\(1\),/);
  assert.match(tela, /const inicio = ordemDaTentativa\(this\.cenarios, this\.ordemReservada\);\s*this\.ordemReservada = inicio \+ n;/);
  assert.doesNotMatch(tela, /ordem: this\.cenarios\.length/);
  // As duas gravações se excluem.
  assert.match(tela, /if \(!this\.editavel \|\| this\.salvando \|\| this\.gerando \|\| !this\.estudo\?\.id\) return;/);
  assert.match(tela, /if \(!this\.editavel \|\| this\.gerando \|\| this\.salvando \|\| !rascunho/);
  assert.match(tela, /finally \{[^}]*this\.salvando = false;\s*\}/);
  assert.match(tela, /this\.rascunhoPadrao = r\.pendentes;/);
  // A trava do botão é liberada em toda saída (finally), inclusive se reler a lista lançar.
  assert.match(tela, /finally \{\s*this\.gerando = false;\s*\}/);
  // A régua antiga, local ao componente, não pode voltar como segunda fonte.
  assert.doesNotMatch(tela, /private _faixa\(/);
});

test('proximaOrdem: maior ordem salva mais um, sem empatar depois de uma remoção', () => {
  assert.equal(proximaOrdem([]), 0);
  // Três cenários, o do meio (ordem 1) removido: length daria 2 e empataria com o último.
  assert.equal(proximaOrdem([{ ordem: 0 }, { ordem: 2 }]), 3);
  assert.equal(proximaOrdem([{ ordem: '4' }, { ordem: null }, { ordem: 'x' }]), 5);
});

const TRES = cenariosPadrao({ min: -10, max: 10 }, { min: -5, max: 5 }, { min: -20, max: 20 });

test('gravarCenariosPadrao: grava os três em sequência, com ordem a partir da inicial', async () => {
  const corpos: any[] = [];
  const r = await gravarCenariosPadrao(TRES, 7, async (d) => { corpos.push(d); return { id: corpos.length }; });
  assert.deepEqual(r, { gravados: 3, pendentes: [], erro: null });
  assert.deepEqual(corpos.map((c) => [c.nome, c.ordem]), [['Otimista', 7], ['Base', 8], ['Pessimista', 9]]);
  assert.deepEqual(corpos[2], { nome: 'Pessimista', preco_venda_pct: -10, custo_obra_pct: 5, velocidade_vendas_pct: -20, ordem: 9 });
});

test('gravarCenariosPadrao: erro devolvido pela API para a sequência e deixa só os que faltam', async () => {
  let n = 0;
  const r = await gravarCenariosPadrao(TRES, 0, async () => (++n === 2 ? { erro: true, mensagem: 'falhou' } : {}));
  assert.equal(n, 2);
  assert.equal(r.gravados, 1);
  assert.equal(r.erro, 'falhou');
  assert.deepEqual(r.pendentes.map((c) => c.nome), ['Base', 'Pessimista']);
});

test('gravarCenariosPadrao: exceção lançada também para e preserva os pendentes', async () => {
  let n = 0;
  const r = await gravarCenariosPadrao(TRES, 0, async () => { if (++n === 3) throw new Error('rede'); return {}; });
  assert.equal(r.gravados, 2);
  assert.equal(r.erro, 'rede');
  assert.deepEqual(r.pendentes.map((c) => c.nome), ['Pessimista']);
});

test('ordemDaTentativa: a nova tentativa não reaproveita a ordem gravada quando a lista em memória ficou velha', async () => {
  // Lista em memória com um cenário (ordem 0); a 1ª tentativa grava o Otimista em 1 e falha no Base.
  const lista = [{ ordem: 0 }];
  let n = 0;
  const corpos: any[] = [];
  const r1 = await gravarCenariosPadrao(TRES, ordemDaTentativa(lista, null), async (d) => {
    corpos.push(d); return ++n === 2 ? { erro: true, mensagem: 'x' } : {};
  });
  // A tela reservou 3 posições a partir de 1 (a régua fica em 4); o Otimista entrou em 1.
  const reservada = 1 + TRES.length;
  // A releitura falhou: `lista` continua velha. A 2ª tentativa parte da reservada, não de 1.
  assert.equal(ordemDaTentativa(lista, reservada), 4);
  const r2 = await gravarCenariosPadrao(r1.pendentes, ordemDaTentativa(lista, reservada), async (d) => { corpos.push(d); return {}; });
  assert.equal(r2.erro, null);
  const gravadas = corpos.filter((_, i) => i !== 1).map((c) => c.ordem);
  // Lacuna (2 e 3 reservadas e não usadas) é tolerada; repetição, não.
  assert.deepEqual(gravadas, [1, 4, 5]);
  // Com a lista relida, vale a maior das duas.
  assert.equal(ordemDaTentativa([{ ordem: 0 }, { ordem: 5 }], 2), 6);
});

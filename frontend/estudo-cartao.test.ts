import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  avisoDeFalha, detalhesDoCartao, iconeDoTipo, numerosDoCartao, totalDoFiltro,
  DICA_CALCULANDO, MOTIVO_FALHA, MOTIVO_SEM_CUSTO, MOTIVO_SEM_RECEITA,
} from './estudo-cartao.js';

const limpo = (s: string) => s.replaceAll('\u00a0', ' ').trim();
const resumo = (vgv: number, extra = {}) => ({ vgv, resultado: 1, margemPct: 22.6, roiPct: 29.2, areaLiquidaVenda: 9800, ...extra });

test('números: VGV em R$ mi com o exato no title; Margem e ROI em uma casa', () => {
  const n = numerosDoCartao({ nivel_analise: 'avancado' }, resumo(120_013_450.2), false);
  assert.deepEqual(n.map((x) => [x.rotulo, limpo(x.valor)]), [['VGV', 'R$ 120,0 mi'], ['Margem', '22,6%'], ['ROI', '29,2%']]);
  assert.match(limpo(n[0].title), /^R\$ 120\.013\.450,20\. Receita Bruta/);
});

test('números: calculando, falha, sem receita e sem custo têm textos próprios, e nenhum é zero', () => {
  const dicas = (r: any, falhou = false) => numerosDoCartao({}, r, falhou).map((x) => [x.valor, x.title]);
  assert.deepEqual(dicas('carregando'), Array(3).fill(['…', DICA_CALCULANDO]));
  assert.deepEqual(dicas(null, true), Array(3).fill(['—', MOTIVO_FALHA]));
  assert.deepEqual(dicas(null), Array(3).fill(['—', MOTIVO_SEM_RECEITA]));
  assert.deepEqual(dicas(resumo(1e6, { roiPct: null }))[2], ['—', MOTIVO_SEM_CUSTO]);
});

test('segunda linha: tipo, nível, autor, as duas áreas e a data; o que falta sai "—"', () => {
  const e = { tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado', autor_nome: 'Rafael G.', origem_terreno: 'nucleo', area_terreno_nucleo: 5400, atualizado_em: '2026-12-22T12:00:00Z' };
  assert.deepEqual(detalhesDoCartao(e, resumo(1)).map((d) => limpo(d.texto)),
    ['Incorporação', 'Avançado', 'Rafael G.', 'Terreno real 5.400,00 m²', 'Venda 9.800,00 m²', '22/12/2026']);
  // Estudo antigo, sem nível gravado, é Preliminar.
  assert.deepEqual(detalhesDoCartao({ criado_em: '2026-01-02T12:00:00Z' }, null).map((d) => limpo(d.texto)),
    ['—', 'Preliminar', '—', 'Terreno digitado —', 'Venda —', '02/01/2026']);
  assert.equal(limpo(detalhesDoCartao(e, 'carregando')[4].texto), 'Venda …');
  assert.ok(detalhesDoCartao(e, null).every((d) => d.title));
});

test('terreno: diz se é real ou digitado e usa a área da origem, mesmo com sobra da outra', () => {
  const sobra = { terreno_manual_area: '100', area_terreno_nucleo: 50 };
  const texto = (e: any) => limpo(detalhesDoCartao(e, null)[3].texto);
  assert.equal(texto({ ...sobra, origem_terreno: 'nucleo' }), 'Terreno real 50,00 m²');
  assert.equal(texto({ ...sobra, origem_terreno: 'manual' }), 'Terreno digitado 100,00 m²');
  assert.equal(texto({ origem_terreno: 'nucleo', terreno_manual_area: 100 }), 'Terreno real —');
});

test('ícone: mapa para Loteamento, prédio para o resto', () => {
  assert.match(iconeDoTipo('loteamento'), /fa-map/);
  assert.match(iconeDoTipo('incorporacao'), /fa-building/);
});

test('total: soma o que o filtro mostra, no singular e no plural', () => {
  const t = totalDoFiltro([resumo(86_400_000), resumo(33_600_000)]);
  assert.equal(limpo(t.texto), '2 estudos · R$ 120,0 mi de VGV');
  assert.equal(limpo(t.title), 'R$ 120.000.000,00');
  assert.equal(limpo(totalDoFiltro([resumo(1e6)]).texto), '1 estudo · R$ 1,0 mi de VGV');
  assert.equal(totalDoFiltro([]).texto, '0 estudos');
});

test('total: não publica soma parcial, e diz quantos ficaram de fora', () => {
  assert.equal(totalDoFiltro([resumo(1e6), 'carregando']).texto, '2 estudos · calculando o VGV…');
  assert.equal(limpo(totalDoFiltro([resumo(1e6), null, null]).texto), '3 estudos · R$ 1,0 mi de VGV (2 fora da soma, sem VGV)');
  assert.equal(totalDoFiltro([null]).texto, '1 estudo · sem VGV calculado');
});

test('o aviso de falha concorda com a quantidade', () => {
  assert.match(avisoDeFalha(1, 0), /^Os números de 1 estudo não puderam/);
  assert.match(avisoDeFalha(2, 0), /^Os números de 2 estudos não puderam/);
  assert.equal(avisoDeFalha(0, 0), '');
});

test('só a falha de leitura leva o motivo: a de cálculo se repete com os mesmos dados', () => {
  assert.match(avisoDeFalha(1, 0, 'Sem internet'), /aparecem como “—”\. Sem internet\.$/);
  assert.match(avisoDeFalha(1, 0), /aparecem como “—”\.$/);
  assert.doesNotMatch(avisoDeFalha(0, 1, 'Sem internet'), /internet/);
  assert.doesNotMatch(avisoDeFalha(0, 1), /ecarregue/);
  assert.match(avisoDeFalha(0, 1), /Confira os dados desse estudo\.$/);
  assert.match(avisoDeFalha(0, 2), /Confira os dados desses estudos\.$/);
  assert.match(avisoDeFalha(1, 2, 'Caiu.'), /^Os números de 1 estudo .+Caiu\..+Os números de 2 estudos .+Confira/);
});

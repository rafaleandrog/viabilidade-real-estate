import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  areaDoTerreno, detalhesDoCartao, iconeDoTipo, numerosDoCartao, totalDoFiltro,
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
  const e = { tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado', autor_nome: 'Rafael G.', area_terreno_nucleo: 5400, atualizado_em: '2026-12-22T12:00:00Z' };
  assert.deepEqual(detalhesDoCartao(e, resumo(1)).map((d) => limpo(d.texto)),
    ['Incorporação', 'Avançado', 'Rafael G.', 'Terreno 5.400,00 m²', 'Venda 9.800,00 m²', '22/12/2026']);
  // Estudo antigo, sem nível gravado, é Preliminar.
  assert.deepEqual(detalhesDoCartao({ criado_em: '2026-01-02T12:00:00Z' }, null).map((d) => limpo(d.texto)),
    ['—', 'Preliminar', '—', 'Terreno —', 'Venda —', '02/01/2026']);
  assert.equal(limpo(detalhesDoCartao(e, 'carregando')[4].texto), 'Venda …');
  assert.ok(detalhesDoCartao(e, null).every((d) => d.title));
});

test('área do terreno: a digitada vale antes da do módulo; zero é ausência', () => {
  assert.equal(areaDoTerreno({ terreno_manual_area: '100', area_terreno_nucleo: 50 }), 100);
  assert.equal(areaDoTerreno({ terreno_manual_area: 0, area_terreno_nucleo: 50 }), 50);
  assert.equal(areaDoTerreno({}), null);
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

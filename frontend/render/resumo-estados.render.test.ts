// O Resumo do Avançado em estudo vazio, incompleto, com prejuízo, só leitura, em
// Loteamento e com leitura que falhou; e as pendências em 0, 1 e muitas. Ver o
// topo de `frontend/render/casos/resumo-estados.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

const medido = pular ? null : verificarRender({ caso: 'resumo-estados', larguras: [1360] });
async function estados(): Promise<any> {
  const a = await medido!;
  assert.deepEqual(a.erroConsole, [], 'erro de página' + relato(a));
  return a.extra?.['1360'];
}
const roi = (e: any) => e.kpis.roi?.[0];

test('todo estudo abre na Proforma, sem gravar nada e sem "null" nem "NaN" na tela', { skip: pular ?? false }, async () => {
  for (const [nome, e] of Object.entries<any>(await estados())) {
    assert.equal(e.abaDeEntrada, 'proforma', nome);
    assert.deepEqual(e.escritas, [], `${nome}: abrir o Resumo gravou`);
    assert.equal(e.naoNumero, false, `${nome}: valor inexistente apareceu como texto técnico`);
  }
});

test('estudo sem nada: as duas abas de números dizem o que preencher, e Pendências não diz que está tudo pronto', { skip: pular ?? false }, async () => {
  const { vazio } = await estados();
  assert.match(vazio.porAba.proforma.vazio, /^Defina o cronograma, as receitas e os custos/);
  assert.equal(vazio.porAba.indicadores.vazio, vazio.porAba.proforma.vazio);
  assert.deepEqual([vazio.kpis, vazio.proforma, vazio.leitura], [{}, [], []]);
  assert.match(vazio.porAba.pendencias.avisos[0], /A fazer/);
  assert.doesNotMatch(vazio.porAba.pendencias.avisos[0], /no estudo/);
});

test('sem Cronograma, sem receita e sem custo: o que não tem base sai "—" com o motivo, nunca zero', { skip: pular ?? false }, async () => {
  const e = await estados();
  assert.equal(e.semCronograma.kpis.vgv[0], 'R$ 54.560.000');
  assert.match(e.semCronograma.leitura[1], /Sem evento Obra no cronograma/);
  for (const k of ['vgv', 'preco-m2', 'area']) {
    assert.equal(e.semReceita.kpis[k][0], '—', k);
    assert.match(e.semReceita.kpis[k][2], /ainda não tem receita/, k);
  }
  assert.match(e.semReceita.benchmark[3], /Obras \/ VGV do incorporador · —/);
  assert.deepEqual(e.semCusto.kpis.roi.slice(0, 2), ['—', '']);
  assert.match(e.semCusto.kpis.roi[2], /não tem custo/);
  // Dois motivos diferentes para o mesmo "—".
  assert.equal(e.semCusto.kpis.payback[2], 'O fluxo acumulado nunca fica negativo.');
  assert.equal(e.prejuizo.kpis.payback[2], 'O fluxo acumulado não volta a zero.');
});

test('prejuízo: o sinal aparece inteiro, e a cor não é o único aviso', { skip: pular ?? false }, async () => {
  const { prejuizo } = await estados();
  assert.deepEqual(prejuizo.kpis.vpl.slice(0, 2), ['-R$ 67.812.826', 'erro']);
  assert.deepEqual(prejuizo.kpis.roi.slice(0, 2), ['-60,2%', 'erro']);
  assert.equal(prejuizo.kpis.payback[0], '—');
  assert.deepEqual(prejuizo.proforma.at(-1), ['= Resultado', '(73.290.720)', '(14.776)', '-145,2%']);
});

test('com e sem funding, só leitura e Loteamento: os mesmos números; a linha do funding só com operação', { skip: pular ?? false }, async () => {
  const e = await estados();
  const semFunding = (p: string[][]) => p.filter((l) => !/funding/.test(l[0]));
  for (const nome of ['soLeitura', 'loteamento', 'fundingIlegivel']) {
    assert.deepEqual(e[nome].kpis, e.normal.kpis, nome);
    assert.deepEqual(semFunding(e[nome].proforma), semFunding(e.normal.proforma), nome);
  }
  assert.ok(e.normal.proforma.some((l: string[]) => /^Serviço da dívida do funding.*ver Resultados\)/.test(l[0])));
  assert.ok(!e.fundingIlegivel.proforma.some((l: string[]) => /^Serviço da dívida do funding/.test(l[0])));
});

test('terreno vinculado ao cadastro: as três abas saem como no estudo de mesma área digitada', { skip: pular ?? false }, async () => {
  const { terrenoReal, terrenoDigitado, normal } = await estados();
  for (const parte of ['kpis', 'proforma', 'benchmark', 'leitura', 'porAba', 'pendenciasLinhas', 'abas']) assert.deepEqual(terrenoReal[parte], terrenoDigitado[parte], parte);
  assert.notEqual(roi(terrenoReal), roi(normal), 'a área do terreno não entrou na conta: este teste não prova nada');
  assert.ok(Object.values<any>(terrenoReal.porAba).every((a) => a.visivel), 'aba escolhida não apareceu');
  assert.equal(terrenoReal.pendenciasLinhas.length, 8);
});

test('decimais do banco em texto ("9000000.00") dão os mesmos números', { skip: pular ?? false }, async () => {
  const { decimaisEmTexto, normal } = await estados();
  for (const parte of ['kpis', 'proforma', 'benchmark', 'leitura']) assert.deepEqual(decimaisEmTexto[parte], normal[parte], parte);
});

test('leitura que falha: a essencial tira os números e oferece "Tentar de novo"; a de funding só avisa; a de benchmark diz isso', { skip: pular ?? false }, async () => {
  const e = await estados();
  for (const aba of ['proforma', 'indicadores']) {
    assert.match(e.falhaEssencial.porAba[aba].avisos[0], /ler os custos/, aba);
    assert.equal(e.falhaEssencial.porAba[aba].tentar, true, aba);
    assert.match(e.fundingIlegivel.porAba[aba].avisos[0], /ler as operações de Funding/, aba);
  }
  assert.deepEqual(e.falhaEssencial.kpis, {});
  assert.equal(e.falhaEssencial.depoisDeTentar, '19,4%', '"Tentar de novo" não trouxe os números');
  assert.match(e.benchmarkIlegivel.benchmarkIlegivel, /Não foi possível ler os benchmarks/);
  assert.equal(e.benchmarkIlegivel.benchmark.length, 0, 'leitura falha não é "Sem referência"');
});

test('sem benchmark cadastrado: diz "Sem referência" e não desenha barra', { skip: pular ?? false }, async () => {
  const { normal } = await estados();
  assert.equal(normal.barras, 0);
  assert.equal(normal.benchmark.length, 4);
  for (const t of normal.benchmark) assert.match(t, /Sem referência$/);
});

test('mudança digitada em outra página e não salva não muda o Resumo', { skip: pular ?? false }, async () => {
  const { normal } = await estados();
  assert.equal(normal.comPendente, roi(normal));
});

test('Pendências em 0, 1 e muitas: a quantidade no nome da aba, e zero vira frase', { skip: pular ?? false }, async () => {
  const { quantidades } = (await estados()).normal;
  assert.deepEqual(quantidades, {
    0: { aba: 'Pendências', frase: 'Nenhuma pendência no estudo.', linhas: 8 },
    1: { aba: 'Pendências · 1', frase: null, linhas: 8 },
    12: { aba: 'Pendências · 12', frase: null, linhas: 8 },
  });
});

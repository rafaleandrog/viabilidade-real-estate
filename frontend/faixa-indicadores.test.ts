// A faixa de indicadores do estudo, em Node: o que cada cartão diz. A presença nas
// páginas, o tamanho dos cartões e a rolagem estão em
// `render/faixa-indicadores.render.test.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  kpisFaixaAvancado, kpisFaixaPreliminar, DICA_CALCULANDO, DICA_SEM_PRODUTO, DICA_SEM_RECEITA, DICA_SEM_TIR, MOTIVO_PRODUTOS,
} from './faixa-indicadores.js';
import { minDosKpis } from './fileira-kpis.js';
import { indicadoresAoVivo, type IndicadoresAoVivo } from './indicadores-ao-vivo.js';
import { calcularProforma, type ProformaInput } from './proforma.js';
import { fmtR$Kpi, fmtPct } from './viab-format.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';
import { ESTUDO, PRODUTOS } from './render/casos/dados.js';

const norm = (s: string) => s.replace(/\s/g, ' ');
const IND = indicadoresAoVivo(respostasEstudoAvancado(true) as any);
const proformaDe = (produtos: any[]) => calcularProforma({ ...ESTUDO, aliquota_ret_pct: 4, produtos } as unknown as ProformaInput);
const com = (mudanca: Partial<IndicadoresAoVivo>): IndicadoresAoVivo => ({ ...IND, ...mudanca });

test('Avançado: Resultado final, Margem líquida, TIR e Exposição máxima, nesta ordem, com os números do contexto', () => {
  const k = kpisFaixaAvancado(IND);
  assert.deepEqual(k.map((x) => x.rotulo), ['Resultado final', 'Margem líquida', 'TIR', 'Exposição máxima']);
  assert.deepEqual(k.map((x) => x.valor), [
    fmtR$Kpi(IND.resultado!), fmtPct(IND.margemPct!), `${fmtPct(IND.tir!)} a.a.`, fmtR$Kpi(Math.abs(IND.exposicaoMaxima!)),
  ]);
  assert.ok(k.every((x) => /\d/.test(x.valor) && x.title === undefined), JSON.stringify(k));
});

test('Avançado: a cor do Resultado segue o sinal, e o zero não tem cor', () => {
  const cor = (resultado: number | null) => kpisFaixaAvancado(com({ resultado }))[0].variante;
  assert.deepEqual([cor(10), cor(-10), cor(0), cor(0.3), cor(null)], ['sucesso', 'erro', '', '', '']);
});

test('Avançado: leitura que falhou sai "—" nos quatro, com o motivo no title, nunca zero', () => {
  const dados = { ...respostasEstudoAvancado(true), custos: { erro: 'FALHA', mensagem: 'indisponível' } } as any;
  const ind = indicadoresAoVivo(dados);
  for (const k of kpisFaixaAvancado(ind)) {
    assert.equal(k.valor, '—', k.rotulo);
    assert.equal(k.title, ind.motivos.join(' '), k.rotulo);
    assert.match(k.title!, /custos/i);
  }
});

test('Avançado: estudo novo e vazio não parece erro', () => {
  const vazio = { ...respostasEstudoAvancado(true) } as any;
  for (const c of ['receitas', 'custos', 'cronograma', 'operacoesFunding', 'tipologias']) vazio[c] = { dados: [] };
  const [resultado, margem, tir, exposicao] = kpisFaixaAvancado(indicadoresAoVivo(vazio));
  assert.deepEqual([norm(resultado.valor), norm(exposicao.valor)], ['R$ 0', 'R$ 0']);
  assert.equal(resultado.variante, '', 'resultado zero não é vermelho nem verde');
  assert.deepEqual([margem.valor, margem.title], ['—', DICA_SEM_RECEITA]);
  assert.deepEqual([tir.valor, tir.title], ['—', DICA_SEM_TIR]);
});

test('Avançado: antes da primeira carga, "—" dizendo que está calculando', () => {
  assert.ok(kpisFaixaAvancado(null).every((k) => k.valor === '—' && k.title === DICA_CALCULANDO));
});

test('Preliminar: só Resultado e Margem, os da Proforma', () => {
  const p = proformaDe(PRODUTOS);
  const k = kpisFaixaPreliminar(p);
  assert.deepEqual(k.map((x) => x.rotulo), ['Resultado', 'Margem']);
  assert.deepEqual(k.map((x) => x.valor), [fmtR$Kpi(p.resultado), fmtPct(p.margemLiquidaPct!)]);
});

test('Preliminar: sem produto, lendo e leitura que falhou são três motivos diferentes', () => {
  const titulos = (k: { valor: string; title?: string }[]) => { assert.ok(k.every((x) => x.valor === '—')); return k.map((x) => x.title); };
  const semProduto = proformaDe([]);
  assert.deepEqual(titulos(kpisFaixaPreliminar(semProduto)), [DICA_SEM_PRODUTO, DICA_SEM_PRODUTO]);
  assert.deepEqual(titulos(kpisFaixaPreliminar(null)), [DICA_CALCULANDO, DICA_CALCULANDO]);
  assert.deepEqual(titulos(kpisFaixaPreliminar(semProduto, MOTIVO_PRODUTOS)), [MOTIVO_PRODUTOS, MOTIVO_PRODUTOS]);
});

test('fileira de KPIs: todos numa linha quando cabem, dois por linha quando não', () => {
  // O CSS avaliado numa largura: `min` da célula e quantas o `auto-fill` põe, com o vão de 12px do primitivo.
  const colunas = (n: number, largura: number) => {
    const expr = minDosKpis(n).replaceAll('100%', String(largura)).replaceAll('px', '')
      .replace('clamp(', 'clamp(').replace(/^calc/, '');
    const clamp = (a: number, b: number, c: number) => Math.max(a, Math.min(b, c));
    const min = new Function('clamp', `return ${expr}`)(clamp) as number;
    return Math.min(n, Math.floor((largura + 12) / (min + 12)));
  };
  assert.deepEqual([1300, 760, 720].map((l) => colunas(4, l)), [4, 4, 4]);
  assert.deepEqual([700, 360, 328].map((l) => colunas(4, l)), [2, 2, 2]);
  assert.deepEqual([1300, 700, 328].map((l) => colunas(2, l)), [2, 2, 2]);
  assert.deepEqual([1300, 328].map((l) => colunas(3, l)), [3, 2]);
  // Seis (o Resumo): numa linha só com espaço para nove dígitos; senão três, e dois no celular.
  assert.deepEqual([1500, 1300, 836, 700, 680, 328].map((l) => colunas(6, l)), [6, 3, 3, 3, 2, 2]);
});

test('o painel "Resultado ao vivo" e os botões de passo do rodapé não voltaram a tela nenhuma', () => {
  const raiz = new URL('..', import.meta.url);
  const arquivos = execFileSync('git', ['ls-files', 'frontend', 'docs'], { cwd: raiz, encoding: 'utf8' })
    .split('\n').filter((f) => /\.(ts|md)$/.test(f) && !/\.test\.ts$|^frontend\/render\//.test(f));
  assert.ok(arquivos.length > 100, 'a busca não alcança os arquivos');
  const achados = arquivos.filter((f) => /Resultado ao vivo|Ver resultados|Seguir para/.test(readFileSync(new URL(f, raiz), 'utf8')));
  assert.deepEqual(achados, []);
});

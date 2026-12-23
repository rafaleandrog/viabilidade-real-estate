// #1160 — o nome do estudo é só o que a pessoa escreveu, em toda superfície.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { nomeDoEstudo, nomeArquivoDoEstudo } from './estudo-status.js';
import { calcularProforma, type ProformaInput } from './proforma.js';
import { csvProforma, csvFluxo, htmlProforma, htmlFluxo, exportarExcel, exportarFluxoCSV } from './exportar.js';
import { calcularFluxo } from './fluxo-caixa-motor.js';
import { dossiePreliminar } from './dossie-montar.js';
import { linhasEstudosFiltradas } from './tela-dashboard.js';

/** Um estudo anterior à regra: a coluna `nome_exibicao` guarda o rótulo montado. */
const ANTIGO = {
  id: 7, nome: 'Residencial X', nome_exibicao: 'INC - Residencial X - DF - 002',
  id_legivel: 'inc_residencialx_df_002', sequencia: 2, uf: 'DF',
  tipo_empreendimento: 'incorporacao', status: 'rascunho', nivel_analise: 'preliminar',
};
const MONTADO = /INC - |DF - 002|inc_residencialx/;

const ENTRADA: ProformaInput = {
  tipo_empreendimento: 'incorporacao', area_pvt_r_fechada: 600, preco_venda_m2_residencial: 10_000,
  produtos: [{ area_media_m2: 100, preco_venda_m2: 10_000, unidades: 30 }],
};
const PROFORMA = calcularProforma(ENTRADA);
const FLUXO = calcularFluxo({
  dataInicio: 'jan/2027', taxaDescontoAa: 12, areaTerreno: 0,
  cronograma: [{ evento: 'obra', inicio_mes: 0, duracao_meses: 3 }],
  linhasReceita: [], linhasCusto: [], jurosTabelaAaEstudo: 0,
});

test('nomeDoEstudo: só o nome; vazio ou nulo vira "Estudo sem nome", nunca a sigla', () => {
  assert.equal(nomeDoEstudo(ANTIGO), 'Residencial X');
  for (const nome of ['', '   ', null, undefined]) {
    assert.equal(nomeDoEstudo({ ...ANTIGO, nome }), 'Estudo sem nome');
  }
  assert.equal(nomeDoEstudo(null), 'Estudo sem nome');
});

test('o texto que a pessoa escreveu não é recortado, mesmo parecendo o rótulo antigo', () => {
  assert.equal(nomeDoEstudo({ nome: 'INC - [teste] PU 2 - DF - 001' }), 'INC - [teste] PU 2 - DF - 001');
});

test('nome de arquivo: o nome, sem os caracteres que o sistema de arquivo não aceita', () => {
  assert.equal(nomeArquivoDoEstudo(ANTIGO), 'Residencial X');
  assert.equal(nomeArquivoDoEstudo({ nome: ' ..a/b\\c:d*e?f"g<h>i|j\n k ' }), 'a b c d e f g h i j k');
  assert.equal(nomeArquivoDoEstudo({ nome: '///' }), 'estudo');
  assert.equal(nomeArquivoDoEstudo({ nome: '😀'.repeat(150) }), '😀'.repeat(120));
});

test('Proforma: CSV e PDF mostram só o nome', () => {
  assert.equal(csvProforma(ANTIGO, PROFORMA, false).split('\n')[0], 'Estudo;Residencial X');
  const html = htmlProforma(ANTIGO, PROFORMA, false);
  assert.match(html, /<title>Residencial X<\/title>/);
  assert.match(html, /<h1>Residencial X<\/h1>/);
  assert.doesNotMatch(html, MONTADO);
});

test('Fluxo de Caixa: CSV e PDF mostram só o nome', () => {
  assert.equal(csvFluxo(ANTIGO, FLUXO, 'jan/2027').split('\n')[0], 'Estudo;Residencial X');
  const html = htmlFluxo(ANTIGO, FLUXO, 'jan/2027', 'relativo' as any);
  assert.match(html, /<title>Residencial X — Fluxo de Caixa<\/title>/);
  assert.match(html, /<h1>Residencial X<\/h1>/);
  assert.doesNotMatch(html, MONTADO);
});

test('arquivos exportados levam o nome do estudo', () => {
  const baixados: string[] = [];
  const g = globalThis as any;
  const antes = { document: g.document, criar: URL.createObjectURL, soltar: URL.revokeObjectURL, timer: g.setTimeout };
  g.document = {
    createElement: () => { const a: any = { click: () => baixados.push(a.download), remove: () => {} }; return a; },
    body: { appendChild: () => {} },
  };
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  g.setTimeout = () => 0;
  try {
    exportarExcel(ANTIGO, PROFORMA, false);
    exportarFluxoCSV(ANTIGO, FLUXO, 'jan/2027');
  } finally {
    g.document = antes.document;
    URL.createObjectURL = antes.criar;
    URL.revokeObjectURL = antes.soltar;
    g.setTimeout = antes.timer;
  }
  assert.deepEqual(baixados, ['Residencial X_proforma.csv', 'Residencial X_fluxo-caixa.csv']);
});

test('dossiê: o nome do documento é só o nome', () => {
  const d = dossiePreliminar({ estudo: ANTIGO, entrada: ENTRADA, benchmarks: [], apelo: null } as any);
  assert.equal(d.nome, 'Residencial X');
});

test('Painel: a busca acha pelo nome, e não pelo rótulo antigo', () => {
  assert.equal(linhasEstudosFiltradas([ANTIGO], { busca: 'residencial' }, false).length, 1);
  assert.equal(linhasEstudosFiltradas([ANTIGO], { busca: 'DF - 002' }, false).length, 0);
});

// O que as telas desenham (lista do Painel, detalhe do terreno, avisos, cabeçalho)
// não é função pura: a rede delas é o inventário abaixo, mais o render do cabeçalho.
test('nenhuma tela ou exportação lê `nome_exibicao`, e nenhuma nomeia o estudo pelo identificador', () => {
  const raiz = new URL('..', import.meta.url);
  const fontes = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'frontend', 'backend'], { cwd: raiz, encoding: 'utf8' })
    .split('\n').filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.startsWith('frontend/render/'));
  const semComentario = (f: string) => readFileSync(new URL(f, raiz), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const usos: Record<string, number> = {};
  for (const f of fontes) {
    const n = semComentario(f).match(/nome_exibicao/g)?.length ?? 0;
    if (n) usos[f] = n;
  }
  // Só escrita no servidor, a remoção na leitura e a lista de campos que a tela não edita.
  assert.deepEqual(usos, {
    'backend/identificacao.ts': 2,
    'backend/rotas/estudos.ts': 5,
    'frontend/premissas-rascunho.ts': 1,
  });
  for (const f of ['frontend/exportar.ts', 'frontend/dossie-montar.ts', 'frontend/tela-estudo.ts']) {
    assert.doesNotMatch(semComentario(f), /id_legivel/, f);
  }
});

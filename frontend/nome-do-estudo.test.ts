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

// `viabilidade-api.ts` captura o global na carga: ele existe antes de importar o Painel.
const AVISOS: string[] = [];
(globalThis as any).urbiVerso = { api: async () => ({}), notificar: (m: string) => { AVISOS.push(m); } };
const { cartaoEstudo } = await import('./estudo-cartao.js');
const { linhasEstudosFiltradas, ViabTelaDashboard } = await import('./tela-dashboard.js');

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
  assert.equal(nomeArquivoDoEstudo({ nome: 'Lote\u202evsc.exe\u007f\u0085\u2066 1' }), 'Lote vsc.exe 1');
  assert.equal(nomeArquivoDoEstudo({ nome: '   ' }), 'Estudo sem nome');
  assert.equal(nomeArquivoDoEstudo({ nome: 'x'.repeat(200) }), 'x'.repeat(200));
});

test('nome de arquivo longo cabe em 255 bytes com o sufixo, sem partir emoji', () => {
  for (const [nome, esperado] of [['😀'.repeat(100), '😀'.repeat(50)], ['ã'.repeat(200), 'ã'.repeat(100)]]) {
    assert.equal(nomeArquivoDoEstudo({ nome }), esperado);
    assert.ok(Buffer.byteLength(nomeArquivoDoEstudo({ nome }) + '_fluxo-caixa.csv') <= 255);
  }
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

/** O texto que um template do lit carrega: os trechos fixos e os valores, em ordem. */
function textoDe(v: any): string {
  if (Array.isArray(v)) return v.map(textoDe).join('');
  if (v?.strings) return v.strings.map((s: string, i: number) => s + textoDe(v.values[i])).join('');
  return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
}

/** O valor passado a uma propriedade do primeiro elemento que a usa (`.itens=${…}`). */
function valorDe(t: any, prop: string): any {
  if (!t?.strings) return undefined;
  for (const [i, v] of t.values.entries()) {
    if (t.strings[i].endsWith(`${prop}=`)) return v;
    const dentro = valorDe(v, prop);
    if (dentro !== undefined) return dentro;
  }
  return undefined;
}

test('Painel: lista, estudos do terreno e confirmação de remover mostram só o nome', () => {
  const tela = new ViabTelaDashboard() as any;
  const semNome = { ...ANTIGO, id: 8, nome: null };
  const cartao = (l: any) => textoDe(cartaoEstudo(l, null, false, { abrir() {}, menu() {} }, false));
  const remover = (l: any) => { tela.removerAlvo = l; return textoDe(tela._renderConfirmRemover()); };
  const terreno = (l: any) => {
    tela.estudosTerreno = [{ ...l, imoveis: [{ imovel_nucleo_id: 3, tipo_imovel: 'gleba' }] }];
    return textoDe(valorDe(tela._renderEstudosDoTerreno({ id: 3, _tipo: 'gleba' }), '.render_item')(l));
  };
  for (const superficie of [cartao, remover, terreno]) {
    assert.match(superficie(ANTIGO), /Residencial X/);
    assert.doesNotMatch(superficie(ANTIGO), MONTADO);
    assert.match(superficie(semNome), /Estudo sem nome/);
  }
});

test('Painel: o aviso de mudança de status cita só o nome', async () => {
  AVISOS.length = 0;
  await (new ViabTelaDashboard() as any)._mudarStatus(ANTIGO, 'em_analise');
  assert.deepEqual(AVISOS, ['Status de "Residencial X" agora é Em análise.']);
});

// Rede contra uma superfície nova que volte a ler a coluna antiga.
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

// #1200 — o terreno de um estudo: a área pela origem, os coeficientes que vêm do cadastro dos lotes, o que
// o vínculo pode preencher sozinho e a diferença que vira aviso.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import {
  areaDoTerreno, cidadesDoTerreno, coeficientesAPreencher, coeficientesDoTerreno, diferencasDoTerreno, enderecoDoLote,
  imovelDoTerreno, terrenoReal, textoDasFaltas, type CoeficientesDoTerreno,
} from './terreno-estudo.js';
import { calcularProforma } from './proforma.js';

const CARIMBO = { numero_lote: '10', quadra: '5', conjunto: 'A', rua: 'Rua 1', parcelamento_id: 1 };
/** Um vínculo lido; `c` = coeficientes do cadastro (`null` = sem cadastro, `undefined` = não deu para ler). */
function lote(id: number, area: unknown, c: any, extra: Record<string, any> = {}) {
  const imovel = { id, tipo: 'lote', id_legivel: `Lote ${id}`, area, ...CARIMBO, ...extra };
  return imovelDoTerreno({ id: id * 10, imovel_nucleo_id: id, tipo_imovel: 'lote' }, imovel, c && { ...CARIMBO, area_lote: area, ...c });
}
const gleba = (id: number, area: unknown, c: any = null) =>
  imovelDoTerreno({ id, imovel_nucleo_id: id, tipo_imovel: 'gleba' }, { id, tipo: 'gleba', id_legivel: `Gleba ${id}`, area }, c);
const coef = (min: unknown, max: unknown) => ({ coef_minimo: min, coef_maximo: max });
const SEM: CoeficientesDoTerreno = { minimo: null, maximo: null, faltas: [] };

test('área: só a origem decide, com sobra da outra nos dois sentidos, e decimal em texto', () => {
  const sobra = { terreno_manual_area: '100.00', area_terreno_nucleo: '5400.50' };
  assert.equal(areaDoTerreno({ ...sobra, origem_terreno: 'nucleo' }), 5400.5);
  assert.equal(areaDoTerreno({ ...sobra, origem_terreno: 'manual' }), 100);
  assert.equal(areaDoTerreno(sobra), 100, 'sem origem gravada, é digitado');
  assert.equal(areaDoTerreno({ origem_terreno: 'nucleo', terreno_manual_area: 100 }), 0);
  assert.equal(areaDoTerreno({ origem_terreno: 'manual', area_terreno_nucleo: 100 }), 0);
  assert.equal(areaDoTerreno(null), 0);
  assert.equal(areaDoTerreno({ terreno_manual_area: -5 }), 0);
  assert.equal(terrenoReal({ origem_terreno: 'nucleo' }), true);
  assert.equal(terrenoReal({}), false);
});

test('área: a proforma muda com a origem, e não com a sobra da outra', () => {
  const base = { tipo_empreendimento: 'incorporacao', custo_terreno_m2: 1000, custo_terreno_modo: 'valor_m2', terreno_manual_area: 100, area_terreno_nucleo: 300 } as any;
  const real = calcularProforma({ ...base, origem_terreno: 'nucleo' });
  assert.deepEqual(real, calcularProforma({ ...base, origem_terreno: 'nucleo', terreno_manual_area: 999 }));
  const digitado = calcularProforma({ ...base, origem_terreno: 'manual' });
  assert.deepEqual(digitado, calcularProforma({ ...base, origem_terreno: 'manual', area_terreno_nucleo: null }));
  assert.notDeepEqual(real, digitado);
});

// ── Coeficientes ────────────────────────────────────────────────────────────

test('coeficientes: um lote leva os dele; vários, a média ponderada pela área', () => {
  assert.deepEqual(coeficientesDoTerreno([lote(1, '500.00', coef('1.00', '3.50'))]), { minimo: 1, maximo: 3.5, faltas: [] });
  assert.deepEqual(coeficientesDoTerreno([lote(1, 300, coef('1.00', '2.00')), lote(2, 100, coef('2.00', '4.00'))]),
    { minimo: 1.25, maximo: 2.5, faltas: [] });
});

test('coeficientes: gleba não tem, mesmo com registro importado; junto de lote, só o lote conta', () => {
  assert.deepEqual(coeficientesDoTerreno([gleba(9, 1000, coef(1, 2))]), SEM);
  assert.deepEqual(coeficientesDoTerreno([gleba(9, 1000, coef(9, 9)), lote(1, 500, coef(1, 3.5))]), { minimo: 1, maximo: 3.5, faltas: [] });
  assert.deepEqual(coeficientesDoTerreno([]), SEM);
});

test('coeficientes: falta de um lote impede o coeficiente que falta, e só ele, dizendo por quê', () => {
  assert.deepEqual(coeficientesDoTerreno([lote(1, 300, coef(1, 2)), lote(2, 100, coef(null, 4))]),
    { minimo: null, maximo: 2.5, faltas: ['Lote 2 está sem coeficiente mínimo'] });
  assert.deepEqual(coeficientesDoTerreno([lote(1, 300, coef(1, 2)), lote(2, 100, null)]),
    { minimo: null, maximo: null, faltas: ['Lote 2 está sem coeficiente mínimo e máximo'] });
  assert.deepEqual(coeficientesDoTerreno([lote(1, 300, coef(0, 2))]).minimo, null, 'zero não é coeficiente');
});

test('coeficientes: sem área, a conferir, removido, não lido ou cadastro ilegível não levam nenhum', () => {
  const bom = lote(1, 300, coef(1, 2));
  const casos: [any, RegExp][] = [
    [lote(2, null, coef(1, 2)), /Lote 2 está sem área/],
    [lote(2, 100, coef(1, 2), { quadra: '99' }), /Lote 2 está a conferir/],
    [imovelDoTerreno({ imovel_nucleo_id: 2, tipo_imovel: 'lote' }, null, coef(1, 2), true), /#2 foi removido/],
    [lote(2, 100, coef(1, 2), { removido_em: '2026-01-01' }), /Lote 2 foi removido/],
    [imovelDoTerreno({ imovel_nucleo_id: 2, tipo_imovel: 'lote' }, null, coef(1, 2)), /#2 não pôde ser lido/],
    [lote(2, 100, undefined), /não foi possível ler o cadastro/],
  ];
  for (const [ruim, motivo] of casos) {
    const c = coeficientesDoTerreno([bom, ruim]);
    assert.deepEqual([c.minimo, c.maximo], [null, null], String(motivo));
    assert.match(c.faltas.join('; '), motivo);
  }
});

test('coeficientes: área que mudou no módulo não invalida o cadastro, só o lote trocado', () => {
  const l = imovelDoTerreno({ imovel_nucleo_id: 1 }, { id: 1, tipo: 'lote', area: 600, ...CARIMBO }, { ...CARIMBO, area_lote: '500.00', ...coef(1, 2) });
  assert.equal(l.aConferir, false);
  assert.equal(coeficientesDoTerreno([l]).maximo, 2);
});

test('texto das faltas: no máximo três, e quantas sobraram', () => {
  assert.equal(textoDasFaltas(['a', 'b']), 'a; b');
  assert.equal(textoDasFaltas(['a', 'b', 'c', 'd', 'e']), 'a; b; c e mais 2');
});

// ── Preenchimento ao vincular ───────────────────────────────────────────────

const novo: CoeficientesDoTerreno = { minimo: 1, maximo: 3.5, faltas: [] };
const cols = (min: unknown, max: unknown) => ({ coef_aproveitamento_basico: min, coef_aproveitamento_maximo: max });

test('preencher: campo vazio e o máximo com que o estudo nasce recebem o do terreno', () => {
  assert.deepEqual(coeficientesAPreencher(cols(null, '3.00'), novo, SEM), cols(1, 3.5));
  assert.deepEqual(coeficientesAPreencher(cols('0.00', null), novo, SEM), cols(1, 3.5));
});

test('preencher: o que a pessoa escreveu não é tocado, gravado ou por salvar', () => {
  assert.deepEqual(coeficientesAPreencher(cols('2.00', '4.00'), novo, SEM), {});
  assert.deepEqual(coeficientesAPreencher(cols('2.00', '3.00'), novo, SEM), {}, 'com o mínimo escrito, o 3 já não é o de nascença');
  assert.deepEqual(coeficientesAPreencher(cols(null, '3.00'), novo, SEM, { coef_aproveitamento_basico: 2 }),
    { coef_aproveitamento_maximo: 3.5 });
});

test('preencher: o que era do próprio terreno acompanha o terreno; o que não era fica', () => {
  const antes: CoeficientesDoTerreno = { minimo: 2, maximo: 4, faltas: [] };
  assert.deepEqual(coeficientesAPreencher(cols('2.00', '4.00'), novo, antes), cols(1, 3.5));
  assert.deepEqual(coeficientesAPreencher(cols('2.00', '5.00'), novo, antes), { coef_aproveitamento_basico: 1 });
  assert.deepEqual(coeficientesAPreencher(cols('1.00', '3.50'), novo, antes), {}, 'igual não regrava');
  assert.deepEqual(coeficientesAPreencher(cols('2.00', '4.00'), SEM, antes), {}, 'terreno sem coeficiente não apaga');
});

// ── Terreno que mudou depois ────────────────────────────────────────────────

const inc = { tipo_empreendimento: 'incorporacao', area_terreno_nucleo: '500.00', ...cols('1.00', '3.50') };

test('diferença: nenhuma quando igual, em texto; área e coeficientes quando o terreno muda', () => {
  assert.deepEqual(diferencasDoTerreno(inc, [lote(1, '500.00', coef('1.00', '3.50'))]), []);
  assert.deepEqual(diferencasDoTerreno(inc, [lote(1, 600, coef(1, 4))]), [
    { campo: 'area_terreno_nucleo', rotulo: 'Área do terreno', noEstudo: 500, noTerreno: 600 },
    { campo: 'coef_aproveitamento_maximo', rotulo: 'Coeficiente máximo', noEstudo: 3.5, noTerreno: 4 },
  ]);
});

test('diferença: Loteamento compara só a área; leitura incompleta não compara; coeficiente que o terreno não tem não acusa', () => {
  assert.deepEqual(diferencasDoTerreno({ ...inc, tipo_empreendimento: 'loteamento' }, [gleba(1, 500)]), []);
  assert.equal(diferencasDoTerreno({ ...inc, tipo_empreendimento: 'loteamento' }, [gleba(1, 700)]).length, 1);
  const falhou = imovelDoTerreno({ imovel_nucleo_id: 2 }, null, null);
  assert.deepEqual(diferencasDoTerreno(inc, [lote(1, 600, coef(1, 4)), falhou]), []);
  assert.deepEqual(diferencasDoTerreno(inc, [lote(1, 500, null)]), []);
  assert.equal(diferencasDoTerreno(inc, [])[0].noTerreno, 0, 'desvinculou tudo e a área não gravou');
});

// ── Localização ─────────────────────────────────────────────────────────────

test('endereço e cidades: só o que existe, sem repetir; cadastro ilegível não vira "sem cidade"', () => {
  assert.equal(enderecoDoLote(CARIMBO as any), 'Rua 1, nº 10, quadra 5, conjunto A');
  assert.equal(enderecoDoLote({ quadra: '5' } as any), 'quadra 5');
  const df = { cidade: 'Cidade A', uf: 'DF' };
  assert.deepEqual(cidadesDoTerreno([lote(1, 1, df), lote(2, 1, df), lote(3, 1, { uf: 'GO' }), lote(4, 1, null)]), ['Cidade A/DF', 'GO']);
  assert.equal(cidadesDoTerreno([lote(1, 1, df), lote(2, 1, undefined)]), null);
});

// ── Uma função só ───────────────────────────────────────────────────────────

const DIGITADA = 'terreno_manual_area';
const REAL = 'area_terreno_nucleo';
// Um campo e o outro na mesma escolha: `a || b`, `a ?? b`, `origem ? a : b`, em qualquer ordem e com quebra de linha.
const EXPRESSAO = new RegExp(`(${DIGITADA})[^;{}]{0,80}?(\\|\\||\\?\\?|:)[^;{}]{0,80}?${REAL}|(${REAL})[^;{}]{0,80}?(\\|\\||\\?\\?|:)[^;{}]{0,80}?${DIGITADA}`);

/** Arquivos em que os dois campos aparecem perto sem ser a conta: a função, dados de teste, declaração e migração. */
const PODE = new Set([
  'frontend/terreno-estudo.ts',
  'migracoes/021_preliminar_produtos.js',
]);
const ehTeste = (f: string) => /\.test\.ts$/.test(f) || f.startsWith('frontend/render/') || f.startsWith('scripts/celular/');

test('a regra da área mora só em terreno-estudo.ts, em todo arquivo versionado', () => {
  const arquivos = execFileSync('git', ['ls-files', '*.ts', '*.js', '*.mjs', '*.html'], { encoding: 'utf8' })
    .split('\n').filter((f) => f && !f.startsWith('historico/') && existsSync(f));
  assert.ok(arquivos.length > 200, `só ${arquivos.length} arquivos: a busca não rodou na raiz`);
  const culpados = arquivos.filter((f) => !PODE.has(f) && !ehTeste(f)
    && EXPRESSAO.test(readFileSync(f, 'utf8').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ')));
  assert.deepEqual(culpados, [], 'use areaDoTerreno (terreno-estudo.ts)');
});

test('a busca reconhece as formas que a regra já teve', () => {
  for (const s of [
    `Number(e.${DIGITADA}) || Number(e.${REAL}) || 0`,
    `e.${REAL} ?? e.${DIGITADA}`,
    `e.origem_terreno === 'nucleo' ? areaM2(e.${REAL}) : areaM2(e.${DIGITADA})`,
  ]) assert.match(s, EXPRESSAO, s);
});

/** Código do app, sem teste, sem comentário e sem o CSS: arquivo → texto. */
const codigo = () => execFileSync('git', ['ls-files', 'frontend/*.ts', 'backend/*.ts', 'scripts/*.ts'], { encoding: 'utf8' })
  .split('\n').filter((f) => f && !ehTeste(f) && existsSync(f))
  .map((f) => [f, readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')] as const);

test('a coluna de área de um estudo só é lida em terreno-estudo.ts', () => {
  const leitura = new RegExp(`\\.(${REAL}|${DIGITADA})\\b`);
  assert.deepEqual(codigo().filter(([f, t]) => f !== 'frontend/terreno-estudo.ts' && leitura.test(t)).map(([f]) => f), [], 'use areaDoTerreno');
});

test('cada tela e cada conta chama a função única: chamada a menos ou a mais reprova', () => {
  const chamadas = Object.fromEntries(codigo().map(([f, t]) => [f, t.match(/(?<!function )\bareaDoTerreno\(/g)?.length ?? 0]).filter(([, n]) => n));
  assert.deepEqual(chamadas, {
    'backend/rotas/derivar-avancado.ts': 1, 'frontend/dossie-montar.ts': 1, 'frontend/estudo-cartao.ts': 1, 'frontend/indicadores-ao-vivo.ts': 1,
    'frontend/informacoes-dados.ts': 1, 'frontend/premissas-validacao.ts': 1, 'frontend/proforma.ts': 2, 'frontend/tela-analise-mercado.ts': 1,
    'frontend/tela-cenarios.ts': 1, 'frontend/tela-dashboard.ts': 1, 'frontend/tela-fluxo-custos.ts': 1, 'frontend/tela-fluxo-ver.ts': 1,
    'frontend/tela-funding.ts': 1, 'frontend/tela-premissas.ts': 1, 'frontend/tela-resumo.ts': 1, 'frontend/tela-terreno-nucleo.ts': 2,
    'scripts/conferir-estudo.ts': 1,
  });
});

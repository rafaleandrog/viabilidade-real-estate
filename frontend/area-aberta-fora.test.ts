// #984 (decisão do dono): a área aberta da tipologia saiu da tela e do cálculo.
// A coluna `avancado_tipologias.area_privativa_aberta_m2` e o valor gravado ficam
// no banco. O que este arquivo trava:
//   1. estudo com o valor guardado dá o MESMO resultado que com zero e sem a chave;
//   2. nenhum código de produção volta a ler a coluna (inventário por contagem exata);
//   3. a tela de Tipologias e os guias não a citam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calcularFluxo, linhasReceitaComPermutaReservada, type FluxoConfig } from './fluxo-caixa-motor.js';
import {
  areaPrivativaTotalLinhas, areaVendavelTotalLinhas, vgvPermutaFisicaTipologia, vgvTipologia,
} from './fluxo-shared.js';
import { precoMedioM2Projeto } from './analise-mercado.js';
import { proformaAvancado } from './proforma-avancado.js';
import { permutaPorGrupo } from './receitas-permuta.js';
import { vgvAlocacoes, vgvCatalogo } from '../scripts/conferir-vgv.js';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));

// ── 1. O resultado ──────────────────────────────────────────────────────────

/** `abertas`: a área aberta guardada em cada tipologia; `undefined` = a chave nem existe. */
const linhas = (abertas: (number | string | undefined)[]) => [{
  id: 1, nome: '1º Grupo', absorcao: { modo: 'linear' },
  fluxo_pagamento: {
    entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
    parcelas: [{ pct: 80, parcelas: 7, periodicidade: 'mensal' }],
  },
  tipologias: [
    { id: 11, tipologia_id: 1, quantidade: 30, area_privativa_m2: 72.35, preco_m2: 9_850.5 },
    { id: 12, tipologia_id: 2, quantidade: 8, area_privativa_m2: 41.2, preco_m2: 14_300 },
  ].map((t, i) => (abertas[i] === undefined ? t : { ...t, area_privativa_aberta_m2: abertas[i] })),
}];

const CUSTOS = [
  { id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física', orcamento_unidade: 'rs', orcamento_valor: 0,
    permuta_tipologia_id: 1, permuta_quantidade: 4, cronograma_evento: 'customizado', inicio_mes: 0, duracao_meses: 1 },
  { id: 2, grupo: 'obra', categoria: 'Construção', orcamento_unidade: 'rs_m2_priv', orcamento_valor: 4_700,
    cronograma_evento: 'obra', inicio_mes: 0, duracao_meses: 1 },
  { id: 3, grupo: 'diretos', categoria: 'Corretagem de vendas', orcamento_unidade: 'pct_vgv', orcamento_valor: 4,
    cronograma_evento: 'customizado', inicio_mes: 0, duracao_meses: 1 },
  { id: 4, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta financeira', orcamento_unidade: 'pct_vgv', orcamento_valor: 7,
    distribuicao_modo: 'sales_revenue', cronograma_evento: 'customizado', inicio_mes: 0, duracao_meses: 1 },
];

const config = (abertas: (number | string | undefined)[]) => ({
  dataInicio: 'jan/2027', taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, areaTerreno: 1_000,
  cronograma: [
    { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
    { evento: 'lancamento', inicio_mes: 6, duracao_meses: 1 },
    { evento: 'obra', inicio_mes: 8, duracao_meses: 24 },
    { evento: 'pos_obra', inicio_mes: 32, duracao_meses: 12 },
  ],
  linhasReceita: linhas(abertas), linhasCusto: CUSTOS,
}) as unknown as FluxoConfig;

// Valores como a API os devolve: número e a string que o `pg` entrega de um decimal.
const PREENCHIDAS: (number | string)[][] = [[11.8, 6.25], ['11.80', '6.25'], [2_000, 0.01]];

test('#984: fluxo completo (VGV, custos, permuta, séries) idêntico com a área aberta preenchida, zerada ou ausente', () => {
  const zerada = calcularFluxo(config([0, 0]));
  // Controle contra teste vazio: há VGV, permuta física e financeira e custo em R$/m² privativo.
  assert.equal(zerada.vgvTotal, Math.round((30 * 72.35 * 9_850.5 + 8 * 41.2 * 14_300) * 100) / 100);
  assert.ok(zerada.vgvPermutaFisica > 0, 'a fixture perdeu a permuta física');
  assert.ok(zerada.permutaFinanceiraTotal > 0, 'a fixture perdeu a permuta financeira');
  assert.equal(zerada.linhasCusto.find((c) => c.id === 2)?.total,
    Math.round(4_700 * (30 * 72.35 + 8 * 41.2) * 100) / 100, 'o custo em R$/m² privativo usa só a área privativa');

  assert.deepEqual(calcularFluxo(config([undefined, undefined])), zerada);
  for (const abertas of PREENCHIDAS) {
    assert.deepEqual(calcularFluxo(config(abertas)), zerada, `mudou com a área aberta ${JSON.stringify(abertas)}`);
  }
});

test('#984: R$/m², áreas, Proforma, permuta por Grupo e a conferência do script também não mudam', () => {
  const leituras = (abertas: (number | string | undefined)[]) => {
    const l = linhas(abertas);
    const area = areaPrivativaTotalLinhas(l);
    const catalogo = l[0].tipologias.map((t) => ({ ...t, id: t.tipologia_id }));
    const fases = [{ id: 1, nome: '1º Grupo', ordem: 0,
      alocacoes: l[0].tipologias.map((t) => ({ id: t.id, tipologia_id: t.tipologia_id, unidades: t.quantidade, preco_m2: t.preco_m2 })) }];
    return {
      area,
      vendavel: areaVendavelTotalLinhas(linhasReceitaComPermutaReservada(l, CUSTOS)),
      precoM2: precoMedioM2Projeto(l),
      vgvUnidades: l[0].tipologias.map((t) => [vgvTipologia(t), vgvPermutaFisicaTipologia(t, 4)]),
      proforma: proformaAvancado(calcularFluxo(config(abertas)), area),
      permuta: [...permutaPorGrupo(fases, catalogo, CUSTOS)],
      conferencia: [vgvAlocacoes(l), vgvCatalogo(catalogo, l)],
    };
  };
  const zerada = leituras([0, 0]);
  assert.equal(zerada.area, 30 * 72.35 + 8 * 41.2);
  assert.deepEqual(leituras([undefined, undefined]), zerada);
  for (const abertas of PREENCHIDAS) assert.deepEqual(leituras(abertas), zerada);
});

// ── 2. O inventário ─────────────────────────────────────────────────────────

const semComentarios = (texto: string) => texto
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^[ \t]*\/\/.*$/gm, '')
  .replace(/([^:'"`])\/\/.*$/gm, '$1');

/** Fonte versionada (`git ls-files`, nunca o disco: o bundle gerado ficaria no meio). */
const versionados = () => execFileSync('git', ['ls-files', '-z'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0').filter(Boolean);

test('#984: a coluna da área aberta só existe no schema, na cópia do backend e no aviso do importador', () => {
  const achados: Record<string, number> = {};
  for (const rel of versionados()) {
    if (!/\.(ts|js|mjs|json|py)$/.test(rel) || /\.test\.ts$/.test(rel) || /^(historico|migracoes)\//.test(rel)) continue;
    // Caso de render: a fixture leva o valor de propósito, para provar que a tela o ignora.
    if (rel === 'frontend/render/casos/tipologias-celular.ts') continue;
    const bruto = readFileSync(RAIZ + rel, 'utf8');
    const n = (/\.(ts|js|mjs)$/.test(rel) ? semComentarios(bruto) : bruto).split('area_privativa_aberta_m2').length - 1;
    if (n > 0) achados[rel] = n;
  }
  assert.deepEqual(achados, {
    // A declaração da coluna: removê-la exigiria migração, e o dono manteve o valor gravado.
    'schema.json': 1,
    // `CAMPOS_COPIA_TIPOLOGIA`: a duplicação leva o valor guardado. POST, PATCH e GET /receitas não o usam.
    'backend/rotas/avancado.ts': 1,
    // Formulário preenchido antes da retirada: o importador avisa que o campo não vai.
    'scripts/formularios/importar_formulario.py': 1,
  });
});

// ── 3. Tela e guias ─────────────────────────────────────────────────────────

test('#984: telas do Avançado, dossiê e exportação não citam área aberta', () => {
  // O Preliminar tem outro dado, as áreas privativas abertas da cascata de Terreno & Áreas
  // (`area_pvt_*_aberta`), que não é da tipologia e fica. Daí a lista por arquivo.
  for (const rel of [
    'frontend/tela-empreendimento-tipologias.ts', 'frontend/tela-fluxo-receitas.ts', 'frontend/tela-fluxo-custos.ts',
    'frontend/dossie-montar.ts', 'frontend/dossie.ts', 'frontend/exportar.ts',
  ]) {
    assert.doesNotMatch(semComentarios(readFileSync(RAIZ + rel, 'utf8')), /área\s+(privativa\s+)?aberta|fechada\s*\+\s*aberta/i, rel);
  }
});

test('#984: nenhum guia cita área aberta de tipologia; a do Preliminar é nomeada como do Preliminar', () => {
  for (const rel of versionados().filter((r) => /^docs\/[^/]+\.md$/.test(r))) {
    const texto = readFileSync(RAIZ + rel, 'utf8').replace(/\s+/g, ' ');
    assert.doesNotMatch(texto, /área aberta/i, `${rel} cita "área aberta"`);
    assert.ok(!texto.includes('area_privativa_aberta_m2'), `${rel} cita a coluna`);
    if (rel === 'docs/preliminar.md') continue;
    for (const m of texto.matchAll(/área privativa aberta(.{0,15})/gi)) {
      assert.match(m[1], /^ do Preliminar/, `${rel}: "${m[0]}" não diz de qual nível é`);
    }
  }
});

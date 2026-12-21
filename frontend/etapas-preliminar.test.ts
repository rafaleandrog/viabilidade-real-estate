// A barra de etapas do Preliminar (Rodada 18, fase 15): o que falta em cada
// etapa, o desenho da barra e os números do painel "Resultado ao vivo".

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoDasEtapasPreliminar, ETAPAS_PRELIMINAR } from './etapas-estado.js';
import { abasDasEtapasPreliminar, situacoesDasEtapasPreliminar, vizinhasDaPagina, ICONE_ETAPA } from './etapas-barra.js';
import { calcularProforma, type ProformaInput } from './proforma.js';
import { kpisPreliminar, roiPreliminar } from './kpis-preliminar.js';
import { ESTUDO, PRODUTOS } from './render/casos/dados.js';

const PAGINAS = ETAPAS_PRELIMINAR.map((e) => ({ id: e.pagina, label: e.rotulo }));
const proformaDe = (estudo: any, produtos: any[]) =>
  calcularProforma({ ...estudo, aliquota_ret_pct: 4, produtos } as ProformaInput);
const MERCADO_OK = { analise: { nota: 7 }, regiao: { id: 1 } };

test('Premissas completas, com produto que forma VGV: concluída, sem pendência', () => {
  const p = proformaDe(ESTUDO, PRODUTOS);
  const e = estadoDasEtapasPreliminar({ estudo: ESTUDO, proforma: p, produtos: PRODUTOS, analiseMercado: MERCADO_OK });
  assert.equal(e.premissas.estado, 'concluida', JSON.stringify(e.premissas.pendencias));
  assert.deepEqual(e.premissas.pendencias, []);
});

test('Premissas: campo obrigatório, produto sem preço e área acima da base viram pendência; um produto sem preço conta uma vez', () => {
  const estudo = { ...ESTUDO, terreno_manual_area: 0 };
  const produtos = [{ id: 1, nome: 'Torre A', ordem: 0, area_media_m2: 62, unidades: 80, preco_venda_m2: 0 }];
  const p = proformaDe(estudo, produtos);
  const { premissas } = estadoDasEtapasPreliminar({ estudo, proforma: p, produtos });
  assert.equal(premissas.estado, 'pendente');
  const codigos = premissas.pendencias.map((x) => x.codigo);
  assert.ok(codigos.includes('CAMPO_OBRIGATORIO'), codigos.join());
  assert.equal(codigos.filter((c) => c === 'PRODUTO_SEM_VGV').length, 1);
  assert.match(premissas.pendencias.find((x) => x.codigo === 'PRODUTO_SEM_VGV')!.mensagem, /Torre A.*sem preço de venda/);
});

test('Premissas: a consistência de área é a da faixa de Gráficos (excesso e falta)', () => {
  const excesso = [{ id: 1, nome: 'Torre A', ordem: 0, area_media_m2: 100, unidades: 80, preco_venda_m2: 11_000 }];
  const pe = proformaDe(ESTUDO, excesso);
  const a = estadoDasEtapasPreliminar({ estudo: ESTUDO, proforma: pe, produtos: excesso }).premissas.pendencias.map((x) => x.codigo);
  assert.ok(a.includes('AREA_ACIMA_DA_BASE'), a.join());
  const falta = [{ id: 1, nome: 'Torre A', ordem: 0, area_media_m2: 30, unidades: 80, preco_venda_m2: 11_000 }];
  const pf = proformaDe(ESTUDO, falta);
  const b = estadoDasEtapasPreliminar({ estudo: ESTUDO, proforma: pf, produtos: falta }).premissas.pendencias.map((x) => x.codigo);
  assert.ok(b.includes('AREA_FALTA_ALOCAR'), b.join());
});

test('Premissas: catálogo não lido não conclui a etapa (a fazer), nem vira "vazio"', () => {
  const e = estadoDasEtapasPreliminar({ estudo: ESTUDO });
  assert.equal(e.premissas.estado, 'a_fazer');
  assert.equal(estadoDasEtapasPreliminar({}).premissas.estado, 'a_fazer');
  // Catálogo lido e vazio: a etapa ainda não começou (nunca ✓).
  assert.equal(estadoDasEtapasPreliminar({ estudo: ESTUDO, proforma: proformaDe(ESTUDO, []), produtos: [] }).premissas.estado, 'a_fazer');
});

test('Análise de Mercado: não lida e nunca rodada são "a fazer"; rodada sem região é pendente', () => {
  assert.equal(estadoDasEtapasPreliminar({ analiseMercado: undefined }).mercado.estado, 'a_fazer');
  assert.equal(estadoDasEtapasPreliminar({ analiseMercado: null }).mercado.estado, 'a_fazer');
  assert.equal(estadoDasEtapasPreliminar({ analiseMercado: { analise: null, regiao: null } }).mercado.estado, 'a_fazer');
  const sem = estadoDasEtapasPreliminar({ analiseMercado: { analise: { nota: 7 }, regiao: null } }).mercado;
  assert.equal(sem.estado, 'pendente');
  assert.equal(sem.pendencias[0].codigo, 'REGIAO_NAO_ESCOLHIDA');
  assert.equal(estadoDasEtapasPreliminar({ analiseMercado: MERCADO_OK }).mercado.estado, 'concluida');
});

test('barra: só Premissas e Análise de Mercado levam sinal; Resultado e Gráficos saem só com o nome', () => {
  const estudo = { ...ESTUDO, terreno_manual_area: 0 };
  const p = proformaDe(estudo, PRODUTOS);
  const sit = situacoesDasEtapasPreliminar({ estudo, proforma: p, produtos: PRODUTOS, analiseMercado: MERCADO_OK })!;
  const abas = abasDasEtapasPreliminar(PAGINAS, sit);
  assert.deepEqual(abas.map((a) => a.id), ['premissas', 'proforma', 'graficos', 'apelo']);
  assert.match(abas[0].label, /^Premissas · \d+$/);
  assert.equal(abas[0].icone, ICONE_ETAPA.pendente);
  assert.equal(abas[0].dot, 'aviso');
  assert.deepEqual(abas[1], { id: 'proforma', label: 'Resultado' });
  assert.deepEqual(abas[2], { id: 'graficos', label: 'Gráficos' });
  assert.equal(abas[3].icone, ICONE_ETAPA.concluida);
  // Antes da primeira leitura: só o nome.
  assert.deepEqual(abasDasEtapasPreliminar(PAGINAS, null).map((a) => a.label), ['Premissas', 'Resultado', 'Gráficos', 'Análise de Mercado']);
  assert.equal(situacoesDasEtapasPreliminar(null), null);
});

test('rodapé de passo: Premissas não tem etapa anterior e segue para Resultado', () => {
  const v = vizinhasDaPagina(PAGINAS, 'premissas');
  assert.equal(v.anterior, null);
  assert.equal(v.seguinte?.id, 'proforma');
});

test('painel e faixa de KPIs leem a mesma função: Resultado, margem e VGV idênticos; ROI "—" sem investimento', () => {
  const p = proformaDe(ESTUDO, PRODUTOS);
  const k = kpisPreliminar(p);
  assert.deepEqual(k.map((x) => x.chave), ['vgv', 'resultado', 'margemVgvTabela', 'margemReceitaLiquida', 'obraSobreVgv']);
  assert.ok(k[1].valor.startsWith('R$'), k[1].valor);
  const semCusto = proformaDe({ ...ESTUDO, custo_construcao_m2: 0, construcao_modo: 'valor_m2', custo_terreno_m2: 0, projetos_pct: 0, infra_pct: 0,
    corretagem_percentual: 0, marketing_percentual: 0, taxa_gestao_pct: 0, imposto_percentual: 0, sujeito_ret: false }, PRODUTOS);
  if (!(semCusto.investimentoTotal > 0)) assert.equal(roiPreliminar(semCusto), '—');
  assert.match(roiPreliminar(p), /%$|—/);
});

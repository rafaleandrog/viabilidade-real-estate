// Decisão do dono: o VGV POTENCIAL conta o projeto inteiro; as métricas de
// resultado e os outros indicadores mostram o resultado do INCORPORADOR, então
// tiram do VGV (e da área) o que sai de permuta física. E a aba Cenários mostra
// os indicadores ANTES do funding; só o cartão do fluxo do cenário é depois dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linhasReceitaComPermutaReservada } from './fluxo-caixa-motor.js';
import { areaVendavelTotalLinhas } from './fluxo-shared.js';

const fonte = (arq: string) => readFileSync(new URL(arq, import.meta.url), 'utf8');

test('área líquida de venda sem as unidades da permuta física (reservadas pelos Custos)', () => {
  const receitas = [{ id: 1, tipologias: [{ id: 11, tipologia_id: 7, quantidade: 200, area_privativa_m2: 250, area_privativa_aberta_m2: 30 }] }];
  const custos = [{ id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física', permuta_tipologia_id: 7, permuta_quantidade: 20 }];
  assert.equal(areaVendavelTotalLinhas(receitas), 200 * 250, 'sem reserva, a área toda (só a fechada)');
  assert.equal(areaVendavelTotalLinhas(linhasReceitaComPermutaReservada(receitas, custos)), 180 * 250);
});

test('Painel: a área líquida de venda do Avançado usa as linhas com a permuta reservada (fiação)', () => {
  assert.match(fonte('./tela-dashboard.ts'), /areaVendavelTotalLinhas\(linhasReceitaComPermutaReservada\(linhasReceita, linhasCusto\)\)/);
});

test('Resumo: VGV potencial no card, Margem da Proforma e Custo obras / VGV sobre o VGV do incorporador (fiação)', () => {
  const f = fonte('./tela-resumo.ts');
  assert.match(f, /const vgv = c\.vgvTotal;/);
  assert.match(f, /const vgvIncorporador = c\.vgvVendavel;/);
  assert.match(f, /margemLiquidaPct: p\.margemPct,/);
  assert.match(f, /custoObrasVgvPct: vgvIncorporador > 0 \? \(custoObras \/ vgvIncorporador\)/);
});

test('Cenários: KPIs, gráfico, marcos e cenários salvos antes do funding; o cartão do fluxo, depois (fiação)', () => {
  const f = fonte('./tela-cenarios.ts');
  assert.match(f, /kpisDoCenario\(cenario, alterado \? base : null\)/);
  assert.match(f, /this\._renderMarcos\(cenario\)/);
  assert.match(f, /this\._renderCenariosSalvos\(base\)/);
  assert.match(f, /const calc = this\._calc\(\{/);
  assert.match(f, /cantos\.map\(\(c\) => this\._calc\(c\)\)/);
  // O cartão do fluxo lê a última linha da tabela, com o saldo em aberto do cenário.
  assert.match(f, /fluxoCalcAposFunding\(calc, this\._fundingCalcDe\(calc\)\?\.noFluxo \?\? null, this\.dataInicio\)/);
  assert.match(f, /this\._kpisDoFluxo\(cenario, alterado \? base : null\)/);
  // "depois do funding" só com funding EFETIVO (operações inativas dão `null`).
  assert.match(f, /kpisFluxo\(this\._real\(cenario\), base \? this\._real\(base\) : null, funding !== null, saldoDevedorEmAberto\(funding\)\)/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ehLinhaReceitaOuResultado, celulaProforma, celulaProformaM2,
  celulaSensibilidade, sinalSensibilidade, type Linha,
} from './tela-proforma.js';
import { calcularProforma, type Proforma, type ProformaInput } from './proforma.js';
import { fmtR$, fmtNum } from './viab-format.js';
import { pctVgvProforma } from './exportar.js';
import {
  ESTUDO_SENSIBILIDADE, PRODUTOS_SENSIBILIDADE, FATOR_BEAR, FATOR_BULL,
  VGV_BASE, VGV_BEAR, VGV_BULL,
} from './fixtures/sensibilidade-catalogo.js';

// ─────────────────────────────────────────────────────────────────────────
// #567: a notação contábil da Proforma escondia o sinal real de receita e
// resultado — `_fmtContabil`/`_fmtContabilM2` (métodos privados de
// `ViabTelaProforma`, sem teste algum) mostravam TODA linha de receita
// (`tipo: 'receita'` ou `natureza: 'receita'`) sempre em MÓDULO
// (`Math.abs`), inclusive quando o valor calculado era negativo — um
// "Receita operacional" deficitária aparecia positiva, como se o custo
// tivesse sido somado à receita em vez de subtraído dela.
//
// A correção extrai a decisão para funções puras exportadas
// (`ehLinhaReceitaOuResultado`, `celulaProforma`, `celulaProformaM2`) que
// delegam a notação contábil (parênteses) para `frontend/viab-format.ts`
// (`celulaInteira`/`negativoNaProforma`, sobre o mesmo `negativoContabil` do
// Fluxo de Caixa) em vez de duplicar a regra "custo entre parênteses, menos
// quando publica zero; receita/resultado só quando negativo" numa terceira cópia.
// ─────────────────────────────────────────────────────────────────────────

// #754: a coluna R$ da Proforma sai em INTEIROS (terceira exceção ao C7) — o
// esperado dos casos abaixo é o inteiro pt-BR, não `fmtR$` de 2 casas.
// Half away from zero, como `celulaInteira` e o Intl — `Math.round(-900.5)` daria -900.
const inteiro = (v: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
  .format((Math.sign(v) * Math.round(Math.abs(v))) || 0); // `|| 0`: -0 sairia "-0" no Intl

test('#567 ehLinhaReceitaOuResultado: classifica receita, natureza-receita e resultado; o resto é custo/dedução', () => {
  assert.equal(ehLinhaReceitaOuResultado({ tipo: 'receita' }), true);
  assert.equal(ehLinhaReceitaOuResultado({ natureza: 'receita' }), true);
  assert.equal(ehLinhaReceitaOuResultado({ tipo: 'resultado' }), true);
  // '= Custo direto total' / '= Custo indireto total' / '= Deduções sobre VGV':
  // tipo 'consolidado' SEM natureza — é custo, não receita.
  assert.equal(ehLinhaReceitaOuResultado({ tipo: 'consolidado' }), false);
  assert.equal(ehLinhaReceitaOuResultado({}), false);
});

test('#567 celulaProforma: receita/resultado mostram o SINAL REAL — negativo entre parênteses, positivo sem marca', () => {
  const positiva: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: 1_234.56, tipo: 'receita' };
  const negativa: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: -1_234.56, tipo: 'receita' };
  assert.equal(celulaProforma(positiva), '1.235');
  assert.equal(celulaProforma(negativa), '(1.235)');

  const consolidadoReceitaNeg: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: -500, tipo: 'consolidado', natureza: 'receita' };
  assert.equal(celulaProforma(consolidadoReceitaNeg), '(500)');

  const resultadoPos: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: 900, tipo: 'resultado' };
  const resultadoNeg: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: -900, tipo: 'resultado' };
  assert.equal(celulaProforma(resultadoPos), '900');
  assert.equal(celulaProforma(resultadoNeg), '(900)');
});

test('#567 celulaProforma: custo/dedução que não publica zero sai entre parênteses, mesmo positivo (a app grava custo como valor positivo)', () => {
  const custoPositivo: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: 10_000 };
  const custoConsolidado: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: 34_750_000, tipo: 'consolidado' }; // "= Custo direto total"
  assert.equal(celulaProforma(custoPositivo), '(10.000)');
  assert.equal(celulaProforma(custoConsolidado), '(34.750.000)');
});

test('#567/#754 celulaProforma: linha-total que fecha em ZERO mostra "0", nunca "(0)" nem célula vazia (diferente do Fluxo de Caixa)', () => {
  // `sempreExibir` é o que distingue: a Proforma esconde linha zerada por
  // ROW (`ocultarSeZero`), não por célula — um header como "Custo indireto
  // total" que fecha em zero precisa continuar visível.
  assert.equal(celulaProforma({ v: 0, tipo: 'consolidado' }), '0');
  assert.equal(celulaProforma({ v: 0, tipo: 'consolidado', natureza: 'receita' }), '0');
  assert.equal(celulaProforma({ v: 0, tipo: 'resultado' }), '0');
});

test('#567 celulaProformaM2: mesma regra de sinal da coluna R$, formatação própria (fmtNum, sem "R$" nem "/m²")', () => {
  const areaVendavel = 1_000;
  assert.equal(celulaProformaM2({ v: 100_000, tipo: 'receita' }, areaVendavel), fmtNum(100));
  assert.equal(celulaProformaM2({ v: -100_000, tipo: 'consolidado', natureza: 'receita' }, areaVendavel), `(${fmtNum(100)})`);
  assert.equal(celulaProformaM2({ v: 50_000, tipo: 'consolidado' }, areaVendavel), `(${fmtNum(50)})`); // custo: sempre parênteses
  assert.equal(celulaProformaM2({ v: -50_000, tipo: 'resultado' }, areaVendavel), `(${fmtNum(50)})`);
});

test('#754: R$/m² e % VGV herdam o sinal do R$ publicado — "0" em R$ nunca vem com "(0)" ou "-0,0%" ao lado', () => {
  const areaVendavel = 1_000;
  const p = { vgv: 10_000_000 } as Proforma;
  // Faixa em que o R$ publica "0" (|v| < 0,5): sem marca de negativo nas derivadas.
  assert.equal(celulaProformaM2({ v: -0.3, tipo: 'resultado' }, areaVendavel), '0');
  assert.equal(pctVgvProforma({ v: -0.3, tipo: 'resultado' } as Linha, p), '0,0%');
  assert.equal(celulaProformaM2({ v: -0.49, tipo: 'consolidado', natureza: 'receita' }, areaVendavel), '0');
  // Fora dela, o valor CRU: a magnitude não é arredondada, e o sinal é o do valor.
  assert.equal(celulaProformaM2({ v: -0.6, tipo: 'resultado' }, areaVendavel), '(0)');
  assert.equal(pctVgvProforma({ v: -0.6, tipo: 'resultado' } as Linha, p), '-0,0%');
  assert.equal(celulaProformaM2({ v: -1_234.56, tipo: 'resultado' }, areaVendavel), '(1)');
  assert.equal(pctVgvProforma({ v: -2_500_000, tipo: 'resultado' } as Linha, p), '-25,0%');
  assert.equal(pctVgvProforma({ v: 2_500_000, tipo: 'resultado' } as Linha, p), '25,0%');
  // Custo: na faixa do zero também sai sem parênteses; fora dela, sempre com (#567). % VGV em módulo.
  assert.equal(celulaProformaM2({ v: 0.3, tipo: 'consolidado' }, areaVendavel), '0');
  assert.equal(celulaProformaM2({ v: 0, tipo: 'consolidado' }, areaVendavel), '0');
  assert.equal(celulaProformaM2({ v: 0.6, tipo: 'consolidado' }, areaVendavel), '(0)');
  assert.equal(pctVgvProforma({ v: -0.3, tipo: 'consolidado' } as Linha, p), '0,0%');
  // Só o SINAL é normalizado, nunca a magnitude: com denominador minúsculo a conta
  // certa sobrevive, e um valor positivo na faixa passa intacto (App, rodada 7).
  assert.equal(celulaProformaM2({ v: -0.3, tipo: 'resultado' }, 0.01), '30');
  assert.equal(celulaProformaM2({ v: 0.3, tipo: 'resultado' }, 0.01), '30');
  assert.equal(pctVgvProforma({ v: -0.3, tipo: 'resultado' } as Linha, { vgv: 0.49 } as Proforma), '61,2%');
  assert.equal(pctVgvProforma({ v: 0.3, tipo: 'resultado' } as Linha, { vgv: 0.49 } as Proforma), '61,2%');
  assert.equal(pctVgvProforma({ v: 0.49, tipo: 'receita' } as Linha, { vgv: 0.49 } as Proforma), '100,0%');
  // A linha inteira concorda com a classe que `_renderTabela` deriva do R$ publicado.
  for (const v of [-1_000_000, -1, -0.5, -0.49, -0.3, -0, 0, 0.3, 1]) {
    const r = { v, tipo: 'resultado' } as Linha;
    const neg = (Math.abs(v) >= 0.5) && v < 0;   // = `inteiroExibido(v) < 0`
    assert.equal(celulaProformaM2(r, areaVendavel).startsWith('('), neg, `R$/m² para ${v}`);
    assert.equal(pctVgvProforma(r, p).startsWith('-'), neg, `% VGV para ${v}`);
  }
});

test('#567 celulaProformaM2: área vendável zerada ou negativa vira "—" (guarda de divisão por zero, comportamento preexistente)', () => {
  assert.equal(celulaProformaM2({ v: 1000, tipo: 'receita' }, 0), '—');
  assert.equal(celulaProformaM2({ v: 1000, tipo: 'receita' }, -10), '—');
});

// ── #567 critério 5: a leitura da tabela fecha aritmeticamente de cima para
// baixo num estudo DEFICITÁRIO, e o Resultado (e a Receita operacional, no
// meio do caminho) saem negativos exibidos como negativos — não em módulo.
//
// Fixture: mesmo loteamento de referência de `proforma.test.ts` (catálogo de
// 250 lotes de 300 m² a R$ 1.000/m² = VGV 75.000.000), com o custo do
// terreno inflado a propósito (R$ 3.000/m² × 100.000 m² = R$ 300.000.000)
// para o custo direto passar longe da receita líquida — não é um valor de
// borda por arredondamento, é deficit por uma ordem de grandeza.
const DEFICIT: ProformaInput = {
  tipo_empreendimento: 'loteamento',
  terreno_manual_area: 100_000,
  area_viario_publico_modo: 'pct_poligonal',
  area_viario_publico_valor: 25,
  produtos: [{ area_media_m2: 300, preco_venda_m2: 1000, unidades: 250 }],
  imposto_percentual: 7,
  corretagem_percentual: 5,
  marketing_percentual: 1,
  considerar_custo_terreno: true,
  custo_terreno_m2: 3_000,
  infra_modo: 'pct_vgv',
  infra_pct: 30,
  projetos_modo: 'pct_vgv',
  projetos_pct: 2,
  manutencao_pct: 1,
  contingencias_pct: 0,
  gestao_indiretos_pct: 1.25,
};

const perto = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

test('#567: fixture deficitária — custo direto sozinho já passa a receita líquida', () => {
  const p = calcularProforma(DEFICIT);
  assert.ok(perto(p.vgv, 75_000_000), `vgv=${p.vgv}`);
  assert.ok(perto(p.receitaLiquida, 65_250_000), `receitaLiquida=${p.receitaLiquida}`);
  assert.ok(perto(p.custoTerreno, 300_000_000), `custoTerreno=${p.custoTerreno}`);
  assert.ok(perto(p.custoDiretoTotal, 324_750_000), `custoDiretoTotal=${p.custoDiretoTotal}`);
  assert.ok(perto(p.custoIndiretoTotal, 937_500), `custoIndiretoTotal=${p.custoIndiretoTotal}`);
});

test('#567: a cadeia Receita líquida → Custo direto → Receita operacional → Custo indireto → Resultado fecha aritmeticamente', () => {
  const p = calcularProforma(DEFICIT);
  assert.ok(perto(p.receitaLiquida - p.custoDiretoTotal, p.receitaOperacional),
    `receitaLiquida(${p.receitaLiquida}) - custoDiretoTotal(${p.custoDiretoTotal}) ≠ receitaOperacional(${p.receitaOperacional})`);
  assert.ok(perto(p.receitaOperacional - p.custoIndiretoTotal, p.resultado),
    `receitaOperacional(${p.receitaOperacional}) - custoIndiretoTotal(${p.custoIndiretoTotal}) ≠ resultado(${p.resultado})`);
  assert.ok(p.receitaOperacional < 0, `receitaOperacional deveria ser negativa: ${p.receitaOperacional}`);
  assert.ok(p.resultado < 0, `resultado deveria ser negativo: ${p.resultado}`);
});

test('#567: Receita operacional e Resultado negativos aparecem com parênteses e o SINAL REAL — nunca em módulo (o bug original)', () => {
  const p = calcularProforma(DEFICIT);

  // As mesmas linhas que `montarLinhasProforma` (frontend/tela-proforma.ts)
  // monta para "= Receita operacional" e "= Resultado".
  const receitaOperacional: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: p.receitaOperacional, tipo: 'consolidado', natureza: 'receita' };
  const resultado: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: p.resultado, tipo: 'resultado' };

  // #754: a coluna R$ da Proforma sai em INTEIROS (terceira exceção ao C7).
  const esperadoOperacional = `(${inteiro(Math.abs(p.receitaOperacional))})`;
  const esperadoResultado = `(${inteiro(Math.abs(p.resultado))})`;
  // O que o `_fmtContabil` antigo devolvia para `natureza: 'receita'`: SEMPRE
  // `Math.abs`, sem parênteses — indistinguível de uma receita operacional
  // POSITIVA do mesmo valor absoluto. É exatamente o bug que a #567 fecha.
  const bugAntigo = inteiro(Math.abs(p.receitaOperacional));

  assert.equal(celulaProforma(receitaOperacional), esperadoOperacional);
  assert.equal(celulaProforma(resultado), esperadoResultado);
  assert.notEqual(celulaProforma(receitaOperacional), bugAntigo,
    'regressão: receita operacional negativa voltou a aparecer em módulo, sem parênteses');
});

test('#567: Custo direto/indireto total (linhas de custo) continuam entre parênteses no mesmo estudo deficitário — distinguível da receita negativa', () => {
  const p = calcularProforma(DEFICIT);
  const custoDireto: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: p.custoDiretoTotal, tipo: 'consolidado' };
  const custoIndireto: Pick<Linha, 'v' | 'tipo' | 'natureza'> = { v: p.custoIndiretoTotal, tipo: 'consolidado' };
  assert.equal(celulaProforma(custoDireto), `(${inteiro(p.custoDiretoTotal)})`);
  assert.equal(celulaProforma(custoIndireto), `(${inteiro(p.custoIndiretoTotal)})`);
});

// ─────────────────────────────────────────────────────────────────────────
// #568 — a tabela de CENÁRIOS: a mesma notação contábil da tabela principal,
// e a linha "VGV" que finalmente varia entre Bear/Base/Bull.
//
// A tabela de sensibilidade formatava com `fmtR$(v, false)` cru: negativo saía
// "-598.646,51" enquanto a MESMA grandeza, na tabela principal logo acima,
// saía "(598.646,51)" — e custo positivo saía sem parênteses nenhum, apagando
// a distinção receita × despesa que a #567 tinha acabado de estabelecer.
// ─────────────────────────────────────────────────────────────────────────

/** O que `_renderSensibilidade` monta por cenário, sem DOM: o Proforma e o
 *  VGV bruto (`vgv + as duas permutas`, a identidade de `vgvBrutoDe`). */
function cenario(fator: number): { p: Proforma; vgvBruto: number } {
  const p = calcularProforma({
    ...ESTUDO_SENSIBILIDADE, produtos: PRODUTOS_SENSIBILIDADE,
    sensibilidade: { variavel: 'preco', fator },
  });
  return { p, vgvBruto: p.vgv + p.vgvPermutaResidencial + p.vgvPermutaNaoResidencial };
}

test('#568 celulaSensibilidade: receita com o SINAL REAL, despesa entre parênteses, zero sem — a mesma notação da tabela principal', () => {
  assert.equal(celulaSensibilidade(1_234.56, 'receita'), '1.235');
  assert.equal(celulaSensibilidade(-1_234.56, 'receita'), '(1.235)');
  // Despesa: a app grava custo como valor POSITIVO, e a notação contábil o
  // marca independentemente do sinal.
  assert.equal(celulaSensibilidade(10_000, 'despesa'), '(10.000)');
  // Fonte única: é literalmente a célula da tabela principal.
  assert.equal(celulaSensibilidade(-900, 'receita'), celulaProforma({ v: -900, tipo: 'resultado' }));
  assert.equal(celulaSensibilidade(900, 'despesa'), celulaProforma({ v: 900, tipo: 'consolidado' }));
  // Linha que fecha em zero continua visível (`sempreExibir`), como na principal.
  assert.equal(celulaSensibilidade(0, 'receita'), '0');
  assert.equal(celulaSensibilidade(0, 'despesa'), '0');
});

test('#568 sinalSensibilidade: só receita ganha pos/neg; despesa fica sem classe (espelha a tabela principal)', () => {
  assert.equal(sinalSensibilidade(10, 'receita'), 'pos');
  assert.equal(sinalSensibilidade(-10, 'receita'), 'neg');
  assert.equal(sinalSensibilidade(0, 'receita'), 'pos');
  // #754 (achado P2 do App do Codex): −0,3 publica "0" — a classe não pode ser `neg`.
  assert.equal(sinalSensibilidade(-0.3, 'receita'), 'pos');
  assert.equal(sinalSensibilidade(-0.5, 'receita'), 'neg');
  assert.equal(sinalSensibilidade(-10, 'despesa'), '');
  assert.equal(sinalSensibilidade(10, 'despesa'), '');
});

test('#568: a linha "VGV" da tabela de cenários varia entre Bear/Base/Bull — três células DISTINTAS', () => {
  const celulas = [FATOR_BEAR, 1, FATOR_BULL]
    .map((f) => celulaSensibilidade(cenario(f).vgvBruto, 'receita'));
  assert.deepEqual(celulas, [
    inteiro(VGV_BEAR), inteiro(VGV_BASE), inteiro(VGV_BULL),
  ]);
  assert.equal(new Set(celulas).size, 3, `a linha VGV não variou: ${celulas.join(' | ')}`);
});

test('#568: o Resultado deficitário do Bear sai entre parênteses — não com o sinal de menos do fmtR$ cru (o formato anterior)', () => {
  const bear = cenario(FATOR_BEAR).p;
  const base = cenario(1).p;
  assert.ok(bear.resultado < 0, `o cenário Bear deveria ser deficitário: ${bear.resultado}`);
  assert.ok(base.resultado > 0, `o cenário Base deveria ser positivo: ${base.resultado}`);
  const celula = celulaSensibilidade(bear.resultado, 'receita');
  assert.equal(celula, `(${inteiro(Math.abs(bear.resultado))})`);
  // O formato ANTERIOR desta tabela, e a razão do critério 4 da issue: a mesma
  // grandeza saía com sinal de menos aqui e entre parênteses logo acima.
  assert.notEqual(celula, `-${inteiro(Math.abs(bear.resultado))}`,
    'regressão: a tabela de cenários voltou ao fmtR$ cru, divergindo da tabela principal');
  // E é a classe `neg` que pinta esse número de vermelho mesmo na coluna Base.
  assert.equal(sinalSensibilidade(bear.resultado, 'receita'), 'neg');
  assert.equal(sinalSensibilidade(base.resultado, 'receita'), 'pos');
});

test('#568: as linhas de CUSTO da tabela de cenários seguem entre parênteses nos três cenários', () => {
  for (const fator of [FATOR_BEAR, 1, FATOR_BULL]) {
    const { p } = cenario(fator);
    assert.equal(celulaSensibilidade(p.custoDiretoTotal, 'despesa'), `(${inteiro(p.custoDiretoTotal)})`);
    assert.equal(celulaSensibilidade(p.custoIndiretoTotal, 'despesa'), `(${inteiro(p.custoIndiretoTotal)})`);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// #613 — a eficiência de aproveitamento entra nas MÉTRICAS da Proforma.
//
// Decisão do autor (2026-08-28): "indicadores no benchmark e as métricas". O
// número já aparecia no Resumo de Premissas e no PDF; a Proforma, que é a tela
// de métricas do Preliminar, não o mostrava.
//
// ⚠️ ESTE ARQUIVO LÊ O CÓDIGO-FONTE, e a razão é a de sempre: `_renderKpis` é
// um método PRIVADO de um componente Lit, e nenhum teste deste repositório
// monta `viab-tela-proforma` fora do harness de render. Apagar o `kpis.push`
// do ramo do Loteamento não derruba um único teste de função pura — o KPI
// simplesmente some da tela.
//
// A outra metade da defesa não está aqui, e sim no TIPO: `_renderKpis(p, lot)`
// tem `lot` obrigatório, então apagar o argumento na chamada de `render()` é
// `TS2554` no typecheck, não silêncio. As duas cobrem mutações diferentes —
// apagar a LINHA (aqui) e apagar o ARGUMENTO (typecheck).
// ─────────────────────────────────────────────────────────────────────────

/**
 * Remove comentários antes de procurar código — mesma técnica, e mesma razão,
 * de `rotulos-indicador.test.ts` e `tela-graficos.test.ts`: os comentários que
 * este PR acrescentou CITAM o rótulo e o nome do campo para explicar a decisão,
 * então um `includes()` ingênuo continuaria casando depois de a linha de código
 * ser revertida.
 */
function semComentariosProforma(conteudo: string): string {
  return conteudo
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((linha) => {
      const i = linha.indexOf('//');
      return i === -1 ? linha : linha.slice(0, i);
    })
    .join('\n');
}

const FONTE_PROFORMA = semComentariosProforma(
  readFileSync(new URL('./tela-proforma.ts', import.meta.url), 'utf8'),
);

test('#613: as métricas da Proforma mostram "Vendável / gleba" no ramo do Loteamento', () => {
  assert.ok(
    /if\s*\(lot\)\s*kpis\.push\(\{\s*rot:\s*'Vendável \/ gleba'/.test(FONTE_PROFORMA),
    'tela-proforma.ts parou de acrescentar o KPI "Vendável / gleba" às métricas do Loteamento — ' +
    'a métrica some da tela sem derrubar nenhum teste de função pura.',
  );
});

test('#613: _renderKpis recebe `lot` como parâmetro OBRIGATÓRIO (a mutação vira erro de compilação)', () => {
  assert.ok(
    /_renderKpis\(p:\s*Proforma,\s*lot:\s*boolean\)/.test(FONTE_PROFORMA),
    'a assinatura de _renderKpis mudou. Se `lot` ganhou um default (`lot = false`), apagar o argumento ' +
    'na chamada passa a compilar limpo e o KPI do Loteamento some em silêncio — era exatamente esse o ' +
    'buraco que a obrigatoriedade fecha.',
  );
  assert.ok(
    /this\._renderKpis\(p,\s*lot\)/.test(FONTE_PROFORMA),
    'o template deixou de passar `lot` para _renderKpis.',
  );
});

// ─────────────────────────────────────────────────────────────────────────
// Cenários — "Deduções sobre VGV" entre Receita bruta e Receita líquida
// (pedido do autor, 2026-09-14): a mesma linha que a Proforma já mostra
// (`montarLinhasProforma`, `imposto + corretagem + marketing +
// permutaFinResidencial + permutaFinNaoResidencial`) faltava na tabela de
// Cenários — em particular ela é a ÚNICA linha monetária que reage à
// variável "Permuta financeira" da análise de sensibilidade (`imposto`,
// `corretagem` e `marketing` são % fixo do VGV; `permutaFinResidencial`/
// `permutaFinNaoResidencial` são os únicos termos que `calcularProforma`
// escala por `fatorSens('permuta_financeira')`, `frontend/proforma.ts:751,755`).
//
// A linha do array `linhas` de `_renderSensibilidade` é PRIVADA (nenhum
// teste deste repositório monta `viab-tela-proforma` fora do harness de
// render) — mesma situação de `_renderKpis` acima. A defesa é a mesma:
// 1) lógica pura — a soma varia entre Bear/Base/Bull quando a variável
//    estressada é "Permuta financeira", e a identidade Receita bruta −
//    Deduções = Receita líquida fecha nos três cenários (prova o CÁLCULO);
// 2) leitura de `FONTE_PROFORMA` — prova que o array de `_renderSensibilidade`
//    de fato tem a linha, na posição certa (prova a FIAÇÃO).
// ─────────────────────────────────────────────────────────────────────────

const COM_PERMUTA_FINANCEIRA: ProformaInput = {
  ...ESTUDO_SENSIBILIDADE,
  permuta_financeira_residencial_pct: 5,
};

function cenarioPermutaFinanceira(fator: number): Proforma {
  return calcularProforma({
    ...COM_PERMUTA_FINANCEIRA, produtos: PRODUTOS_SENSIBILIDADE,
    sensibilidade: { variavel: 'permuta_financeira', fator },
  });
}

function deducoesSobreVgv(p: Proforma): number {
  return p.imposto + p.corretagem + p.marketing + p.permutaFinResidencial + p.permutaFinNaoResidencial;
}

test('Cenários "Deduções sobre VGV": a soma varia entre Bear/Base/Bull quando a variável estressada é "Permuta financeira"', () => {
  const bear = cenarioPermutaFinanceira(FATOR_BEAR);
  const base = cenarioPermutaFinanceira(1);
  const bull = cenarioPermutaFinanceira(FATOR_BULL);
  assert.ok(bear.permutaFinResidencial > 0, 'o fixture precisa ter permuta financeira > 0 para o teste exercitar o caso');
  const valores = [deducoesSobreVgv(bear), deducoesSobreVgv(base), deducoesSobreVgv(bull)];
  assert.equal(new Set(valores.map((v) => v.toFixed(2))).size, 3,
    `"Deduções sobre VGV" não variou entre os cenários: ${valores.join(' | ')}`);
});

test('Cenários "Deduções sobre VGV": Receita bruta − Deduções = Receita líquida fecha nos três cenários', () => {
  // Tolerância maior que os outros `perto()` deste arquivo: `imposto`,
  // `corretagem`, `marketing`, `permutaFinResidencial`, `permutaFinNaoResidencial`
  // e `receitaLiquida` são arredondados a 2 casas CADA UM, independentemente
  // (contrato C7, `frontend/proforma.ts:783-794`) — não a soma primeiro. Somar
  // 5 valores já arredondados e comparar com um 6º também arredondado pode
  // divergir por até ~0,025 (5 × 0,005) sem que nenhum dos dois esteja errado.
  for (const fator of [FATOR_BEAR, 1, FATOR_BULL]) {
    const p = cenarioPermutaFinanceira(fator);
    assert.ok(perto(p.vgv - deducoesSobreVgv(p), p.receitaLiquida, 0.03),
      `Receita bruta (${p.vgv}) − Deduções (${deducoesSobreVgv(p)}) ≠ Receita líquida (${p.receitaLiquida})`);
  }
});

test('Cenários "Deduções sobre VGV": a linha "VGV"/"Receita bruta" NÃO varia com "Permuta financeira" — só a dedução varia', () => {
  const bear = cenarioPermutaFinanceira(FATOR_BEAR);
  const bull = cenarioPermutaFinanceira(FATOR_BULL);
  assert.equal(bear.vgv, bull.vgv, 'Receita bruta (VGV) não deveria variar com a variável "Permuta financeira"');
});

const FONTE_SENSIBILIDADE = semComentariosProforma(
  readFileSync(new URL('./sensibilidade-tabela.ts', import.meta.url), 'utf8'),
);

test('Cenários — FIAÇÃO: o catálogo `LINHAS_SENSIBILIDADE` tem "Deduções sobre VGV" entre "Receita bruta" e "Receita líquida"', () => {
  // #730: o catálogo saiu de `_renderSensibilidade` para o módulo puro
  // `sensibilidade-tabela.ts`; a tela o consome por `LINHAS_SENSIBILIDADE`
  // (conferido abaixo) — a prova de fiação continua em duas metades.
  assert.ok(FONTE_PROFORMA.includes('LINHAS_SENSIBILIDADE.map('), 'tela-proforma.ts deixou de consumir LINHAS_SENSIBILIDADE');
  const iReceitaBruta = FONTE_SENSIBILIDADE.indexOf("l: 'Receita bruta'");
  const iDeducoes = FONTE_SENSIBILIDADE.indexOf("l: 'Deduções sobre VGV'");
  const iReceitaLiquida = FONTE_SENSIBILIDADE.indexOf("l: 'Receita líquida'");
  assert.ok(iReceitaBruta >= 0, '"Receita bruta" sumiu do array de Cenários');
  assert.ok(iDeducoes >= 0, '"Deduções sobre VGV" não está no array de Cenários — a linha existe na Proforma mas não em Cenários');
  assert.ok(iReceitaLiquida >= 0, '"Receita líquida" sumiu do array de Cenários');
  assert.ok(iReceitaBruta < iDeducoes && iDeducoes < iReceitaLiquida,
    '"Deduções sobre VGV" precisa vir ENTRE "Receita bruta" e "Receita líquida" no array de Cenários');
  // A mesma fórmula da Proforma (`deducoesVgv`, `montarLinhasProforma`) — não
  // uma reimplementação que pudesse divergir dela.
  assert.ok(
    /f:\s*\(c\)\s*=>\s*c\.p\.imposto\s*\+\s*c\.p\.corretagem\s*\+\s*c\.p\.marketing\s*\+\s*c\.p\.permutaFinResidencial\s*\+\s*c\.p\.permutaFinNaoResidencial/.test(FONTE_SENSIBILIDADE),
    '"Deduções sobre VGV" em Cenários deixou de somar imposto + corretagem + marketing + permuta financeira R/NR',
  );
  assert.ok(
    /l:\s*'Deduções sobre VGV'.*natureza:\s*'despesa'/.test(FONTE_SENSIBILIDADE),
    '"Deduções sobre VGV" deveria ser `natureza: \'despesa\'` (sempre entre parênteses, sem classe pos/neg) — igual a Custo direto/indireto total',
  );
});

// #781 fiação: as sub-linhas por produto da Proforma leem o catálogo por
// `produtosDoEstudo` (no Loteamento, com a área derivada da ALV). Nenhum caso do
// harness de render monta a Proforma com um Loteamento só de `pct_alv`; apagar a
// chamada deixaria produto só com `pct_alv` com VGV zero na linha, com a suíte verde.
test('#781 fiação: montarLinhasProforma deriva o catálogo por produtosDoEstudo', async () => {
  const { readFileSync } = await import('node:fs');
  const fonte = readFileSync(new URL('./tela-proforma.ts', import.meta.url), 'utf8');
  assert.ok(fonte.includes('produtosDoEstudo({ ...(ctx.estudo as any), produtos: ctx.produtos }'),
    'as linhas por produto voltaram a ler o catálogo cru');
});

// A exportação da Proforma sob o cap de permuta física.
//
// ⚠️ O que este arquivo existe para impedir é DIVERGÊNCIA ENTRE SUPERFÍCIES, e
// não erro de cálculo. A tela ganhou um banner avisando que o excedente de
// permuta foi cortado; o CSV e o PDF saíam com a permuta EFETIVA e nenhuma
// palavra sobre o corte — quem lesse o arquivo veria um número menor que o
// informado nas Premissas, sem nada explicando a diferença. As três superfícies
// imprimem agora a MESMA frase, e é isso que se afere aqui.
//
// `csvProforma` e `htmlProforma` existem separadas de `exportarExcel`/
// `exportarPDF` justamente para poderem ser lidas por teste: as duas últimas
// só fazem `Blob`/`window.open`, que não existem fora do navegador.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularProforma, type ProformaInput } from './proforma.js';
import { celulaProforma, linhasProforma, csvProforma, htmlProforma, avisoPermutaCapada } from './exportar.js';

const ESTUDO = { id: 1, nome: 'Estudo de teste', tipo_empreendimento: 'incorporacao', status: 'rascunho' };

// Base de R$ 3.000.000 contra uma permuta que pede R$ 6.000.000 — excedente
// largo, para o cap não depender de arredondamento.
const CAPADO: ProformaInput = {
  tipo_empreendimento: 'incorporacao',
  area_pvt_r_fechada: 600, preco_venda_m2_residencial: 10_000,
  produtos: [{ area_media_m2: 100, preco_venda_m2: 10_000, unidades: 3 }],
  permuta_fisica_modo: 'area_m2', permuta_fisica_area_m2: 600,
};

const SEM_CAP: ProformaInput = {
  ...CAPADO,
  produtos: [{ area_media_m2: 100, preco_venda_m2: 10_000, unidades: 30 }], // base 30M, folgada
};

test('a nota do excedente entra em `linhasProforma` como linha de TEXTO, sem número', () => {
  const p = calcularProforma(CAPADO);
  assert.equal(p.permutaCapada, true, 'o fixture precisa estar capado para o teste significar algo');

  const linhas = linhasProforma(p, false);
  const nota = linhas.filter((r) => r.nota);
  assert.equal(nota.length, 1, `esperava exatamente 1 linha de nota, achei ${nota.length}`);
  assert.equal(nota[0].l, avisoPermutaCapada(p), 'a nota tem que ser a frase compartilhada, não uma cópia');
  // Antes das linhas de permuta que ela explica.
  const iNota = linhas.findIndex((r) => r.nota);
  const iPermuta = linhas.findIndex((r) => r.l.includes('Permuta física residencial'));
  assert.ok(iPermuta > iNota, `a nota (${iNota}) tem que vir antes da permuta (${iPermuta})`);
});

test('sem excedente não há nota — o aviso não polui o relatório normal', () => {
  const p = calcularProforma(SEM_CAP);
  assert.equal(p.permutaCapada, false);
  assert.equal(linhasProforma(p, false).filter((r) => r.nota).length, 0);
  assert.ok(!csvProforma(ESTUDO, p, false).includes('excedente foi desconsiderado'));
  assert.ok(!htmlProforma(ESTUDO, p, false).includes('excedente foi desconsiderado'));
});

test('CSV: a nota sai por inteiro, com as colunas R$ e % VGV vazias', () => {
  const p = calcularProforma(CAPADO);
  const csv = csvProforma(ESTUDO, p, false);
  const frase = avisoPermutaCapada(p);
  assert.ok(csv.includes(frase), `o CSV não trouxe a frase do corte:\n${csv}`);
  // A linha da nota é o texto + dois separadores vazios: "0,00" ali seria um
  // número inventado, e um valor na coluna % VGV seria pior ainda.
  assert.ok(csv.split('\n').includes(`"${frase}";;`), 'a nota tem que ocupar só a coluna do rótulo');
});

test('PDF: a nota sai por inteiro, numa célula que atravessa as três colunas', () => {
  const p = calcularProforma(CAPADO);
  const html = htmlProforma(ESTUDO, p, false);
  const frase = avisoPermutaCapada(p);
  assert.ok(html.includes(frase), 'o documento de impressão não trouxe a frase do corte');
  assert.ok(html.includes(`<tr class="nota"><td colspan="3">${frase}</td></tr>`),
    'a nota tem que ser uma célula única, sem colunas numéricas vazias ao lado');
});

test('a frase declara as três grandezas do corte: m² informados, valor pedido e valor considerado', () => {
  const p = calcularProforma(CAPADO);
  const frase = avisoPermutaCapada(p);
  const considerada = p.vgvPermutaResidencial + p.vgvPermutaNaoResidencial;
  // Os m² são os INFORMADOS — as áreas não são capadas, e sem esse número o
  // leitor veria uma área grande ao lado de um VGV zerado sem ligar as duas.
  assert.ok(frase.includes('600') && frase.includes('m²'), `sem os m² informados: ${frase}`);
  assert.ok(frase.includes('3.000.000'), `sem a permuta considerada (${considerada}): ${frase}`);
  assert.ok(frase.includes('6.000.000'), `sem o valor pedido (${p.vgvPermutaSolicitada}): ${frase}`);
  // #570: a frase declara a REGRA do corte, que é por categoria. Sem isso, o
  // leitor de um estudo em que só uma categoria capou não tem como entender
  // por que a outra permuta saiu inteira.
  assert.ok(frase.includes('cada categoria é capada no VGV bruto da própria categoria'),
    `a frase não diz que o cap é por categoria: ${frase}`);
});

// A frase precisa continuar verdadeira quando SÓ UMA categoria capa — o caso
// que o cap global não produzia. Aqui a permuta considerada (4M de R + 1M de
// NR) é menor que o bruto do catálogo (4M + 1,6M): a redação antiga, que
// chamava esse número de "a receita bruta do catálogo", passaria a mentir.
test('#570: com uma só categoria capada, a frase mostra a permuta CONSIDERADA, não o bruto do catálogo', () => {
  const p = calcularProforma({
    tipo_empreendimento: 'incorporacao',
    produtos: [
      { area_media_m2: 100, preco_venda_m2: 10_000, unidades: 4 },  // R: 400 m², 4M
      { area_media_m2: 100, preco_venda_m2: 8_000, unidades: 2, tipo: 'nao_residencial' }, // NR: 200 m², 1,6M
    ],
    permuta_fisica_modo: 'area_m2', permuta_fisica_area_m2: 500,        // R: 5M, excede
    permuta_fisica_nr_modo: 'area_m2', permuta_fisica_nr_area_m2: 125,  // NR: 1M, cabe
  });
  assert.equal(p.permutaCapada, true, 'o fixture precisa ter exatamente uma categoria capada');
  assert.equal(p.vgvNaoResidencial > 0, true, 'a categoria NR tem que ter sobrado VGV');
  const frase = avisoPermutaCapada(p);
  assert.ok(frase.includes('5.000.000'), `sem a permuta considerada (4M + 1M): ${frase}`);
  assert.ok(frase.includes('6.000.000'), `sem o valor pedido (5M + 1M): ${frase}`);
  assert.ok(!frase.includes('receita bruta do catálogo'),
    `a frase voltou a chamar a permuta considerada de "receita bruta do catálogo": ${frase}`);
});

// A tela não pode ser conferida por render aqui (não há DOM), mas PODE ser
// conferida como texto — é o mesmo recurso de `rotulos-indicador.test.ts`.
// Sem isto, alguém reescreveria a frase inline no banner e as três superfícies
// voltariam a divergir sem nada ficar vermelho.
test('a tela usa a MESMA função, não uma frase própria', () => {
  const fonte = readFileSync(new URL('./tela-proforma.ts', import.meta.url), 'utf8');
  assert.ok(fonte.includes('avisoPermutaCapada(p)'),
    'tela-proforma.ts precisa imprimir a frase compartilhada no banner');
});

// #571: o CAPADO acima é o estado VIVO — catálogo presente, permuta capa
// 100% da base, vgv fecha em 0. Antes: o CSV mostrava a coluna % VGV VAZIA
// nessas linhas (nem "0,00%" nem "—"), e "Margem sobre VGV" saía "0,0%" nos
// dois arquivos — um número medido que não foi medido. Agora as três
// superfícies (tela, CSV, PDF) concordam em "—". Mutação: trocar
// `fmtPctOuIndef` de volta por `fmtPct` em `exportar.ts` não compila (`fmtPct`
// não aceita `number | null`); trocar o `'—'` do CSV por `''` derruba a 1ª
// asserção.
test('#571: CSV e PDF mostram "—" na % VGV e em "Margem sobre VGV" quando vgv = 0, nunca "0,0%"', () => {
  const p = calcularProforma(CAPADO);
  assert.equal(p.vgv, 0, 'o fixture precisa estar com vgv = 0 para o teste significar algo');
  assert.equal(p.semProdutos, false, 'catálogo presente — o caso vivo da #571, não "sem produtos"');

  const csv = csvProforma(ESTUDO, p, false);
  assert.ok(csv.includes('Receita bruta (VGV);0;—'), `linha da Receita bruta sem "—" no CSV:\n${csv}`);
  assert.ok(csv.includes('Margem sobre VGV;—'), `"Margem sobre VGV" não saiu "—" no CSV:\n${csv}`);
  assert.ok(!csv.includes('0,0%'), `CSV mostrou "0,0%" com VGV indefinido:\n${csv}`);

  const html = htmlProforma(ESTUDO, p, false);
  assert.ok(html.includes('<div class="r">Margem sobre VGV</div><div class="v">—</div>'),
    `KPI "Margem sobre VGV" não saiu "—" no PDF:\n${html}`);
  assert.ok(!html.includes('0,0%'), `PDF mostrou "0,0%" com VGV indefinido:\n${html}`);
});

// ── Notação de sinal no arquivo (registro dos PRs 617/618) ─────────────────
//
// O que estes casos conferem é o TEXTO QUE VAI PARA O ARQUIVO — a paridade
// linha a linha contra a tela está em `frontend/proforma-ordem-linhas.test.ts`.
// Os dois níveis são necessários: a paridade impede as duas de divergirem, e
// estes impedem que as duas concordem no formato errado.

/** Estudo deficitário: custo direto maior que a receita líquida. */
const DEFICITARIO: ProformaInput = {
  tipo_empreendimento: 'incorporacao',
  produtos: [{ area_media_m2: 100, preco_venda_m2: 10_000, unidades: 10 }], // VGV 10M
  imposto_percentual: 6, corretagem_percentual: 5,
  considerar_custo_terreno: true, custo_terreno_m2: 5_000, terreno_manual_area: 3_000, // 15M de terreno
};

test('notação: custo/dedução com valor sai entre parênteses no CSV, nunca "-R$" nem número pelado', () => {
  const p = calcularProforma(DEFICITARIO);
  const csv = csvProforma(ESTUDO, p, false);
  assert.ok(csv.includes('(-) Terreno;(15.000.000);'), `linha do Terreno sem parênteses:\n${csv}`);
  assert.ok(csv.includes("'= Custo direto total;(15.000.000);"), `consolidado de custo sem parênteses:\n${csv}`);
  // A receita, positiva, sai PLANA — o conserto não pode virar "tudo entre parênteses".
  assert.ok(csv.includes('Receita bruta (VGV);10.000.000;'), `a receita positiva ganhou marca:\n${csv}`);
});

test('notação: valor negativo sai entre parênteses, não com sinal de menos (CSV e PDF)', () => {
  const p = calcularProforma(DEFICITARIO);
  assert.ok(p.receitaOperacional < 0, `o fixture precisa ser deficitário: ${p.receitaOperacional}`);
  assert.ok(p.resultado < 0);

  const csv = csvProforma(ESTUDO, p, false);
  const html = htmlProforma(ESTUDO, p, false);
  // A marca do defeito: `fmtR$` cru punha o sinal de menos ANTES do número.
  for (const [onde, texto] of [['CSV', csv], ['PDF', html]] as const) {
    // #754: a coluna R$ é inteira, mas a regex continua casando a forma com centavos
    // (`-15.000.000,00`, a marca do `fmtR$` cru) — regressão a 2 casas COM sinal não pode
    // passar em branco. A % VGV (`-45,7%`) pode levar sinal e fica fora do casamento; o
    // lookbehind exclui `utf-8` do `<meta charset>` e datas.
    assert.ok(!/(?<![\w-])-\s?\d[\d.]*(?:,\d+)?(?![\d,]*%)(?!\w)/.test(texto.replace(/-\) /g, '')), `${onde} ainda tem número com sinal de menos:\n${texto}`);
    assert.ok(!texto.includes('-R$'), `${onde} ainda tem "-R$":\n${texto}`);
  }
  assert.ok(csv.includes("'= Receita operacional;("), `Receita operacional negativa sem parênteses no CSV:\n${csv}`);
  assert.ok(html.includes('<td class="v">(') , `nenhuma célula entre parênteses no PDF:\n${html}`);
});

test('notação: a % VGV do Resultado leva o SINAL; as demais são magnitude', () => {
  const p = calcularProforma(DEFICITARIO);
  const csv = csvProforma(ESTUDO, p, false);
  const linhaResultado = csv.split('\n').find((l) => l.startsWith("'= Resultado;"))!;
  assert.ok(linhaResultado.endsWith('%'), `linha do Resultado sem %: ${linhaResultado}`);
  assert.ok(linhaResultado.split(';')[2].startsWith('-'),
    `a margem negativa saiu POSITIVA na % VGV — o defeito do Math.abs: ${linhaResultado}`);
  // Uma linha de custo continua em magnitude (positiva), como na tela.
  const linhaTerreno = csv.split('\n').find((l) => l.startsWith('(-) Terreno;'))!;
  assert.ok(!linhaTerreno.split(';')[2].startsWith('-'), `custo ganhou % negativa: ${linhaTerreno}`);
});

test('notação: o símbolo "R$" não aparece nas células — o cabeçalho da coluna já o informa', () => {
  const p = calcularProforma(DEFICITARIO);
  const csv = csvProforma(ESTUDO, p, false);
  const html = htmlProforma(ESTUDO, p, false);
  // No CSV o cabeçalho é `Linha;R$;% VGV`; no PDF é a coluna `<td class="v">R$</td>`.
  assert.ok(csv.includes('Linha;R$;% VGV'));
  assert.equal(csv.split('R$').length - 1, 1, `"R$" aparece mais de uma vez no CSV:\n${csv}`);
  // No PDF o símbolo segue nos KPIs do topo (VGV), que não são células da
  // tabela — a asserção é sobre as células.
  const celulas = (html.match(/<td class="v">[^<]*<\/td>/g) ?? [])
    .filter((c) => c !== '<td class="v">R$</td>'); // o cabeçalho da coluna, que É o "R$"
  assert.ok(celulas.length > 5, 'o PDF precisa ter células de valor para o teste significar algo');
  for (const celula of celulas) {
    assert.ok(!celula.includes('R$'), `célula do PDF com "R$": ${celula}`);
  }
});

test('linha de custo que publica zero sai "0", sem parênteses: tela, CSV e PDF iguais', () => {
  // SEM_CAP não tem custo indireto: a linha publica zero nas três superfícies.
  const p = calcularProforma({ ...SEM_CAP, permuta_fisica_modo: undefined, permuta_fisica_area_m2: 0 });
  const linha = linhasProforma(p, false).find((r) => r.l === '= Custo indireto total');
  assert.ok(linha, 'a Proforma perdeu a linha de custo indireto');
  assert.equal(linha!.v, 0, 'o fixture precisa ter custo indireto zero para o teste significar algo');
  assert.equal(celulaProforma(linha!), '0');
  const csv = csvProforma(ESTUDO, p, false);
  const html = htmlProforma(ESTUDO, p, false);
  assert.match(csv, /= Custo indireto total"?;"?0"?;/);
  assert.match(html, /= Custo indireto total<\/td><td[^>]*>0<\/td>/);
  assert.ok(!csv.includes('(0)') && !html.includes('(0)'), 'zero saiu entre parênteses');
});

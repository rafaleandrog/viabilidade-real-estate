// #566: fim da permuta física por seleção de unidade (só m² e % área venda).
//
// `PERMUTA_UNIDADE`/`PERMUTA_FIS_NR` são exatamente o array que o template
// percorre para desenhar as badges (`cu.opcoes.map(...)`, em
// `_custoUnidade`) — testar o array direto não é "cobertura decorativa" no
// sentido que o CLAUDE.md acusa (função pura testada, nunca chamada pela
// tela): aqui não há gap de fiação possível, porque o template lê o MESMO
// objeto que o teste importa. Mutação — recolocar `{ valor: 'unidade', ... }`
// em qualquer um dos dois — deixa este teste vermelho.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PERMUTA_UNIDADE, PERMUTA_FIS_NR, modoEfetivo, colunasProduto, linhasCascataIncorporacao } from './tela-premissas.js';
import { comPctAlvFixado } from './produtos-alv.js';

/** Mesma função das outras suítes de fiação — comentário não pode fingir chamada. */
function semComentariosPremissas(conteudo: string): string {
  return conteudo
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((linha) => { const i = linha.indexOf('//'); return i === -1 ? linha : linha.slice(0, i); })
    .join('\n');
}
import type { ProformaInput } from './proforma.js';

test('#566: Permuta física (R/Loteamento) só oferece m² e % área de venda', () => {
  assert.deepEqual(PERMUTA_UNIDADE.opcoes.map((o) => o.valor), ['area_m2', 'pct_area_venda']);
  assert.ok(!PERMUTA_UNIDADE.opcoes.some((o) => o.valor === 'unidade'), 'badge "Unidade" voltou');
});

test('#566: Permuta física não residencial só oferece m² e % área de venda', () => {
  assert.deepEqual(PERMUTA_FIS_NR.opcoes.map((o) => o.valor), ['area_m2', 'pct_area_venda']);
  assert.ok(!PERMUTA_FIS_NR.opcoes.some((o) => o.valor === 'unidade'), 'badge "Unidade" voltou');
});

test('#566: modoEfetivo trata modo aposentado/desconhecido como o padrão do campo', () => {
  // Estudo salvo ANTES da migração 036 rodar: `permuta_fisica_modo` ainda é
  // 'unidade' — a tela não pode indexar `opcoes` fora do array nem travar.
  assert.equal(modoEfetivo(PERMUTA_UNIDADE, 'unidade'), 'area_m2');
  assert.equal(modoEfetivo(PERMUTA_FIS_NR, 'unidade'), 'area_m2');
  // Qualquer outro valor nunca visto (defensivo) cai no mesmo padrão.
  assert.equal(modoEfetivo(PERMUTA_UNIDADE, 'modo_inexistente'), 'area_m2');
  // Sem valor salvo (campo novo/nulo), usa o padrão declarado.
  assert.equal(modoEfetivo(PERMUTA_UNIDADE, undefined), PERMUTA_UNIDADE.padrao);
});

test('#566: modoEfetivo preserva um modo válido em uso (não força o padrão)', () => {
  assert.equal(modoEfetivo(PERMUTA_UNIDADE, 'pct_area_venda'), 'pct_area_venda');
  assert.equal(modoEfetivo(PERMUTA_FIS_NR, 'area_m2'), 'area_m2');
});

// #570 / #781 — colunas do grid de Produtos por tipo de empreendimento.
// no Loteamento.
//
// ⚠️ A prova mora AQUI, e não no harness de render, porque o harness só sabe
// exigir PRESENÇA (`exigir`/`minimo`): ele não conta células nem prova que algo
// está ausente. É o mesmo recurso que a #566 usou para provar que a Permuta
// física parou de oferecer "Unidade" — a lista é exportada e conferida direto.
test('#781/#784: o grid de Produtos cadastra por % da base e Unidades; áreas são calculadas — nos dois tipos', () => {
  const chaves = ['nome', 'tipo', 'pct', 'unidades', 'unidadesPermutadas', 'areaTotal', 'area', 'preco', 'vgv'];
  const lot = colunasProduto(true);
  const inc = colunasProduto(false);
  assert.deepEqual(lot.map((c) => c.chave), chaves);
  assert.deepEqual(inc.map((c) => c.chave), chaves);
  // A posição importa: é o que os casos de render medem pelo `colgroup`, e as duas
  // provas têm que concordar (Tipo logo depois de Nome, % logo depois de Tipo).
  assert.equal(inc.findIndex((c) => c.chave === 'tipo'), inc.findIndex((c) => c.chave === 'nome') + 1);
  assert.equal(inc.findIndex((c) => c.chave === 'pct'), inc.findIndex((c) => c.chave === 'tipo') + 1);
});

test('#784: os rótulos dizem a base do % de cada tipo', () => {
  const rot = (lot: boolean, chave: string) => colunasProduto(lot).find((c) => c.chave === chave)!.rotulo;
  assert.equal(rot(true, 'pct'), '% da ALV');
  assert.equal(rot(false, 'pct'), '% da área privativa fechada');
  assert.equal(rot(true, 'area'), 'Área média do lote');
  assert.equal(rot(false, 'area'), 'Área média');
});

// #698 — prova de FIAÇÃO: `linhasCascataIncorporacao` é a MESMA função que
// `_renderTabelaAreasIncorporacao` chama (`frontend/tela-premissas.ts`), então
// este teste quebra se o componente voltar a usar a Área do Terreno como base
// da coluna de %, em vez da Área Potencial (`terreno × coeficiente máximo`).
// Sem esta prova, só a função pura de `areas-cascata.ts` estaria coberta —
// exatamente a classe de defeito "a fiação, não o cálculo" do CLAUDE.md.
test('#698: linhasCascataIncorporacao usa a Área Potencial como base da %, não a Área do Terreno', () => {
  const entrada: ProformaInput = {
    tipo_empreendimento: 'incorporacao',
    origem_terreno: 'manual', terreno_manual_area: 5_760.27,
    coef_aproveitamento_maximo: 3,
  } as ProformaInput;
  // área potencial = 5.760,27 × 3 = 17.280,81 (o mesmo `tetoAproveitamentoM2` do KPI).
  const linhas = linhasCascataIncorporacao(
    { pvt_r_fechada: { modo: 'm2', valor: 14_481.94 } },
    5_760.27,
    entrada,
  );
  const porId = Object.fromEntries(linhas.map((l) => [l.id, l]));
  // Contra a Área do Terreno isso daria 100%; contra a Área Potencial, ~33,3%.
  assert.ok(Math.abs(porId.terreno.pctAncora1 - (5_760.27 / 17_280.81) * 100) < 0.01);
  assert.notEqual(Math.round(porId.terreno.pctAncora1), 100, 'regrediu para a base antiga (Área do Terreno)');
  // Contra a Área do Terreno isso daria 251,4% (o número real que motivou a #698).
  assert.ok(Math.abs(porId.pvt_r_fechada.pctAncora1 - (14_481.94 / 17_280.81) * 100) < 0.01);
});

test('#698: linhasCascataIncorporacao cai em 0% sem coeficiente máximo preenchido — sem divisão por zero', () => {
  const entrada: ProformaInput = {
    tipo_empreendimento: 'incorporacao', origem_terreno: 'manual', terreno_manual_area: 5_760.27,
  } as ProformaInput;
  const linhas = linhasCascataIncorporacao({ pvt_r_fechada: { modo: 'm2', valor: 100 } }, 5_760.27, entrada);
  const porId = Object.fromEntries(linhas.map((l) => [l.id, l]));
  assert.equal(porId.terreno.pctAncora1, 0);
  assert.equal(porId.pvt_r_fechada.pctAncora1, 0);
});

// Fiação da soma e do catálogo. O portão que recusa as Premissas com a soma aberta
// mora na gravação e é provado em `rascunho-gravacao.test.ts`.
const FONTE_TELA_ALV = readFileSync(new URL('./tela-premissas.ts', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n').map((l) => { const i = l.indexOf('//'); return i === -1 ? l : l.slice(0, i); })
  .join('\n');

test('#781/#784 fiação: adicionar produto espera o catálogo ser lido', () => {
  assert.match(FONTE_TELA_ALV, /_adicionarProduto = async \(\) => \{\s*if \(!this\._produtosLidos\) \{[\s\S]{0,200}?return;/,
    'o restante do produto novo seria calculado sobre o catálogo placeholder');
});

test('#781/#784 fiação: o restante do produto novo sai da base SALVA, com os produtos como estão na tela', () => {
  assert.ok(FONTE_TELA_ALV.includes('baseProdutosM2({ ...this._salvo,') && FONTE_TELA_ALV.includes('alocacaoAlv(this._produtosNaTela, this._basePersistida())'),
    'com o formulário, uma premissa de área não salva gravaria um % sobre ALV que o estudo não tem');
});

test('comPctAlvFixado: a edição de linha legada só fixa pct_alv com base positiva', () => {
  const legado = { id: 1, area_media_m2: 100, unidades: 10, pct_alv: null } as any;
  assert.deepEqual(comPctAlvFixado(legado, { nome: 'X' }, 4000), { nome: 'X', pct_alv: 25 });
  assert.deepEqual(comPctAlvFixado(legado, { nome: 'X' }, 0), { nome: 'X' },
    'sem esta guarda, base zero grava pct_alv = 0 e destrói a área legada da linha');
  assert.deepEqual(comPctAlvFixado({ ...legado, pct_alv: '40.0000' }, { nome: 'X' }, 4000), { nome: 'X' });
});

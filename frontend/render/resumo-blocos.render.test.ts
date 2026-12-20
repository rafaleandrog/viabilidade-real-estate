// Render do Resumo do Avançado (Rodada 18, fase 6): a ordem dos blocos, os
// KPIs de antes com o mesmo valor, o cartão "O que falta" com as oito etapas e
// o total da barra, os cliques e o recálculo. Ver o topo de
// `casos/resumo-blocos.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

async function medir(caso: string) {
  const a = await verificarRender({ caso, larguras: [1360] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const m = a.extra?.['1360'] as any;
  assert.ok(m, 'o caso não devolveu a medida' + relato(a));
  // O `Intl` separa "R$" do número com espaço inquebrável; as constantes
  // abaixo usam espaço comum.
  return JSON.parse(JSON.stringify(m).replace(/\u00a0/g, ' '));
}

/**
 * O que o Resumo mostrava ANTES desta fase, na mesma fixture
 * (`frontend/fixtures/estudo-avancado-respostas.ts`): rótulo, valor e variante
 * de cada `urbi-kpi`, lidos da tela antiga em Chromium antes da mudança.
 * Critério de aceite: todo KPI de hoje continua na tela, com o mesmo valor.
 */
const ANTES_COM_FUNDING = [
  ['VPL', 'R$ 6.663.172', 'sucesso'],
  ['TIR', '2.558,6% a.a.', 'sucesso'],
  ['Exposição máxima', 'R$ 4.288.228', 'erro'],
  ['VGV potencial', 'R$ 54.560.000', ''],
  ['Resultado', 'R$ 10.497.556', 'sucesso'],
  ['Margem de caixa', '20,8%', 'sucesso'],
  ['ROI sobre custo total', '25,9%', 'sucesso'],
];
const ANTES_LIVRE = [
  ['VPL', 'R$ 131.629', 'sucesso'],
  ['TIR', '12,3% a.a.', 'sucesso'],
  ['Exposição máxima', 'R$ 22.789.034', 'erro'],
  ['VGV potencial', 'R$ 54.560.000', ''],
  ['Resultado', 'R$ 7.869.280', 'sucesso'],
  ['Margem de caixa', '15,6%', 'sucesso'],
  ['ROI sobre custo total', '19,4%', 'sucesso'],
];

function conferirAntesDepois(kpis: string[][], antes: string[][]) {
  assert.equal(kpis.length, antes.length, `o Resumo mostra ${kpis.length} KPIs, antes eram ${antes.length}: ${JSON.stringify(kpis)}`);
  for (const [rotulo, valor, variante] of antes) {
    // O selo do Resultado leva a margem no rótulo; o resto mantém o rótulo.
    const achado = kpis.find(([r]) => r === rotulo || r.startsWith(`${rotulo} · `));
    assert.ok(achado, `o KPI "${rotulo}" saiu do Resumo: ${JSON.stringify(kpis)}`);
    assert.equal(achado[1], valor, `"${rotulo}" mudou de valor`);
    assert.equal(achado[2], variante, `"${rotulo}" mudou de variante`);
  }
}

const ORDEM_ESPERADA = [
  'selos', 'selos-mais', 'cartoes',
  'Fluxo de Caixa Acumulado | O que falta em cada etapa',
  'Fluxo de Caixa Mensal | [Composição dos custos]',
  'imagem',
];

const ETAPAS = ['resumo', 'empreendimento', 'custos', 'viabilidade', 'funding', 'resultados', 'cenarios', 'mercado'];

test('Resumo: os seis blocos na ordem, os KPIs de antes com o mesmo valor (com funding)', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  assert.deepEqual(m.ordem, ['nota', ...ORDEM_ESPERADA]);
  conferirAntesDepois(m.kpis, ANTES_COM_FUNDING);
  // Selos: VGV potencial · Resultado (com a margem) · TIR · Exposição máxima.
  assert.deepEqual(m.kpis.slice(0, 4).map((k: string[]) => k[0]),
    ['VGV potencial', 'Resultado · margem de caixa 20,8%', 'TIR', 'Exposição máxima']);
});

test('Resumo: os KPIs de antes com o mesmo valor, sem funding (Fluxo de Caixa Livre)', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos-livre');
  // Sem funding efetivo, sem a nota "após funding".
  assert.deepEqual(m.ordem, ORDEM_ESPERADA);
  conferirAntesDepois(m.kpis, ANTES_LIVRE);
});

test('Resumo: os quatro cartões de leitura, clicáveis, levam à etapa de cada um', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  assert.deepEqual(m.cartoes.map((c: any) => c.id), ['terreno', 'obra', 'vendas', 'funding']);
  for (const c of m.cartoes) {
    assert.equal(c.clicavel, true, `o cartão ${c.id} não é clicável`);
    assert.equal(c.textos.length, 2);
  }
  // Os números da fixture: terreno 9 mi de 40,58 mi de custo; obra 28 mi em 24
  // meses (jan/28 a dez/29, "Fim Obra" no mês 36); 80 unidades a 11.000/m²;
  // três operações de funding.
  assert.deepEqual(m.cartoes[0].textos, ['R$ 9.000.000', '22,2% do custo']);
  assert.deepEqual(m.cartoes[1].textos[0], 'R$ 28.000.000');
  assert.match(m.cartoes[1].textos[1], /^24 meses · término \w{3}\/\d{2}$/);
  assert.deepEqual(m.cartoes[2].textos, ['80 unidades', 'R$ 11.000,00/m²']);
  // O total captado: as três camadas de terceiros da torre do Funding, sem a
  // do incorporador (medido nesta fixture; o unitário confere a soma).
  assert.deepEqual(m.cartoes[3].textos, ['R$ 31.984.012', '3 fontes']);
  const daCartao = m.eventos.slice(0, m.eventos.findIndex((e: any) => e.tipo === 'marca'));
  assert.deepEqual(daCartao, [
    { tipo: 'viab:subaba-topo', detalhe: { aba: 'custos', sub: 'terreno' } },
    { tipo: 'viab:subaba-topo', detalhe: { aba: 'custos', sub: 'obra' } },
    { tipo: 'viab:subaba-topo', detalhe: { aba: 'viabilidade', sub: 'receitas' } },
    { tipo: 'viab:aba-topo', detalhe: { id: 'funding' } },
  ]);
});

test('Resumo: "O que falta" lista as oito etapas, e o total bate com a barra de etapas', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  const f = m.oQueFalta;
  assert.deepEqual(f.etapas, ETAPAS, 'a lista não tem as oito etapas na ordem da barra');
  assert.equal(f.clicavel, true);
  assert.ok(f.total > 0, 'a fixture devia ter pendência');
  assert.equal(f.total, f.totalDaBarra, `o total do cartão (${f.total}) não bate com a barra (${f.totalDaBarra})`);
  assert.equal(f.titulo, `O que falta em cada etapa · ${f.total} pendências`);
  // Cada linha: o badge do estado e o nome da etapa com a explicação.
  const badge: Record<string, [string, string]> = {
    concluida: ['Concluída', 'sucesso'], pendente: ['Pendente', 'alerta'], a_fazer: ['A fazer', 'padrao'],
  };
  f.desenho.forEach((d: any, i: number) => {
    assert.deepEqual([d.badge, d.cor], badge[f.estados[i]], `linha ${ETAPAS[i]}`);
    assert.equal(d.textos.length, 2);
  });
  assert.equal(f.viabilidade.estado, 'pendente');
  assert.equal(f.desenho[3].textos[1], f.viabilidade.texto);
});

test('Resumo: clicar na pendência de Viabilidade abre Viabilidade na sub-aba da pendência', { skip: pular ?? false }, async () => {
  for (const [caso, sub] of [['resumo-blocos', 'receitas'], ['resumo-subaba-financeiro', 'financeiro']]) {
    const m = await medir(caso);
    assert.equal(m.oQueFalta.viabilidade.subAba, sub, `${caso}: a fixture não pôs a pendência na sub-aba ${sub}`);
    const daLista = m.eventos[m.eventos.length - 1];
    assert.deepEqual(daLista, { tipo: 'viab:subaba-topo', detalhe: { aba: 'viabilidade', sub } }, caso);
    assert.deepEqual(m.aberta, { pagina: 'viabilidade', subAba: sub }, `${caso}: a tela não abriu Viabilidade › ${sub}`);
  }
});

test('Resumo: voltar ao Resumo depois de uma gravação mostra o número novo', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  assert.equal(m.resultadoAntes, 'R$ 10.497.556');
  assert.ok(m.resultadoDepois && m.resultadoDepois !== m.resultadoAntes,
    `o Resultado não mudou depois de a obra custar R$ 1 mi a mais: ${m.resultadoAntes} → ${m.resultadoDepois}`);
});

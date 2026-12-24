// Render do Resumo do Avançado em três abas: o que há em cada uma, os KPIs antes
// do funding e sem repetir a faixa fixa, os dois gráficos na mesma largura, o
// benchmark, os endereços antigos, "O que falta", os cliques e o recálculo. Ver o topo de
// `casos/resumo-blocos.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

async function medir(caso: string, largura = 1360) {
  const a = await verificarRender({ caso, larguras: [largura] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const m = a.extra?.[String(largura)] as any;
  assert.ok(m, 'o caso não devolveu a medida' + relato(a));
  // O `Intl` separa "R$" do número com espaço inquebrável; as constantes
  // abaixo usam espaço comum.
  return JSON.parse(JSON.stringify(m).replace(/\u00a0/g, ' '));
}

/**
 * Os KPIs do Resumo na fixture (`frontend/fixtures/estudo-avancado-respostas.ts`):
 * rótulo, valor e variante. São ANTES do funding, então valem com e sem as
 * operações — é o que os dois testes abaixo provam.
 */
const KPIS_ESPERADOS = [
  ['VGV potencial', 'R$ 54.560.000', ''],
  ['VPL', 'R$ 131.629', 'sucesso'],
  ['Payback', 'jan/2031', ''],
  ['ROI', '19,4%', 'sucesso'],
  ['Preço médio/m²', 'R$ 11.000', ''],
  ['Área privativa', '4.960 m²', ''],
];

const ORDEM_ESPERADA = {
  proforma: ['proforma'],
  indicadores: ['fileira-kpis', 'Fluxo de caixa acumulado', 'Fluxo de caixa mensal', 'Indicadores e benchmark', 'custos-e-leitura'],
  pendencias: ['O que falta em cada etapa'],
};

const ETAPAS = ['resumo', 'empreendimento', 'custos', 'viabilidade', 'funding', 'resultados', 'cenarios', 'mercado'];

test('Resumo: três abas, cada bloco na sua, e os KPIs antes do funding (com operações)', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  assert.deepEqual(m.abasDoResumo, { rotulos: ['Proforma', 'Indicadores', `Pendências · ${m.oQueFalta.total}`], ativa: 'indicadores' });
  assert.deepEqual(m.ordem, ORDEM_ESPERADA);
  assert.equal(m.proforma.graficos, 0, 'sobrou gráfico embaixo da Proforma');
  assert.deepEqual(m.kpis, KPIS_ESPERADOS);
});

test('Resumo: os mesmos KPIs sem operação nenhuma', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos-livre');
  assert.deepEqual(m.ordem, ORDEM_ESPERADA);
  assert.deepEqual(m.kpis, KPIS_ESPERADOS);
});

test('Resumo › Proforma: as linhas e os números da tabela, na ordem', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  const l = m.proforma.linhas as string[][];
  assert.match(l[0][0], /^Receita bruta/);
  assert.equal(l.at(-1)![0], '= Resultado');
  assert.deepEqual(l.at(-1)!.slice(1, 2), ['7.869.280']);
  assert.ok(l.some((x) => /funding/i.test(x[0])), 'a linha informativa do funding não chegou à Proforma do Resumo');
  // As tipologias do estudo chegam à tabela: sem elas a linha perde o nome e a área.
  assert.equal(m.proforma.permuta, 'Permuta física: 6 unidade(s) (6 Torre A) — 372 m² residencial.');
});

for (const largura of [1360, 900, 390]) {
  test(`Resumo › Indicadores: os dois gráficos na mesma largura, na mesma margem e com 360px ou mais (${largura}px)`, { skip: pular ?? false }, async () => {
    const { acumulado, mensal } = (await medir('resumo-blocos', largura)).graficos;
    assert.deepEqual(acumulado, mensal);
    assert.deepEqual(acumulado.cortados, [], 'texto do gráfico cortado na borda');
    assert.ok(acumulado.altura >= 360 && acumulado.altura <= 400, `altura ${acumulado.altura}px`);
    assert.ok(acumulado.largura >= acumulado.espaco, 'o desenho não ocupa o cartão inteiro');
    assert.ok(acumulado.espaco >= acumulado.corpo - 80, `o cartão do gráfico (${acumulado.espaco}px) não vai de ponta a ponta (${acumulado.corpo}px)`);
  });
}

test('Resumo › Indicadores: benchmark com barra e situação, sem repetir a margem da faixa fixa', { skip: pular ?? false }, async () => {
  const b = (await medir('resumo-blocos')).benchmark;
  assert.deepEqual(b.map((x: any) => x.campo), ['resultado_final', 'margem_liquida', 'roi', 'custo_obras_vgv']);
  const [resultado, margem, roi, obras] = b;
  assert.equal(resultado.barra, null);
  assert.deepEqual(resultado.textos, ['Resultado final', 'Sem referência']);
  assert.deepEqual(margem.textos, ['Margem líquida', 'Dentro da referência\nReferência: a partir de 12,0%']);
  assert.equal(margem.barra.cor, 'sucesso');
  assert.equal(margem.barra.limiar, 0.3);
  assert.equal(margem.barra.rotulo, 'Margem líquida: Dentro da referência');
  assert.ok(margem.barra.valor > 0.38 && margem.barra.valor < 0.4, String(margem.barra.valor));
  assert.deepEqual(roi.textos, ['ROI · 19,4%', 'Acima da referência · fora da escala\nReferência: até 5,0%']);
  assert.deepEqual([roi.barra.cor, roi.barra.valor], ['erro', 1]);
  assert.match(obras.textos[0], /^Obras \/ VGV do incorporador · \d+,\d%$/);
  assert.equal(obras.barra, null);
});

test('Resumo › Indicadores: os quatro indicadores do benchmark numa linha só na tela larga, empilhados no celular', { skip: pular ?? false }, async () => {
  assert.equal((await medir('resumo-blocos', 1360)).linhasBenchmark, 1);
  assert.equal((await medir('resumo-blocos', 390)).linhasBenchmark, 4);
});

test('Resumo: a aba vai para a URL, e os endereços antigos abrem a Proforma', { skip: pular ?? false }, async () => {
  const m = await medir('resumo-blocos');
  assert.deepEqual(m.idas, [{ aba: 'resumo', sub: 'pendencias' }]);
  assert.deepEqual(m.depoisDoClique, { pagina: 'resumo', aba: 'pendencias' });
  assert.deepEqual(m.enderecos, {
    proformaAntiga: { pagina: 'resumo', aba: 'proforma' },
    resultados: { pagina: 'fluxo', aba: null, tabelas: 1 },
    indicadores: { pagina: 'resumo', aba: 'indicadores' },
  });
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
  assert.equal(f.titulo, 'O que falta em cada etapa', 'a quantidade fica no nome da aba');
  assert.ok(f.desenho.every((d: any) => d.respiro), 'a lista não dá espaço às linhas: sem o hospedeiro elas ficam coladas');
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
  assert.equal(m.roiAntes, '19,4%');
  assert.ok(m.roiDepois && m.roiDepois !== m.roiAntes,
    `o ROI não mudou depois de a obra custar R$ 1 mi a mais: ${m.roiAntes} → ${m.roiDepois}`);
});

test('Resumo: trocar de estudo tira os números do anterior na hora e volta para a Proforma', { skip: pular ?? false }, async () => {
  const { troca } = await medir('resumo-blocos');
  assert.deepEqual(troca.noMeio, { kpis: 0, carregando: true });
  assert.equal(troca.aba, 'proforma');
  assert.equal(troca.vgv, 'R$ 59.520.000');
});

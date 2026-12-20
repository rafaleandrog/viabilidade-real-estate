// O que o Resumo mostra além dos KPIs (Rodada 18, fase 6): os cartões de
// leitura e as linhas de "O que falta em cada etapa". Ver `resumo-leitura.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cartoesDeLeitura, linhasOQueFalta, rotuloTotalPendencias, temImagemPrincipal, DESTINO_CARTAO,
} from './resumo-leitura.js';
import { abasDasEtapas } from './etapas-barra.js';
import { ETAPAS, type EtapaId, type SituacaoEtapa } from './etapas-estado.js';
import { CATEGORIAS_DATA_ROOM, CHECKLIST_DATA_ROOM } from './data-room.js';
import { calcularFluxo } from './fluxo-caixa-motor.js';
import { CRONO, DATA_INICIO, RECEITAS, CUSTOS } from './render/casos/dados.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';
import { fluxoAoVivo } from './indicadores-ao-vivo.js';
import { camadasDoStack, indicadoresEstrutura } from './funding-estrutura.js';

const situacao = (estado: SituacaoEtapa['estado'], pendencias: { mensagem: string; subAba?: string }[] = []): SituacaoEtapa => ({
  estado, pendencias: pendencias.map((p) => ({ etapa: 'viabilidade' as EtapaId, codigo: 'X', ...p })),
});

const SITUACOES: Record<EtapaId, SituacaoEtapa> = {
  resumo: situacao('concluida'),
  empreendimento: situacao('pendente', [{ mensagem: 'Falta a data de início do projeto', subAba: 'cronograma' }]),
  custos: situacao('concluida'),
  viabilidade: situacao('pendente', [
    { mensagem: 'Falta a taxa de desconto do estudo', subAba: 'financeiro' },
    { mensagem: 'Falta aplicar a Absorção de vendas do grupo A', subAba: 'receitas' },
  ]),
  funding: situacao('concluida'),
  resultados: situacao('concluida'),
  cenarios: situacao('a_fazer'),
  mercado: situacao('pendente', [{ mensagem: 'Falta escolher a região monitorada do estudo' }]),
};

test('linhasOQueFalta: as oito etapas na ordem da barra, com a primeira pendência e a sub-aba dela', () => {
  const { linhas, total } = linhasOQueFalta(SITUACOES);
  assert.deepEqual(linhas.map((l) => l.etapa), ETAPAS.map((e) => e.id));
  assert.equal(total, 4);
  const viab = linhas.find((l) => l.etapa === 'viabilidade')!;
  assert.deepEqual(viab, {
    etapa: 'viabilidade', rotulo: 'Viabilidade', estado: 'pendente', pendencias: 2,
    texto: 'Falta a taxa de desconto do estudo · e mais 1', subAba: 'financeiro',
  });
  // Pendência sem sub-aba (Análise de mercado não tem sub-abas): sem `subAba`.
  assert.equal('subAba' in linhas.find((l) => l.etapa === 'mercado')!, false);
  assert.equal(linhas[0].texto, 'Leitura do estudo, sem campos a preencher');
  assert.equal(linhas.find((l) => l.etapa === 'cenarios')!.texto, 'Ainda não começou');
  assert.equal(linhas.find((l) => l.etapa === 'custos')!.texto, 'Nada pendente');
});

test('linhasOQueFalta: o total é o que a barra de etapas soma nos rótulos', () => {
  const paginas = ETAPAS.map((e) => ({ id: e.pagina, label: e.rotulo }));
  const daBarra = abasDasEtapas(paginas, SITUACOES)
    .reduce((t, a) => t + Number(/ · (\d+) pendências?$/.exec(a.label)?.[1] ?? 0), 0);
  assert.equal(linhasOQueFalta(SITUACOES).total, daBarra);
});

test('rotuloTotalPendencias: singular, plural e zero', () => {
  assert.equal(rotuloTotalPendencias(0), 'Nenhuma pendência');
  assert.equal(rotuloTotalPendencias(1), '1 pendência');
  assert.equal(rotuloTotalPendencias(3), '3 pendências');
});

test('DESTINO_CARTAO: cada cartão leva a uma etapa que existe, e a sub-aba é da página dela', () => {
  const ids = new Set(ETAPAS.map((e) => e.id));
  for (const d of Object.values(DESTINO_CARTAO)) assert.ok(ids.has(d.etapa), d.etapa);
  assert.deepEqual(DESTINO_CARTAO.terreno, { etapa: 'custos', subAba: 'terreno' });
  assert.deepEqual(DESTINO_CARTAO.vendas, { etapa: 'viabilidade', subAba: 'receitas' });
});

/** O slug público de cada página é o id da etapa: é por ele que o Resumo navega. */
test('o id de cada etapa é o slug público da página (custos → obra, resultados → fluxo)', () => {
  const slugDaPagina: Record<string, string> = { obra: 'custos', fluxo: 'resultados' };
  for (const e of ETAPAS) assert.equal(e.id, slugDaPagina[e.pagina] ?? e.pagina, e.id);
});

function calc() {
  return calcularFluxo({
    dataInicio: DATA_INICIO, taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, cronograma: CRONO,
    linhasReceita: RECEITAS, linhasCusto: CUSTOS, curvas: [], areaTerreno: 4_800, ret: { ativo: true, pct: 4 },
  });
}

test('cartoesDeLeitura: terreno, obra, vendas e funding sem operação', () => {
  const c = calc();
  const l = cartoesDeLeitura({ calc: c, livre: c, funding: null, fundingIlegivel: false, receitas: RECEITAS, crono: CRONO });
  const total = c.linhasCusto.reduce((s, x) => s + x.total, 0);
  assert.equal(l.terreno.custo, 9_000_000);
  assert.equal(l.terreno.pctDoCusto, (9_000_000 / total) * 100);
  assert.equal(l.obra.custo, 28_000_000);
  assert.equal(l.obra.duracaoMeses, 24);
  // "Fim Obra" no mês 13 + 24 − 1 = 36, o mesmo marco dos gráficos de fluxo.
  assert.equal(l.obra.termino, c.meses[36]);
  assert.equal(l.vendas.unidades, 80);
  assert.equal(l.vendas.precoM2, 11_000);
  assert.deepEqual(l.funding, { captado: 0, fontes: 0 });
});

test('cartoesDeLeitura: com funding, o captado é a soma das camadas de terceiros, sem a do incorporador', () => {
  const dados = respostasEstudoAvancado(true);
  const fv = fluxoAoVivo(dados, dados.operacoesFunding.dados);
  const l = cartoesDeLeitura({
    calc: fv.calc, livre: fv.livre, funding: fv.fundingCalc, fundingIlegivel: false,
    receitas: dados.receitas.dados, crono: dados.cronograma.dados,
  });
  const camadas = camadasDoStack(fv.fundingCalc, indicadoresEstrutura(fv.livre, fv.fundingCalc));
  const terceiros = camadas.filter((c) => c.tipo !== 'incorporador').reduce((s, c) => s + c.valor, 0);
  const incorporador = camadas.find((c) => c.tipo === 'incorporador')!.valor;
  assert.equal(l.funding!.fontes, 3);
  assert.ok(terceiros > 0 && incorporador > 0, 'a fixture devia ter as duas partes');
  assert.equal(l.funding!.captado, terceiros);
});

test('cartoesDeLeitura: funding ilegível não vira zero; sem custo e sem obra, sem base', () => {
  const c = calc();
  const ilegivel = cartoesDeLeitura({ calc: c, livre: c, funding: null, fundingIlegivel: true, receitas: RECEITAS, crono: CRONO });
  assert.equal(ilegivel.funding, null);
  const vazio = cartoesDeLeitura({
    calc: { linhasCusto: [], meses: [] }, livre: { fluxoMensal: [] }, funding: null,
    fundingIlegivel: false, receitas: [], crono: [],
  });
  assert.equal(vazio.terreno.pctDoCusto, null);
  assert.deepEqual(vazio.obra, { custo: 0, duracaoMeses: null, termino: null });
  assert.deepEqual(vazio.vendas, { unidades: 0, precoM2: null });
});

test('temImagemPrincipal: o item "Imagem principal" do checklist presente', () => {
  const checklist = (estado: string) => Object.fromEntries(CATEGORIAS_DATA_ROOM.map(({ id }) => [
    id, CHECKLIST_DATA_ROOM[id].map((m) => ({ rotulo: m.rotulo, estado: m.tipo === 'imagem_principal' ? estado : 'pendente' })),
  ])) as any;
  assert.equal(temImagemPrincipal(checklist('presente')), true);
  assert.equal(temImagemPrincipal(checklist('pendente')), false);
  assert.equal(temImagemPrincipal(checklist('indisponivel')), false);
  assert.equal(temImagemPrincipal(undefined), false);
});

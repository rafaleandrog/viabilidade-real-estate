// A barra de etapas do Avançado (Rodada 18, fase 4): da leitura ao que o
// `urbi-abas` desenha. A fiação na tela está em `nav-avancado.test.ts` e no
// caso de render `paginas-celular-avancado`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  abasDasEtapas, carregarExtrasEtapas, entradaDasEtapas, rotuloDaEtapa, situacoesDasEtapas,
  vizinhasDaPagina, ICONE_ETAPA, PAGINAS_COM_RODAPE, type LeitoresExtras,
} from './etapas-barra.js';
import { ETAPAS, type SituacaoEtapa } from './etapas-estado.js';
import { fluxoAoVivo } from './indicadores-ao-vivo.js';
import { divergenciasDoFluxo } from './divergencias-estudo.js';
import { impostoDoEstudoAvancado } from './fluxo-shared.js';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';

const FALHA = { erro: 'FALHA', mensagem: 'indisponível' };
const PAGINAS = ETAPAS.map((e) => ({ id: e.pagina, label: e.rotulo }));

// ── rótulo e ícone ─────────────────────────────────────────────────────────

test('rótulo: pendente leva a contagem e a palavra; concluída e a fazer, só o nome', () => {
  const p = (n: number): SituacaoEtapa => ({
    estado: 'pendente',
    pendencias: Array.from({ length: n }, (_, i) => ({ etapa: 'viabilidade', codigo: `X${i}`, mensagem: `m${i}` })),
  });
  assert.equal(rotuloDaEtapa('Viabilidade', p(1)), 'Viabilidade · 1 pendência');
  assert.equal(rotuloDaEtapa('Viabilidade', p(3)), 'Viabilidade · 3 pendências');
  assert.equal(rotuloDaEtapa('Custos', { estado: 'concluida', pendencias: [] }), 'Custos');
  assert.equal(rotuloDaEtapa('Cenários', { estado: 'a_fazer', pendencias: [] }), 'Cenários');
  assert.equal(rotuloDaEtapa('Resumo'), 'Resumo');
});

test('abas: ✓ na concluída, ! e ponto de aviso na pendente, nada na a fazer', () => {
  const situacoes = situacoesDasEtapas(null, { cenariosSalvos: [], analiseMercado: undefined })!;
  // Sem nada do contexto: Resumo concluída (é leitura), Funding a fazer
  // (operações não lidas), Cenários a fazer (nenhum salvo).
  const abas = abasDasEtapas(PAGINAS, situacoes);
  const por = (id: string) => abas.find((a) => a.id === id)!;
  assert.deepEqual(por('resumo'), { id: 'resumo', label: 'Resumo', icone: ICONE_ETAPA.concluida });
  assert.deepEqual(por('cenarios'), { id: 'cenarios', label: 'Cenários' });

  const comPendencia = abasDasEtapas(PAGINAS, {
    ...situacoes,
    viabilidade: { estado: 'pendente', pendencias: [{ etapa: 'viabilidade', codigo: 'A', mensagem: 'a' }] },
  });
  assert.deepEqual(comPendencia.find((a) => a.id === 'viabilidade'), {
    id: 'viabilidade', label: 'Viabilidade · 1 pendência', icone: ICONE_ETAPA.pendente, dot: 'aviso',
  });
});

test('abas: antes da primeira leitura, só os nomes — nenhum sinal inventado', () => {
  assert.equal(situacoesDasEtapas(null, null), null);
  assert.deepEqual(abasDasEtapas(PAGINAS, null), PAGINAS.map((p) => ({ id: p.id, label: p.label })));
});

test('abas: a situação chega pela página interna (Custos = obra, Resultados = fluxo)', () => {
  const situacoes = situacoesDasEtapas(null, {})!;
  const pend: SituacaoEtapa = { estado: 'pendente', pendencias: [{ etapa: 'custos', codigo: 'C', mensagem: 'c' }] };
  const abas = abasDasEtapas(PAGINAS, { ...situacoes, custos: pend, resultados: pend });
  assert.equal(abas.find((a) => a.id === 'obra')!.dot, 'aviso');
  assert.equal(abas.find((a) => a.id === 'fluxo')!.dot, 'aviso');
});

// ── entrada ─────────────────────────────────────────────────────────────────

test('entrada: com todas as leituras, o fluxo e as divergências saem da montagem do painel e da lista da Reconciliação', () => {
  const dados = respostasEstudoAvancado(true);
  const e = entradaDasEtapas(dados, {});
  assert.ok(e.fluxo, 'o fluxo não foi montado');
  const fv = fluxoAoVivo(dados, dados.operacoesFunding.dados);
  assert.ok(fv.fundingCalc, 'a fixture tem funding efetivo');
  // A MESMA lista, com as mesmas entradas que a Reconciliação passa sem filtro.
  const esperado = divergenciasDoFluxo({
    estudo: dados.estudo, receitas: dados.receitas.dados, receitasDoCalculo: dados.receitas.dados,
    custos: dados.custos.dados, custosDaReserva: dados.custos.dados, tipologias: dados.tipologias.dados,
    cronograma: dados.cronograma.dados, imposto: impostoDoEstudoAvancado(dados.parametros),
    calc: fv.livre, fundingCalc: fv.fundingCalc, receitaLiquida: fv.receitaLiquida,
  });
  assert.deepEqual(e.divergencias, esperado);
  assert.equal(e.gruposReceita, dados.receitas.dados);
  assert.equal(e.operacoesFunding, dados.operacoesFunding.dados);
});

test('entrada: leitura que falhou fica "não lida", e o fluxo não é montado sem ela', () => {
  for (const chave of ['receitas', 'custos', 'curvas', 'cronograma', 'parametros', 'tipologias', 'operacoesFunding'] as const) {
    const dados = { ...respostasEstudoAvancado(true), [chave]: FALHA };
    const e = entradaDasEtapas(dados, {});
    assert.equal(e.fluxo, undefined, `${chave}: fluxo montado sobre leitura faltante`);
    assert.equal(e.divergencias, undefined, `${chave}: divergências sobre leitura faltante`);
  }
  const e = entradaDasEtapas({ ...respostasEstudoAvancado(true), receitas: FALHA }, {});
  assert.equal(e.gruposReceita, undefined);
  // E a etapa que dependia dela não conclui.
  assert.notEqual(situacoesDasEtapas({ ...respostasEstudoAvancado(true), receitas: FALHA }, {})!.viabilidade.estado, 'concluida');
});

test('entrada: as leituras extras passam como vieram', () => {
  const extras = { cenariosSalvos: [{ id: 1 }], analiseMercado: { analise: null, regiao: null } };
  const e = entradaDasEtapas(null, extras);
  assert.deepEqual(e, extras);
});

// ── leituras extras ────────────────────────────────────────────────────────

function leitores(sobre: Partial<Record<keyof LeitoresExtras, any>> = {}): LeitoresExtras {
  const padrao: Record<keyof LeitoresExtras, any> = {
    documentos: { dados: [] },
    apelo: { documentos: [] },
    mercado: { analise: { id: 1 }, regiao: { id: 2 } },
    cenarios: { dados: [{ id: 3 }] },
  };
  const r = { ...padrao, ...sobre };
  return {
    documentos: async () => (r.documentos instanceof Error ? Promise.reject(r.documentos) : r.documentos),
    apelo: async () => (r.apelo instanceof Error ? Promise.reject(r.apelo) : r.apelo),
    mercado: async () => (r.mercado instanceof Error ? Promise.reject(r.mercado) : r.mercado),
    cenarios: async () => (r.cenarios instanceof Error ? Promise.reject(r.cenarios) : r.cenarios),
  };
}

test('extras: mercado, cenários e checklist lidos', async () => {
  const x = await carregarExtrasEtapas(1, leitores());
  assert.deepEqual(x.analiseMercado, { analise: { id: 1 }, regiao: { id: 2 } });
  assert.deepEqual(x.cenariosSalvos, [{ id: 3 }]);
  // Sem nenhum documento: os itens do Empreendimento ficam pendentes.
  assert.ok(x.checklistDataRoom!.projeto.every((i) => i.estado === 'pendente'));
});

test('extras: leitura com erro (ou que lança) fica de fora, e o checklist marca a fonte como não verificada', async () => {
  const x = await carregarExtrasEtapas(1, leitores({
    documentos: FALHA, mercado: FALHA, cenarios: new Error('rede'),
  }));
  assert.equal(x.analiseMercado, undefined);
  assert.equal(x.cenariosSalvos, undefined);
  assert.ok(x.checklistDataRoom!.projeto.every((i) => i.estado === 'indisponivel'));
  // E a etapa Empreendimento não conclui por isso.
  assert.notEqual(situacoesDasEtapas(respostasEstudoAvancado(true), x)!.empreendimento.estado, 'concluida');
});

// ── rodapé ─────────────────────────────────────────────────────────────────

test('rodapé: só nas quatro páginas de preenchimento, com as vizinhas pela ordem da barra', () => {
  assert.deepEqual([...PAGINAS_COM_RODAPE], ['empreendimento', 'obra', 'viabilidade', 'funding']);
  assert.deepEqual(vizinhasDaPagina(PAGINAS, 'empreendimento'), {
    anterior: { id: 'resumo', label: 'Resumo' }, seguinte: { id: 'obra', label: 'Custos' },
  });
  assert.deepEqual(vizinhasDaPagina(PAGINAS, 'funding'), {
    anterior: { id: 'viabilidade', label: 'Viabilidade' }, seguinte: { id: 'fluxo', label: 'Resultados' },
  });
  assert.deepEqual(vizinhasDaPagina(PAGINAS, 'inexistente'), { anterior: null, seguinte: null });
});

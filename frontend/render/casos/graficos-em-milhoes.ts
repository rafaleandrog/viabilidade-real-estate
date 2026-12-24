// Caso de render: os três gráficos de reais cheios vão em R$ milhões (issue 1141) — os dois do Avanço da
// obra (Custos) e a Alavancagem mês a mês (Funding). A divisão tem teste próprio; aqui o que se mede é
// se a TELA a chama e pede `formato="numero"`: voltar a `moeda` cortaria o rótulo do eixo.

import '../../tela-fluxo-custos.js';
import '../../tela-funding.js';
import { CRONO, estadoFundingCarregado, forcarEstado } from './dados.js';

const custo = (id: number, categoria: string, valor: number) => ({
  id, estudo_id: 1, grupo: 'obra', categoria, subcategoria: null,
  orcamento_valor: valor, orcamento_valor_canonico: null, orcamento_unidade: 'rs',
  cronograma_evento: 'obra', fase_ancora_id: null, inicio_mes: 0, duracao_meses: 1,
  ordem: id, distribuicao_modo: 'fixo', curva_id: null,
  permuta_tipologia_id: null, permuta_quantidade: 0,
  permuta_financeira_deduzir_imposto: false, permuta_financeira_deduzir_corretagem: false,
});

const FAP = {
  id: 2, ordem: 0, tipo: 'financiamento_producao', nome: 'Financiamento à produção',
  taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80,
  amortizar_com_caixa_disponivel: true, ativo: true,
};

async function custos(raiz: HTMLElement, linhas: any[], id: string): Promise<void> {
  const el = document.createElement('viab-fluxo-custos');
  el.id = id;
  forcarEstado(el, {
    estudo: { nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' },
    editavel: true, grupo: 'obra', carregando: false, carregado: true,
    custosSalvos: linhas, linhasReceita: [],
    ctxCusto: { areaPrivativaTotal: 1000, areaTerreno: 0, vgvTotal: 2e9, vgvVendavel: 2e9, receitaTotal: 2e9 },
    tipologiasCatalogo: [], curvas: [], fasesCronograma: [], crono: CRONO, dataInicio: 'jan/2027',
  });
  raiz.appendChild(el);
  await (el as any).updateComplete;
}

async function funding(raiz: HTMLElement, ops: any[], id: string): Promise<void> {
  const el = document.createElement('viab-funding') as any;
  el.id = id;
  forcarEstado(el, {
    estudo: { nivel_analise: 'avancado' }, carregando: false, ...estadoFundingCarregado(ops),
    editavel: true, aba: 'financiamento-producao',
  });
  raiz.appendChild(el);
  el._recalcular();
  await el.updateComplete;
}

const grafico = (el: any, seletor: string) => {
  const g = el.shadowRoot.querySelector(seletor) as any;
  if (!g) return null;
  return {
    formato: g.getAttribute('formato'),
    titulo: g.getAttribute('titulo') ?? g.parentElement.querySelector('h4')?.textContent?.trim() ?? null,
    series: g.series.map((s: any) => s.valores as number[]),
  };
};

export const caso = {
  nome: 'graficos-em-milhoes',
  exigir: [
    { seletor: 'urbi-grafico-colunas', minimo: 1 },
    { seletor: 'urbi-grafico-area', minimo: 1 },
    { seletor: 'urbi-grafico-linha.grafico-fap', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grafico-area.categorias',
    'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
    'urbi-grafico-area.series',
    'urbi-grafico-colunas.categorias',
    'urbi-grafico-colunas.empilhado',
    'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-colunas.series',
    'urbi-grafico-linha.categorias',
    'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda',
    'urbi-grafico-linha.series',
    'urbi-grafico-linha.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-input.label',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio',
    'urbi-tabela.responsivo',
    'urbi-toggle.ariaLabel',
    'urbi-toggle.checked',
  ] as string[],
  async montar(raiz: HTMLElement): Promise<void> {
    // Nove dígitos com a Gestão empilhada; e, à parte, um estorno: o primitivo recusa negativo empilhado.
    await custos(raiz, [custo(1, 'Construção', 987_654_321), custo(2, 'Gestão da obra', 123_456_789)], 'custos');
    await custos(raiz, [custo(1, 'Construção', -123_456_789)], 'custos-negativo');
    await custos(raiz, [custo(1, 'Construção', 987_654_321), custo(2, 'Gestão da obra', -123_456_789)], 'custos-estorno');
    await custos(raiz, [], 'custos-vazio');
    await funding(raiz, [FAP], 'funding');
    await funding(raiz, [], 'funding-sem-operacao');
    for (const id of ['#custos', '#custos-estorno']) {
      const tela = raiz.querySelector(id) as any;
      tela.incluirGestaoObra = true;
      await tela.updateComplete;
    }
  },
  async medir(raiz: HTMLElement) {
    const q = (id: string) => raiz.querySelector(`#${id}`) as any;
    const serie = q('funding').funding.operacoes.find((s: any) => s.operacao.tipo === 'financiamento_producao');
    const d = serie.diagnostico;
    return {
      mensal: grafico(q('custos'), 'urbi-grafico-colunas'),
      acumulado: grafico(q('custos'), 'urbi-grafico-area'),
      negativo: { ...grafico(q('custos-negativo'), 'urbi-grafico-colunas'), empilhado: q('custos-negativo').shadowRoot.querySelector('urbi-grafico-colunas').hasAttribute('empilhado') },
      empilhados: ['custos', 'custos-estorno'].map((id) => {
        const g = q(id).shadowRoot.querySelector('urbi-grafico-colunas');
        return [g.series.length, g.hasAttribute('empilhado')];
      }),
      funding: grafico(q('funding'), 'urbi-grafico-linha.grafico-fap'),
      motor: [d.custoElegivelAcumulado, d.liberacaoAcumulada, serie.saldo, serie.saidas] as number[][],
      vazios: [
        !!q('custos-vazio').shadowRoot.querySelector('urbi-grafico-colunas, urbi-grafico-area'),
        !!q('funding-sem-operacao').shadowRoot.querySelector('urbi-grafico-linha.grafico-fap'),
      ],
    };
  },
};

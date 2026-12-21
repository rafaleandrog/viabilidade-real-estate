// Caso de render: a PÁGINA ÚNICA do Funding — avisos, totais, operações em
// linhas e a estrutura de capital, nesta ordem, sem abas.
//
// ⚠️ O que este caso existe para pegar, e nenhuma outra camada pega. Os testes
// de `frontend/funding-pagina.test.ts` e `funding-cartao-dados.test.ts` provam
// a PARTIÇÃO dos tipos e o CONTEÚDO de cada linha (funções puras). Nenhum dos
// dois enxerga se a tela MONTA a lista, os totais e a estrutura — é a classe de
// defeito nº 1 do `CLAUDE.md`, "o defeito mora na FIAÇÃO, não no cálculo".
//
// O `exigir` abaixo é a prova de montagem: os quatro totais, a torre e a tabela
// da sequência (apagar `_renderEstrutura` ou `_renderTotais` em `render()` o
// deixa vermelho) e as linhas desenhadas (`desenharLinhas` chama o
// `render_item` que a tela entrega à lista; o stub da lista não o chama).
// `medir()` lê a ORDEM dos blocos da página, a lista (ids e ordem de
// senioridade, com o Financiamento à produção por último), que nenhuma `urbi-abas`
// sobrou e a geometria nos dois temas.

import '../../tela-funding.js';
import type { OperacaoFunding } from '../../funding-motor.js';
import { desenharLinhas, estadoFundingCarregado, forcarEstado, linhasDe, listaDoStubRedesenha } from './dados.js';

const OPERACOES: (OperacaoFunding & { id: number; ordem: number })[] = [
  {
    id: 1, ordem: 0, tipo: 'divida', nome: 'Capital de giro',
    valor: 5_000_000, inicio_mes: 0, distribuir_aporte: true, aporte_meses: 3,
    taxa_anual: 20, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12,
  },
  {
    id: 2, ordem: 1, tipo: 'financiamento_producao', nome: 'Financiamento à produção',
    taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80,
    // Desligado: o gráfico da aba dele (montada junto, porque o stub de
    // urbi-abas não esconde a aba inativa) não é o que este caso mede.
    amortizar_com_caixa_disponivel: true, ativo: false,
  } as any,
  {
    id: 3, ordem: 2, tipo: 'equity', nome: 'Investidor com um nome bem comprido para testar a quebra',
    valor: 3_000_000, inicio_mes: 0, modo_retorno: 'permuta_financeira', pct_retorno: 15,
  } as any,
];

export const caso = {
  nome: 'funding-pagina',
  exigir: [
    { seletor: 'viab-funding', minimo: 1 },
    { seletor: 'div.linhas-render urbi-stack.linha-funding', minimo: 3 },
    { seletor: 'viab-grafico-stack-capital', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    // Banner regulatório (§17/#277) — fica no topo, acima dos totais.
    'urbi-banner.variante',
    'urbi-badge.cor',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-icone.classe',
    'urbi-kpi.variante',
    'urbi-kpi.formato',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-lista.itens',
    'urbi-lista.render_item',
    'urbi-lista.clicavel',
    'urbi-lista.separador',
    'urbi-lista.indicador',
    'urbi-lista.itemAtivo',
    'urbi-prosa.papel',
    'urbi-prosa.inline',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
    // O interruptor do Financiamento à produção: o stub emite o evento e
    // desenha um botão do tamanho de um interruptor, mas não reproduz o markup
    // real, que o SDK não traz (ver COMPORTAMENTOS em scripts/render-check.mjs).
    'urbi-toggle.ariaLabel',
    'urbi-toggle.disabled',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const el = document.createElement('viab-funding') as any;
    forcarEstado(el, {
      estudo: { nivel_analise: 'avancado' }, // sem `id` — impede o fetch real em updated()
      carregando: false,
      ...estadoFundingCarregado(OPERACOES),
      editavel: false,
    });
    raiz.appendChild(el);
    await el.updateComplete;
    el._recalcular();
    await el.updateComplete;
    await desenharLinhas(el);
    for (const c of el.shadowRoot.querySelectorAll('viab-grafico-stack-capital')) await (c as any).updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const tela = raiz.querySelector('viab-funding') as any;
    const sr: ShadowRoot = tela.shadowRoot;
    const pagina = sr.querySelector('urbi-stack.pagina-funding') as HTMLElement;
    const lista = sr.querySelector('urbi-lista.linhas-funding') as any;
    const linhas = [...(linhasDe(tela)?.querySelectorAll('urbi-stack.linha-funding') ?? [])] as HTMLElement[];
    const temas: Record<string, unknown> = {};
    for (const v of ['0', '1']) {
      document.documentElement.dataset.variante = v;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      temas[v] = {
        linhas: linhas.map((l) => ({ scroll: l.scrollWidth, client: l.clientWidth, id: l.dataset.id })),
        totais: ((): { scroll: number; client: number } | null => {
          const g = sr.querySelector('urbi-grid.totais') as HTMLElement | null;
          return g ? { scroll: g.scrollWidth, client: g.clientWidth } : null;
        })(),
      };
    }
    document.documentElement.dataset.variante = '0';
    return {
      // A ordem dos blocos da página: avisos, totais, operações, estrutura.
      blocos: [...pagina.children].map((c) => `${c.tagName.toLowerCase()}${c.classList.length ? `.${c.classList[0]}` : ''}`),
      abas: sr.querySelectorAll('urbi-abas').length,
      ids: (lista.itens as { id: string; financiamento: boolean }[]).map((x) => `${x.id}${x.financiamento ? ':fap' : ''}`),
      indicadoresPorLinha: linhas.map((l) => l.querySelectorAll('urbi-grid.indicadores-linha urbi-kpi').length),
      detalhesAbertos: linhas.filter((l) => l.querySelector('.detalhe-linha')).length,
      totaisKpis: sr.querySelectorAll('urbi-grid.totais urbi-kpi').length,
      camadas: ((sr.querySelector('viab-grafico-stack-capital') as any)?.camadas ?? []).length,
      linhasDaTabela: ((sr.querySelector('urbi-tabela.sequencia') as any)?.linhas ?? []).length,
      temas,
    };
  },
};

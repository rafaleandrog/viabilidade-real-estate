// Caso de render: a TABELA do Fluxo de Caixa.
//
// A tabela mensal é o conteúdo mais largo do app — dezenas de colunas de mês
// dentro de um wrapper com `overflow-x: auto`. Duas coisas que só o render
// responde: se o scroller é mesmo o wrapper (e não o documento inteiro
// rolando), e se nada dentro dele transborda por fora do scroller.
//
// O `overflow-x: auto` do wrapper é INTENÇÃO, e a sonda o reconhece como tal —
// ver `scripts/render-check.mjs`, seção "transbordo por nó".

import '../../tela-fluxo-ver.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, fluxo, forcarEstado } from './dados.js';

export const caso = {
  nome: 'tabela-fluxo',
  // `exigir` é OBRIGATÓRIO em todo caso, e o harness lança sem ele. Motivo: um
  // caso que não renderiza nada — spinner, campo de estado renomeado, seletor
  // que mudou — passa por TODAS as lentes com "limpo". Reproduzido no PR 506.
  // Estes seletores são a prova de que a tela sob medição está na tela.
  exigir: [
    { seletor: 'urbi-grid.fileira-kpis urbi-kpi', minimo: 4 },
    { seletor: 'table.fx', minimo: 1 },
    { seletor: 'table.fx tbody tr', minimo: 4 },
    // #591: a linha-ponte de deduções tem de sair como CUSTO, não como
    // receita. O fixture tem `ret: { ativo: true, pct: 4 }`, então ela existe.
    //
    // ⚠️ Os dois qualificadores são necessários e nenhum é decoração:
    // `tr.subgrupo.custo` sozinho já casa com os subgrupos de custo (Terreno,
    // Obra, …) e ficaria verde com o defeito de volta; `[data-linha="deducoes"]`
    // sozinho não diz NADA sobre a classe. Juntos, reverter o `ehCusto` da
    // chamada em `tabelaFluxo` deixa este caso VERMELHO — que é o critério 5
    // da issue, e a única camada que enxerga classe de CSS chegando ao DOM.
    { seletor: 'table.fx tbody tr.subgrupo.custo[data-linha="deducoes"]', minimo: 1 },
  ],
  // Props que o stub NÃO reproduz e este caso usa mesmo assim — revisadas uma a
  // uma. Não é isenção: é o registro do que a medida deste caso NÃO cobre. O
  // harness confronta nos dois sentidos (usada e não declarada → falha; declarada
  // e sem uso → falha), então a lista não envelhece em silêncio.
  aceitaNaoReproduzido: [
    'urbi-badge.ativo',
    'urbi-badge.cor',
    'urbi-badge.interativo',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-fluxo-ver');
    forcarEstado(el, {
      carregando: false,
      carregado: true,
      calc: fluxo(),
      visao: 'mensal',
      colapso: {},
      operacoes: [],
      fundingCalc: null,
      funding: null,
      divergencias: [],
      permutaFisica: [],
      dados: {
        receitas: RECEITAS, custos: CUSTOS, curvas: [], tipologias: [],
        crono: CRONO, dataInicio: DATA_INICIO, taxa: 12,
      },
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
};

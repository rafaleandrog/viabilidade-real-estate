// Caso de render: os seis cartões do Fluxo de Caixa com valores de NOVE DÍGITOS
// (#579: "o valor salta para fora do quadro do KPI").
//
// Espelha `tabela-fluxo-funding.ts` (sem funding são só quatro cartões) e difere nos
// valores: o `calc` é `fluxoValoresLongos()`, e o caixa depois do funding começa em −171 milhões.
// É um caso próprio porque aquele alimenta as asserções da tabela. A divisão em
// duas linhas de três depende do `min` do `urbi-grid`, que o stub não reproduz:
// quem a mede, com os primitivos reais, é `scripts/celular/rodar.mjs`.

import '../../tela-fluxo-ver.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, fluxoValoresLongos, fundingDeFluxo, OPERACOES_FUNDING, forcarEstado } from './dados.js';

export const caso = {
  nome: 'kpis-fluxo-longos',
  exigir: [
    { seletor: 'urbi-grid.fileira-kpis urbi-kpi', minimo: 6 },
  ],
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
    const fundingCalc = fundingDeFluxo()!;
    const { fluxoMensal, fluxoAcumulado } = fundingCalc.noFluxo;
    forcarEstado(el, {
      carregando: false,
      carregado: true,
      calc: fluxoValoresLongos(),
      visao: 'mensal',
      colapso: {},
      operacoes: OPERACOES_FUNDING,
      fundingCalc,
      funding: {
        ...fundingCalc.noFluxo,
        fluxoMensal: [fluxoMensal[0] - 171_448_400, ...fluxoMensal.slice(1)],
        fluxoAcumulado: fluxoAcumulado.map((v) => v - 171_448_400),
      },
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

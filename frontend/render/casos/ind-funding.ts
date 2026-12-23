// Caso de render: o painel "Visão do investidor" do Funding (`urbi-grid.indicadores`
// no cartão da operação escolhida) com uma operação de 9 DÍGITOS (#579 — "o
// VALOR salta para fora do quadro do KPI"). Os KPIs são `urbi-kpi`, o primitivo
// da plataforma; a defesa do valor comprido deixou de ser CSS da tela e passou
// a ser a do primitivo, e este caso continua medindo que a grade e o valor
// cabem no quadro.
//
// `_renderIndicadores(o)` lê `this.funding.operacoes` — não basta forçar
// `this.operacoes`, o `FundingCalc` precisa ser real (`fundingDoEstudo`, a mesma
// função que a tela chama em `_recalcular`). A dívida-exemplo é `DIVIDA_GOLDEN`
// (`frontend/funding-motor.test.ts:31`), com `valor` escalado para 200M —
// grande o bastante para o investimento/retorno/lucro/VPL saírem com 9
// dígitos.

import '../../tela-funding.js';
import { fundingDoEstudo, type OperacaoFunding } from '../../funding-motor.js';
import { mesRepasse } from '../../fluxo-shared.js';
import { CRONO, DATA_INICIO, CUSTOS, abrirLinha, fluxo, forcarEstado, listaDoStubRedesenha } from './dados.js';

const OPERACAO: OperacaoFunding & { id: number } = {
  id: 1,
  tipo: 'divida',
  nome: 'Capital de giro',
  valor: 200_000_000, // 9 dígitos — força investimento/retorno/lucro/VPL grandes
  inicio_mes: 0,
  distribuir_aporte: true,
  aporte_meses: 3,
  taxa_anual: 20,
  periodo_amortizacao_meses: 36,
  periodo_carencia_meses: 12,
};

export const caso = {
  nome: 'ind-funding',
  exigir: [
    { seletor: 'urbi-grid.detalhe-linha urbi-grid.indicadores', minimo: 1 },
    { seletor: 'urbi-grid.detalhe-linha urbi-grid.indicadores urbi-kpi', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-badge.cor',
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.clicavel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const calc = fluxo();
    const funding = fundingDoEstudo(
      [OPERACAO], calc.fluxoMensal, calc.receitaMensal, calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1],
      mesRepasse(CRONO), 12,
    );
    const el = document.createElement('viab-funding');
    forcarEstado(el, {
      estudo: { nivel_analise: 'avancado' }, // sem `id` — impede o fetch real em updated()
      carregando: false,
      calc,
      funding,
      operacoes: [OPERACAO],
      custos: CUSTOS,
      crono: CRONO,
      dataInicio: DATA_INICIO,
      taxaDescontoAa: 12,
      editavel: false,
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
    // O painel "Visão do investidor" mora no cartão da operação, escolhida pelo
    // clique na tabela.
    await abrirLinha(el, OPERACAO.id);
  },
};

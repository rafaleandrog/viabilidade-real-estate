// Caso de render: DUAS operações do mesmo tipo viram DUAS linhas, na ordem de
// `ordem`.
//
// Cada operação é uma linha da lista de operações, e dentro do mesmo tipo vale a
// posição da operação (`ordem`) — a mesma que Subir e Descer mudam.
//
// A fixture tem `ordem` INVERTIDA em relação ao `id` de propósito: a operação
// de id 11 vem antes da de id 10. Ordenar por `id`, ou pela ordem de chegada,
// deixaria este caso vermelho; ordenar por `ordem` o deixa verde.

import '../../tela-funding.js';
import type { OperacaoFunding } from '../../funding-motor.js';
import { desenharLinhas, estadoFundingCarregado, linhasDe, forcarEstado, listaDoStubRedesenha } from './dados.js';

const OPERACOES: (OperacaoFunding & { id: number; ordem: number })[] = [
  {
    id: 10, ordem: 1, tipo: 'divida', nome: '1º Dívida',
    valor: 4_000_000, inicio_mes: 0, taxa_anual: 14,
    periodo_amortizacao_meses: 36, periodo_carencia_meses: 6,
  },
  {
    id: 11, ordem: 0, tipo: 'divida', nome: '2º Dívida',
    valor: 6_000_000, inicio_mes: 6, taxa_anual: 16,
    periodo_amortizacao_meses: 24, periodo_carencia_meses: 3,
  },
];

export const caso = {
  nome: 'funding-ordem-linhas',
  exigir: [
    // As linhas desenhadas (o stub da lista não chama `render_item`): uma por operação.
    { seletor: 'div.linhas-render urbi-stack.linha-funding', minimo: 2 },
  ],
  aceitaNaoReproduzido: [
    'urbi-banner.variante',
    'urbi-badge.cor',
    'urbi-lista.itens',
    'urbi-lista.render_item',
    'urbi-lista.clicavel',
    'urbi-lista.separador',
    'urbi-lista.indicador',
    'urbi-lista.itemAtivo',
    'urbi-grid.min',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.papel',
    'urbi-kpi.variante',
    'urbi-kpi.formato',
    'urbi-icone.classe',
    'urbi-card.titulo',
    'urbi-prosa.inline',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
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
  },
  async medir(raiz: HTMLElement): Promise<{ ids: string[]; nomes: (string | null)[] }> {
    const tela = raiz.querySelector('viab-funding') as any;
    const lista = tela.shadowRoot.querySelector('urbi-lista.linhas-funding') as any;
    const linhas = [...(linhasDe(tela)?.querySelectorAll('urbi-stack.linha-funding') ?? [])] as HTMLElement[];
    return {
      ids: (lista.itens as { id: string }[]).map((x) => x.id),
      nomes: linhas.map((l) => l.querySelector('urbi-prosa')?.textContent?.trim() ?? null),
    };
  },
};

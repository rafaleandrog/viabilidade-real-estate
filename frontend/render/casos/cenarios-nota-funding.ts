// Caso de render: o fluxo do cenário, na aba Cenários, com funding efetivo. Só
// operação EFETIVA conta: a tabela monta as seções de funding. O irmão
// `cenarios-fap-desligado` monta só um Financiamento à produção `ativo: false`
// (o que o app cria sozinho), e as seções têm de sumir. O cartão não tem cartões
// de indicador, só a tabela.

import { caso as base } from './tabela-fluxo-cenarios.js';

/** O que o cartão do fluxo publica, lido do shadow root da aba. */
export function medirCartaoDoFluxo(raiz: HTMLElement) {
  const sr = (raiz.querySelector('viab-tela-cenarios') as any).shadowRoot as ShadowRoot;
  return {
    cartoes: sr.querySelectorAll('div.fx-kpis, p.fx-kpis-nota, urbi-kpi').length,
    linhasFunding: sr.querySelectorAll('tr[data-linha="funding-entradas"], tr[data-linha="funding-saidas"]').length,
    tabelas: sr.querySelectorAll('table.fx').length,
  };
}

export const caso = {
  ...base,
  nome: 'cenarios-nota-funding',
  exigir: [{ seletor: 'table.fx', minimo: 1 }],
  async medir(raiz: HTMLElement) {
    return medirCartaoDoFluxo(raiz);
  },
};

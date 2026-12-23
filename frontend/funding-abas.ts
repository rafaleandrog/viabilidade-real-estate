// As três abas da página Funding. Módulo à parte porque duas telas leem a lista:
// `tela-avancado.ts`, que as põe na URL, e `tela-funding.ts`, que as desenha.
export type AbaFunding = 'operacoes' | 'financiamento-producao' | 'estrutura';

export const ABAS_FUNDING: { id: AbaFunding; label: string; icone: string }[] = [
  { id: 'operacoes', label: 'Operações', icone: 'fa-solid fa-list' },
  { id: 'financiamento-producao', label: 'Financiamento à produção', icone: 'fa-solid fa-building-columns' },
  { id: 'estrutura', label: 'Estrutura de capital', icone: 'fa-solid fa-layer-group' },
];

/** A aba pedida, ou Operações quando o valor não é de nenhuma (link antigo, sub-aba vazia). */
export const abaFundingValida = (v: unknown): AbaFunding =>
  ABAS_FUNDING.find((a) => a.id === v)?.id ?? 'operacoes';

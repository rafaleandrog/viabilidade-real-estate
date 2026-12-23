// As três abas do Resumo do Avançado. Módulo à parte porque duas telas leem a
// lista: `tela-avancado.ts`, que as põe na URL, e `tela-resumo.ts`, que as desenha.
import { rotuloDaEtapa } from './etapas-barra.js';

export type AbaResumo = 'proforma' | 'indicadores' | 'pendencias';

export const ABAS_RESUMO: { id: AbaResumo; label: string; icone: string }[] = [
  { id: 'proforma', label: 'Proforma', icone: 'fa-solid fa-table-list' },
  { id: 'indicadores', label: 'Indicadores', icone: 'fa-solid fa-chart-line' },
  { id: 'pendencias', label: 'Pendências', icone: 'fa-solid fa-list-check' },
];

/** A aba pedida, ou Proforma quando o valor não é de nenhuma (link antigo, sub-aba vazia). */
export const abaResumoValida = (v: unknown): AbaResumo =>
  ABAS_RESUMO.find((a) => a.id === v)?.id ?? 'proforma';

/**
 * As abas com a quantidade no nome de Pendências, escrita como nas etapas
 * ("Custos · 2"). Sem pendência, ou antes da primeira leitura (`null`), só o nome.
 */
export function abasDoResumo(pendencias: number | null): { id: AbaResumo; label: string; icone: string }[] {
  return ABAS_RESUMO.map((a) => (a.id === 'pendencias' && pendencias
    ? { ...a, label: rotuloDaEtapa(a.label, { estado: 'pendente', pendencias: new Array(pendencias) }) }
    : a));
}

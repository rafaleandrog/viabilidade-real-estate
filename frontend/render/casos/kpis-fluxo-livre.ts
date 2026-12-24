// Caso de render: os cartões do Fluxo de Caixa SEM operação de funding (#1060,
// #1171) — o "depois do funding" não aparece. Irmão de `kpis-fluxo-apos-funding.ts`.

import { caso as base } from './tabela-fluxo.js';
import { medirKpis } from './kpis-fluxo-apos-funding.js';

export const caso = {
  ...base,
  nome: 'kpis-fluxo-livre',
  exigir: [{ seletor: 'urbi-grid.fileira-kpis urbi-kpi', minimo: 6 }],
  async medir(raiz: HTMLElement) {
    return medirKpis((raiz.querySelector('viab-fluxo-ver') as any).shadowRoot);
  },
};

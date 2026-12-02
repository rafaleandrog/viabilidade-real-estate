// Caso de render: os cards da sub-aba Fluxo de Caixa SEM operação de funding
// (#1060) — a nota "após funding" não aparece e a exposição é a do fluxo livre.
// Irmão de `kpis-fluxo-apos-funding.ts`.

import { caso as base } from './tabela-fluxo.js';
import { medirNotaKpis } from './kpis-fluxo-apos-funding.js';

export const caso = {
  ...base,
  nome: 'kpis-fluxo-livre',
  exigir: [
    { seletor: 'div.fx-kpis', minimo: 1 },
    { seletor: 'div.kpi-card', minimo: 9 },
  ],
  async medir(raiz: HTMLElement) {
    return medirNotaKpis((raiz.querySelector('viab-fluxo-ver') as any).shadowRoot);
  },
};

// Caso de render: os cartões do Fluxo de Caixa COM funding efetivo (#1060, #1171).
//
// `kpisFluxo` escreve "depois do funding" no rótulo de cada número lido depois do
// funding quando recebe `aposFunding = true`; quem decide isso é `_kpis` em
// `tela-fluxo-ver.ts` (`this.funding !== null`). Apagar o segundo argumento de
// `kpisFluxo` em `_kpis` deixa este caso vermelho. O irmão `kpis-fluxo-livre` mede
// o contrário: sem operação, nenhum rótulo diz isso.

import { caso as base } from './tabela-fluxo-funding.js';

/** Roda no navegador: os rótulos e os valores dos cartões, na ordem da tela. */
export async function medirKpis(sr: ShadowRoot) {
  return [...sr.querySelectorAll('urbi-grid.fileira-kpis urbi-kpi')].map((n: any) => ({
    rotulo: n.getAttribute('rotulo') ?? '',
    valor: String(n.valor ?? '').replace(/\s+/g, ' '),
  }));
}

export const caso = {
  ...base,
  nome: 'kpis-fluxo-apos-funding',
  exigir: [{ seletor: 'urbi-grid.fileira-kpis urbi-kpi', minimo: 6 }],
  async medir(raiz: HTMLElement) {
    return medirKpis((raiz.querySelector('viab-fluxo-ver') as any).shadowRoot);
  },
};

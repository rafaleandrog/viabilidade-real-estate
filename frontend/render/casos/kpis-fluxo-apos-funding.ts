// Caso de render: os cards da sub-aba Fluxo de Caixa COM funding efetivo (#1060).
//
// `kpisFluxo` (função pura) desenha a nota e o "(depois do funding)" em
// cada rótulo (Resultado, TIR, VPL, Payback e Exposição máxima) quando recebe `aposFunding = true`; quem
// decide isso é `_kpis` em `tela-fluxo-ver.ts` (`this.funding !== null`). Os
// testes de fonte casavam o texto por regex; nenhum via a tela montar a nota.
// Apagar o terceiro argumento de `kpisFluxo` em `_kpis` deixa este caso
// vermelho. O irmão `kpis-fluxo-livre` mede o contrário: sem operação, sem nota.

import { caso as base } from './tabela-fluxo-funding.js';

/** Roda no navegador: a nota acima dos cards e os rótulos que dizem "depois do funding". */
export async function medirNotaKpis(sr: ShadowRoot) {
  const rotulos = [...sr.querySelectorAll('div.fx-kpis .kpi-card .rotulo')].map((n) => (n.textContent ?? '').replace(/\s+/g, ' ').trim());
  const nota = sr.querySelector('.fx-kpis-nota') as HTMLElement | null;
  const kpis = sr.querySelector('div.fx-kpis') as HTMLElement | null;
  return {
    notas: sr.querySelectorAll('.fx-kpis-nota').length,
    // A nota fica ACIMA dos cards, não entre eles nem depois.
    notaAntesDosCards: !!(nota && kpis && (nota.compareDocumentPosition(kpis) & Node.DOCUMENT_POSITION_FOLLOWING)),
    depois: rotulos.filter((r) => r.endsWith('(depois do funding)')),
    exposicao: rotulos.filter((r) => r.startsWith('Exposição máxima')),
  };
}

export const caso = {
  ...base,
  nome: 'kpis-fluxo-apos-funding',
  exigir: [
    { seletor: 'div.fx-kpis', minimo: 1 },
    { seletor: 'p.fx-kpis-nota', minimo: 1 },
  ],
  async medir(raiz: HTMLElement) {
    return medirNotaKpis((raiz.querySelector('viab-fluxo-ver') as any).shadowRoot);
  },
};

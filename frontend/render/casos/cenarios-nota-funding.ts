// Caso de render: a nota "depois do funding" do cartão do fluxo, na aba Cenários (#1060).
//
// Cenários decide a nota pelo funding do cenário (`_fundingCalcDe(cenario) !== null`):
// só operação EFETIVA conta. Este caso monta a aba com dívida, equity e um
// Financiamento à produção ligado — a nota tem de aparecer. O irmão
// `cenarios-fap-desligado` monta só um Financiamento à produção `ativo: false`
// (o que o app cria sozinho) — a nota tem de sumir, porque o fluxo real é o
// próprio Livre. Trocar isso por `this.operacoes.length > 0` deixa o
// irmão vermelho; apagar o argumento deixa este vermelho.

import { caso as base } from './tabela-fluxo-cenarios.js';
import { medirNotaKpis } from './kpis-fluxo-apos-funding.js';

export const caso = {
  ...base,
  nome: 'cenarios-nota-funding',
  exigir: [
    { seletor: 'div.fx-kpis', minimo: 1 },
    { seletor: 'p.fx-kpis-nota', minimo: 1 },
  ],
  async medir(raiz: HTMLElement) {
    return medirNotaKpis((raiz.querySelector('viab-tela-cenarios') as any).shadowRoot);
  },
};

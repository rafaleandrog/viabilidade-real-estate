// Viabilidade › Financeiro (Avançado): o aviso do Funding, os três cartões e o
// erro dos juros de tabela, com o mesmo espaço entre todos.

import '../../tela-financeiro.js';
import { ESTUDO, forcarEstado } from './dados.js';
import { medirVaos } from './medir-vaos.js';

export const caso = {
  nome: 'financeiro-respiro',
  exigir: [
    { seletor: 'urbi-card', minimo: 3 },
    { seletor: 'urbi-banner', minimo: 1 },
  ],
  aceitaNaoReproduzido: ['urbi-banner.variante', 'urbi-card.titulo'],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-financeiro');
    forcarEstado(el, { estudo: { ...ESTUDO, nivel_analise: 'avancado' }, editavel: true });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-tela-financeiro') as any;
    const inicial = medirVaos(el);
    // Taxa negativa: a tela mostra o aviso de erro depois do último cartão.
    el.estudo = { ...el.estudo, juros_tabela_aa_padrao: -5 };
    await el.updateComplete;
    return { inicial, comErro: medirVaos(el) };
  },
};

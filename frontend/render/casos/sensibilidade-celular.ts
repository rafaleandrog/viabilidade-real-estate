// Caso de render: a análise de sensibilidade (Resultado → Cenários) num celular
// (#1033). Antes, a tabela tinha 640px mínimos e sete colunas; num celular só o
// Bear e o Δ% apareciam. Abaixo de 600px Δ% e Amplitude saem e a tabela passa a
// layout automático: o rótulo, o cenário estressado (Bear) e a Base ficam à
// vista; o Bull fica na rolagem da tabela. No desktop as sete colunas continuam.

import { caso as base } from './cenarios-sensibilidade.js';

export const caso = {
  ...base,
  nome: 'sensibilidade-celular',
  // No celular o Bull fica na rolagem lateral — o `exigir` do caso de base
  // pede as três colunas VISÍVEIS, e aqui só Bear e Base precisam estar.
  exigir: [
    { seletor: 'table.pf.sens', minimo: 2 },
    { seletor: 'table.pf.sens td.num.cen-base', minimo: 8 },
    { seletor: 'table.pf.sens td.num.cen-bear', minimo: 8 },
  ],
  /** Roda no navegador: colunas exibidas e se Bear e Base estão dentro da área visível da tabela. */
  async medir(raiz: HTMLElement): Promise<{ colunas: number; bearEBaseVisiveis: boolean; larguras: number[]; area: number }> {
    const tela = raiz.querySelector('viab-tela-proforma') as any;
    const tabela = tela.shadowRoot.querySelector('table.pf.sens') as HTMLElement;
    const wrap = tabela.closest('.pf-wrap') as HTMLElement;
    const caixa = wrap.getBoundingClientRect();
    const linha = tabela.querySelector('tbody tr') as HTMLElement;
    const vis = [...linha.children].filter((td) => getComputedStyle(td).display !== 'none') as HTMLElement[];
    const dentro = (sel: string) => {
      const r = (linha.querySelector(sel) as HTMLElement).getBoundingClientRect();
      return r.left >= caixa.left - 1 && r.right <= caixa.right + 1;
    };
    return {
      colunas: vis.length,
      bearEBaseVisiveis: dentro('td.cen-bear') && dentro('td.cen-base'),
      larguras: vis.map((td) => Math.round(td.getBoundingClientRect().width)),
      area: Math.round(caixa.width),
    };
  },
};

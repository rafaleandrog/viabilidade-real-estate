// Caso de render: a Proforma do Preliminar num celular (#1033).
//
// Antes, a tabela tinha quatro colunas brigando por ~340px: a descrição
// quebrava em três a quatro linhas, o R$ saía cortado na borda e R$/m² e
// % VGV só existiam rolando a tabela. Abaixo de 600px a coluna da fórmula e a
// de R$/m² saem (a fórmula vai embaixo do nome), e Descrição, R$ e % VGV
// cabem sem rolar. No desktop as cinco colunas continuam.

import { caso as base } from './kpis-proforma.js';

export const caso = {
  ...base,
  nome: 'proforma-celular',
  /** Roda no navegador: se a tabela cabe no wrapper e quais colunas estão à vista. */
  async medir(raiz: HTMLElement): Promise<{ cabe: boolean; cabecalhos: string[]; memoInline: number }> {
    const tela = raiz.querySelector('viab-tela-proforma') as any;
    const wrap = tela.shadowRoot.querySelector('.pf-wrap') as HTMLElement;
    const ths = [...wrap.querySelectorAll('table.pf thead th')] as HTMLElement[];
    const visiveis = (els: HTMLElement[]) => els.filter((e) => getComputedStyle(e).display !== 'none');
    return {
      cabe: wrap.scrollWidth <= wrap.clientWidth + 1,
      cabecalhos: visiveis(ths).map((th) => (th.textContent ?? '').trim()),
      memoInline: visiveis([...wrap.querySelectorAll('.memo-inline')] as HTMLElement[]).length,
    };
  },
};

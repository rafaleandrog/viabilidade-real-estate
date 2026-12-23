// Caso de render: no celular, as colunas presas da tabela do Fluxo de Caixa não
// cobrem a área visível, e os meses aparecem ao rolar (#1029).
//
// Antes, Linha (220px), Total e VPL (120px cada) e % VGV (76px) eram todas
// `position: sticky`: 536px presos numa área de ~340px. Rolando a tabela, os
// meses passavam POR BAIXO das colunas presas e nunca ficavam visíveis. O mesmo
// CSS (`estiloFluxoTabela`) desenha a tabela dos Cenários do Avançado.
//
// A medida é feita por GEOMETRIA, não por CSS: com a tabela rolada até o fim, o
// último mês precisa estar à direita da borda da última coluna presa — ou seja,
// visível. E no desktop as quatro colunas continuam presas.

import { caso as base } from './tabela-fluxo.js';

export const caso = {
  ...base,
  nome: 'tabela-fluxo-celular',
  /** Roda no navegador: o que fica preso e se o último mês aparece com a tabela rolada até o fim. */
  async medir(raiz: HTMLElement): Promise<{
    presas: string[]; areaVisivel: number; fimDasPresas: number; ultimoMesVisivel: boolean; cabecalhoAlinhado: boolean; sobraDaJanela: number;
  }> {
    const tela = raiz.querySelector('viab-fluxo-ver') as any;
    const wrap = tela.shadowRoot.querySelector('.fx-wrap') as HTMLElement;
    const ths = [...wrap.querySelectorAll('thead th')] as HTMLElement[];
    const presasH = ths.filter((th) => getComputedStyle(th).left !== 'auto' && getComputedStyle(th).position === 'sticky');
    wrap.scrollLeft = wrap.scrollWidth;
    const caixa = wrap.getBoundingClientRect();
    const fimDasPresas = Math.max(caixa.left, ...presasH.map((th) => th.getBoundingClientRect().right));
    const ultimo = ths[ths.length - 1].getBoundingClientRect();
    // O cabeçalho de Total tem de andar junto com a célula de Total da 1ª linha.
    const thTotal = wrap.querySelector('thead th.c4') as HTMLElement;
    const tdTotal = wrap.querySelector('tbody td.c4') as HTMLElement;
    const cabecalhoAlinhado = Math.abs(thTotal.getBoundingClientRect().left - tdTotal.getBoundingClientRect().left) < 1;
    wrap.scrollLeft = 0;
    return {
      presas: presasH.map((th) => (th.className.match(/c\d/) ?? ['?'])[0]),
      areaVisivel: Math.round(caixa.width),
      fimDasPresas: Math.round(fimDasPresas - caixa.left),
      ultimoMesVisivel: ultimo.left >= fimDasPresas - 1 && ultimo.right <= caixa.right + 1,
      cabecalhoAlinhado,
      // O que a altura máxima da tabela deixa para o que fica parado acima dela.
      sobraDaJanela: Math.round(innerHeight - parseFloat(getComputedStyle(wrap).maxHeight)),
    };
  },
};

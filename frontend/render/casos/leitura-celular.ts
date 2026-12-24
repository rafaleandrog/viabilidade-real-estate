// Casos de render da #1036: componentes de LEITURA legíveis no celular.
//   · `leitura-celular-kpis`    — os seis cartões do Fluxo de Caixa com funding, à vista e
//     dentro da tela (a divisão em colunas é do `urbi-grid` real, medida no smoke);
//   · `leitura-celular-cascata` — a cascata do resultado deitada (uma linha por
//     etapa), com o Resultado à vista sem rolagem lateral e a linha expansível
//     respondendo ao clique como a coluna do desktop;
//   · `leitura-celular-graficos` — os gráficos de linha do Resumo com rótulos
//     de eixo de ~10px (antes, 6px: viewBox de 900 espremido em 560px).

import { caso as baseKpis } from './tabela-fluxo-funding.js';
import { caso as baseCascata } from './grafico-cascata.js';
import { caso as baseResumo } from './kpis-resumo.js';

const acharTodos = (no: ParentNode, sel: string): Element[] => {
  const out: Element[] = [...no.querySelectorAll(sel)];
  for (const el of Array.from(no.querySelectorAll('*'))) {
    const sr = (el as HTMLElement).shadowRoot;
    if (sr) out.push(...acharTodos(sr, sel));
  }
  return out;
};

export const casoKpis = {
  ...baseKpis,
  nome: 'leitura-celular-kpis',
  async medir(raiz: HTMLElement): Promise<{ cartoes: number; foraDaTela: number }> {
    const faixa = acharTodos(raiz, 'urbi-grid.fileira-kpis')[0] as HTMLElement;
    const cards = [...faixa.querySelectorAll('urbi-kpi')] as HTMLElement[];
    return {
      cartoes: cards.length,
      foraDaTela: cards.filter((c) => c.getBoundingClientRect().right > window.innerWidth + 1).length,
    };
  },
};

export const casoCascata = {
  ...baseCascata,
  nome: 'leitura-celular-cascata',
  // O caso de base exige as COLUNAS visíveis; no celular elas ficam ocultas de
  // propósito e quem aparece são as linhas deitadas — inclusive a expansível.
  // No desktop vale o contrário: o `exigir` só precisa do componente montado.
  exigir: [
    { seletor: 'viab-grafico-cascata', minimo: 1 },
  ],
  async medir(raiz: HTMLElement): Promise<{
    colunasVisiveis: boolean; linhas: number; ultimaDentro: boolean; cliqueEmitido: string | null; rodape: string;
  }> {
    const el = acharTodos(raiz, 'viab-grafico-cascata')[0] as HTMLElement;
    const sr = el.shadowRoot!;
    const colunas = sr.querySelector('.colunas') as HTMLElement;
    const linhas = [...sr.querySelectorAll('.linhas .linha')] as HTMLElement[];
    const ultima = linhas[linhas.length - 1]?.getBoundingClientRect();
    let cliqueEmitido: string | null = null;
    const ouvir = (e: Event) => { cliqueEmitido = (e as CustomEvent).detail?.id ?? null; };
    el.addEventListener('viab:cascata-linha-click', ouvir);
    (sr.querySelector('.linhas .linha.clicavel') as HTMLElement | null)?.click();
    el.removeEventListener('viab:cascata-linha-click', ouvir);
    return {
      colunasVisiveis: getComputedStyle(colunas).display !== 'none',
      linhas: linhas.filter((l) => getComputedStyle(l).display !== 'none' && l.getBoundingClientRect().height > 0).length,
      ultimaDentro: !!ultima && ultima.right <= window.innerWidth + 1 && ultima.left >= -1,
      cliqueEmitido,
      // Só o texto À VISTA do rodapé (innerText respeita display: none).
      rodape: ((sr.querySelector('div.rodape') as HTMLElement | null)?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    };
  },
};

export const casoGraficos = {
  ...baseResumo,
  nome: 'leitura-celular-graficos',
  async medir(raiz: HTMLElement): Promise<{ menorTexto: number; svgs: number }> {
    const svgs = acharTodos(raiz, '.graf svg') as SVGElement[];
    const alturas = svgs.flatMap((s) => [...s.querySelectorAll('text')].map((t) => t.getBoundingClientRect().height));
    return { menorTexto: Math.min(...alturas), svgs: svgs.length };
  },
};

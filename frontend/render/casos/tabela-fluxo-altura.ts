// Caso de render: no computador, a tabela do Fluxo de Caixa cabe na área que sobra abaixo do
// topo do estudo, tenha ele uma, duas ou três linhas.
//
// A tela é a do estudo inteira (`viab-tela-estudo` → `viab-tela-avancado` → `viab-fluxo-ver`):
// é a ligação entre a barra de etapas e a tabela que se mede. Os stubs não reproduzem o topo
// real; a altura que ele deixaria é posta na barra de etapas, com os valores medidos nos
// primitivos reais em 1920, 1360 e 901px (`scripts/celular/rodar.mjs`).

import { caso as avancado } from './estudo-acoes-avancado.js';
import { caso as tabela } from './tabela-fluxo.js';

const doisQuadros = () => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));

export const caso = {
  nome: 'tabela-fluxo-altura',
  exigir: [{ seletor: 'viab-tela-avancado', minimo: 1 }, { seletor: 'table.fx tbody tr', minimo: 1 }],
  aceitaNaoReproduzido: [...new Set([...avancado.aceitaNaoReproduzido, ...tabela.aceitaNaoReproduzido])],
  async montar(raiz: HTMLElement): Promise<void> {
    await avancado.montar(raiz);
    const tela = raiz.querySelector('viab-tela-estudo') as any;
    const av = tela.shadowRoot.querySelector('viab-tela-avancado') as any;
    // A página de Resultados com o fluxo das outras medições, no lugar do Resumo.
    const pagina = document.createElement('div');
    const etapas = av.shadowRoot.querySelector('urbi-abas.etapas') as HTMLElement;
    for (const resumo of etapas.children) (resumo as HTMLElement).style.display = 'none';
    etapas.append(pagina);
    await tabela.montar(pagina);
  },
  async medir(raiz: HTMLElement): Promise<{ alturas: Record<string, number>; laco: boolean; solta: boolean; religada: boolean }> {
    const tela = raiz.querySelector('viab-tela-estudo') as any;
    const av = tela.shadowRoot.querySelector('viab-tela-avancado') as HTMLElement;
    const etapas = av.shadowRoot!.querySelector('urbi-abas.etapas') as HTMLElement;
    const wrap = av.shadowRoot!.querySelector('viab-fluxo-ver')!.shadowRoot!.querySelector('.fx-wrap') as HTMLElement;
    let laco = false;
    const erro = (e: ErrorEvent) => { if (/ResizeObserver loop/.test(e.message)) laco = true; };
    window.addEventListener('error', erro);
    Object.assign(etapas.style, { display: 'block', flex: 'none', minHeight: '0', overflow: 'hidden' });
    // Linhas de sobra: a altura da tabela é a do limite, não a do conteúdo.
    (wrap.querySelector('table') as HTMLElement).style.height = '2000px';
    const alturas: Record<string, number> = {};
    for (const h of [603, 562, 501, 200]) {
      etapas.style.height = `${h}px`;
      await doisQuadros();
      alturas[h] = wrap.offsetHeight;
    }
    // Fora da tela nada mais é medido; de volta, volta a medir.
    const pagina = etapas.lastElementChild as HTMLElement;
    const limite = wrap.style.maxHeight;
    pagina.remove();
    etapas.style.height = '562px';
    await doisQuadros();
    const solta = wrap.style.maxHeight === limite;
    etapas.append(pagina);
    await doisQuadros();
    const religada = wrap.offsetHeight === alturas[562];
    window.removeEventListener('error', erro);
    return { alturas, laco, solta, religada };
  },
};

// Caso de render: Premissas › Terreno & Áreas com terreno real. O título diz a origem, e o cartão dos
// imóveis recebe o rascunho da tela — é o que impede o vínculo de trocar um coeficiente ainda por salvar.

import { caso as base } from './cascata-areas-incorporacao.js';

export const caso = {
  ...base,
  nome: 'premissas-terreno-real',
  async medir(raiz: HTMLElement) {
    const tela = raiz.querySelector('viab-tela-premissas') as any;
    const sr = tela.shadowRoot;
    const titulo = () => [...sr.querySelectorAll('h4')].map((h) => h.textContent.trim()).find((t) => t.startsWith('Terreno '));
    const ler = async (origem_terreno: string) => {
      tela.estudo = { ...tela.estudo, origem_terreno, area_terreno_nucleo: '300.00', imoveis: [], status: 'rascunho' };
      for (let i = 0; i < 5; i++) { await tela.updateComplete; await new Promise((r) => setTimeout(r, 0)); }
      const nucleo = sr.querySelector('viab-terreno-nucleo');
      return { titulo: titulo(), cartao: !!nucleo, rascunho: !!tela.rascunho && nucleo?.rascunho === tela.rascunho };
    };
    return { real: await ler('nucleo'), digitado: await ler('manual') };
  },
};

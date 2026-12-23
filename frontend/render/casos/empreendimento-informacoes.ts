// Caso de render: Empreendimento › Informações na casca do estudo Avançado, com oito
// imagens. Monta a `viab-tela-avancado` — e não o componente solto — porque o que se
// prova é a FIAÇÃO e a geometria: a faixa de imagens rola sozinha, sem a página
// rolar de lado, e os blocos são os da página, na ordem.

import '../../tela-avancado.js';
import { ESTUDO } from './dados.js';
import { comFaixa } from './faixa-apoio.js';

export const caso = {
  nome: 'empreendimento-informacoes',
  exigir: [
    { seletor: 'viab-tela-avancado', minimo: 1 },
  ],
  aceitaNaoReproduzido: comFaixa([
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-botao.variante',
    'urbi-grid.min',
    'urbi-card.titulo',
    'urbi-banner.variante',
    'urbi-botao.icone',
    'urbi-botao.ariaLabel', 'urbi-botao.pequeno', 'urbi-grid.sem-expandir', 'urbi-input.label', 'urbi-linha.alinhar', 'urbi-linha.quebrar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/empreendimento/documentos')) {
        return { dados: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
          id: n, categoria: 'render', nome: `Perspectiva ${n}`, nome_arquivo: `p${n}.png`, documento: n, principal: n === 3,
          url: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="gray"/></svg>`,
        })) };
      }
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado', status: 'rascunho' };
    el.aba = 'empreendimento';
    el.podeEditar = true;
    raiz.appendChild(el);
    await el.updateComplete;
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const info = el.shadowRoot?.querySelector('viab-empreendimento-info') as any;
      if (info) await info.updateComplete;
    }
  },
  /** Roda no navegador: lê o que a página desenhou. */
  async medir(raiz: HTMLElement): Promise<{ titulos: string[]; rola: boolean; primeira: string; botoesDeSalvar: number }> {
    const av = raiz.querySelector('viab-tela-avancado') as any;
    const info = av?.shadowRoot?.querySelector('viab-empreendimento-info') as any;
    const sr: ShadowRoot = info.shadowRoot;
    const fileira = sr.querySelector('.fileira') as HTMLElement;
    return {
      titulos: Array.from(sr.querySelectorAll('urbi-grid > urbi-card')).map((f) => f.getAttribute('titulo') || ''),
      rola: fileira.scrollWidth > fileira.clientWidth && getComputedStyle(fileira).overflowX === 'auto',
      primeira: sr.querySelector('.fileira .legenda')?.textContent?.trim() ?? '',
      botoesDeSalvar: Array.from(sr.querySelectorAll('urbi-botao')).filter((b) => /Salvar/.test(b.textContent || '')).length,
    };
  },
};

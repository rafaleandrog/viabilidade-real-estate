// Caso de render: a janela "Marcar situação", com o aviso de quem vê a observação, e a confirmação do
// "Voltar ao automático" cabem na tela. O servidor é o de `painel-terrenos-situacao`.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe } from './painel-terrenos-regularizacao.js';
import { assentar, botaoDe, selecionarTerreno } from './painel-terrenos-parametros.js';
import { aceitaDosFieis, montar, tela } from './painel-terrenos-situacao.js';

const limpo = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** O aviso, e o que passa da borda da tela dentro da janela. A sobra interna só é medida nos textos: o campo do espelho não tem a caixa do primitivo. */
function medirJanela(modal: HTMLElement, aviso: HTMLElement) {
  const c = aviso.getBoundingClientRect();
  const cortados = [...modal.querySelectorAll<HTMLElement>('*')].filter((n) => {
    const r = n.getBoundingClientRect();
    return r.left < 0 || r.right > innerWidth || (n.localName === 'urbi-prosa' && n.scrollWidth > n.clientWidth + 1);
  }).map((n) => n.localName);
  return { texto: limpo(aviso), esquerda: Math.round(c.left), direita: Math.round(c.right), altura: Math.round(c.height), cortados };
}

export const caso = {
  nome: 'painel-terrenos-situacao-janelas',
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: [
    ...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, 'urbi-banner.variante', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-modal.title', 'urbi-prosa.pre',
    ...aceitaDosFieis,
  ],
  montar,
  async medir(raiz: HTMLElement) {
    const el = tela(raiz);
    const d = await selecionarTerreno(el, 'GLEBA-A');
    botaoDe(d, /Editar marcação/).click();
    await assentar(el);
    const janela = el.shadowRoot.querySelector('viab-situacao-terreno').shadowRoot;
    const aviso = janela.querySelector('[data-campo="visibilidade"]');
    const marcar = {
      ...medirJanela(janela.querySelector('urbi-modal'), aviso),
      distancia: Math.round(aviso.getBoundingClientRect().top - janela.querySelector('urbi-textarea').getBoundingClientRect().bottom),
    };
    botaoDe(janela, /Cancelar/).click();
    await assentar(el);

    botaoDe(d, /Voltar ao automático/).click();
    await assentar(el);
    const modal = el.shadowRoot.querySelector('urbi-modal.confirmar-volta');
    return { marcar, volta: medirJanela(modal, modal.querySelector('[data-campo="autor"]')) };
  },
};

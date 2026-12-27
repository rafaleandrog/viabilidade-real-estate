// Caso de render: largura da tabela de terrenos com a coluna Situação, nos dois formatos do Painel.
// No computador ela ocupa meia tela (`urbi-2x1`, que no espelho empilha): a largura de cada metade é posta
// à mão, descontados a barra do shell e as margens da página.

import '../../tela-dashboard.js';
import { aceitaDosFieis, montar, tela } from './painel-terrenos-situacao.js';

export const caso = {
  nome: 'painel-terrenos-situacao-geometria',
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: ['urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir', 'urbi-shell-page.titulo', 'urbi-badge.cor', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-linha.alinhar', 'urbi-linha.quebrar', 'urbi-prosa.papel', ...aceitaDosFieis],
  montar,
  async medir(raiz: HTMLElement) {
    raiz.style.width = `${innerWidth <= 600 ? innerWidth - 32 : (innerWidth - 162) / 2}px`;
    await new Promise((r) => setTimeout(r, 50));
    const t = tela(raiz).shadowRoot.querySelector('urbi-tabela');
    const i = t.colunas.findIndex((c: any) => c.id === 'situacao');
    const caixa = t.shadowRoot.querySelector('.wrap');
    // No celular, sem `colapsarMobile` em coluna nenhuma, cada célula ocupa a largura do bloco: mede-se o conteúdo.
    // Com ele em alguma, as outras dividem uma linha que não quebra, e o nome do imóvel passa da borda.
    const larguraCelular = raiz.getBoundingClientRect().width;
    const conteudo = [...t.shadowRoot.querySelectorAll('tbody tr')].flatMap((tr: any) => [...tr.cells[i].querySelectorAll('urbi-badge, urbi-botao, urbi-prosa')])
      .map((n: any) => n.getBoundingClientRect().width);
    return {
      caixa: caixa.clientWidth, tabela: caixa.scrollWidth, situacao: Math.round(t.shadowRoot.querySelectorAll('th')[i].getBoundingClientRect().width),
      ladoALado: t.colunas.filter((c: any) => c.colapsarMobile).map((c: any) => c.id), responsivo: t.getAttribute('responsivo'), maiorConteudo: Math.round(Math.max(...conteudo)), larguraCelular,
    };
  },
};

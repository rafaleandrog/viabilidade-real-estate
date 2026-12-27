// Caso de render: os alinhamentos da aba Terrenos do Painel — botões do detalhe, links da coluna Situação,
// células da tabela empilhada no celular e o "Importar" na linha dos filtros.
//
// Os primitivos fiéis trazem só a geometria de largura. O que decide ALINHAMENTO (o `alinhamento` da coluna, o
// `multiline`, o `bloco` e o respiro do botão de texto, o rótulo do campo) é posto aqui, copiado do bundle do shell.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe } from './painel-terrenos-regularizacao.js';
import { botaoDe, selecionarTerreno } from './painel-terrenos-parametros.js';
import { aceitaDosFieis, montar, tela } from './painel-terrenos-situacao.js';
import { aplicarGeometria } from './geometria-real.js';

const por = (el: any, css: string) => {
  const s = document.createElement('style');
  s.textContent = css;
  el.shadowRoot.appendChild(s);
};
const LADO: Record<string, string> = { direita: 'right', centro: 'center' };

function vestir(raiz: ParentNode): void {
  for (const el of raiz.querySelectorAll<any>('*')) {
    if (el.localName === 'urbi-botao') {
      por(el, ':host([bloco]){display:block;width:100%} :host([bloco]) button{width:100%;justify-content:center} :host([variante="texto"]) button{padding:0 4px;text-align:left}');
    }
    if (el.localName === 'urbi-input' || el.localName === 'urbi-select') por(el, ':host([label])::before{content:attr(label);display:block;height:18px}');
    if (el.localName === 'urbi-tabela') {
      por(el, el.colunas.map((c: any, i: number) => (c.alinhamento ? `td:nth-child(${i + 1}){text-align:${LADO[c.alinhamento]}}` : '')).join('')
        + '@media (max-width:600px){:host([responsivo="multiline"]) :is(table,tbody,tr,td){display:block} thead{display:none}}');
    }
    if (el.shadowRoot) vestir(el.shadowRoot);
  }
}

/** A caixa do que está escrito dentro do elemento, e não a do elemento. */
function conteudo(n: Element): DOMRect {
  const r = document.createRange();
  r.selectNodeContents(n);
  return r.getBoundingClientRect();
}
const arredondar = (n: number) => Math.round(n * 10) / 10;

export const caso = {
  nome: 'painel-terrenos-alinhamento',
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: [
    ...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, 'urbi-banner.variante', 'urbi-botao.icone', 'urbi-botao.pequeno',
    ...aceitaDosFieis,
  ],
  montar,
  async medir(raiz: HTMLElement) {
    const el = tela(raiz);
    const larguras: Record<string, number[]> = {};
    for (const nome of ['GLEBA-A', 'LOTE-NORMAL']) {
      const detalhe = await selecionarTerreno(el, nome);
      vestir(detalhe);
      for (const texto of [/Marcar situação|Editar marcação/, /Voltar ao automático/, /Editar localização/, /Criar estudo/]) {
        const b = botaoDe(detalhe, texto);
        if (!b) continue;
        const c = b.shadowRoot.querySelector('button').getBoundingClientRect();
        (larguras[nome] ??= []).push(arredondar(c.width));
      }
    }

    aplicarGeometria(el.shadowRoot);
    vestir(el.shadowRoot);
    const t = el.shadowRoot.querySelector('urbi-tabela');
    const linhas = [...t.shadowRoot.querySelectorAll('tbody tr')] as HTMLTableRowElement[];
    const i = (id: string) => t.colunas.findIndex((c: any) => c.id === id);
    const links = linhas.flatMap((tr) => {
      const celula = tr.cells[i('situacao')];
      const selo = celula.querySelector('urbi-badge')!.getBoundingClientRect().left;
      return [...celula.querySelectorAll('urbi-botao')].map((b) => arredondar(conteudo(b).left - selo));
    });
    // Distância do conteúdo de cada célula às duas bordas internas dela (12px de respiro).
    const celulas = linhas.map((tr) => Object.fromEntries(['nome', 'area', 'coef_maximo', 'situacao', 'vinculo'].map((id) => {
      const td = tr.cells[i(id)].getBoundingClientRect();
      const c = conteudo(tr.cells[i(id)]);
      return [id, [arredondar(c.left - td.left - 12), arredondar(td.right - 12 - c.right)]];
    })));

    const importar = botaoDe(el.shadowRoot, /Importar coeficientes/);
    const fundos = [...importar.parentElement.children].map((n: Element) => arredondar(n.getBoundingClientRect().bottom));

    // A tela muda de largura com a aba aberta: o alinhamento das colunas acompanha.
    const lados = () => el.shadowRoot.querySelector('urbi-tabela').colunas.map((c: any) => c.alinhamento ?? null);
    const antes = lados();
    Object.defineProperty(el._telaEstreita, 'matches', { value: !el._telaEstreita.matches });
    el._telaEstreita.dispatchEvent(new Event('change'));
    await el.updateComplete;
    return { larguras, links, celulas, fundos, antes, depois: lados() };
  },
};

// A geometria interna documentada de alguns primitivos, posta nos stubs do harness.
//
// O espelho não traz o CSS de dentro do primitivo, então por padrão todo stub empilha
// os filhos. Para medir COLUNAS, cada stub recebe aqui a regra que o SDK documenta
// (`docs/ui-componentes-layout.md` § urbi-grid e § urbi-linha,
// `docs/ui-componentes-conteudo.md` § urbi-prosa), com os atributos que a tela escreveu.
// O botão só de ícone e o avatar ganham a caixa fixa que têm no primitivo.

export function aplicarGeometria(raiz: ParentNode): void {
  for (const el of raiz.querySelectorAll('*')) {
    if (el.shadowRoot && el.localName.startsWith('urbi-')) {
      const css = regra(el);
      if (css) {
        const s = document.createElement('style');
        s.textContent = css;
        el.shadowRoot.appendChild(s);
      }
    }
    if (el.shadowRoot) aplicarGeometria(el.shadowRoot);
  }
}

function regra(el: Element): string {
  const gap = el.getAttribute('gap');
  switch (el.localName) {
    case 'urbi-grid':
      return `.rc-corpo{display:grid;gap:${gap ?? '12px'};flex:1;min-width:0;align-content:start;`
        + `grid-template-columns:repeat(auto-fill, minmax(min(${el.getAttribute('min') ?? '240px'}, 100%), 1fr))}`;
    case 'urbi-linha': {
      const j = ({ fim: 'flex-end', entre: 'space-between', centro: 'center' } as Record<string, string>)[el.getAttribute('justificar') ?? ''] ?? 'flex-start';
      const a = el.getAttribute('alinhar') === 'fim' ? 'flex-end' : 'center';
      return `.rc-corpo{flex-direction:row;align-items:${a};gap:${gap ?? '8px'};justify-content:${j};`
        + `flex-wrap:${el.hasAttribute('quebrar') ? 'wrap' : 'nowrap'}} ::slotted([expandir]){flex:1;min-width:0}`;
    }
    case 'urbi-prosa':
      return el.hasAttribute('truncar')
        ? '.rc-corpo{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
        : '.rc-corpo{display:block}';
    case 'urbi-botao':
      return el.textContent?.trim() ? '' : ':host{flex:none} .rc-corpo{width:32px;height:32px}';
    case 'urbi-avatar':
      return ':host{flex:none} .rc-corpo{width:44px;height:44px}';
    default:
      return '';
  }
}

// Quantas colunas o `urbi-grid` REAL reservaria para cada grade da tela.
//
// O stub do harness não reproduz `urbi-grid.min` (o espelho não traz o CSS de
// dentro do primitivo), então aqui a medida monta, no próprio Chromium, a regra
// que o SDK documenta (`ui-componentes-layout.md`, § urbi-grid) com o `min` que a
// tela de fato escreveu, e conta as colunas. A largura é a que o primitivo teria:
// de 200 a 1824 px, o conteúdo útil de uma janela de até 1920 px.

const LARGURAS = Array.from({ length: 59 }, (_, i) => 200 + i * 28);

export interface GradeMedida {
  min: string;
  classe: string;
  itens: number;
  /** O maior número de colunas reservadas entre as larguras medidas. */
  colunas: number;
  /** As tags dos itens, para o teste reconhecer a grade. */
  tags: string;
}

export function medirGrades(raiz: ParentNode): GradeMedida[] {
  const sonda = document.createElement('div');
  document.body.appendChild(sonda);
  const saida: GradeMedida[] = [];
  const visitar = (no: ParentNode) => {
    for (const el of no.querySelectorAll('*')) {
      if (el.tagName === 'URBI-GRID') {
        const min = el.getAttribute('min') ?? '240px';
        sonda.style.cssText = `display:grid;gap:${el.getAttribute('gap') ?? '12px'};`
          + `grid-template-columns:repeat(auto-fill, minmax(min(${min}, 100%), 1fr))`;
        if (!sonda.style.gridTemplateColumns) throw new Error(`o navegador recusou o min "${min}"`);
        const colunas = LARGURAS.map((w) => {
          sonda.style.width = `${w}px`;
          return getComputedStyle(sonda).gridTemplateColumns.split(' ').length;
        });
        const tags = [...el.children].map((c) => c.tagName.toLowerCase());
        saida.push({
          min, classe: el.className, itens: tags.length, colunas: Math.max(...colunas), tags: [...new Set(tags)].join(','),
        });
      }
      if (el.shadowRoot) visitar(el.shadowRoot);
    }
  };
  visitar(raiz);
  sonda.remove();
  return saida;
}

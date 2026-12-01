// Apoio dos casos `tabelas-multiline-*` (#1032): no celular, as `urbi-tabela`
// do app entram no modo responsivo do primitivo (`responsivo="multiline"`),
// que em ≤600px troca a rolagem lateral por um bloco por linha com o rótulo
// acima de cada valor.
//
// O stub do harness não desenha as linhas do `urbi-tabela` (colunas e linhas
// chegam por propriedade), então o que estes casos provam é a FIAÇÃO: cada
// `urbi-tabela` que a tela monta recebe o atributo. Apagar o atributo de um
// template deixa o caso daquela tela vermelho.

/** Roda no navegador: o `responsivo` de cada `urbi-tabela`, atravessando shadow roots. */
export async function medirTabelas(raiz: HTMLElement): Promise<{ responsivo: (string | null)[] }> {
  const achadas: Element[] = [];
  const visitar = (no: ParentNode) => {
    for (const el of Array.from(no.querySelectorAll('*'))) {
      if (el.tagName === 'URBI-TABELA') achadas.push(el);
      if ((el as HTMLElement).shadowRoot) visitar((el as HTMLElement).shadowRoot!);
    }
  };
  visitar(raiz);
  return { responsivo: achadas.map((t) => t.getAttribute('responsivo')) };
}

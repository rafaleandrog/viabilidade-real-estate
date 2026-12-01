// Apoio dos casos `paginas-celular-*` (#1035, decisão do dono: opção 2). No
// celular (≤900px) a lista lateral de páginas do estudo (`urbi-nav`) sai e as
// mesmas páginas viram a barra do `urbi-abas` (botões roláveis, como as
// sub-abas). No desktop, o contrário. A medida tem duas partes:
//   · qual das duas navegações está à vista em cada largura;
//   · a FIAÇÃO: selecionar uma página na barra emite o mesmo `viab:aba-topo`
//     que a lista lateral emite — sem ela, a barra seria decorativa.

/** Roda no navegador. `seletorTela` é a tela que contém as duas navegações. */
export async function medirPaginas(
  raiz: HTMLElement, seletorTela: string, idSelecionar: string,
): Promise<{ listaVisivel: boolean; barraVisivel: boolean; paginas: string[]; ativa: string; emitido: string | null; barraOcupaLargura: boolean }> {
  const achar = (no: ParentNode): any => {
    const direto = no.querySelector(seletorTela);
    if (direto) return direto;
    for (const el of Array.from(no.querySelectorAll('*'))) {
      const sr = (el as HTMLElement).shadowRoot;
      if (sr) { const f = achar(sr); if (f) return f; }
    }
    return null;
  };
  const tela = achar(raiz);
  const lista = tela.shadowRoot.querySelector('.nav-col') as HTMLElement;
  const barra = tela.shadowRoot.querySelector('urbi-abas.paginas-celular') as any;
  let emitido: string | null = null;
  const ouvir = (e: Event) => { emitido = (e as CustomEvent).detail?.id ?? null; };
  tela.addEventListener('viab:aba-topo', ouvir);
  barra.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: idSelecionar }, bubbles: true, composed: true }));
  tela.removeEventListener('viab:aba-topo', ouvir);
  return {
    listaVisivel: getComputedStyle(lista).display !== 'none',
    barraVisivel: getComputedStyle(barra).display !== 'none',
    paginas: (barra.abas ?? []).map((a: { id: string }) => a.id),
    // A barra destaca a página aberta — a mesma que a lista lateral marca.
    ativa: barra.ativa,
    // A barra tem a largura da coluna da página, não a do próprio conteúdo.
    barraOcupaLargura: Math.abs(barra.getBoundingClientRect().width
      - (tela.shadowRoot.querySelector('.layout') as HTMLElement).getBoundingClientRect().width) <= 1,
    emitido,
  };
}

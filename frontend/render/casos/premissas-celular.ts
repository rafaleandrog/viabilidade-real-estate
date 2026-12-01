// Apoio dos casos `premissas-celular-*` (#1034): no celular, as tabelas de
// Áreas (900px mínimos) e de Produtos (1060px) da tela de Premissas viram um
// bloco por linha, e todo campo editável fica à vista sem rolagem lateral.
// No desktop o cabeçalho e as colunas continuam.

/** Roda no navegador: se a tabela cabe sem rolar e quantos campos saem da área visível. */
export async function medirTabelaPremissas(
  raiz: HTMLElement, seletorTabela: string,
): Promise<{ cabe: boolean; camposFora: number; campos: number; cabecalhoVisivel: boolean; numericosSemNome: number; controlesSemNome: number }> {
  const tela = raiz.querySelector('viab-tela-premissas') as any;
  const tabela = tela.shadowRoot.querySelector(seletorTabela) as HTMLElement;
  const wrap = tabela.parentElement as HTMLElement;
  const caixa = wrap.getBoundingClientRect();
  const campos = [...tabela.querySelectorAll('viab-num, urbi-input, urbi-select')] as HTMLElement[];
  const fora = campos.filter((c) => {
    const r = c.getBoundingClientRect();
    return r.width > 0 && (r.left < caixa.left - 1 || r.right > caixa.right + 1);
  });
  const thead = tabela.querySelector('thead') as HTMLElement;
  // Sem o cabeçalho (oculto no celular), o rótulo de cada célula é só visual:
  // todo campo numérico precisa de nome acessível próprio (achado do Codex).
  const numericosSemNome = ([...tabela.querySelectorAll('viab-num')] as any[]).filter((n) => {
    const input = n.shadowRoot?.querySelector('input');
    const rotulo = n.shadowRoot?.querySelector('label');
    return !(input?.getAttribute('aria-label')?.trim() || rotulo?.textContent?.trim());
  }).length;
  // urbi-input / urbi-select não têm prop de nome acessível no SDK: o nome vem
  // de um grupo rotulado dentro da própria célula (role="group" + aria-label).
  const controlesSemNome = ([...tabela.querySelectorAll('urbi-input, urbi-select')] as HTMLElement[]).filter((c) => {
    const grupo = c.closest('[role="group"][aria-label]');
    return !(grupo && grupo.getAttribute('aria-label')?.trim() && c.closest('td')?.contains(grupo));
  }).length;
  return {
    cabe: wrap.scrollWidth <= wrap.clientWidth + 1,
    camposFora: fora.length,
    campos: campos.length,
    cabecalhoVisivel: getComputedStyle(thead).display !== 'none',
    numericosSemNome,
    controlesSemNome,
  };
}

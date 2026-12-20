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

// ── Avançado: a barra de etapas (Rodada 18, fase 4) ──────────────────────────
// No Avançado a lista lateral saiu também do desktop (D13): a navegação é UMA
// barra de etapas (`urbi-abas.etapas`) em toda largura. A medida percorre as
// oito páginas e, em cada uma, confere que a barra está lá, à vista e com a
// página aberta marcada; e confere, à parte, que a lista lateral não voltou.

/** As páginas do Avançado, pelo id interno, na ordem da barra. */
export const PAGINAS_AVANCADO = ['resumo', 'empreendimento', 'obra', 'viabilidade', 'funding', 'fluxo', 'cenarios', 'mercado'];

export interface MedidaEtapas {
  porPagina: { pagina: string; barra: boolean; visivel: boolean; ativa: string | null; abas: number; slot: string | null; conteudo: boolean; ocupaLargura: boolean }[];
  listaLateral: number;
  emitido: string | null;
  emitidoPorSubAba: string | null;
}

/** Roda no navegador. */
export async function medirEtapas(raiz: HTMLElement, idSelecionar: string): Promise<MedidaEtapas> {
  const tela = raiz.querySelector('viab-tela-avancado') as any;
  const sr = tela.shadowRoot as ShadowRoot;
  const abertaNaMontagem = tela.aba;
  const assentar = async () => {
    for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 0)); await tela.updateComplete; }
    // O stub do harness cria os slots nomeados ao repintar, e repinta quando
    // uma prop muda. Na troca de página o Lit escreve `.ativa` ANTES do novo
    // `slot=` do filho, e o stub fica com o slot da página anterior — o filho
    // sumiria da medição. O `urbi-abas` real desenha o slot pelo `ativa`, sem
    // esse atraso. Reatribuir `ativa` faz o stub repintar com o filho certo.
    const b = sr.querySelector('urbi-abas.etapas') as any;
    if (b) b.ativa = b.ativa;
  };
  const porPagina: MedidaEtapas['porPagina'] = [];
  for (const pagina of PAGINAS_AVANCADO) {
    tela.aba = pagina;
    await assentar();
    const barra = sr.querySelector('urbi-abas.etapas') as any;
    const r = barra?.getBoundingClientRect();
    porPagina.push({
      pagina,
      barra: !!barra,
      visivel: !!barra && getComputedStyle(barra).display !== 'none' && r.width > 0,
      ativa: barra?.ativa ?? null,
      abas: (barra?.abas ?? []).length,
      // O conteúdo da página vai no slot da etapa ativa.
      slot: barra?.querySelector(':scope > [slot]')?.getAttribute('slot') ?? null,
      // A página foi DISTRIBUÍDA a um slot da barra — sem isso ela fica no DOM e
      // ninguém a vê. Não se mede altura: o Resumo, sem dados, é legitimamente vazio.
      conteudo: !!(barra?.querySelector(':scope > [slot]') as HTMLElement | null)?.assignedSlot,
      ocupaLargura: !!barra && Math.abs(r.width - tela.getBoundingClientRect().width) <= 1,
    });
  }
  // A lista lateral: o `urbi-nav` de páginas e a coluna que o segurava.
  const listaLateral = sr.querySelectorAll('urbi-nav, .nav-col').length;

  let emitido: string | null = null;
  const ouvir = (e: Event) => { emitido = (e as CustomEvent).detail?.id ?? null; };
  tela.addEventListener('viab:aba-topo', ouvir);
  const barra = sr.querySelector('urbi-abas.etapas') as HTMLElement;
  barra.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: idSelecionar }, bubbles: true, composed: true }));
  const pelaBarra = emitido;
  // Uma sub-aba escolhida (o urbi-abas de dentro da página) borbulha até a barra
  // e não pode trocar de página.
  emitido = null;
  tela.aba = 'viabilidade';
  await assentar();
  const sub = barra.querySelector('urbi-abas') as HTMLElement | null;
  sub?.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: 'financeiro' }, bubbles: true, composed: true }));
  const pelaSubAba = sub ? emitido : 'sem sub-abas';
  tela.removeEventListener('viab:aba-topo', ouvir);
  // Volta à página da montagem: as lentes de geometria e o `exigir` do caso
  // medem depois desta função.
  tela.aba = abertaNaMontagem;
  await assentar();
  return { porPagina, listaLateral, emitido: pelaBarra, emitidoPorSubAba: pelaSubAba };
}

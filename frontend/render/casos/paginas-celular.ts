// Apoio dos casos `paginas-celular-*`. Rodada 18, fase 15 (D13/D14): no
// Preliminar, como no Avançado, a lista lateral de páginas saiu em toda largura
// e a navegação é UMA barra de etapas (`urbi-abas.etapas`) com o sinal do que
// falta; Premissas ganha o painel "Resultado ao vivo" recolhível e o rodapé de
// passo. A medida percorre as quatro páginas e confere a barra, a fiação do
// painel e do rodapé, e que o painel mostra os MESMOS números da faixa de KPIs
// da aba Gráficos (as duas leem `kpis-preliminar.ts`).

export interface MedidaEtapasPreliminar {
  porPagina: { pagina: string; barra: boolean; visivel: boolean; ativa: string | null; abas: number; slot: string | null; conteudo: boolean; ocupaLargura: boolean }[];
  listaLateral: number;
  rotulos: string[];
  /** Em Premissas: o painel, o rodapé e os números. */
  /** Em Premissas: os cartões recolhíveis (título e se nascem fechados). */
  cartoes: { titulo: string; id: string; fechado: boolean }[];
  painel: { colunas: boolean; painel: boolean; modo: string | null; resultado: string | null; rodape: boolean; botaoSeguir: string | null };
  /** O "Resultado final" da faixa de KPIs de Gráficos. */
  resultadoGraficos: string | null;
  /** Depois de Premissas avisar `viab:produtos-alterados` com o catálogo vazio: o painel ainda mostra o Resultado? */
  painelAposCatalogoVazio: { resultado: boolean; texto: string };
  emitido: string | null;
  emitidoPeloRodape: string | null;
  emitidoPeloPainel: string | null;
  emitidoPorSubAba: string | null;
}

/** Roda no navegador. */
export async function medirEtapasPreliminar(raiz: HTMLElement, idSelecionar: string): Promise<MedidaEtapasPreliminar> {
  const tela = raiz.querySelector('viab-tela-preliminar') as any;
  const sr = tela.shadowRoot as ShadowRoot;
  const abertaNaMontagem = tela.aba;
  const esperar = async (cond: () => boolean) => {
    for (let i = 0; i < 300 && !cond(); i++) { await new Promise((r) => setTimeout(r, 10)); await tela.updateComplete; }
  };
  const assentar = async () => {
    for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 0)); await tela.updateComplete; }
    // Mesmo motivo de `medirEtapas`: o stub repinta o slot ao mudar `ativa`.
    const b = sr.querySelector('urbi-abas.etapas') as any;
    if (b) b.ativa = b.ativa;
  };
  // As leituras da casca (catálogo, mercado) chegam depois da montagem.
  await esperar(() => !!tela._proforma);
  await assentar();
  const porPagina: MedidaEtapasPreliminar['porPagina'] = [];
  for (const pagina of ['premissas', 'proforma', 'graficos', 'apelo']) {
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
      slot: barra?.querySelector(':scope > [slot]')?.getAttribute('slot') ?? null,
      conteudo: !!(barra?.querySelector(':scope > [slot]') as HTMLElement | null)?.assignedSlot,
      ocupaLargura: !!barra && Math.abs(r.width - tela.getBoundingClientRect().width) <= 1,
    });
  }
  const listaLateral = sr.querySelectorAll('urbi-nav, .nav-col').length;
  const rotulos = ((sr.querySelector('urbi-abas.etapas') as any)?.abas ?? []).map((a: { label: string }) => a.label);

  // Gráficos: o "Resultado final" da faixa de KPIs.
  tela.aba = 'graficos';
  await assentar();
  const graficos = sr.querySelector('viab-tela-graficos') as any;
  await esperar(() => !!graficos?.shadowRoot?.querySelector('.kpi-card'));
  const cartoesKpi = Array.from(graficos?.shadowRoot?.querySelectorAll('.kpi-card') ?? []) as HTMLElement[];
  const cartaoResultado = cartoesKpi.find((c) => c.querySelector('.kpi-rotulo')?.textContent?.trim() === 'Resultado final');
  const resultadoGraficos = cartaoResultado?.querySelector('.kpi-valor')?.textContent?.trim() ?? null;

  // Premissas: painel, rodapé e os números.
  tela.aba = 'premissas';
  await assentar();
  await esperar(() => !!sr.querySelector('viab-painel-ao-vivo')?.shadowRoot?.querySelector('urbi-kpi'));
  const painelEl = sr.querySelector('viab-painel-ao-vivo') as any;
  const rodape = sr.querySelector('.rodape-passo') as HTMLElement | null;
  const botaoSeguir = rodape?.querySelector('urbi-botao[variante="primario"]') as HTMLElement | null;
  const premissasEl = sr.querySelector('viab-tela-premissas') as any;
  const cartoes = Array.from(premissasEl?.shadowRoot?.querySelectorAll('urbi-card[data-recolhivel]') ?? []).map((c: any) => ({
    titulo: c.getAttribute('titulo') ?? '', id: c.getAttribute('data-recolhivel') ?? '', fechado: c.hasAttribute('data-padrao-fechado'),
  }));
  const painel = {
    colunas: !!sr.querySelector('urbi-3-colunas'),
    painel: !!painelEl,
    modo: painelEl?.modo ?? null,
    resultado: (painelEl?.shadowRoot?.querySelector('urbi-kpi') as any)?.valor ?? null,
    rodape: !!rodape,
    botaoSeguir: botaoSeguir?.textContent?.trim() ?? null,
  };

  let emitido: string | null = null;
  const ouvir = (e: Event) => { emitido = (e as CustomEvent).detail?.id ?? null; };
  tela.addEventListener('viab:aba-topo', ouvir);
  const barra = sr.querySelector('urbi-abas.etapas') as HTMLElement;
  barra.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: idSelecionar }, bubbles: true, composed: true }));
  const pelaBarra = emitido;
  emitido = null;
  botaoSeguir?.click();
  const peloRodape = emitido;
  emitido = null;
  painelEl?.dispatchEvent(new CustomEvent('viab:painel-ver-resultados', { bubbles: true, composed: true }));
  const peloPainel = emitido;
  // Uma sub-aba escolhida (o urbi-abas de dentro da página) borbulha até a barra
  // e não pode trocar de página.
  emitido = null;
  const sub = barra.querySelector('urbi-abas') as HTMLElement | null;
  sub?.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: 'custos' }, bubbles: true, composed: true }));
  const pelaSubAba = sub ? emitido : 'sem sub-abas';
  tela.removeEventListener('viab:aba-topo', ouvir);
  // A fiação do evento: Premissas avisa que o catálogo ficou vazio e o painel tem de refletir.
  premissasEl?.dispatchEvent(new CustomEvent('viab:produtos-alterados', { detail: { produtos: [] }, bubbles: true, composed: true }));
  await esperar(() => !painelEl?.shadowRoot?.querySelector('urbi-kpi'));
  const painelAposCatalogoVazio = {
    resultado: !!painelEl?.shadowRoot?.querySelector('urbi-kpi'),
    texto: (painelEl?.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  };
  tela.aba = abertaNaMontagem;
  await assentar();
  return {
    painelAposCatalogoVazio,
    porPagina, listaLateral, rotulos, cartoes, painel, resultadoGraficos,
    emitido: pelaBarra, emitidoPeloRodape: peloRodape, emitidoPeloPainel: peloPainel, emitidoPorSubAba: pelaSubAba,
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

// Apoio dos casos que montam a casca de um estudo com a faixa de indicadores.
//
// Duas coisas moram aqui:
//
// 1. `comFaixa`: o que a faixa usa e o stub não reproduz. Todo caso que monta
//    `viab-tela-avancado` ou `viab-tela-preliminar` acrescenta esta lista à sua.
//
// 2. `rolarComoAPlataforma`: o stub do harness traz só o `:host` dos primitivos, e
//    quem rola é o miolo deles. Para medir se a faixa fica parada, os dois miolos
//    que decidem isso são montados no Chromium com as regras que o SDK documenta
//    (`ui.md` § Atributo [expandir], `ui-componentes-layout.md`): o `.body` do
//    `urbi-shell-page` e o miolo do `urbi-abas`. A mesma medida, com os primitivos
//    REAIS, é a de `scripts/celular/rodar.mjs`.

const NAO_REPRODUZIDO_FAIXA: readonly string[] = ['urbi-grid.gap', 'urbi-grid.min', 'urbi-kpi.formato', 'urbi-kpi.variante'];

/** Junta a lista de um caso com a da faixa, sem repetir. */
export const comFaixa = (lista: readonly string[]): string[] =>
  [...new Set([...lista, ...NAO_REPRODUZIDO_FAIXA])].sort();

/** O corpo que rola e a regra do filho: natural, a menos que declare `[expandir]`. */
const ROLA = `
  :host { display: flex !important; flex-direction: column; min-height: 0; }
  .rc-corpo { flex: 1; min-height: 0; overflow: auto; }
  ::slotted(*) { flex: 0 0 auto !important; min-height: 0 !important; }
  ::slotted([expandir]) { flex: 1 1 0% !important; }
  @media (max-width: 900px) { ::slotted([expandir]) { flex: 0 0 auto !important; } }`;
/** O respiro do SDK (`urbi-hospedeiro`), fixo no primitivo. */
const HOSPEDEIRO = '.rc-corpo { display: flex; flex-direction: column; gap: 12px; padding: 16px; box-sizing: border-box; }';
/** A grade do SDK (`urbi-grid`), com o `min` e o `gap` que a tela escreveu. */
const grade = (min: string, vao: string) => `
  .rc-corpo { display: grid; gap: ${vao};
    grid-template-columns: repeat(auto-fill, minmax(min(${min}, 100%), 1fr)); }`;

/** Dá a uma grade avulsa a regra do SDK, para medir em quantas linhas ela sai. */
export const vestirGrade = (el: Element): void => vestir(el, grade(el.getAttribute('min')!, el.getAttribute('gap')!));

function vestir(el: Element | null, css: string): void {
  const sr = el?.shadowRoot;
  if (!sr || sr.querySelector('style[data-caso]')) return;
  const s = document.createElement('style');
  s.dataset.caso = '';
  s.textContent = css;
  sr.appendChild(s);
}

/** A tela do estudo dentro de `viab-tela-estudo`: a casca de um dos dois níveis. */
export const cascaDe = (estudoEl: Element): any =>
  estudoEl.shadowRoot?.querySelector('viab-tela-avancado, viab-tela-preliminar') ?? null;

/**
 * Os `urbi-hospedeiro` da casca que dão a borda da tela: o da faixa e os do corpo
 * da página, em volta dela inteira ou de cada sub-aba.
 */
/** Os respiros da casca e os das abas do Funding, que são desenhadas dentro de `viab-funding`. */
const hospedeirosDe = (casca: any): HTMLElement[] => [casca, casca.shadowRoot.querySelector('viab-funding'), casca.shadowRoot.querySelector('viab-tela-resumo')]
  .flatMap((t: any) => [...(t?.shadowRoot?.querySelectorAll('urbi-hospedeiro') ?? [])]);

/** Monta as regras de rolagem, de grade e de respiro nos stubs da casca. Pode repetir. */
export function rolarComoAPlataforma(estudoEl: Element): void {
  const casca = cascaDe(estudoEl);
  vestir(estudoEl.shadowRoot!.querySelector('urbi-shell-page'), ROLA);
  vestir(casca.shadowRoot.querySelector('urbi-abas.etapas'), ROLA);
  const fileira = casca.shadowRoot.querySelector('.faixa-indicadores urbi-grid') as HTMLElement | null;
  vestir(fileira, grade(fileira?.getAttribute('min') ?? '240px', fileira?.getAttribute('gap') ?? '12px'));
  for (const h of hospedeirosDe(casca)) vestir(h, HOSPEDEIRO);
}

/** O que a faixa mostra agora: rótulo → valor, e o motivo de cada "—". */
export function lerFaixa(casca: any): { rotulos: string[]; valores: Record<string, string>; dicas: Record<string, string> } {
  const kpis = [...(casca?.shadowRoot?.querySelectorAll('.faixa-indicadores urbi-kpi') ?? [])] as any[];
  return {
    rotulos: kpis.map((k) => k.getAttribute('rotulo')),
    valores: Object.fromEntries(kpis.map((k) => [k.dataset.kpi, String(k.valor)])),
    dicas: Object.fromEntries(kpis.map((k) => [k.dataset.kpi, k.getAttribute('title') ?? ''])),
  };
}

export const pausa = (ms = 10) => new Promise((r) => setTimeout(r, ms));

export async function esperarAte(cond: () => boolean): Promise<boolean> {
  for (let i = 0; i < 400 && !cond(); i++) await pausa();
  return cond();
}

export interface PaginaComFaixa {
  pagina: string;
  rotulos: string[];
  valores: Record<string, string>;
  /** Largura e altura de cada cartão, sem arredondar para baixo diferença de 1px. */
  tamanhos: [number, number][];
  /** Quantos cartões na primeira linha. */
  naPrimeiraLinha: number;
  /** A faixa começa abaixo do topo da casca e termina antes da barra. */
  acimaDaBarra: boolean;
  /** Espaço entre os cartões, e entre o último cartão e a barra. */
  vao: number;
  respiroAteABarra: number;
  /** Esquerda e direita dos cartões e do conteúdo da página: têm de coincidir. */
  bordasDaFaixa: [number, number];
  bordasDoConteudo: [number, number][];
  /** O que rolou e quanto a faixa e o conteúdo andaram com 1.000px de rolagem. */
  rolou: number;
  andou: number;
  conteudoAndou: number;
}

/** Abre cada página, confere a faixa e rola 1.000px em tudo o que rola na vertical. */
export async function medirPaginas(estudoEl: any, paginas: readonly string[]): Promise<PaginaComFaixa[]> {
  const inicial = estudoEl.aba;
  const saida: PaginaComFaixa[] = [];
  const abrir = async (pagina: string) => {
    estudoEl.aba = pagina;
    await estudoEl.updateComplete;
    const casca = cascaDe(estudoEl);
    for (let i = 0; i < 4; i++) { await pausa(0); await casca.updateComplete; }
    // O stub cria o slot nomeado ao repintar: reescrever a prop refaz o slot com o
    // filho da página nova (ver `medirEtapas` em `paginas-celular.ts`).
    const barra = casca.shadowRoot.querySelector('urbi-abas.etapas');
    if (barra) {
      barra.ativa = barra.ativa;
      const doResumo = barra.querySelector('viab-tela-resumo')?.shadowRoot?.querySelectorAll('urbi-abas') ?? [];
      for (const sub of [...barra.querySelectorAll('urbi-abas'), ...doResumo]) sub.ativa = sub.ativa;
    }
    rolarComoAPlataforma(estudoEl);
    return { casca, barra };
  };
  for (const pagina of paginas) {
    const { casca, barra } = await abrir(pagina);
    const faixa = casca.shadowRoot.querySelector('.faixa-indicadores') as HTMLElement | null;
    const { rotulos, valores } = lerFaixa(casca);
    const conteudo = barra.querySelector(':scope > [slot]') as HTMLElement;
    // Altura de sobra em toda página, para a rolagem de 1.000px existir em todas.
    const calco = document.createElement('div');
    calco.style.cssText = 'height:3000px;flex:none';
    conteudo.appendChild(calco);
    const cartoes = [...(faixa?.querySelectorAll('urbi-kpi') ?? [])].map((k) => k.getBoundingClientRect());
    const px = (v: number) => Math.round(v * 10) / 10;
    // Em volta da página inteira ou de cada sub-aba. O stub pode mostrar mais de uma:
    // bordas iguais contam uma vez, e um respiro dentro do outro daria duas.
    const bordasDoConteudo = hospedeirosDe(casca).filter((h) => h !== faixa)
      .map((h) => h.shadowRoot!.querySelector('.rc-corpo') as HTMLElement).filter((c) => c.getBoundingClientRect().width > 0)
      .map((c): [number, number] => {
        const r = c.getBoundingClientRect(); const e = getComputedStyle(c);
        return [px(r.left + parseFloat(e.paddingLeft)), px(r.left + c.clientWidth - parseFloat(e.paddingRight))];
      });
    const semRepetir = [...new Map(bordasDoConteudo.map((b) => [b.join(), b])).values()];
    const geometria = {
      vao: px(cartoes[1].left - cartoes[0].right),
      respiroAteABarra: px(barra.getBoundingClientRect().top - Math.max(...cartoes.map((r) => r.bottom))),
      bordasDaFaixa: [px(Math.min(...cartoes.map((r) => r.left))), px(Math.max(...cartoes.map((r) => r.right)))] as [number, number],
      bordasDoConteudo: semRepetir,
    };
    const antes = { faixa: faixa?.getBoundingClientRect(), conteudo: calco.getBoundingClientRect().top };
    const rolantes = [estudoEl.shadowRoot.querySelector('urbi-shell-page'), barra]
      .map((p: any) => p.shadowRoot.querySelector('.rc-corpo') as HTMLElement);
    for (const r of rolantes) r.scrollTop = 1000;
    const rolou = Math.max(...rolantes.map((r) => r.scrollTop));
    const depois = faixa?.getBoundingClientRect().top ?? NaN;
    saida.push({
      pagina, rotulos, valores, ...geometria,
      tamanhos: cartoes.map((r) => [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]),
      naPrimeiraLinha: cartoes.filter((r) => Math.abs(r.top - cartoes[0].top) < 1).length,
      acimaDaBarra: !!antes.faixa && antes.faixa.height > 0
        && antes.faixa.bottom <= barra.getBoundingClientRect().top + (antes.faixa.top - depois) + 1,
      rolou,
      andou: antes.faixa ? Math.round(antes.faixa.top - depois) : NaN,
      conteudoAndou: Math.round(antes.conteudo - calco.getBoundingClientRect().top),
    });
    for (const r of rolantes) r.scrollTop = 0;
    calco.remove();
  }
  await abrir(inicial);
  return saida;
}

/** Monta `viab-tela-estudo` numa janela de 900px de altura e espera a faixa ter número. */
export async function montarEstudo(raiz: HTMLElement, estudoId: number, aba: string): Promise<any> {
  raiz.style.cssText += ';display:flex;flex-direction:column;height:900px';
  const el = document.createElement('viab-tela-estudo') as any;
  el.estudoId = estudoId;
  el.aba = aba;
  raiz.appendChild(el);
  await esperarAte(() => !!cascaDe(el));
  await esperarAte(() => (lerFaixa(cascaDe(el)).valores.resultado ?? '—') !== '—');
  rolarComoAPlataforma(el);
  return el;
}

// Caso de render: os cartões de KPI do topo de cada página do PDF do Fluxo de
// Caixa (#1060), com e sem funding.
//
// Com funding, `htmlFluxo` acrescenta " (depois do funding)" aos rótulos de TIR,
// VPL, Payback e Exposição Máx. (os KPIs são os de `fluxoCalcAposFunding`, os
// mesmos dos cards da tela). Os rótulos mais longos alargam os cartões; este
// caso mede, na largura útil de uma folha A4 em PAISAGEM, se eles cabem.
//
// A janela de impressão é um documento à parte: aqui o HTML de `htmlFluxo` é
// montado numa sombra com a largura útil da folha — 297mm − 2×10mm da `@page`
// = 277mm ≈ 1047px a 96 dpi — e a regra `body` da folha passa a valer para o
// invólucro `.corpo` (mesma margem, mesma fonte). Os tokens `var(--cor-*)`
// vêm do documento do harness, como na janela de impressão vêm de
// `cssTemaClaro`.

import { htmlFluxo } from '../../exportar.js';
import { fluxoCalcAposFunding } from '../../fluxo-real.js';
import { DATA_INICIO, ESTUDO, fluxo, fluxoComFunding, fundingDeFluxo } from './dados.js';

/** Largura útil de uma folha A4 em paisagem com a margem de 10mm da `@page`, em px CSS. */
export const LARGURA_A4_PAISAGEM = Math.round((297 - 20) / 25.4 * 96);

function folha(raiz: HTMLElement, chave: string, html: string): void {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const estilos = [...doc.querySelectorAll('style')].map((s) => s.textContent ?? '').join('\n')
    // `@page` não existe numa sombra; a regra `body` vale para o invólucro.
    .replace(/@page\s*\{[^}]*\}/g, '').replace(/\bbody\b/g, '.corpo');
  const host = document.createElement('div');
  host.className = 'folha-a4';
  host.dataset.chave = chave;
  host.style.width = `${LARGURA_A4_PAISAGEM}px`;
  const sombra = host.attachShadow({ mode: 'open' });
  sombra.innerHTML = `<style>${estilos}</style><div class="corpo">${doc.body.innerHTML}</div>`;
  raiz.appendChild(host);
}

export const caso = {
  nome: 'pdf-fluxo-kpis',
  exigir: [
    { seletor: 'div.folha-a4', minimo: 2 },
    // Dez cartões no topo de cada página, nas duas folhas.
    { seletor: 'div.kpis > div.kpi', minimo: 20 },
  ],
  aceitaNaoReproduzido: [],
  async montar(raiz: HTMLElement): Promise<void> {
    const estudo = { ...ESTUDO, nome: 'Loteamento Jardim das Acácias — Etapas 1 e 2', tipo_empreendimento: 'loteamento' };
    folha(raiz, 'livre', htmlFluxo(estudo, fluxo(), DATA_INICIO, 'Meses'));
    const c = fluxoComFunding();
    const funding = fundingDeFluxo()!.noFluxo;
    folha(raiz, 'funding', htmlFluxo(estudo, c, DATA_INICIO, 'Meses', funding, [], [], '',
      fluxoCalcAposFunding(c, funding, DATA_INICIO)));
  },
  /** Roda no navegador: a geometria da faixa de KPIs da 1ª página de cada folha. */
  async medir(raiz: HTMLElement) {
    const out: Record<string, unknown> = {};
    for (const host of raiz.querySelectorAll('div.folha-a4') as NodeListOf<HTMLElement>) {
      const sr = host.shadowRoot!;
      const faixa = sr.querySelector('div.kpis') as HTMLElement;
      const caixa = faixa.getBoundingClientRect();
      const kpis = [...faixa.querySelectorAll(':scope > div.kpi')] as HTMLElement[];
      const topos = new Set(kpis.map((k) => Math.round(k.getBoundingClientRect().top)));
      out[host.dataset.chave!] = {
        larguraFaixa: Math.round(caixa.width),
        linhas: topos.size,
        alturaFaixa: Math.round(caixa.height),
        rotulos: kpis.map((k) => (k.querySelector('.r')?.textContent ?? '').trim()),
        // Cartão que sai da faixa, ou texto que não cabe no cartão.
        foraDaFaixa: kpis.filter((k) => k.getBoundingClientRect().right > caixa.right + 0.5).length,
        textoTransborda: kpis.filter((k) => [...k.children].some((f) => (f as HTMLElement).scrollWidth > (f as HTMLElement).clientWidth + 1
          || f.getBoundingClientRect().right > k.getBoundingClientRect().right + 0.5)).length,
        // Rótulo partido em duas linhas dentro do cartão.
        rotulosQuebrados: kpis.filter((k) => {
          const r = k.querySelector('.r') as HTMLElement;
          return r.getBoundingClientRect().height > parseFloat(getComputedStyle(r).lineHeight || '0') * 1.5;
        }).length,
        paginas: sr.querySelectorAll('section.pagina').length,
      };
    }
    return out;
  },
};

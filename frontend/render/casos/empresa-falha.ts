// Caso de render: a página da Empresa com a leitura de um estudo fora do ar. Os outros seguem somados,
// todo total sai como parcial, e "Tentar de novo" relê e tira a marca. E a rota: `/empresas/{id}` abre a
// página pela raiz do app, e o cartão da lista leva a ela.

// `.ts` de propósito: com o build no disco, `index.js` é o bundle, e ele registraria os componentes de novo.
import '../../index.ts';
import { api, montarPagina, NAO_REPRODUZIDO } from './empresa-pagina.js';

const limpo = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const esperar = () => new Promise((r) => setTimeout(r, 20));

export const caso = {
  nome: 'empresa-falha',
  exigir: [{ seletor: '.falha-leitura', minimo: 1 }, { seletor: 'urbi-kpi', minimo: 6 }],
  aceitaNaoReproduzido: NAO_REPRODUZIDO,
  async montar(raiz: HTMLElement): Promise<void> {
    await montarPagina(raiz, /^\/estudos\/2\/avancado\/custos/);
  },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = raiz.querySelector('viab-tela-empresa') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const ver = () => ({
      aviso: limpo(sr.querySelector('.falha-leitura')),
      rotulos: [...sr.querySelectorAll('urbi-kpi')].map((k) => k.getAttribute('rotulo')),
      titulos: [...sr.querySelectorAll('urbi-card')].map((k) => k.getAttribute('titulo')),
      barras: [...sr.querySelectorAll('[data-tempo]')].map((n) => (n as HTMLElement).dataset.tempo),
    });
    const apiDaPagina = g.urbiVerso.api;
    const falhou = ver();
    (sr.querySelector('.exportar-csv') as HTMLElement).click();
    const semCsv = g.__avisos.splice(0);
    g.__quebrar = /nenhuma/;
    (sr.querySelector('.falha-leitura .tentar-de-novo') as HTMLElement).click();
    for (let i = 0; i < 50 && sr.querySelector('.falha-leitura'); i++) await esperar();
    const releu = ver();

    // A rota e o cartão, numa segunda raiz.
    g.urbiVerso.api = async (rota: string) => api(rota);
    g.urbiVerso.subRota = () => '/empresas/7';
    g.urbiVerso.escutarRota = (fn: (s: string) => void) => { g.__rota = fn; return () => {}; };
    const app = document.createElement('app-viabilidade') as any;
    raiz.appendChild(app);
    await app.updateComplete; await esperar();
    const pagina = app.shadowRoot.querySelector('viab-tela-empresa') as any;
    for (let i = 0; i < 50 && !pagina?.dados; i++) await esperar();
    const pelaRota = [pagina?.empresaId, pagina?.dados?.empresa.nome];
    g.__rota('/empresas'); await app.updateComplete; await esperar(); await esperar();
    const lista = app.shadowRoot.querySelector('viab-tela-dashboard').shadowRoot.querySelector('viab-tela-empresas').shadowRoot as ShadowRoot;
    g.__navegou = [];
    const cartao = lista.querySelector('urbi-card[data-empresa="7"]')!;
    cartao.dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true }));
    (cartao.querySelector('.cartao-abrir') as HTMLElement).click();
    const peloCartao = g.__navegou;
    app.remove();
    // O harness confere `exigir` depois de medir: a página volta ao estado de falha.
    g.__quebrar = undefined; g.urbiVerso.api = apiDaPagina;
    await el._carregar(); await el.updateComplete;
    return { falhou, semCsv, releu, pelaRota, peloCartao };
  },
};

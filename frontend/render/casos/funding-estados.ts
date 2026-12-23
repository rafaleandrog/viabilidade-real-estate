// Caso de render: o Funding quando a API muda por baixo — trocar de estudo sem
// recarregar, resposta atrasada do estudo anterior, falha de leitura das
// operações com "Tentar de novo", e desligar o Financiamento à produção com um
// valor digitado.
//
// O que ele existe para pegar é estado que vaza: a operação escolhida e o valor
// digitado são de UM estudo, e falha de leitura não é estudo sem funding — ali a
// tela não pode mostrar tabela vazia nem criar o Financiamento à produção.
// Aqui o estudo tem `id`, então a carga é a de verdade, pelo stub da API.

import '../../tela-funding.js';
import { RascunhoEstudo } from '../../premissas-rascunho.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, abrirLinha, forcarEstado, linhasDaTabela, listaDoStubRedesenha } from './dados.js';

const divida = (id: number, nome: string) => ({
  id, ordem: 0, tipo: 'divida', nome, valor: 5_000_000, inicio_mes: 0, cronograma_evento: 'customizado',
  taxa_anual: 20, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12,
});
const fap = (id: number, ativo = true) => ({
  id, ordem: 1, tipo: 'financiamento_producao', nome: 'Financiamento à produção', ativo,
  taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80, amortizar_com_caixa_disponivel: true,
});

let porEstudo: Record<string, any[]> = {};
let escritas: string[] = [];
let falhar: 'nao' | 'lanca' | 'erro' = 'nao';
/** Estudo cuja leitura das operações fica presa até `soltar`. */
let presoNo: string | null = null;
let soltar: (() => void) | null = null;

function instalarApi() {
  porEstudo = { 1: [divida(11, 'Do estudo um'), fap(12)], 2: [divida(21, 'Do estudo dois'), { ...fap(22), valor: 40_000_000 }] };
  escritas = [];
  rascunhos = {};
  falhar = 'nao';
  presoNo = null;
  (globalThis as any).urbiVerso.api = async (rota: string, opts?: any) => {
    const estudo = /\/estudos\/(\d+)/.exec(rota)?.[1] ?? '';
    if (opts?.method && opts.method !== 'GET') {
      const corpo = JSON.parse(opts.body ?? '{}');
      escritas.push(`${opts.method} ${estudo} ${JSON.stringify(corpo)}`);
      const id = Number(/\/funding\/(\d+)/.exec(rota)?.[1]);
      porEstudo[estudo] = porEstudo[estudo].map((o) => (o.id === id ? { ...o, ...corpo } : o));
      return { id };
    }
    if (rota.includes('/avancado/funding')) {
      if (falhar === 'lanca') throw new Error('sem rede');
      if (falhar === 'erro') return { erro: true, mensagem: 'recusado' };
      const dados = porEstudo[estudo].map((o) => ({ ...o }));
      if (presoNo === estudo) await new Promise<void>((r) => { soltar = r; });
      return { dados };
    }
    if (rota.includes('/avancado/cronograma')) return { dados: CRONO };
    if (rota.includes('/avancado/parametros')) return { data_inicio_projeto: DATA_INICIO, taxa_desconto_aa: 12 };
    if (rota.includes('/avancado/receitas')) return { dados: RECEITAS };
    if (rota.includes('/avancado/custos')) return { dados: CUSTOS };
    return { dados: [] };
  };
}

const esperar = async (el: any, voltas = 6) => {
  for (let i = 0; i < voltas; i++) {
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
  }
  await el.updateComplete;
};
const estudo = (id: number) => ({ id, nivel_analise: 'avancado' });
/** Como `viab-tela-estudo` entrega: um rascunho por estudo, o mesmo a cada volta. */
let rascunhos: Record<number, RascunhoEstudo> = {};
const abrirEstudo = (el: any, id: number) => {
  rascunhos[id] ??= new RascunhoEstudo(id);
  Object.assign(el, { estudo: estudo(id), rascunho: rascunhos[id] });
};
const nomes = (el: any) => linhasDaTabela(el).map((l) => l.querySelector('[data-coluna="nome"]')?.textContent?.trim());
const cartao = (el: any) => el.shadowRoot.querySelector('.cartao-operacao')?.getAttribute('titulo') ?? null;
const taxa = (el: any) => [...el.shadowRoot.querySelectorAll('.financiamento viab-num')]
  .find((n: any) => /taxa|juros/i.test(n.label ?? n.getAttribute('label') ?? '')) as any;
/** A frase da ajuda que diz onde o principal para. */
const limite = (el: any) => /O principal liberado.*?financiável[^.]*(?:\.\d{3})*[^.]*\./.exec(
  (el.shadowRoot.querySelector('.financiamento')?.textContent ?? '').replace(/\s+/g, ' '))?.[0] ?? null;
const digitarTaxa = async (el: any, valor: number) => {
  taxa(el).dispatchEvent(new CustomEvent('urbi:input-numero-change', { detail: { valor }, bubbles: true, composed: true }));
  await esperar(el, 1);
};
const clicar = (e: Element | null | undefined) => e?.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

async function tela(raiz: HTMLElement, id: number): Promise<any> {
  const el = document.createElement('viab-funding') as any;
  forcarEstado(el, { editavel: true });
  abrirEstudo(el, id);
  raiz.appendChild(el);
  await esperar(el);
  return el;
}

export const caso = {
  nome: 'funding-estados',
  exigir: [{ seletor: 'div.linha-render', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-badge.cor',
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.justificar',
    'urbi-prosa.papel',
    'urbi-tabela.clicavel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    instalarApi();
    await tela(raiz, 1);
  },
  async medir(raiz: HTMLElement) {
    const montagem = document.createElement('div');
    raiz.appendChild(montagem);

    // ── Trocar de estudo: nem a escolha nem o valor digitado passam ──
    instalarApi();
    const t = await tela(montagem, 1);
    await abrirLinha(t, 11);
    await digitarTaxa(t, 33);
    const antes = { nomes: nomes(t), cartao: cartao(t), taxa: taxa(t).valor };
    const limites = [limite(t)];
    // O mesmo estudo com objeto novo (o contexto recarregou): nada se perde.
    abrirEstudo(t, 1);
    await esperar(t);
    const mesmoEstudo = { cartao: cartao(t), taxa: taxa(t).valor };
    abrirEstudo(t, 2);
    await esperar(t);
    const depois = { nomes: nomes(t), cartao: cartao(t), taxa: taxa(t).valor };
    limites.push(limite(t));
    // Voltar: a escolha não volta; o digitado está no rascunho do próprio estudo.
    abrirEstudo(t, 1);
    await esperar(t);
    const deVolta = { cartao: cartao(t), taxa: taxa(t).valor };
    const escritasNaTroca = [...escritas];
    t.remove();

    // ── A resposta do estudo anterior chega depois da troca: descartada ──
    instalarApi();
    presoNo = '1';
    const c = await tela(montagem, 1);
    abrirEstudo(c, 2);
    await esperar(c);
    soltar?.();
    await esperar(c);
    const atrasada = nomes(c);
    c.remove();

    // ── Falha de leitura: aviso, sem tabela, sem criar nada; tentar de novo lê ──
    const falhas: unknown[] = [];
    for (const modo of ['lanca', 'erro'] as const) {
      instalarApi();
      falhar = modo;
      const f = await tela(montagem, 1);
      const sr: ShadowRoot = f.shadowRoot;
      const naFalha = {
        aviso: sr.querySelector('.falha-leitura urbi-banner')?.textContent?.trim() ?? null,
        tabela: linhasDaTabela(f).length, vazia: !!sr.querySelector('.sem-operacao'), kpis: sr.querySelectorAll('urbi-kpi').length,
        escritas: escritas.length,
      };
      falhar = 'nao';
      clicar(sr.querySelector('urbi-botao.tentar-de-novo'));
      await esperar(f);
      falhas.push({ ...naFalha, depois: nomes(f), avisoDepois: !!sr.querySelector('.falha-leitura') });
      f.remove();
    }

    // ── Desligar com um valor digitado: a linha sai, o cartão dela também, o valor fica ──
    instalarApi();
    const d = await tela(montagem, 1);
    await abrirLinha(d, 12);
    const fapEscolhido = cartao(d);
    clicar(d.shadowRoot.querySelector('.cartao-operacao urbi-botao.abrir-fap'));
    await esperar(d, 1);
    const abaDoFap = d.aba;
    await digitarTaxa(d, 33);
    d.shadowRoot.querySelector('.financiamento urbi-toggle')!
      .dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false, bubbles: true, composed: true }));
    await esperar(d);
    const desligado = {
      fapEscolhido, abaDoFap, nomes: nomes(d), cartao: cartao(d), taxa: taxa(d).valor,
      escritas: [...escritas], serie: (d.funding?.operacoes ?? []).map((s: any) => s.operacao.id),
    };
    d.shadowRoot.querySelector('.financiamento urbi-toggle')!
      .dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true, bubbles: true, composed: true }));
    await esperar(d);
    const religado = { nomes: nomes(d), cartao: cartao(d), taxa: taxa(d).valor };
    d.remove();

    // ── Operação removida por outra pessoa com um valor digitado: o aviso diz qual, e a mudança sai ──
    instalarApi();
    const r = await tela(montagem, 1);
    await digitarTaxa(r, 33);
    const avisos: string[] = [];
    const notificar = (globalThis as any).urbiVerso.notificar;
    (globalThis as any).urbiVerso.notificar = (m: string) => { avisos.push(m); };
    porEstudo[1] = [divida(11, 'Do estudo um'), fap(13)];
    await r._carregar();
    await esperar(r);
    const removidaPorOutro = { avisos, taxa: taxa(r).valor, pendente: r.rascunho.pendente, escritas: [...escritas] };
    (globalThis as any).urbiVerso.notificar = notificar;
    r.remove();
    montagem.remove();
    return { limites, antes, mesmoEstudo, depois, deVolta, escritasNaTroca, atrasada, falhas, desligado, religado, removidaPorOutro };
  },
};

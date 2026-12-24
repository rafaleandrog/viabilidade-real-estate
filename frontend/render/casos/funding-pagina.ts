// Caso de render: a página Funding nas três abas, com 0, 1 e 4 operações.
//
// ⚠️ O que este caso existe para pegar, e nenhuma outra camada pega. Os testes
// de `frontend/funding-pagina.test.ts` e `funding-cartao-dados.test.ts` provam
// a PARTIÇÃO dos tipos e o CONTEÚDO de cada linha (funções puras). Nenhum dos
// dois enxerga se a tela MONTA cada bloco na aba dele — é a classe de defeito
// nº 1 do `CLAUDE.md`, "o defeito mora na FIAÇÃO, não no cálculo".
//
// O `exigir` é a prova de montagem da aba Operações com quatro operações.
// `medir()` monta à parte os outros estudos e troca de aba pelo evento da barra,
// e lê: a ordem dos blocos, os quatro KPIs, o texto das linhas, o que cada aba
// mostra e a geometria nos dois temas.

import '../../tela-funding.js';
import { estadoFundingCarregado, forcarEstado, linhasDaTabela, listaDoStubRedesenha, textoDaTabela } from './dados.js';

const DIVIDA = {
  id: 1, ordem: 0, tipo: 'divida', nome: 'Capital de giro', cronograma_evento: 'customizado',
  valor: 123_456_789.5, inicio_mes: 0, distribuir_aporte: true, aporte_meses: 3,
  taxa_anual: 20, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12,
};
const FAP = {
  id: 2, ordem: 1, tipo: 'financiamento_producao', nome: 'Plano empresário', ativo: true,
  taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80, amortizar_com_caixa_disponivel: true,
};
const EQUITY = {
  id: 3, ordem: 2, tipo: 'equity', nome: 'Investidor com um nome bem comprido para testar a quebra', cronograma_evento: 'obra',
  valor: 3_000_000, inicio_mes: 13, modo_retorno: 'permuta_financeira', pct_retorno: 15,
};
const ANTECIPACAO = {
  id: 4, ordem: 3, tipo: 'antecipacao_recebiveis', nome: 'Cessão', cronograma_evento: 'customizado',
  inicio_mes: 40, pct_carteira_cedida: 50, taxa_anual: 18,
};
export const QUATRO = [DIVIDA, FAP, EQUITY, ANTECIPACAO];

async function tela(raiz: HTMLElement, ops: any[], aba?: string): Promise<any> {
  const el = document.createElement('viab-funding') as any;
  forcarEstado(el, {
    estudo: { nivel_analise: 'avancado' }, // sem `id` — impede o fetch real
    carregando: false,
    ...estadoFundingCarregado(ops),
    editavel: true,
    ...(aba === undefined ? {} : { aba }),
  });
  raiz.appendChild(el);
  await el.updateComplete;
  el._recalcular();
  await assentar(el);
  return el;
}

async function assentar(el: any): Promise<void> {
  await el.updateComplete;
  for (const c of el.shadowRoot.querySelectorAll('viab-grafico-stack-capital')) await (c as any).updateComplete;
}

const visivel = (e: Element) => (e as HTMLElement).getClientRects().length > 0;
const painel = (el: any) => [...el.shadowRoot.querySelectorAll('urbi-hospedeiro')].filter(visivel) as HTMLElement[];
const kpis = (raiz: ParentNode, sel: string) => [...raiz.querySelectorAll(`${sel} urbi-kpi`)]
  .map((k: any) => [k.getAttribute('rotulo'), String(k.valor).replace(/\s+/g, ' ')]);

export const caso = {
  nome: 'funding-pagina',
  exigir: [
    { seletor: 'urbi-grid.kpis-funding urbi-kpi', minimo: 4 },
    // As linhas das duas tabelas (o stub as desenha no shadow dele): três operações e o Financiamento à produção.
    { seletor: 'div.linha-render', minimo: 4 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-badge.cor',
    'urbi-banner.icone',
    'urbi-banner.variante',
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
    await tela(raiz, QUATRO);
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-funding') as any;
    const sr: ShadowRoot = el.shadowRoot;
    const pilha = painel(el)[0].querySelector('urbi-grid.blocos')!;
    const temas: Record<string, unknown> = {};
    for (const v of ['0', '1']) {
      document.documentElement.dataset.variante = v;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      temas[v] = [...linhasDaTabela(el), sr.querySelector('urbi-grid.kpis-funding') as HTMLElement]
        .map((l) => ({ scroll: l.scrollWidth, client: l.clientWidth }));
    }
    document.documentElement.dataset.variante = '0';

    const operacoes = {
      blocos: [...pilha.children].map((c) => `${c.tagName.toLowerCase()}.${c.classList[0]}`),
      kpis: kpis(sr, 'urbi-grid.kpis-funding'),
      linhas: textoDaTabela(sr.querySelector('urbi-tabela.tabela-operacoes')),
      fap: textoDaTabela(sr.querySelector('urbi-tabela.tabela-fap')),
      colunasIguais: JSON.stringify((sr.querySelector('urbi-tabela.tabela-operacoes') as any).colunas.map((c: any) => [c.id, c.largura]))
        === JSON.stringify((sr.querySelector('urbi-tabela.tabela-fap') as any).colunas.map((c: any) => [c.id, c.largura])),
      escolhida: !!sr.querySelector('.cartao-operacao'),
      abas: ((sr.querySelector('urbi-abas') as any).abas as { label: string }[]).map((a) => a.label),
    };

    // O vão de 16px dos blocos, declarado em toda grade da aba (o espaço em pixels só o primitivo real desenha).
    const vaos = (p: Element) => [...new Set([...p.querySelectorAll('urbi-grid')].map((g) => g.getAttribute('gap')))];
    const gaps: Record<string, unknown> = {};

    // A troca de aba pelo evento da barra: a tela muda e avisa quem navega.
    const barra = sr.querySelector('urbi-abas') as any;
    const avisos: string[] = [];
    el.addEventListener('viab:funding-aba', (e: CustomEvent) => avisos.push(e.detail.id));
    const abas: Record<string, unknown> = {};
    for (const id of ['financiamento-producao', 'estrutura', 'operacoes']) {
      barra.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id }, bubbles: true, composed: true }));
      await assentar(el);
      const p = painel(el);
      gaps[id] = vaos(p[0]);
      if (id === 'financiamento-producao') {
        gaps.contrato = [...p[0].querySelector('urbi-grid.contrato')!.children].map((c) => c.getAttribute('label'));
      }
      abas[id] = { paineis: p.map((x) => x.getAttribute('slot')), cards: [...p[0].querySelectorAll('urbi-card')].map((c) => c.classList[0] ?? c.getAttribute('titulo')) };
    }

    const montagem = document.createElement('div');
    raiz.appendChild(montagem);
    const estudos: Record<string, unknown> = {};
    for (const [nome, ops] of [['zero', [{ ...FAP, ativo: false }]], ['uma', [DIVIDA, { ...FAP, ativo: false }]]] as [string, any[]][]) {
      const t = await tela(montagem, ops);
      const s: ShadowRoot = t.shadowRoot;
      const estudo: Record<string, unknown> = {
        linhas: linhasDaTabela(t).map((l) => l.dataset.id),
        fap: !!s.querySelector('urbi-tabela.tabela-fap'),
        vazia: s.querySelector('.sem-operacao')?.textContent?.trim() ?? null,
        kpis: kpis(s, 'urbi-grid.kpis-funding').map((k) => k[1]),
      };
      t.aba = 'estrutura';
      await assentar(t);
      estudo.camadas = (s.querySelector('viab-grafico-stack-capital') as any).camadas.length;
      estudo.partes = textoDaTabela(s.querySelector('urbi-tabela.retorno-por-parte')).map((l) => l.parte);
      t.aba = 'financiamento-producao';
      await assentar(t);
      estudo.campos = [...s.querySelectorAll('.financiamento viab-num')].filter(visivel).length;
      estudos[nome] = estudo;
      t.remove();
    }
    // Endereço sem aba, ou com uma aba que não existe: Operações.
    const antigos: (string | null)[] = [];
    for (const aba of ['', 'divida']) {
      const t = await tela(montagem, QUATRO, aba);
      antigos.push(...painel(t).map((p) => p.getAttribute('slot')));
      t.remove();
    }
    montagem.remove();
    return { operacoes, temas, avisos, abas, gaps, estudos, antigos };
  },
};

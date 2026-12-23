// Caso de render: os dois botões de cada grupo, com a bolinha, o que cada janela diz
// do que está gravado nele, e o Resumo das vendas depois do último grupo.
//
// Quatro grupos de propósito: a ausência é tão parte do contrato quanto a presença.
//  1. Torre A: absorção 10/25/45 e plano gravado só como componentes, que os campos da janela não mostram;
//  2. Lojas: outra absorção (0/15/45) e um plano que os campos mostram inteiro;
//  3. Sem nada aplicado: duas bolinhas vermelhas;
//  4. Plano antigo: absorção aplicada, plano sem `componentes` e com parcelas trimestrais.

import '../../tela-fluxo-receitas.js';
import { CRONO, DATA_INICIO, forcarEstado } from './dados.js';

const ALOC = [{ tipologia_id: 1, unidades: 40, preco_m2: 11_000 }];
const abs = (pre: number, lanc: number, obra: number) => ({
  modo: 'distribuido', aplicado: true, correcao_estoque: false,
  blocos: [
    { evento: 'pre_lancamento', pct: pre }, { evento: 'lancamento', pct: lanc },
    { evento: 'obra', pct: obra }, { evento: 'pos_obra', pct: 100 - pre - lanc - obra },
  ],
});

export const FASES = [
  {
    id: 1, nome: 'Torre A — residencial', alocacoes: ALOC, absorcao: abs(10, 25, 45),
    fluxo_pagamento: {
      aplicado: true,
      componentes: [
        { tipo: 'imediato', participacaoPct: 10, descontoPct: 0 },
        { tipo: 'prazo_fixo', participacaoPct: 10, sinalPct: 5, prazoMeses: 18, defasagemMeses: 1, taxaMensal: 0, jurosNoMesDaContratacao: false },
        { tipo: 'prazo_fixo', participacaoPct: 20, sinalPct: 0, prazoMeses: 4, defasagemMeses: 6, taxaMensal: 0, jurosNoMesDaContratacao: false, rotulo: 'parcelamento semestral (legado)' },
        { tipo: 'ate_marco', participacaoPct: 20, sinalPct: 0, marcoMes: 36, defasagemMeses: 1, taxaMensal: 0, jurosNoMesDaContratacao: false },
        { tipo: 'concentrado', participacaoPct: 40, mesPagamento: 37, taxaMensal: 0 },
      ],
    },
  },
  {
    id: 2, nome: 'Lojas — comercial', alocacoes: ALOC, absorcao: abs(0, 15, 45),
    fluxo_pagamento: {
      aplicado: true,
      entrada: [{ pct: 20, parcelas: 1, descontoPct: 0 }], parcelas: [], repasse: { apos_entrega_meses: 0 },
      componentes: [
        { tipo: 'imediato', participacaoPct: 20, descontoPct: 0 },
        { tipo: 'concentrado', participacaoPct: 80, mesPagamento: 37, taxaMensal: 0 },
      ],
    },
  },
  {
    id: 3, nome: 'Sem nada aplicado', alocacoes: ALOC,
    absorcao: { modo: 'linear' }, fluxo_pagamento: { aplicado: false, componentes: [] },
  },
  {
    id: 4, nome: 'Plano antigo', alocacoes: ALOC, absorcao: abs(10, 25, 45),
    fluxo_pagamento: {
      aplicado: true,
      entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
      parcelas: [
        { pct: 50, parcelas: 0, periodicidade: 'mensal', ao_longo_obra: true },
        { pct: 30, parcelas: 4, periodicidade: 'trimestral', ao_longo_obra: false },
      ],
      repasse: { apos_entrega_meses: 0 },
    },
  },
];

export const TIPOLOGIAS = [{ id: 1, nome: 'Tipo 62', quantidade: 200, area_privativa_m2: 62 }];

export function criar(estado: Record<string, unknown> = {}): any {
  const el = document.createElement('viab-fluxo-receitas') as any;
  forcarEstado(el, {
    carregando: false, _idCarregado: 1, editavel: true, fases: FASES, tipologias: TIPOLOGIAS, crono: CRONO, dataInicio: DATA_INICIO,
    estudo: { id: 1, tipo_empreendimento: 'incorporacao', juros_tabela_aa_padrao: 12 }, ...estado,
  });
  return el;
}

const texto = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** O que o Resumo das vendas mostra. */
export function lerResumo(el: any) {
  const sr = el.shadowRoot as ShadowRoot;
  const kpis = (classe: string) => [...sr.querySelectorAll(`${classe} urbi-kpi`)]
    .map((k: any) => [k.getAttribute('rotulo'), k.valor] as [string, any]);
  const grafico = sr.querySelector('urbi-grafico-linha.vendas-acumuladas') as any;
  return {
    texto: texto(sr.querySelector('urbi-card.resumo-vendas')),
    // O `gap` declarado: o espaço em pixels só o primitivo real desenha.
    vao: sr.querySelector('urbi-card.resumo-vendas > urbi-grid')?.getAttribute('gap') ?? null,
    periodos: kpis('.resumo-periodos'),
    pagamento: kpis('.resumo-pagamento'),
    ultimo: grafico?.series[0].valores.at(-1) ?? null,
    meses: grafico?.categorias.length ?? 0,
    larguraGrafico: grafico ? Math.round(100 * grafico.getBoundingClientRect().width / sr.host.getBoundingClientRect().width) : 0,
  };
}

export const caso = {
  nome: 'receitas-leitura-grupos',
  exigir: [
    { seletor: 'urbi-card[data-grupo]', minimo: 4 },
    { seletor: '.card-cab .abrir-absorcao', minimo: 4 },
    { seletor: '.card-cab .abrir-pagamento', minimo: 4 },
    { seletor: 'urbi-card.resumo-vendas', minimo: 1 },
    { seletor: 'urbi-grafico-linha.vendas-acumuladas', minimo: 1 },
  ],
  // O que o stub não reproduz e este caso usa mesmo assim: registro do que a
  // medida NÃO cobre (a geometria dos primitivos de dentro, não o conteúdo).
  aceitaNaoReproduzido: [
    'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo',
    'urbi-grafico-linha.categorias', 'urbi-grafico-linha.formato', 'urbi-grafico-linha.legenda', 'urbi-grafico-linha.minY',
    'urbi-grafico-linha.series', 'urbi-grafico-linha.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-input.placeholder', 'urbi-kpi.formato',
    'urbi-kpi.variante', 'urbi-prosa.papel', 'urbi-select.opcoes',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = criar();
    raiz.appendChild(el);
    await el.updateComplete;
  },
  /** Roda no navegador: os botões de cada grupo, o texto das duas janelas dele e o resumo. */
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-fluxo-receitas') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const api: string[] = [];
    (globalThis as any).urbiVerso.api = async (rota: string, o: any = {}) => { api.push(`${o.method ?? 'GET'} ${rota}`); return {}; };
    // A medida roda antes de o harness escolher o tema.
    document.documentElement.dataset.variante ??= '0';
    const corDe = (token: string) => {
      const s = document.createElement('i');
      s.style.background = `var(${token})`;
      sr.appendChild(s);
      const cor = getComputedStyle(s).backgroundColor;
      s.remove();
      return cor;
    };
    const cores = { [corDe('--cor-erro')]: 'vermelha', [corDe('--cor-sucesso')]: 'verde' };
    const janela = async (id: number, botao: string) => {
      (sr.querySelector(`urbi-card[data-grupo="${id}"] ${botao}`) as HTMLElement).click();
      await el.updateComplete;
      const m = sr.querySelector('urbi-modal');
      const r = {
        titulo: m?.getAttribute('title'), texto: texto(m), aplicar: [...(m?.querySelectorAll('urbi-botao') ?? [])].map(texto).includes('Aplicar'),
        grafico: (m?.querySelector('urbi-grafico-colunas.curva-absorcao') as any)?.series[0].valores.length ?? 0,
      };
      [...(m?.querySelectorAll('urbi-botao') ?? [])].find((b) => /Cancelar|Fechar/.test(texto(b)))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      return { ...r, fechou: !sr.querySelector('urbi-modal') };
    };
    const ler = async () => {
      const grupos = [];
      for (const f of FASES) {
        const botoes = [...sr.querySelectorAll(`urbi-card[data-grupo="${f.id}"] .card-cab :is(.abrir-absorcao, .abrir-pagamento)`)] as any[];
        grupos.push({
          botoes: botoes.map((b) => `${texto(b)} | ${b.ariaLabel} | ${cores[getComputedStyle(b.querySelector('.stat')).backgroundColor]}`),
          absorcao: await janela(f.id, '.abrir-absorcao'), pagamento: await janela(f.id, '.abrir-pagamento'),
        });
      }
      return grupos;
    };
    const resumo = lerResumo(el);
    const ordem = [...sr.querySelectorAll('urbi-card')].at(-1)!.classList.contains('resumo-vendas');
    const grupos = await ler();
    el.editavel = false;
    await el.updateComplete;
    const leitura = await ler();
    el.editavel = true;

    // Outros estudos, com a mesma tela.
    const resumoDe = async (estado: Record<string, unknown>) => {
      const outro = criar(estado);
      raiz.appendChild(outro);
      await outro.updateComplete;
      const r = lerResumo(outro);
      outro.remove();
      return r;
    };
    const variantes = {
      semGrupo: await resumoDe({ fases: [] }),
      um: await resumoDe({ fases: [FASES[0]] }),
      loteamento: await resumoDe({ estudo: { id: 1, tipo_empreendimento: 'loteamento' } }),
      semPre: await resumoDe({ crono: CRONO.filter((c) => c.evento !== 'pre_lancamento') }),
      permuta: await resumoDe({
        custos: [{ grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física', permuta_tipologia_id: 1, permuta_quantidade: 25 }],
      }),
    };
    await el.updateComplete;
    return { grupos, leitura, resumo, ordem, variantes, api };
  },
};

// Caso de render: o consolidado do grupo na tela Custos do Avançado. A conta
// tem teste próprio (`frontend/custos-consolidado.test.ts`); este caso existe
// porque a TELA precisa chamá-la com as bases certas (VGV e área privativa do
// contexto) e desenhar o cartão — teste de função pura não enxerga se o
// componente deixou de ligá-la (classe de defeito nº 1 do CLAUDE.md).
//
// Monta uma instância por sub-aba (as cinco, como a casca faz) sobre o MESMO
// conjunto de custos, e lê o que cada uma desenhou.

import '../../tela-fluxo-custos.js';
import { forcarEstado } from './dados.js';

const CRONO = [
  { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6 },
  { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6 },
  { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 17, duracao_meses: 24 },
  { evento: 'pos_obra', inicio_mes: 41, duracao_meses: 12 },
];

const RECEITA = {
  id: 1, nome: 'Venda', tipologias: [{ id: 1, quantidade: 10, area_privativa_m2: 100, preco_m2: 10_000 }],
  absorcao: { modo: 'personalizado', meses: [{ mes: 12, pct: 100 }] },
  fluxo_pagamento: { componentes: [
    { tipo: 'prazo_fixo', participacaoPct: 100, prazoMeses: 12, defasagemMeses: 1, sinalPct: 0 },
  ] },
};

function custo(id: number, grupo: string, categoria: string, unidade: string, valor: number, ordem: number) {
  return {
    id, estudo_id: 1, grupo, categoria, subcategoria: null,
    orcamento_valor: valor, orcamento_valor_canonico: null, orcamento_unidade: unidade,
    cronograma_evento: 'obra', fase_ancora_id: null, inicio_mes: 0, duracao_meses: 1,
    ordem, distribuicao_modo: 'fixo', curva_id: null,
    permuta_tipologia_id: null, permuta_quantidade: 0,
    permuta_financeira_deduzir_imposto: false, permuta_financeira_deduzir_corretagem: false,
  };
}

// VGV 10.000.000 e 1.000 m² privativos. Obra: 3.000 R$/m² × 1.000 + 500.000.
const CUSTOS = [
  custo(1, 'terreno', 'Registro', 'rs', 1_000_000, 0),
  custo(2, 'obra', 'Construção', 'rs_m2_priv', 3_000, 0),
  custo(3, 'obra', 'Contingência', 'rs', 500_000, 1),
  custo(4, 'diretos', 'Projetos', 'pct_vgv', 2, 0),
  custo(5, 'indireto', 'Gestão', 'rs', 300_000, 0),
  custo(6, 'financeiro', 'Taxas bancárias', 'rs', 100_000, 0),
];

const GRUPOS = ['terreno', 'obra', 'diretos', 'indireto', 'financeiro'] as const;

export interface MedidaConsolidado {
  /** Por sub-aba: título do cartão e as quatro linhas rótulo → valor. */
  porGrupo: Record<string, { titulo: string; linhas: Record<string, string> } | null>;
  /** Soma dos "% do custo total" das cinco sub-abas. */
  somaPct: number;
  /** O cartão do avanço da obra e o consolidado estão no MESMO `urbi-grid` (só em Obras). */
  avancoAoLado: boolean;
  avancoForaDeObras: boolean;
}

const numero = (t: string) => Number(t.replace('%', '').replace(/\./g, '').replace(',', '.'));

export const caso = {
  nome: 'custos-consolidado',
  exigir: [
    { seletor: 'urbi-card.consolidado', minimo: 5 },
    { seletor: 'urbi-grid', minimo: 5 },
  ],
  aceitaNaoReproduzido: [
    'urbi-botao.desabilitado', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-tabela.colunas', 'urbi-tabela.linhas', 'urbi-tabela.mensagemVazio', 'urbi-tabela.responsivo',
    'urbi-card.titulo', 'urbi-grid.min', 'urbi-linha.justificar', 'urbi-prosa.inline', 'urbi-prosa.papel',
    'urbi-select.label', 'urbi-select.opcoes',
    'urbi-grafico-colunas.categorias', 'urbi-grafico-colunas.series', 'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-area.categorias', 'urbi-grafico-area.series', 'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    for (const grupo of GRUPOS) {
      const el = document.createElement('viab-fluxo-custos');
      el.setAttribute('data-grupo', grupo);
      forcarEstado(el, {
        estudo: { nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao', juros_tabela_aa_padrao: 12.5 },
        editavel: true,
        grupo,
        carregando: false,
        carregado: true,
        custosSalvos: CUSTOS,
        linhasReceita: [RECEITA],
        ctxCusto: { areaPrivativaTotal: 1000, areaTerreno: 0, vgvTotal: 10_000_000, vgvVendavel: 10_000_000, receitaTotal: 10_000_000 },
        tipologiasCatalogo: [],
        curvas: [],
        fasesCronograma: [],
        crono: CRONO,
        dataInicio: 'jan/2027',
      });
      raiz.appendChild(el);
      await (el as any).updateComplete;
    }
  },
  async medir(raiz: HTMLElement): Promise<MedidaConsolidado> {
    const porGrupo: MedidaConsolidado['porGrupo'] = {};
    let somaPct = 0;
    let avancoAoLado = false;
    let avancoForaDeObras = false;
    for (const grupo of GRUPOS) {
      const tela = raiz.querySelector(`viab-fluxo-custos[data-grupo="${grupo}"]`) as HTMLElement;
      const sr = tela.shadowRoot!;
      const cartao = sr.querySelector('urbi-card.consolidado');
      if (!cartao) { porGrupo[grupo] = null; continue; }
      const linhas: Record<string, string> = {};
      for (const l of cartao.querySelectorAll('urbi-linha')) {
        const [r, v] = [...l.querySelectorAll('urbi-prosa')].map((p) => (p.textContent ?? '').trim());
        linhas[r] = v;
      }
      porGrupo[grupo] = { titulo: cartao.getAttribute('titulo') ?? '', linhas };
      somaPct += numero(linhas['% do custo total'] ?? '0');
      const avanco = [...sr.querySelectorAll('urbi-card')].find((c) => c.getAttribute('titulo') === 'Avanço da obra');
      if (grupo === 'obra') avancoAoLado = !!avanco && avanco.parentElement === cartao.parentElement;
      else if (avanco) avancoForaDeObras = true;
    }
    return { porGrupo, somaPct, avancoAoLado, avancoForaDeObras };
  },
};

// Caso de render: TODAS as tabelas de edição, com valores longos (#1165).
//
// Tipologias (Incorporação e Loteamento), Cronograma, Custos (um por grupo),
// Receitas (alocação e janela de absorção), Áreas e Produtos (dois padrões).
// A medida: nenhum título ou valor cortado, nenhuma palavra partida no meio.
//
// Os primitivos são os FIÉIS (`primitivos-fieis.ts`) e a fonte é a do tema:
// largura medida sobre o stub genérico, em Liberation Sans, não diz nada.

import { TAGS_FIEIS, carregarFonteDoTema } from './primitivos-fieis.js';
import '../../tela-empreendimento-tipologias.js';
import '../../tela-fluxo-cronograma.js';
import '../../tela-fluxo-custos.js';
import '../../tela-fluxo-receitas.js';
import '../../tela-premissas.js';
import { LARGURA } from '../../larguras-coluna.js';
import { CRONO, DATA_INICIO, ESTUDO, forcarEstado } from './dados.js';

/** 40 caracteres. */
const NOME = 'Apartamento Jardim das Acácias Torre Sul';
const VALOR = 1_234_567_890.12;
const UNIDADES = 12_345;

const TIPOLOGIAS = [{
  id: 1, nome: NOME, tipo_unidade: 'apartamento', area_privativa_m2: 123_456.78,
  area_privativa_aberta_m2: 0, dormitorios: 99, vagas: 99, quantidade: UNIDADES,
}];

// Dois produtos: um com muitas unidades, outro com o preço longo (VGV
// R$ 1.234.567.890,12 nas duas linhas, sem um total absurdo).
const PRODUTOS = [
  { id: 1, nome: NOME, ordem: 0, tipo: 'nao_residencial', area_media_m2: 1, preco_venda_m2: 99_999.99, unidades: UNIDADES },
  { id: 2, nome: NOME, ordem: 1, tipo: 'residencial', area_media_m2: 1, preco_venda_m2: VALOR, unidades: 1 },
];

const AREAS_M2 = 1_234_567.89;

const FASE_RECEITA = {
  id: 1, nome: NOME,
  alocacoes: [{ id: 1, tipologia_id: 1, unidades: UNIDADES, preco_m2: 99_999.99 }],
  absorcao: { modo: 'distribuido', blocos: [{ evento: 'lancamento', pct: 100 }] }, fluxo_pagamento: { aplicado: false, componentes: [] },
};

function custo(id: number, grupo: string, categoria: string, extra: Record<string, unknown> = {}) {
  return {
    id, estudo_id: 1, grupo, categoria, subcategoria: NOME, descricao: NOME,
    orcamento_valor: VALOR, orcamento_valor_canonico: null, orcamento_unidade: 'rs',
    cronograma_evento: 'customizado', fase_ancora_id: null, inicio_mes: 120, duracao_meses: 120,
    ordem: id, distribuicao_modo: 'fixo', curva_id: 1,
    permuta_tipologia_id: null, permuta_quantidade: 0,
    permuta_financeira_deduzir_imposto: false, permuta_financeira_deduzir_corretagem: false,
    ...extra,
  };
}

const CUSTOS = [
  custo(1, 'terreno', 'Preço'),
  custo(2, 'terreno', 'Preço', { subcategoria: 'Permuta física', permuta_tipologia_id: 1, permuta_quantidade: UNIDADES }),
  custo(3, 'obra', 'Construção'),
  custo(4, 'obra', 'Gestão da obra', { orcamento_unidade: 'pct_obra', orcamento_valor: 100 }),
  custo(5, 'diretos', 'Marketing & Publicidade', { cronograma_evento: 'obra' }),
  custo(6, 'diretos', 'Corretagem de vendas'),
  custo(7, 'diretos', 'Outros', { fase_ancora_id: 1 }),
  custo(8, 'indireto', 'Outros'),
  custo(9, 'financeiro', 'Outros'),
];

const CURVAS = [{ id: 1, nome: 'Curva de desembolso da obra com mobilização e desmobilização' }];

const GRUPOS_CUSTO = ['terreno', 'obra', 'diretos', 'indireto', 'financeiro'];

async function montarEl(raiz: HTMLElement, tag: string, id: string, estado: Record<string, unknown>): Promise<any> {
  const el = document.createElement(tag) as any;
  el.dataset.caso = id;
  forcarEstado(el, estado);
  raiz.appendChild(el);
  await el.updateComplete;
  return el;
}

export interface ColunaMedida { titulo: string; largura: number; problemas: string[]; linhasDoTitulo: number }
export interface TabelaMedida { tabela: string; colunas: ColunaMedida[] }

export const caso = {
  nome: 'larguras-colunas',
  exigir: [
    { seletor: 'table.tip', minimo: 2 },
    { seletor: 'table.crono', minimo: 1 },
    { seletor: 'table.aloc', minimo: 1 },
    { seletor: 'table.abs', minimo: 1 },
    { seletor: 'table.areas', minimo: 2 },
    { seletor: 'table.prod', minimo: 2 },
    // Uma `viab-celula` por coluna com tipo, em cada linha de Custos.
    { seletor: 'viab-celula', minimo: 50 },
    { seletor: 'viab-num', minimo: 30 },
  ],
  // O caso mede com primitivos fiéis; o que sobra em stub não decide coluna.
  aceitaNaoReproduzido: [
    'urbi-badge.ativo',
    'urbi-badge.cor',
    'urbi-badge.interativo',
    'urbi-banner.variante',
    'urbi-botao.ariaLabel',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-checkbox.label',
    'urbi-checkbox.marcado',
    'urbi-grafico-area.categorias',
    'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
    'urbi-grafico-area.series',
    'urbi-grafico-colunas.categorias',
    'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-colunas.series',
    'urbi-grid.min',
    'urbi-icone.classe',
    'urbi-input-data.label',
    'urbi-input-data.obrigatorio',
    'urbi-input.label',
    'urbi-input.placeholder',
    'urbi-kpi.variante',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-modal.title',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-select.label',
    'urbi-select.opcoes',
    'urbi-select.placeholder',
    'urbi-seletor-arquivo.accept',
    'urbi-seletor-arquivo.texto',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    await carregarFonteDoTema(raiz);
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/preliminar/produtos')) return { dados: PRODUTOS };
      return { dados: [] };
    };

    for (const padrao of ['incorporacao', 'loteamento']) {
      await montarEl(raiz, 'viab-empreendimento-tipologias', `tipologias-${padrao}`, {
        estudo: { nivel_analise: 'avancado', tipo_empreendimento: padrao },
        editavel: true, carregando: false, tipologias: TIPOLOGIAS,
      });
    }

    await montarEl(raiz, 'viab-fluxo-cronograma', 'cronograma', {
      estudo: { id: 1, nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' },
      editavel: true, cronoCarregado: true,
      paramsForm: { data_inicio_projeto: DATA_INICIO, tem_pre_lancamento: true },
      crono: CRONO.map((e) => ({ ...e, inicio_mes: 120, duracao_meses: 120 })),
      fases: [{ id: 1, nome: NOME, inicio_mes: 120, duracao_meses: 120 }],
    });

    for (const grupo of GRUPOS_CUSTO) {
      await montarEl(raiz, 'viab-fluxo-custos', `custos-${grupo}`, {
        estudo: { nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' },
        editavel: true, grupo, carregando: false, carregado: true,
        custos: CUSTOS, linhasReceita: [],
        ctxCusto: { areaPrivativaTotal: 1000, areaTerreno: 1000, vgvTotal: VALOR, vgvVendavel: VALOR, receitaTotal: VALOR },
        tipologiasCatalogo: TIPOLOGIAS, curvas: CURVAS,
        fasesCronograma: [{ id: 1, nome: NOME, inicio_mes: 120, duracao_meses: 120 }],
        crono: CRONO, dataInicio: DATA_INICIO,
      });
    }

    const receitas = await montarEl(raiz, 'viab-fluxo-receitas', 'receitas', {
      carregando: false, carregado: true, editavel: true, fases: [FASE_RECEITA],
      tipologias: TIPOLOGIAS, crono: CRONO, dataInicio: DATA_INICIO,
      estudo: { id: 1, tipo_empreendimento: 'incorporacao' },
    });
    receitas._abrirAbsorcao(FASE_RECEITA);
    await receitas.updateComplete;

    for (const padrao of ['incorporacao', 'loteamento']) {
      for (const secao of ['terreno', 'produtos']) {
        await montarEl(raiz, 'viab-tela-premissas', `${secao}-${padrao}`, {
          estudo: {
            ...ESTUDO, tipo_empreendimento: padrao, terreno_manual_area: AREAS_M2,
            area_pvt_r_fechada: AREAS_M2, area_pvt_nr_fechada: AREAS_M2, area_comum_total: AREAS_M2,
            area_app_modo: 'm2', area_app_valor: AREAS_M2,
          },
          secao, editavel: true, benchmarks: [], produtos: PRODUTOS, aliquotaRet: 4,
        });
      }
    }
  },
  /** Roda no navegador: largura e cortes de cada coluna de cada tabela de edição. */
  async medir(raiz: HTMLElement) {
    const lapis = document.createElement('canvas').getContext('2d')!;
    const profundos = (no: Element): Element[] => {
      const r: Element[] = [];
      const ver = (n: Element) => {
        for (const f of [...(n.shadowRoot?.children ?? []), ...n.children]) { r.push(f); ver(f); }
      };
      ver(no);
      return r;
    };
    /** A primeira palavra partida no meio, entre duas linhas. */
    const palavraPartida = (cel: Element): string | null => {
      const w = document.createTreeWalker(cel, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        for (const m of n.textContent!.matchAll(/[^\s-]+/g)) {
          const r = document.createRange();
          r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) return m[0];
        }
      }
      return null;
    };
    const linhasDe = (cel: Element): number => {
      const r = document.createRange();
      r.selectNodeContents(cel);
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
    };
    const problemasDe = (td: Element): string[] => {
      const p: string[] = [];
      if (td.scrollWidth > td.clientWidth) p.push(`célula ${td.scrollWidth}>${td.clientWidth} "${td.textContent!.trim().slice(0, 30)}"`);
      const q = palavraPartida(td);
      if (q) p.push(`célula parte "${q}"`);
      for (const e of profundos(td)) {
        if (!e.getClientRects().length) continue;
        if (e instanceof HTMLInputElement && e.scrollWidth > e.clientWidth) p.push(`input ${e.scrollWidth}>${e.clientWidth} "${e.value}"`);
        if (e instanceof HTMLSelectElement) {
          const cs = getComputedStyle(e);
          lapis.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const t = e.options[e.selectedIndex]?.textContent?.trim() ?? '';
          // 22px: a seta do seletor nativo.
          const precisa = lapis.measureText(t).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 22;
          if (precisa > e.getBoundingClientRect().width + 0.5) p.push(`select ${Math.round(precisa)}>${Math.round(e.getBoundingClientRect().width)} "${t}"`);
        }
        if (e.getBoundingClientRect().right > td.getBoundingClientRect().right + 1) p.push(`${e.tagName} sai da célula`);
      }
      return [...new Set(p)];
    };

    const tabelas: TabelaMedida[] = [];
    for (const tela of [...raiz.children] as HTMLElement[]) {
      const todas = profundos(tela).filter((e): e is HTMLTableElement => e instanceof HTMLTableElement
        && !e.classList.contains('avanco-tabela') && e.getClientRects().length > 0);
      for (const t of todas) {
        const ths = [...t.querySelectorAll(':scope > thead > tr:first-child > th')];
        const colunas: ColunaMedida[] = ths.map((th) => {
          const problemas: string[] = [];
          if (th.scrollWidth > th.clientWidth) problemas.push(`título ${th.scrollWidth}>${th.clientWidth}`);
          const q = palavraPartida(th);
          if (q) problemas.push(`título parte "${q}"`);
          return {
            titulo: th.textContent!.trim(), largura: Math.round(th.getBoundingClientRect().width),
            problemas, linhasDoTitulo: linhasDe(th),
          };
        });
        for (const tr of t.querySelectorAll(':scope > tbody > tr')) {
          [...tr.children].forEach((td, i) => {
            if (!colunas[i] || (td as HTMLTableCellElement).colSpan > 1) return;
            colunas[i].problemas.push(...problemasDe(td));
          });
        }
        tabelas.push({ tabela: `${tela.dataset.caso}${t.className ? `.${t.className}` : ''}`, colunas });
      }
    }
    return { tabelas, larguraMes: LARGURA.mes };
  },
};

export const SEM_STUB = TAGS_FIEIS;

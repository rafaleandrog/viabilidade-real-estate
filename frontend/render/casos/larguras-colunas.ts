// Caso de render: TODAS as tabelas de edição, com os maiores valores REALISTAS
// de cada coluna (#1165).
//
// Tipologias (Incorporação e Loteamento), Cronograma, Custos (um por grupo),
// Receitas (alocação e janela de absorção), Áreas e Produtos (dois padrões).
// A medida: nenhum título ou valor cortado, nenhuma palavra partida no meio, e a
// tabela inteira dentro do contêiner. O contêiner tem a largura útil do cartão na
// tela de verdade: a janela menos MOLDURA.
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
/** Custo de um item: R$ 999.999.999,99. */
const VALOR = 999_999_999.99;
const UNIDADES = 12_345;

/** Janela menos a largura útil do cartão, sem o painel lateral (medido no app: 1360 → 1198, 390 → 308). */
const MOLDURA = matchMedia('(max-width: 600px)').matches ? 82 : 162;
/** Em Terreno & Áreas, o hospedeiro dentro do cartão soma 16px de respiro de cada lado (1360 → 1166). */
const MOLDURA_TERRENO = MOLDURA + 32;

// Cada linha leva ao limite uma parte das colunas: uma unidade de 9.999,99 m², e
// 12.345 unidades que somam uma área total de sete dígitos.
const TIPOLOGIAS = [
  { id: 1, nome: NOME, tipo_unidade: 'apartamento', area_privativa_m2: 9_999.99, dormitorios: 10, vagas: 10, quantidade: 1 },
  { id: 2, nome: NOME, tipo_unidade: 'cobertura', area_privativa_m2: 98.76, dormitorios: 4, vagas: 1, quantidade: UNIDADES },
];

/** Um nome comum: o teste diz onde ele aparece inteiro. */
const NOME_COMUM = 'Apartamento 2 quartos';

const PRODUTOS = [
  { id: 4, nome: NOME_COMUM, ordem: 3, tipo: 'residencial', pct_alv: 0, preco_venda_m2: 12_500, unidades: 80 },
  { id: 1, nome: NOME, ordem: 0, tipo: 'nao_residencial', pct_alv: 100, preco_venda_m2: 404.99, unidades: UNIDADES, unidades_permutadas: 1234 },
  { id: 3, nome: NOME, ordem: 2, tipo: 'residencial', pct_alv: 0, preco_venda_m2: 99_999.99, unidades: 1 },
  { id: 2, nome: NOME, ordem: 1, tipo: 'residencial', pct_alv: 0.8099, preco_venda_m2: 49_999.99, unidades: 1 },
];

/** VGV acima do previsto: mais de um bilhão numa linha e no Total. */
const ID_BILHAO = 987;
const PRODUTOS_BILHAO = [{ ...PRODUTOS[1], pct_alv: 100, preco_venda_m2: 7_999.99 }];

const AREAS_M2 = 1_234_567.89;

const FASE_RECEITA = {
  id: 1, nome: NOME,
  alocacoes: [
    { id: 1, tipologia_id: 1, unidades: 1, preco_m2: 9_999.99 },
    { id: 2, tipologia_id: 2, unidades: UNIDADES - 1, preco_m2: 819.99 },
    { id: 3, tipologia_id: 2, unidades: 1, preco_m2: 99_999.99 },
  ],
  absorcao: { modo: 'distribuido', blocos: [{ evento: 'lancamento', pct: 100 }] }, fluxo_pagamento: { aplicado: false, componentes: [] },
};

const FASE_BILHAO = { ...FASE_RECEITA, alocacoes: [{ id: 4, tipologia_id: 2, unidades: UNIDADES - 1, preco_m2: 8_199.99 }] };

function custo(id: number, grupo: string, categoria: string, extra: Record<string, unknown> = {}) {
  return {
    id, estudo_id: 1, grupo, categoria, subcategoria: 'Parcelado', descricao: NOME,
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
  custo(4, 'obra', 'Gestão da obra', { orcamento_unidade: 'pct_obra', orcamento_valor: 100, curva_id: 2 }),
  custo(5, 'diretos', 'Marketing & Publicidade', { cronograma_evento: 'obra' }),
  custo(6, 'diretos', 'Corretagem de vendas', { orcamento_unidade: 'pct_vgv', orcamento_valor: 5 }),
  custo(7, 'diretos', 'Outro', { fase_ancora_id: 1 }),
  custo(8, 'indireto', 'Marketing global'),
  // Fase apagada do Cronograma, sozinha no grupo: o seletor fica sem opção correspondente.
  custo(9, 'financeiro', 'Estruturação de dívida', { fase_ancora_id: 99 }),
  custo(10, 'terreno', 'Preço', { subcategoria: 'Permuta financeira', orcamento_unidade: 'pct_vgv', orcamento_valor: 12.5, curva_id: null }),
  custo(12, 'terreno', 'Outro', { subcategoria: NOME, fase_ancora_id: 2 }),
  // Linha recém-adicionada: sem categoria nem valor.
  custo(13, 'terreno', '', { subcategoria: '', orcamento_valor: null, curva_id: null, inicio_mes: null, duracao_meses: null }),
  custo(14, 'indireto', 'Gestão', { orcamento_valor: 9_999_999_999.99 }),
  custo(11, 'terreno', 'Preço', { distribuicao_modo: 'sales_revenue', curva_id: null }),
];

/** Bilhão na tabela mais apertada, onde não há sobra que o acomode, junto dos nomes longos. */
const CUSTOS_TERRENO_BILHAO = [
  custo(15, 'terreno', 'Preço', { orcamento_valor: 9_999_999_999.99 }),
  ...CUSTOS.filter((c) => [2, 11, 12].includes(c.id)),
];

/** 3 unidades em permuta física, para a nota embaixo do campo Unidades em Receitas. */
const CUSTO_PERMUTA = custo(20, 'terreno', 'Preço', { subcategoria: 'Permuta física', permuta_tipologia_id: 1, permuta_quantidade: 1 });

// A primeira é a exceção aprovada (nome longo, parcial no campo fechado); a
// segunda é o tamanho de nome comum que a coluna tem de mostrar inteiro.
const CURVA_LONGA = 'Curva de desembolso da obra com mobilização e desmobilização';
const CURVAS = [{ id: 1, nome: CURVA_LONGA }, { id: 2, nome: 'Curva S 36m' }];

const GRUPOS_CUSTO = ['terreno', 'obra', 'diretos', 'indireto', 'financeiro'];

async function montarEl(raiz: HTMLElement, tag: string, id: string, estado: Record<string, unknown>): Promise<any> {
  const el = document.createElement(tag) as any;
  el.dataset.caso = id;
  forcarEstado(el, estado);
  raiz.appendChild(el);
  await el.updateComplete;
  return el;
}

/**
 * Onde o texto pode ficar parcial no campo fechado, com o nome inteiro no
 * `title`: Tipologia (Receitas) e Distribuição, aprovadas pelo dono; e, por
 * decisão da coordenação da rodada, a tipologia da permuta física (Orçamento), a
 * fase no Cronograma e o texto livre da subcategoria "Outro" (#1165). Rótulo de
 * opção fixa nessas colunas não tem `title`, então parcial ele reprova. O Nome é
 * a coluna flexível: encolhe até o mínimo legível antes de a tabela rolar, e o
 * teste diz onde ele tem de caber inteiro.
 */
const EXCECOES_DE_CORTE: Record<string, string[]> = {
  'receitas.aloc': ['Tipologia'],
  // No loteamento a mesma coluna se chama Lote.
  'receitas-leitura.aloc': ['Lote'],
  'receitas-bilhao.aloc': ['Lote'],
  'custos-terreno': ['Subcategoria', 'Orçamento', 'Distribuição', 'Cronograma'],
  'custos-terreno-leitura': ['Subcategoria', 'Orçamento', 'Distribuição', 'Cronograma'],
  'custos-terreno-bilhao': ['Subcategoria', 'Orçamento', 'Distribuição', 'Cronograma'],
  'custos-obra': ['Distribuição', 'Cronograma'],
  'custos-diretos': ['Distribuição', 'Cronograma'],
  'custos-indireto': ['Distribuição', 'Cronograma'],
  'custos-financeiro': ['Distribuição', 'Cronograma'],
  'tipologias-incorporacao.tip': ['Nome'],
  'tipologias-loteamento.tip': ['Nome'],
  'tipologias-leitura.tip': ['Nome'],
  'cronograma.crono': ['Fase'],
  'produtos-incorporacao.prod': ['Nome'],
  'produtos-loteamento.prod': ['Nome'],
  'produtos-bilhao.prod': ['Nome'],
  'produtos-leitura.prod': ['Nome'],
};

/**
 * `folga`: quantos px sobram na célula mais apertada da coluna. `parciais`: os
 * textos que não couberam onde a exceção é aprovada, com o `title` que os traz.
 */
export interface ColunaMedida {
  titulo: string; largura: number; problemas: string[]; linhasDoTitulo: number;
  folga: number; maisApertado: string; parciais: { texto: string; title: string }[];
}
export interface TabelaMedida { tabela: string; colunas: ColunaMedida[]; largura: number; conteiner: number }

export const caso = {
  nome: 'larguras-colunas',
  exigir: [
    { seletor: 'table.tip', minimo: 3 },
    { seletor: 'table.crono', minimo: 2 },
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
    'urbi-checkbox.desabilitado',
    'urbi-checkbox.marcado',
    'urbi-grafico-area.categorias',
    'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
    'urbi-grafico-area.series',
    'urbi-grafico-colunas.categorias',
    'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-colunas.series',
    'urbi-grafico-colunas.titulo',
    'urbi-grafico-linha.categorias',
    'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda',
    'urbi-grafico-linha.minY',
    'urbi-grafico-linha.series',
    'urbi-grafico-linha.titulo',
    'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir',
    'urbi-icone.classe',
    'urbi-input-data.desabilitado',
    'urbi-input-data.label',
    'urbi-input-data.obrigatorio',
    'urbi-input.desabilitado',
    'urbi-input.label',
    'urbi-input.placeholder',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.justificar',
    'urbi-modal.title',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-select.desabilitado',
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
    raiz.style.padding = '0';
    raiz.style.width = `calc(100vw - ${MOLDURA}px)`;
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/preliminar/produtos')) return { dados: rota.includes(`/${ID_BILHAO}/`) ? PRODUTOS_BILHAO : PRODUTOS };
      return { dados: [] };
    };

    for (const id of ['incorporacao', 'loteamento', 'leitura']) {
      await montarEl(raiz, 'viab-empreendimento-tipologias', `tipologias-${id}`, {
        estudo: { nivel_analise: 'avancado', tipo_empreendimento: id === 'loteamento' ? id : 'incorporacao' },
        editavel: id !== 'leitura', carregando: false, tipologiasSalvas: TIPOLOGIAS,
      });
    }

    for (const id of ['cronograma', 'cronograma-leitura']) {
      await montarEl(raiz, 'viab-fluxo-cronograma', id, {
        estudo: { id: 1, nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' },
        editavel: id === 'cronograma', cronoCarregado: true,
        paramsForm: { data_inicio_projeto: DATA_INICIO, tem_pre_lancamento: true },
        crono: CRONO.map((e) => ({ ...e, inicio_mes: 120, duracao_meses: 120 })),
        fases: [{ id: 1, nome: NOME, inicio_mes: 120, duracao_meses: 120 }],
      });
    }

    for (const id of [...GRUPOS_CUSTO, 'terreno-leitura', 'terreno-bilhao']) {
      const grupo = id.split('-')[0];
      await montarEl(raiz, 'viab-fluxo-custos', `custos-${id}`, {
        estudo: { nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' },
        editavel: !id.endsWith('leitura'), grupo, carregando: false, carregado: true,
        custosSalvos: id === 'terreno-bilhao' ? CUSTOS_TERRENO_BILHAO : CUSTOS, linhasReceita: [],
        ctxCusto: { areaPrivativaTotal: 1000, areaTerreno: 1000, vgvTotal: VALOR, vgvVendavel: VALOR, receitaTotal: VALOR },
        tipologiasCatalogo: TIPOLOGIAS, curvas: CURVAS,
        fasesCronograma: [
          { id: 1, nome: 'Obra da Torre B', inicio_mes: 120, duracao_meses: 120 },
          { id: 2, nome: NOME, inicio_mes: 120, duracao_meses: 120 },
        ],
        crono: CRONO, dataInicio: DATA_INICIO,
      });
    }

    const receitas = await montarEl(raiz, 'viab-fluxo-receitas', 'receitas', {
      carregando: false, _idCarregado: 1, editavel: true, fases: [FASE_RECEITA],
      tipologias: TIPOLOGIAS, crono: CRONO, dataInicio: DATA_INICIO, custos: [CUSTO_PERMUTA],
      estudo: { id: 1, tipo_empreendimento: 'incorporacao' },
    });
    for (const [id, fase] of [['receitas-leitura', FASE_RECEITA], ['receitas-bilhao', FASE_BILHAO]] as const) {
      await montarEl(raiz, 'viab-fluxo-receitas', id, {
        carregando: false, _idCarregado: 1, editavel: id !== 'receitas-leitura', fases: [fase],
        tipologias: TIPOLOGIAS, crono: CRONO, dataInicio: DATA_INICIO,
        estudo: { id: 1, tipo_empreendimento: 'loteamento' },
      });
    }
    receitas._abrirAbsorcao(FASE_RECEITA);
    await receitas.updateComplete;

    for (const variante of ['incorporacao', 'loteamento', 'bilhao', 'leitura']) {
      const padrao = variante === 'loteamento' ? variante : 'incorporacao';
      for (const secao of variante === padrao ? ['terreno', 'produtos'] : ['produtos']) {
        const el = await montarEl(raiz, 'viab-tela-premissas', `${secao}-${variante}`, {
          estudo: {
            ...ESTUDO, ...(variante === 'bilhao' ? { id: ID_BILHAO } : {}), tipo_empreendimento: padrao, terreno_manual_area: AREAS_M2,
            area_pvt_r_fechada: AREAS_M2, area_pvt_nr_fechada: 0, area_comum_total: AREAS_M2,
            // Em Produtos, a dedução zerada deixa a base do % com a área inteira.
            area_app_modo: 'm2', area_app_valor: secao === 'terreno' ? AREAS_M2 : 0,
          },
          secao, editavel: variante !== 'leitura', benchmarks: [], produtos: variante === 'bilhao' ? PRODUTOS_BILHAO : PRODUTOS, aliquotaRet: 4,
        });
        el.style.cssText = `display:block;width:calc(100vw - ${secao === 'terreno' ? MOLDURA_TERRENO : MOLDURA}px)`;
      }
    }
  },
  /** Roda no navegador: largura e cortes de cada coluna de cada tabela de edição. */
  async medir(raiz: HTMLElement) {
    const EXCECOES = EXCECOES_DE_CORTE;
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
    // Num elemento de verdade, e não num canvas: o canvas ignora `tabular-nums`,
    // que alarga os dígitos.
    const regua = document.createElement('span');
    regua.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
    raiz.appendChild(regua);
    const larguraTexto = (e: Element, texto: string): number => {
      const cs = getComputedStyle(e);
      for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing'] as const) regua.style[p] = cs[p];
      regua.textContent = texto;
      return regua.getBoundingClientRect().width;
    };
    /** Cortes e folga (px que sobram) de uma célula. `excecao`: corte aprovado, conferido pelo `title`. */
    const celula = (td: Element, col: ColunaMedida, excecao: boolean): void => {
      const p = col.problemas;
      const apertar = (folga: number, texto: string) => {
        if (folga < col.folga) { col.folga = Math.round(folga * 10) / 10; col.maisApertado = texto; }
      };
      const campo = (sobra: number, texto: string, tipo: string) => {
        if (sobra >= 0) { apertar(sobra, texto); return; }
        if (!excecao) { p.push(`${tipo} corta ${Math.round(-sobra)}px "${texto}"`); apertar(sobra, texto); return; }
        const comTitle = [td, ...profundos(td)].some((x) => x.getAttribute('title') === texto);
        col.parciais.push({ texto, title: comTitle ? texto : '' });
      };
      if (td.scrollWidth > td.clientWidth) p.push(`célula ${td.scrollWidth}>${td.clientWidth} "${td.textContent!.trim().slice(0, 30)}"`);
      const q = palavraPartida(td);
      if (q) p.push(`célula parte "${q}"`);
      const cs = getComputedStyle(td);
      const util = td.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      // Texto direto da célula (valor calculado): numa linha só.
      const solto = [...td.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!).join('').trim();
      if (solto && (td.classList.contains('num') || td.classList.contains('periodo'))) {
        campo(util - larguraTexto(td, solto), solto, 'valor');
        if (linhasDe(td) > 1) p.push(`valor em ${linhasDe(td)} linhas "${solto}"`);
      }
      for (const e of profundos(td)) {
        if (!e.getClientRects().length) continue;
        if (e instanceof HTMLInputElement && e.value) campo(e.clientWidth - larguraTexto(e, e.value), e.value, 'campo');
        // Unidade e mês do `viab-num`: não encolhem, e sem espaço passam da borda do campo.
        if (e.classList.contains('input-wrap') && e.lastElementChild?.classList.contains('afixo')) {
          const c = getComputedStyle(e);
          const fim = e.getBoundingClientRect().right - parseFloat(c.paddingRight) - parseFloat(c.borderRightWidth);
          const passa = e.lastElementChild.getBoundingClientRect().right - fim;
          if (passa > 0.5) p.push(`unidade "${e.lastElementChild.textContent}" passa ${Math.round(passa)}px da borda`);
        }
        if (e instanceof HTMLSelectElement) {
          const c = getComputedStyle(e);
          const t = e.options[e.selectedIndex]?.textContent?.trim() ?? '';
          // 22px: a seta do seletor nativo.
          const precisa = larguraTexto(e, t) + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight) + 22;
          // O campo real ocupa o hospedeiro inteiro.
          const host = (e.getRootNode() as ShadowRoot).host;
          campo(host.getBoundingClientRect().width - precisa, t, 'seletor');
        }
        if (e.classList.contains('mes-crono') || e.classList.contains('res-calc')) {
          if (linhasDe(e) > 1 && !e.querySelector('urbi-icone') && !e.classList.contains('sec')) p.push(`valor em ${linhasDe(e)} linhas "${e.textContent!.trim()}"`);
          const filhos = [...e.childNodes].map((n) => { const r = document.createRange(); r.selectNode(n); return r.getBoundingClientRect(); }).filter((r) => r.width);
          const fim = Math.max(...filhos.map((r) => r.right));
          campo(td.getBoundingClientRect().right - parseFloat(cs.paddingRight) - fim, e.textContent!.trim(), 'valor');
        }
        if (e.getBoundingClientRect().right > td.getBoundingClientRect().right + 1) p.push(`${e.tagName} sai da célula`);
      }
    };

    const tabelas: TabelaMedida[] = [];
    for (const tela of [...raiz.children].filter((e) => e !== regua) as HTMLElement[]) {
      const todas = profundos(tela).filter((e): e is HTMLTableElement => e instanceof HTMLTableElement
        && !e.classList.contains('avanco-tabela') && e.getClientRects().length > 0);
      for (const t of todas) {
        const nome = `${tela.dataset.caso}${t.classList[0] ? `.${t.classList[0]}` : ''}`;
        const ths = [...t.querySelectorAll(':scope > thead > tr:first-child > th')];
        const colunas = ths.map((th): ColunaMedida => {
          const problemas: string[] = [];
          if (th.scrollWidth > th.clientWidth) problemas.push(`título ${th.scrollWidth}>${th.clientWidth}`);
          const q = palavraPartida(th);
          if (q) problemas.push(`título parte "${q}"`);
          const cs = getComputedStyle(th);
          const util = th.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          // `innerText` traz a caixa alta do CSS.
          const palavras = (th as HTMLElement).innerText.trim().split(/\s+/).filter(Boolean);
          const maior = palavras.map((w) => ({ w, px: larguraTexto(th, w) })).sort((a, b) => b.px - a.px)[0];
          return {
            titulo: th.textContent!.trim(), largura: Math.round(th.getBoundingClientRect().width), problemas,
            linhasDoTitulo: linhasDe(th), folga: maior ? Math.round((util - maior.px) * 10) / 10 : 999,
            maisApertado: maior ? `título ${maior.w}` : '', parciais: [],
          };
        });
        for (const tr of t.querySelectorAll(':scope > tbody > tr')) {
          [...tr.children].forEach((td, i) => {
            if (!colunas[i] || (td as HTMLTableCellElement).colSpan > 1) return;
            celula(td, colunas[i], (EXCECOES[nome] ?? []).includes(colunas[i].titulo));
          });
        }
        for (const c of colunas) c.problemas = [...new Set(c.problemas)];
        // Quem rola: o ancestral com rolagem lateral mais próximo.
        let rolagem: Element = t.parentElement!;
        while (!['auto', 'scroll'].includes(getComputedStyle(rolagem).overflowX) && rolagem.parentElement) rolagem = rolagem.parentElement;
        tabelas.push({ tabela: nome, colunas, largura: rolagem.scrollWidth, conteiner: rolagem.clientWidth });
      }
    }
    regua.remove();
    // A nota "N em permuta" de Receitas: numa linha, sem encostar no número da coluna Total.
    const nota = profundos(raiz).find((e) => e.classList.contains('em-permuta'))!;
    const texto = (no: Node) => { const r = document.createRange(); r.selectNodeContents(no); return r.getBoundingClientRect(); };
    const total = texto(nota.closest('td')!.previousElementSibling!);
    const n = texto(nota);
    const permuta = { linhas: linhasDe(nota), sobrepoe: n.left < total.right && n.top < total.bottom };
    // Escolher a primeira opção acrescenta a régua à célula: o campo não pode perder o foco.
    const seletor = document.createElement('viab-celula') as any;
    const campo = document.createElement('input');
    seletor.append(campo);
    raiz.append(seletor);
    await seletor.updateComplete;
    campo.focus();
    seletor.texto = 'Parcelado';
    await seletor.updateComplete;
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const focoMantido = document.activeElement === campo;
    seletor.remove();
    return { tabelas, larguraMes: LARGURA.mes, permuta, focoMantido };
  },
};

export const SEM_STUB = TAGS_FIEIS;

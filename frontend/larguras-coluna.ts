// Fonte ÚNICA das larguras de coluna das tabelas de edição (#1165): Tipologias,
// Custos, Cronograma, Receitas, Áreas e Produtos. A largura é do TIPO da coluna:
// cabe o maior valor realista dela e o título, sem folga sobrando, para a tabela
// inteira caber em 1360px. Uso diferente é tipo diferente (a área de UMA unidade
// não é a área total do empreendimento).
//
// Os números são px de COLUNA (inclui o padding da célula), medidos em Chromium
// com os primitivos reais da plataforma e a fonte padrão do tema (Montserrat),
// mais alguns px de folga. Os valores de cada tipo são os do teste de render
// (`larguras-colunas`). Não são `ch`: `ch` muda com a fonte e não conta o
// padding, o sufixo e os botões internos.
//
// Tabelas `<table>` da app: `table-layout: fixed`, `colgroup(...)` e
// `larguraMinima(seletor, tipos)`. O tipo flexível fica com a sobra da linha e
// encolhe até o mínimo dele antes de a tabela rolar. `urbi-tabela` (Custos) usa
// layout automático e desenha no shadow root dela, onde a folha da tela não
// alcança: ali o conteúdo entra numa `<viab-celula tipo="x">`.

import { LitElement, css, html, unsafeCSS, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';

export const LARGURA = {
  /** Flexível. Nome digitado ou escolhido: este é o MÍNIMO legível. */
  nome: 150,
  /** Flexível. Rótulo de linha da cascata de áreas: quebra entre palavras. */
  descricao: 200,
  /** Seletor de tipo da tipologia ("Apartamento"). */
  tipoUnidade: 156,
  /** Seletor de tipo do produto ("Não Residencial"). */
  tipoProduto: 172,
  /** O mesmo seletor no loteamento, onde a opção se chama "Comercial" ("Residencial"). */
  tipoProdutoLote: 140,
  /** Seletor de unidade (3 badges) + campo de área da cascata, lado a lado. */
  areaSeletor: 334,
  /** Área digitada ou somada na cascata ("1.234.567,89" + m²). */
  areaCascata: 172,
  /** Percentual calculado e hectares da cascata. */
  calculado: 110,
  /** Período do Cronograma ("jan/37 – dez/46"). */
  periodo: 190,
  /** Início e Duração do Cronograma: 3 dígitos, setas, unidade, mês, cadeado. */
  mesCalendario: 218,
  /** Inteiro de até 3 dígitos com título longo (Dormitórios). */
  inteiro3: 92,
  /** Inteiro grande digitado, até "12.345". */
  inteiro: 88,
  /** Inteiro grande calculado, até "12345" (Total e Saldo de unidades). */
  inteiroCalculado: 60,
  /** Unidades permutadas: até "1.234"; quem manda é o título. */
  inteiroPermuta: 92,
  /** Percentual digitado ("100,00 %"). */
  percentual: 84,
  /** Área de UMA unidade, digitada ("9.999,99 m²"). */
  m2Unidade: 126,
  /** Área de UMA unidade, calculada ("9.999,99 m²"). */
  m2UnidadeCalculada: 97,
  /** Área total do empreendimento, calculada ("1.234.567,89 m²"). */
  m2Total: 130,
  /** Preço por m² digitado ("99.999,99 R$/m²"). */
  precoM2: 156,
  /** Preço de uma unidade, sem o símbolo ("99.999.999,99"). */
  moedaUnitaria: 114,
  /** R$ de uma linha, sem o símbolo ("999.999.999,99"). */
  moeda: 123,
  /** R$ com o símbolo e a linha de Total ("R$ 999.999.999,99"). */
  moedaTotal: 146,
  /** `moeda` e `moedaTotal` a partir de um bilhão (ver `tipoMoeda`): a diferença sai do Nome. */
  moedaBilhao: 142,
  moedaTotalBilhao: 164,
  /** Um botão de ação. */
  acoes: 44,
  /** Dois botões de ação. */
  acoesDuplas: 86,
  /** Um botão de ação com texto ("Descartar"). */
  acaoTexto: 104,

  // ── Custos (`viab-celula`) ──
  /** Seletor que nunca corta: a largura é a da opção ESCOLHIDA mais longa da coluna. */
  seletor: 122,
  /** Nome digitado (tipologia, fase, subcategoria livre): este é o mínimo; cresce com a sobra até
      o nome inteiro, e abaixo disso ele fica parcial, inteiro no `title`. */
  seletorNome: 150,
  /** Orçamento digitado ("999.999.999,99"); as unidades quebram de linha. */
  orcamento: 153,
  /** Orçamento digitado a partir de um bilhão ("9.999.999.999,99"). */
  orcamentoBilhao: 170,
  /** Quantidade da permuta física, dentro do Orçamento ("12.345 un."). */
  quantidade: 130,
  /** Resultado em R$ ("R$ 999.999.999,99"). */
  resultado: 145,
  /** Resultado a partir de um bilhão ("R$ 9.999.999.999,99"). */
  resultadoBilhao: 158,
  /** Curva de distribuição: cabe os nomes comuns; cresce com a sobra. */
  distribuicao: 156,
  /** Início e Duração em meses: 3 dígitos e a unidade, ou o mês e o cadeado. */
  mes: 114,
} as const;

export type TipoColuna = keyof typeof LARGURA;

/** Tipos que ficam com a sobra da linha: o número é o mínimo, não a largura. */
const FLEXIVEIS: ReadonlySet<TipoColuna> = new Set(['nome', 'descricao']);

/** Classe de `<col>` de cada tipo (ver `estiloColunas`). */
export const COL = Object.fromEntries(
  Object.keys(LARGURA).map((t) => [t, `col-${t}`]),
) as Record<TipoColuna, string>;

/** `<colgroup>` da tabela. A última coluna é a de ações, que só existe na edição. */
export function colgroup(tipos: readonly TipoColuna[], semAcoes: boolean): TemplateResult {
  return html`<colgroup>${(semAcoes ? tipos.slice(0, -1) : tipos).map((t) => html`<col class=${COL[t]}>`)}</colgroup>`;
}

/** Mínimo do Nome no celular: sobra tela para a coluna seguinte ("Apartamento" ainda se lê). */
const NOME_NO_CELULAR = 120;

/**
 * `min-width` da tabela: a soma das colunas, abaixo da qual ela rola no
 * contêiner. No celular o Nome cede até o mínimo de lá.
 */
export function larguraMinima(seletor: string, tipos: readonly TipoColuna[]) {
  const soma = tipos.reduce((s, t) => s + LARGURA[t], 0);
  const noCelular = tipos.includes('nome') ? soma - LARGURA.nome + NOME_NO_CELULAR : soma;
  return unsafeCSS(`${seletor}{min-width:${soma}px}@media (max-width:600px){${seletor}{min-width:${noCelular}px}}`);
}

/** Padding horizontal da célula do `urbi-tabela` (12px de cada lado). */
const PADDING_CELULA_TABELA = 24;
/** A `viab-celula` avança 8px de cada lado sobre ele, para os campos caberem lado a lado. */
const AVANCO_CELULA = 16;

/** `largura` da coluna no `urbi-tabela`, para os tipos que não crescem com a sobra. */
export function larguraNaTabela(tipo: TipoColuna): string {
  return `${LARGURA[tipo] - PADDING_CELULA_TABELA}px`;
}

/** Tipo da coluna de R$ conforme o maior valor dela: de um bilhão em diante o número pede mais espaço. */
export function tipoMoeda(tipo: 'moeda' | 'moedaTotal', valores: readonly number[]): TipoColuna {
  const bilhao = valores.some((v) => Math.abs(v) >= 1e9);
  if (tipo === 'moeda') return bilhao ? 'moedaBilhao' : 'moeda';
  return bilhao ? 'moedaTotalBilhao' : 'moedaTotal';
}

const TIPOS = Object.keys(LARGURA) as TipoColuna[];

const regrasCol = TIPOS
  .map((t) => `col.col-${t}{width:${FLEXIVEIS.has(t) ? 'auto' : `${LARGURA[t]}px`}}`)
  .join('');

/**
 * Para o `static styles` das tabelas `<table>` de edição: larguras por tipo e a
 * regra de não quebrar palavra no meio (o título pode ocupar duas linhas entre
 * palavras; valor e palavra nunca são partidos).
 */
export const estiloColunas = css`
  ${unsafeCSS(regrasCol)}
  th { white-space: normal; overflow-wrap: normal; word-break: normal; }
  td { overflow-wrap: normal; word-break: normal; }
`;

const regraCelula = (t: TipoColuna): string => {
  const px = LARGURA[t] - PADDING_CELULA_TABELA + AVANCO_CELULA;
  if (t === 'seletor' || t === 'seletorNome') return `:host([tipo="${t}"]){min-width:${px}px}`;
  if (t === 'quantidade') return `:host([tipo="${t}"]){min-width:${px}px;margin-inline:0;contain:inline-size}`;
  // Sem `contain`, o navegador usa a opção mais longa do seletor como mínimo da coluna.
  if (t === 'distribuicao' || t === 'orcamento' || t === 'orcamentoBilhao') return `:host([tipo="${t}"]){min-width:${px}px;contain:inline-size}`;
  return `:host([tipo="${t}"]){width:${px}px}`;
};

/**
 * Conteúdo de célula com a largura do tipo, para o `urbi-tabela`, que tem layout
 * automático e encolheria o campo até cortar o número. No celular (modo
 * multiline, até 600px) a célula vira linha inteira e a largura some.
 */
@customElement('viab-celula')
export class ViabCelula extends LitElement {
  @property({ reflect: true }) tipo: TipoColuna = 'seletor';
  /** Opção escolhida, nos tipos `seletor` e `seletorNome`: é ela que dá a largura, e não a opção mais longa da lista. */
  @property() texto = '';

  static styles = css`
    :host { display: block; margin-inline: -8px; }
    /* Mês e cadeado numa linha só: a tela não estiliza o shadow root do urbi-tabela. */
    ::slotted(.mes-calc) { display: flex; align-items: center; gap: 6px; }
    /* Texto calculado alinha com o título, e não com a borda dos campos. */
    ::slotted(.mes-crono), ::slotted(.mes-calc), ::slotted(.res-calc), ::slotted(.sec) { padding-inline: 8px; }
    ::slotted(.res-calc), ::slotted(.sec) { display: block; }
    /* Régua invisível no tipo de letra do seletor; o padding é a borda, o respiro e a seta dele. */
    .regua {
      height: 0; overflow: hidden; visibility: hidden; white-space: nowrap;
      font-size: 0.875rem; padding-inline: 14px 32px;
    }
    .regua[hidden] { display: none; }
    /* O nome pode ficar parcial: a régua só pede espaço, sem impor mínimo à coluna. */
    :host([tipo="seletorNome"]) .regua { white-space: normal; overflow-wrap: anywhere; }
    .medido, :host([tipo="seletorNome"]) .corpo { contain: inline-size; }
    ${unsafeCSS(TIPOS.map(regraCelula).join(''))}
    @media (max-width: 600px) {
      :host([tipo]) { width: auto; min-width: 0; margin-inline: 0; contain: none; }
      .regua { display: none; }
    }
  `;

  render() {
    // Um template só, com ou sem régua: o `<slot>` com o campo não é recriado.
    return html`<div class="regua" aria-hidden="true" ?hidden=${!this.texto}>${this.texto}</div>
      <div class=${this.texto ? 'corpo medido' : 'corpo'}><slot></slot></div>`;
  }
}


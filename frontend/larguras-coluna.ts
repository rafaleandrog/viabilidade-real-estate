// Fonte ÚNICA das larguras de coluna das tabelas de edição (#1165): Tipologias,
// Custos, Cronograma, Receitas, Áreas e Produtos. A largura é do TIPO da coluna,
// não da tabela: quem precisa de mais espaço rola de lado, e nunca corta valor
// nem quebra palavra.
//
// Os números são px de COLUNA (inclui o padding da célula), medidos em Chromium
// com os primitivos reais da plataforma e a fonte padrão do tema (Montserrat),
// com os valores longos do teste de render (`larguras-colunas`). Não são `ch`:
// `ch` muda com a fonte e não conta o padding, o sufixo e os botões internos.
//
// Tabelas `<table>` da app: `table-layout: fixed` + `<col class=${COL.x}>` —
// no layout fixo o navegador alarga a tabela até a soma das colunas e o
// contêiner rola. `urbi-tabela` (Custos) usa layout automático e desenha no
// shadow root dela, onde a folha da tela não alcança: ali o conteúdo entra numa
// `<viab-celula tipo="x">`, que ocupa a largura da coluna e não encolhe.

import { LitElement, css, html, unsafeCSS } from 'lit';
import { customElement, property } from 'lit/decorators.js';

export const LARGURA = {
  /** Nome digitado ou escolhido: cabe 40 caracteres. */
  nome: 372,
  /** Seletor ou texto curto (Tipo, Categoria, Período): cabe "Marketing & Publicidade". */
  texto: 240,
  /** Rótulo fixo de linha da cascata de áreas: quebra entre palavras. */
  descricao: 200,
  /** Seletor de unidade (3 badges) + campo de área, lado a lado. */
  areaSeletor: 330,
  /** Área digitada ou somada na cascata ("1.234.567,89" + m²). */
  areaCascata: 170,
  /** Percentual calculado e hectares da cascata. */
  calculado: 110,
  /** Período do Cronograma ("jan/37 – dez/46"). */
  periodo: 190,
  /** Inteiro de até 3 dígitos (Dormitórios). */
  inteiro3: 110,
  /** Inteiro grande, até "12.345" no campo e somas de até 9 dígitos no total. */
  inteiro: 110,
  /** Percentual ("100,00 %") e hectares. */
  percentual: 130,
  /** Área em m², digitada ou calculada ("1.234.567,89 m²"). */
  m2: 190,
  /** R$ calculado ("R$ 1.234.567.890,12"). */
  moeda: 200,
  /** R$ ou R$/m² digitado ("1.234.567.890,12" + sufixo). */
  moedaCampo: 240,
  /** Início e Duração em meses: 3 dígitos, unidade, setas, mês do calendário. */
  mes: 230,
  /** Curva de distribuição: cabe o nome da curva mais longa do app. */
  distribuicao: 530,
  /** O campo numérico de Início e Duração, ao lado do ícone de `mes`. */
  campoMes: 208,
  /** Um botão de ação. */
  acoes: 64,
  /** Dois botões de ação, ou um com texto ("Descartar"). */
  acoesDuplas: 120,
} as const;

export type TipoColuna = keyof typeof LARGURA;

/** Classe de `<col>` de cada tipo (ver `estiloColunas`). */
export const COL = Object.fromEntries(
  Object.keys(LARGURA).map((t) => [t, `col-${t}`]),
) as Record<TipoColuna, string>;

/** Padding horizontal da célula do `urbi-tabela` (12px de cada lado). */
const PADDING_CELULA_TABELA = 24;

const regrasCol = (Object.keys(LARGURA) as TipoColuna[])
  .map((t) => `col.col-${t}{width:${LARGURA[t]}px}`)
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

/**
 * Conteúdo de célula com a largura do tipo, para o `urbi-tabela`. No celular
 * (modo multiline, até 600px) a célula vira linha inteira e a largura some.
 */
@customElement('viab-celula')
export class ViabCelula extends LitElement {
  @property({ reflect: true }) tipo: TipoColuna = 'texto';

  static styles = css`
    :host { display: block; }
    /* Ícone, campo e cadeado numa linha só: a tela não estiliza o shadow root
       do urbi-tabela. */
    ::slotted(.campo-mes), ::slotted(.mes-crono) { display: flex; align-items: center; gap: 6px; }
    ${unsafeCSS((Object.keys(LARGURA) as TipoColuna[])
      .map((t) => `:host([tipo="${t}"]){width:${LARGURA[t] - PADDING_CELULA_TABELA}px}`)
      .join(''))}
    @media (max-width: 600px) {
      :host([tipo]) { width: auto; }
    }
  `;

  render() {
    return html`<slot></slot>`;
  }
}

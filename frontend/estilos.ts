import { css } from 'lit';

// ─────────────────────────────────────────────────────────────────
// Contrato de altura do framework de UI do UrbiVerso (docs/shell/ui.md
// — "Cadeia de altura"). Apps plugáveis NÃO importam valor de
// @urbiverso/ui (o pacote é `external` no esbuild), então replicamos os
// mixins `estiloPagina`/`estiloPrimitivo` à mão. Os componentes `urbi-*`
// vêm por TAG (registrados globalmente pelo shell), nunca por import.
// ─────────────────────────────────────────────────────────────────

// Raiz da app (= UrbiPageBase.estiloPagina). ÚNICO lugar com height:100%
// — ancora no viewport e propaga altura pras telas filhas.
export const estiloPagina = css`
  :host {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
`;

// Telas roteadas (filhas da raiz) (= UrbiPrimitivoDeLayout.estiloPrimitivo).
// flex:1 + min-height:0 mantêm a cadeia sem colapsar; o urbi-shell-page
// interno herda a altura e cuida do próprio scroll.
export const estiloPrimitivo = css`
  :host {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
`;

// Helpers de conteúdo puramente tipográficos (só tokens, sem layout).
// Espaçamento/estrutura são responsabilidade dos primitivos, não daqui.
export const estiloConteudo = css`
  h2, h3 {
    color: var(--cor-texto-forte);
    font-weight: 600;
  }
  .sec {
    color: var(--cor-texto-sec);
    font-size: var(--texto-corpo, 0.8125rem);
  }
  .erro {
    color: var(--cor-erro);
    font-size: var(--texto-corpo, 0.8125rem);
  }
`;

// Controles à esquerda e o resultado deles à direita (aba Cenários dos dois
// níveis): os dois cartões começam na mesma linha e têm a mesma altura; até
// 900px empilham. `minmax(0, 1fr)` deixa uma tabela larga rolar dentro da coluna.
export const estiloControlesAoLado = css`
  .topo { display: grid; grid-template-columns: minmax(280px, 360px) minmax(0, 1fr); gap: 16px; align-items: stretch; }
  .topo > urbi-card { margin: 0; }
  @media (max-width: 900px) { .topo { grid-template-columns: minmax(0, 1fr); } }
`;

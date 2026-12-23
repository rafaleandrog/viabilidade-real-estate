// O padrão de KPI do app, em UM lugar: uma fileira de cartões da mesma altura e
// largura, com rótulo curto numa linha e o valor. Sem frase acima nem rodapé; o
// que precisar de explicação vai no `title` do cartão.
//
// O valor já chega formatado (`formato="texto"`): quem chama decide as casas
// (`fmtR$Kpi`, `fmtPctOuIndef`) e escreve "—" quando o número não existe.

import { html, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';

/** Um cartão da fileira. */
export interface KpiFileira {
  /** Identifica o cartão na tela (`data-kpi`); não aparece. */
  chave: string;
  rotulo: string;
  valor: string;
  variante?: '' | 'alerta' | 'erro' | 'sucesso';
  /** O motivo de um "—" ou o detalhe do número, na dica do cartão. */
  title?: string;
}

/** A menor largura em que o maior valor em reais cabe num cartão. */
const LARGURA_CONFORTAVEL = 180;
/** Com mais de quatro cartões há outra saída além de apertar (três por linha), e nove dígitos cabem com folga. */
const LARGURA_FOLGADA = 230;

/**
 * `min` do `urbi-grid` da fileira: todos os cartões numa linha quando cabem, dois
 * por linha quando não. O primitivo sozinho passaria por três e deixaria o quarto
 * cartão só na segunda linha. `100%` é a largura da fileira, então a troca segue
 * o espaço que ela tem, e não a janela. Com mais de quatro, há um passo no meio: três
 * por linha.
 */
export function minDosKpis(quantidade: number): string {
  const n = Math.max(1, Math.trunc(quantidade));
  const umaLinha = `100% / ${n + 1}`;
  if (n <= 2) return `calc(${umaLinha})`;
  if (n > 4) {
    const emTres = `clamp(100% / 4, (${3 * LARGURA_FOLGADA}px - 100%) * 999, 100% / 3)`;
    return `clamp(${umaLinha}, (${n * LARGURA_FOLGADA}px - 100%) * 999, ${emTres})`;
  }
  return `clamp(${umaLinha}, (${n * LARGURA_CONFORTAVEL}px - 100%) * 999, 100% / 3)`;
}

/** A fileira de KPIs. `vao` é o espaço entre os cartões; o padrão é o do `urbi-grid`. */
export function fileiraKpis(kpis: readonly KpiFileira[], vao = '12px'): TemplateResult {
  return html`
    <urbi-grid class="fileira-kpis" min=${minDosKpis(kpis.length)} gap=${vao}>
      ${kpis.map((k) => html`
        <urbi-kpi data-kpi=${k.chave} rotulo=${k.rotulo} formato="texto" .valor=${k.valor}
          variante=${k.variante ?? ''} title=${ifDefined(k.title)}></urbi-kpi>`)}
    </urbi-grid>`;
}

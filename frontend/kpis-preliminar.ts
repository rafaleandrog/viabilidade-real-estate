// Os números-chave do estudo Preliminar, em UM lugar (Rodada 18, fase 15).
//
// A faixa de 5 KPIs da aba Gráficos (Rodada 12) e o painel "Resultado ao vivo"
// de Premissas leem daqui: o painel mostra, por construção, o mesmo texto que a
// faixa, e não há segunda conta. Função pura sobre o `Proforma` que
// `calcularProforma` devolve — não roda o motor, não lê estudo, não formata
// nada além do que a faixa já formatava.
//
// R$ em card de KPI sai sem casas (exceção declarada de #581, `fmtR$Kpi`) e %
// com uma casa; sem denominador o percentual sai "—", nunca "0,0%".

import { fmtR$Kpi, fmtR$, fmtPctOuIndef } from './viab-format.js';
import { vgvBrutoDeProforma, type Proforma } from './proforma.js';

export type ChaveKpiPreliminar = 'vgv' | 'resultado' | 'margemVgvTabela' | 'margemReceitaLiquida' | 'obraSobreVgv';

export interface KpiPreliminar {
  chave: ChaveKpiPreliminar;
  rotulo: string;
  valor: string;
  /** O denominador, visível: é requisito da faixa, não enfeite. */
  rodape: string;
}

/** A faixa de 5 KPIs, na ordem em que a aba Gráficos a desenha. */
export function kpisPreliminar(p: Proforma): KpiPreliminar[] {
  const vgvBruto = vgvBrutoDeProforma(p);
  const margemVgvTabela = vgvBruto > 0 ? (p.resultado / vgvBruto) * 100 : null;
  const margemReceitaLiquida = p.receitaLiquida > 0 ? (p.resultado / p.receitaLiquida) * 100 : null;
  const obraSobreVgvTabela = vgvBruto > 0 ? (p.custoObras / vgvBruto) * 100 : null;
  return [
    { chave: 'vgv', rotulo: 'VGV do incorporador', valor: fmtR$Kpi(p.vgv), rodape: `VGV de tabela: ${fmtR$(vgvBruto)}` },
    { chave: 'resultado', rotulo: 'Resultado final', valor: fmtR$Kpi(p.resultado), rodape: 'após indiretos' },
    { chave: 'margemVgvTabela', rotulo: 'Margem sobre VGV de tabela', valor: fmtPctOuIndef(margemVgvTabela), rodape: 'base: VGV de tabela' },
    { chave: 'margemReceitaLiquida', rotulo: 'Margem sobre receita líquida', valor: fmtPctOuIndef(margemReceitaLiquida), rodape: 'base: receita líquida' },
    {
      chave: 'obraSobreVgv', rotulo: 'Custo obras / VGV',
      valor: fmtPctOuIndef(p.custoObrasVgvPct),
      rodape: `sobre VGV de tabela: ${fmtPctOuIndef(obraSobreVgvTabela)}`,
    },
  ];
}

/** O ROI do estudo: `—` quando o investimento é zero (nunca "0,0%"). */
export function roiPreliminar(p: Proforma): string {
  return fmtPctOuIndef(p.roiPct);
}

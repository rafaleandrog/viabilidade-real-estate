// A faixa de indicadores do estudo: a fileira de KPIs entre o nome do estudo e a
// barra de etapas, em todas as páginas dos dois níveis.
//
// - Avançado: Resultado final, Margem líquida, TIR e Exposição máxima, antes do
//   funding (`indicadoresAoVivo`), a mesma base da Proforma e do Resumo.
// - Preliminar: Resultado e Margem, da Proforma estática. Ele não calcula TIR nem
//   exposição.
//
// A faixa mostra o que está SALVO: muda quando a gravação volta do servidor, não
// a cada tecla. Número que não existe sai "—", nunca zero, com o motivo no
// `title`: leitura que falhou, base ausente ou estudo ainda sem produto.
//
// As funções `kpis*` são puras; quem monta a faixa é `tela-avancado.ts` e
// `tela-preliminar.ts`, FORA do elemento que rola, para ela ficar parada.

import { html, type TemplateResult } from 'lit';
import { fmtR$Kpi, fmtPct, fmtPctOuIndef } from './viab-format.js';
import { fileiraKpis, type KpiFileira } from './fileira-kpis.js';
import type { IndicadoresAoVivo } from './indicadores-ao-vivo.js';
import type { Proforma } from './proforma.js';

const SEM_VALOR = '—';
/** O respiro do `urbi-hospedeiro`, que o SDK fixa em 16px e a tela não muda. */
const VAO_DA_FAIXA = '16px';
export const DICA_CALCULANDO = 'Calculando os indicadores do estudo.';
export const DICA_SEM_RECEITA = 'O estudo ainda não tem receita: não há base para a margem.';
export const DICA_SEM_TIR = 'O fluxo do estudo ainda não permite calcular a TIR.';
export const DICA_SEM_PRODUTO = 'Cadastre produtos com preço para ver o resultado.';
export const MOTIVO_PRODUTOS = 'Não foi possível ler os produtos do estudo: o resultado não está disponível.';
export const MOTIVO_CONFIG = 'Não foi possível ler a alíquota do RET na configuração: o resultado não está disponível.';

const corDoResultado = (v: number | null): KpiFileira['variante'] =>
  (v === null || Math.abs(v) < 0.5 ? '' : v > 0 ? 'sucesso' : 'erro');

/** Os quatro números do Avançado. `null` = a primeira carga ainda não terminou. */
export function kpisFaixaAvancado(ind: IndicadoresAoVivo | null): KpiFileira[] {
  // Leitura que falhou explica todos os vazios; sem ela, cada um tem o seu porquê.
  const falha = ind === null ? DICA_CALCULANDO : ind.motivos.join(' ') || undefined;
  const kpi = (chave: string, rotulo: string, v: number | null | undefined,
    texto: (n: number) => string, semBase?: string): KpiFileira => (v === null || v === undefined
    ? { chave, rotulo, valor: SEM_VALOR, title: falha ?? semBase }
    : { chave, rotulo, valor: texto(v) });
  return [
    { ...kpi('resultado', 'Resultado final', ind?.resultado, fmtR$Kpi), variante: corDoResultado(ind?.resultado ?? null) },
    kpi('margem', 'Margem líquida', ind?.margemPct, fmtPct, DICA_SEM_RECEITA),
    kpi('tir', 'TIR', ind?.tir, (v) => `${fmtPct(v)} a.a.`, DICA_SEM_TIR),
    // Em magnitude, como no Resumo, em Cenários e no Fluxo de Caixa.
    kpi('exposicao', 'Exposição máxima', ind?.exposicaoMaxima, (v) => fmtR$Kpi(Math.abs(v))),
  ];
}

/**
 * Os dois números do Preliminar, da Proforma do estudo salvo. `motivo` é a leitura
 * que falhou; sem Proforma e sem motivo, o estudo ainda está carregando.
 */
export function kpisFaixaPreliminar(p: Proforma | null, motivo?: string): KpiFileira[] {
  if (motivo || !p || p.semProdutos) {
    const title = motivo ?? (p ? DICA_SEM_PRODUTO : DICA_CALCULANDO);
    return [
      { chave: 'resultado', rotulo: 'Resultado', valor: SEM_VALOR, title },
      { chave: 'margem', rotulo: 'Margem', valor: SEM_VALOR, title },
    ];
  }
  return [
    { chave: 'resultado', rotulo: 'Resultado', valor: fmtR$Kpi(p.resultado), variante: corDoResultado(p.resultado) },
    { chave: 'margem', rotulo: 'Margem', valor: fmtPctOuIndef(p.margemLiquidaPct) },
  ];
}

/**
 * A faixa pronta. O `urbi-hospedeiro` lhe dá altura natural e o respiro de 16px,
 * o mesmo das páginas: os cartões começam na linha do conteúdo e do rótulo da
 * primeira aba. O vão entre os cartões é igual ao respiro até a barra.
 */
export function renderFaixa(kpis: readonly KpiFileira[]): TemplateResult {
  return html`<urbi-hospedeiro class="faixa-indicadores">${fileiraKpis(kpis, VAO_DA_FAIXA)}</urbi-hospedeiro>`;
}

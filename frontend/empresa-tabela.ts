// A tabela do fluxo consolidado da Empresa e o CSV dela: as MESMAS linhas, os mesmos valores, em 2 casas.
// Módulo puro.

import { celulaTextoCsv } from './csv-escape.js';
import type { EmpresaConsolidada, SeriesConsolidadas, VisaoConsolidada } from './empresa-consolidado.js';
import { fmtR$ } from './viab-format.js';

export type Visao = 'mensal' | 'anual';

export interface LinhaConsolidada {
  chave: string;
  nome: string;
  /** Linha de um estudo dentro da linha `pai`. */
  pai: string | null;
  /** `custo` sai entre parênteses na tela e negativo no CSV. */
  tipo: 'receita' | 'custo' | 'fluxo' | 'acumulado';
  valores: number[];
  /** `null` no acumulado: somar saldos não significa nada. */
  total: number | null;
}

const somar = (xs: readonly number[]): number => Math.round(xs.reduce((s, v) => s + v, 0) * 100) / 100;

/** Algum estudo tem fluxo diferente depois do funding: só então as linhas de depois aparecem. */
export function temFunding(r: EmpresaConsolidada): boolean {
  return r.mensal.porEstudo.some((e) => e.series.fluxoLivre.some((v, i) => v !== e.series.fluxoAposFunding[i]));
}

/** As linhas da visão, cada total seguido dos estudos que o formam. */
export function linhasDaEmpresa(r: EmpresaConsolidada, visao: Visao): LinhaConsolidada[] {
  const v: VisaoConsolidada = r[visao];
  const linha = (chave: keyof SeriesConsolidadas, nome: string, tipo: LinhaConsolidada['tipo']): LinhaConsolidada[] => {
    const uma = (s: SeriesConsolidadas, extra: Pick<LinhaConsolidada, 'chave' | 'nome' | 'pai'>): LinhaConsolidada =>
      ({ ...extra, tipo, valores: s[chave], total: tipo === 'acumulado' ? null : somar(s[chave]) });
    return [
      uma(v.total, { chave, nome, pai: null }),
      ...v.porEstudo.map((e) => uma(e.series, { chave: `${chave}:${e.id}`, nome: e.nome, pai: chave })),
    ];
  };
  return [
    ...linha('receita', 'Receita', 'receita'),
    ...linha('custo', 'Custo', 'custo'),
    ...linha('fluxoLivre', 'Fluxo de caixa antes do funding', 'fluxo'),
    ...linha('acumulado', 'Acumulado antes do funding', 'acumulado'),
    ...(temFunding(r) ? [
      ...linha('fluxoAposFunding', 'Fluxo de caixa depois do funding', 'fluxo'),
      ...linha('acumuladoAposFunding', 'Acumulado depois do funding', 'acumulado'),
    ] : []),
  ];
}

/** Em 2 casas; sem movimento, vazio. Negativo entre parênteses na tela e com sinal de menos no CSV, que a planilha lê. */
export function celulaConsolidada(v: number | null, tipo: LinhaConsolidada['tipo'], comParenteses: boolean): string {
  if (v === null || Math.abs(v) < 0.005) return '';
  const negativo = tipo === 'custo' ? v > 0 : v < 0;
  const abs = fmtR$(Math.abs(v), false);
  if (!negativo) return abs;
  return comParenteses ? `(${abs})` : `-${abs}`;
}

/** O que o arquivo diz além da tabela, porque ele não leva os avisos da página. */
export interface NotasDoCsv { empresa: string; semAcesso: number; saldoEmAberto: number }

export function csvEmpresa(r: EmpresaConsolidada, visao: Visao, notas: NotasDoCsv): string {
  const nomes = (l: readonly { nome: string | null }[]) => celulaTextoCsv(l.map((e) => e.nome).join(', '));
  const t = r.totais;
  const reais = (v: number) => fmtR$(v, false);
  const foraAprovados = r.foraDaSoma.filter((e) => e.motivo !== 'nao_aprovado' && e.motivo !== 'sem_acesso');
  const linhas = linhasDaEmpresa(r, visao).map((l) => [
    celulaTextoCsv(l.nome, l.pai ? '  ' : ''),
    celulaConsolidada(l.total, l.tipo, false),
    ...l.valores.map((v) => celulaConsolidada(v, l.tipo, false)),
  ].join(';'));
  return [
    `Empresa;${celulaTextoCsv(notas.empresa)}`,
    `Estudos no fluxo;${nomes(r.estudosNoFluxo)}`,
    ...(r.foraDoFluxoMensal.length ? [`Preliminares, só nos totais;${nomes(r.foraDoFluxoMensal)}`] : []),
    ...(foraAprovados.length ? [`Aprovados fora da soma;${nomes(foraAprovados)}`] : []),
    ...(notas.semAcesso ? [`Estudos sem acesso, fora da soma;${notas.semAcesso}`] : []),
    '',
    ['Linha', 'Total', ...r[visao].rotulos].join(';'),
    ...linhas,
    '',
    `VGV;${reais(t.vgv)}`,
    `Custo;${reais(t.custo)}`,
    `Resultado antes do funding;${reais(t.resultado)}`,
    `Exposição máxima antes do funding;${reais(Math.abs(t.exposicaoMaxima.valor))};${t.exposicaoMaxima.data ?? ''}`,
    ...(temFunding(r) ? [`Exposição máxima depois do funding;${reais(Math.abs(t.exposicaoMaximaAposFunding.valor))};${t.exposicaoMaximaAposFunding.data ?? ''}`] : []),
    ...(notas.saldoEmAberto > 0 ? [`Saldo devedor em aberto;${reais(notas.saldoEmAberto)}`] : []),
  ].join('\n');
}

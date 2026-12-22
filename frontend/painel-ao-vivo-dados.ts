// ─────────────────────────────────────────────────────────────────────────
// Dados do painel "Resultado ao vivo" (Rodada 18, fase 5): as funções puras
// que `painel-ao-vivo.ts` usa — o estado recolhido lembrado no navegador, o
// resumo das pendências e os textos dos indicadores. Ficam fora do componente
// para rodarem nos testes de Node, que não registram elemento Lit.
//
// O painel é CARTÃO DE KPI: R$ sai sem casas (`fmtR$Kpi`, a 1ª exceção de
// exibição do `CLAUDE.md`) e % com uma casa. O inventário de
// `frontend/kpi-casas-decimais.test.ts` conta as chamadas deste arquivo.
// Indicador que não existe (leitura que falhou, base ausente) sai "—", nunca
// zero.
// ─────────────────────────────────────────────────────────────────────────

import { fmtR$Kpi, fmtPct, fmtPctOuIndef } from './viab-format.js';
import { mesRelativoCompleto } from './fluxo-shared.js';
import type { EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import type { IndicadoresAoVivo } from './indicadores-ao-vivo.js';
import { ETAPAS, type EtapaId, type Pendencia, type SituacaoEtapa } from './etapas-estado.js';

// ── Estado recolhido, lembrado no navegador ────────────────────────────────

/** A chave em `localStorage`. Vale para as quatro páginas ao mesmo tempo. */
export const CHAVE_PAINEL_RECOLHIDO = 'viab:painel-ao-vivo';

/** O mínimo de `Storage` que se usa; injetável para teste. */
export type ArmazenamentoPainel = Pick<Storage, 'getItem' | 'setItem'>;

function armazenamentoPadrao(): ArmazenamentoPainel | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    // Navegador que bloqueia o armazenamento lança ao ler a propriedade.
    return null;
  }
}

/**
 * O painel estava recolhido da última vez? Sem registro, ou com o
 * armazenamento indisponível, o painel abre.
 */
export function lerPainelRecolhido(armazenamento: ArmazenamentoPainel | null = armazenamentoPadrao()): boolean {
  if (!armazenamento) return false;
  try {
    return armazenamento.getItem(CHAVE_PAINEL_RECOLHIDO) === 'recolhido';
  } catch {
    return false;
  }
}

/** Lembra o estado. Falha do armazenamento (cota, bloqueio) não quebra a tela. */
export function gravarPainelRecolhido(
  recolhido: boolean,
  armazenamento: ArmazenamentoPainel | null = armazenamentoPadrao(),
): void {
  if (!armazenamento) return;
  try {
    armazenamento.setItem(CHAVE_PAINEL_RECOLHIDO, recolhido ? 'recolhido' : 'aberto');
  } catch {
    /* só deixa de lembrar */
  }
}

// ── Textos do painel (funções puras) ───────────────────────────────────────

/** Quantas pendências o banner nomeia; as demais viram "e mais N". */
export const PENDENCIAS_NOMEADAS = 3;

/**
 * O resumo das pendências do estudo para o banner, ou `null` sem pendência.
 * Ex.: "2 pendências: Taxa de desconto sem valor; 12 unidades sem alocar."
 */
export function resumoPendencias(pendencias: readonly { mensagem: string }[] | null | undefined): string | null {
  const lista = (pendencias ?? []).filter((p) => p && p.mensagem);
  if (lista.length === 0) return null;
  const cabeca = lista.length === 1 ? '1 pendência' : `${lista.length} pendências`;
  const nomeadas = lista.slice(0, PENDENCIAS_NOMEADAS).map((p) => p.mensagem.replace(/[.\s]+$/, ''));
  const resto = lista.length - nomeadas.length;
  return `${cabeca}: ${nomeadas.join('; ')}${resto > 0 ? `; e mais ${resto}` : ''}.`;
}

/** Um valor do painel já formatado; "—" quando o indicador não existe. */
export interface ValoresPainel {
  resultado: string;
  margem: string;
  vgv: string;
  tir: string;
  vpl: string;
  payback: string;
  /** Magnitude, sem sinal, como no Resumo, em Cenários e no Fluxo de Caixa. */
  exposicao: string;
  /** Variante do cartão do Resultado: verde se positivo, vermelho se negativo. */
  varianteResultado: '' | 'sucesso' | 'erro';
}

const SEM_VALOR = '—';

/**
 * Os textos dos indicadores. `dataInicio` ("mmm/AAAA", dos parâmetros do
 * estudo) dá o nome do mês do payback; sem ela, o payback sai "M+N", a grafia do
 * rótulo de Payback do gráfico acumulado do Resumo (`graficoFluxoAcumulado`).
 * O eixo da curva do painel, sem data, usa outra (`rotuloMesRelativo`: "MN").
 */
export function valoresPainel(ind: IndicadoresAoVivo, dataInicio: string | null | undefined): ValoresPainel {
  const r = ind.resultado;
  let payback = SEM_VALOR;
  if (ind.paybackMes !== null) {
    payback = mesRelativoCompleto(dataInicio, ind.paybackMes) ?? `M+${ind.paybackMes}`;
  }
  return {
    resultado: r === null ? SEM_VALOR : fmtR$Kpi(r),
    margem: fmtPctOuIndef(ind.margemPct),
    vgv: ind.vgv === null ? SEM_VALOR : fmtR$Kpi(ind.vgv),
    tir: ind.tir === null ? SEM_VALOR : `${fmtPct(ind.tir)} a.a.`,
    vpl: ind.vpl === null ? SEM_VALOR : fmtR$Kpi(ind.vpl),
    payback,
    exposicao: ind.exposicaoMaxima === null ? SEM_VALOR : fmtR$Kpi(Math.abs(ind.exposicaoMaxima)),
    varianteResultado: r === null ? '' : r >= 0 ? 'sucesso' : 'erro',
  };
}

/** A data de início do projeto, como os parâmetros do estudo a guardam. */
export function dataInicioDoEstado(estado: EstadoEstudoAvancado | null): string | null {
  const p = estado?.dados?.parametros;
  if (!p || p.erro) return null;
  return p.data_inicio_projeto ?? null;
}

// ── Onde o painel aparece e o que ele resume ───────────────────────────────

/**
 * As páginas que têm o painel (D2): Empreendimento, Custos (id interno
 * `obra`), Viabilidade e Funding. Resumo, Resultados, Cenários e Análise de
 * mercado não têm (D3).
 */
export const PAGINAS_COM_PAINEL: readonly string[] = ['empreendimento', 'obra', 'viabilidade', 'funding'];

/**
 * As pendências do estudo inteiro, na ordem da barra de etapas, a partir da
 * situação que a barra já calculou (`situacoesDasEtapas`). Sem situação ainda,
 * nenhuma.
 */
export function pendenciasDoEstudo(situacoes: Partial<Record<EtapaId, SituacaoEtapa>> | null | undefined): Pendencia[] {
  if (!situacoes) return [];
  return ETAPAS.flatMap((e) => situacoes[e.id]?.pendencias ?? []);
}

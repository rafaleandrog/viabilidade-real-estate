// Regiões monitoradas (Painel): os números da fileira de KPIs e a situação da
// coleta de cada região, derivados do que `GET /mercado/regioes` já devolve.
// A lista traz só a ÚLTIMA coleta de cada região; a série fica nas coletas de
// cada uma, por isso não há contagem por período nem curva aqui.

export interface ResumoRegioes {
  total: number;
  naColetaDiaria: number;
  /** ISO da coleta mais recente entre as regiões, ou `null` se nenhuma coletou. */
  ultimaColeta: string | null;
  /** Soma dos itens da última coleta de cada região. */
  itensUltimasColetas: number;
}

const instante = (iso: unknown): number => Date.parse(String(iso ?? ''));

/** Mesmo critério da coleta diária (`filtros: { ativa: true }`): sem valor, não entra. */
export const regiaoAtiva = (r: { ativa?: unknown }): boolean => !!r.ativa;

export function resumoRegioes(regioes: any[]): ResumoRegioes {
  let ultimaColeta: string | null = null;
  let itens = 0;
  for (const r of regioes) {
    const t = instante(r.ultima_coleta_em);
    if (!Number.isNaN(t) && (ultimaColeta === null || t > instante(ultimaColeta))) {
      ultimaColeta = r.ultima_coleta_em;
    }
    itens += Number(r.ultima_coleta_itens) || 0;
  }
  return {
    total: regioes.length,
    naColetaDiaria: regioes.filter(regiaoAtiva).length,
    ultimaColeta,
    itensUltimasColetas: itens,
  };
}

/**
 * Data e hora da coleta, no fuso do navegador; `—` sem data legível. A forma
 * `curta` (sem o ano) é a do KPI, onde a data inteira quebra no meio.
 */
export function dataColeta(iso: unknown, curta = false): string {
  const t = instante(iso);
  if (Number.isNaN(t)) return '—';
  return new Date(t).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: curta ? undefined : 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export type CorColeta = 'sucesso' | 'alerta' | 'erro' | 'padrao';

export function situacaoColeta(status: unknown): { rotulo: string; cor: CorColeta } {
  const s = String(status || '');
  if (s === 'ok') return { rotulo: 'ok', cor: 'sucesso' };
  if (s === 'sem_fonte_externa') return { rotulo: 'sem fonte externa', cor: 'alerta' };
  if (s === 'sem_ia') return { rotulo: 'IA indisponível', cor: 'alerta' };
  if (s === 'erro') return { rotulo: 'erro', cor: 'erro' };
  return { rotulo: s || 'ainda não coletada', cor: 'padrao' };
}

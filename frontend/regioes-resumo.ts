// Regiões monitoradas (Painel): os números da fileira de KPIs e a situação da
// coleta de cada região (de `GET /mercado/regioes`, que traz só a ÚLTIMA coleta)
// e a contagem e a curva dos últimos 30 dias (de `GET /mercado/coletas-recentes`).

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

export interface SerieRegiao {
  regiao_id: number;
  coletas: number;
  serie: { data: string; itens: number }[];
}

/** Total dos 30 dias nas regiões listadas; `null` quando a leitura não veio. */
export function coletasRecentes(regioes: any[], series: SerieRegiao[] | null): number | null {
  if (!series) return null;
  const listadas = new Set(regioes.map((r) => Number(r.id)));
  return series.reduce((s, x) => s + (listadas.has(Number(x.regiao_id)) ? x.coletas : 0), 0);
}

/**
 * Curva de itens por dia de uma região, ou `null` com menos de dois dias de
 * registro (um ponto não é evolução). Dia sem registro não vira zero.
 */
export function curvaColetas(regiaoId: unknown, series: SerieRegiao[] | null):
  { categorias: string[]; series: { rotulo: string; valores: number[] }[] } | null {
  const pontos = series?.find((x) => Number(x.regiao_id) === Number(regiaoId))?.serie ?? [];
  if (pontos.length < 2) return null;
  return {
    categorias: pontos.map((p) => `${p.data.slice(8, 10)}/${p.data.slice(5, 7)}`),
    series: [{ rotulo: 'Itens', valores: pontos.map((p) => p.itens) }],
  };
}

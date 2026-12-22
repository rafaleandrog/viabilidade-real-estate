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

/** A janela que o servidor mediu, em `AAAA-MM-DD` (as duas pontas entram). */
export interface JanelaColetas { desde: string; ate: string }

/** Todos os dias da janela, em ordem; vazio com ponta ilegível. */
function diasDaJanela({ desde, ate }: JanelaColetas): string[] {
  const fim = Date.parse(`${ate}T00:00:00Z`);
  const dias: string[] = [];
  for (let t = Date.parse(`${desde}T00:00:00Z`); t <= fim; t += 86_400_000) {
    dias.push(new Date(t).toISOString().slice(0, 10));
  }
  return dias;
}

/**
 * Curva de itens por dia de uma região, ou `null` com menos de dois dias de
 * registro (um ponto não é evolução). O eixo é a janela inteira, um dia por
 * posição, para a distância entre dois registros aparecer. Dia sem registro é
 * `null` — uma lacuna no primitivo —, nunca zero.
 */
export function curvaColetas(regiaoId: unknown, series: SerieRegiao[] | null, janela: JanelaColetas | null):
  { categorias: string[]; series: { rotulo: string; valores: (number | null)[] }[] } | null {
  const pontos = series?.find((x) => Number(x.regiao_id) === Number(regiaoId))?.serie ?? [];
  if (pontos.length < 2 || !janela) return null;
  const porDia = new Map(pontos.map((p) => [p.data, p.itens]));
  const dias = diasDaJanela(janela);
  if (!dias.length) return null;
  return {
    categorias: dias.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
    series: [{ rotulo: 'Itens', valores: dias.map((d) => porDia.get(d) ?? null) }],
  };
}

import { Router, type Request, type Response } from 'express';

// Leitura agregada das coletas de mercado para a aba Regiões monitoradas: uma
// varredura só de `mercado_coletas`, na janela, para todas as regiões. "Coleta"
// é o item gravado (a linha que "Ver coletas" lista): a rodada que não acha nada
// não deixa linha, então o dia sem item não entra na série.

export const JANELA_DIAS = 30;

export interface SerieRegiao {
  regiao_id: number;
  coletas: number;
  /** Itens por dia, em ordem crescente; só os dias com registro. */
  serie: { data: string; itens: number }[];
}

/** Primeiro dia da janela que termina em `hoje` (`AAAA-MM-DD`, UTC, como a rotina grava). */
export function inicioJanela(hoje: string, dias = JANELA_DIAS): string {
  const d = new Date(`${hoje}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (dias - 1));
  return d.toISOString().slice(0, 10);
}

export function agregarColetas(linhas: any[], desde: string, ate: string): SerieRegiao[] {
  const porRegiao = new Map<number, Map<string, number>>();
  for (const l of linhas) {
    const data = String(l?.data_coleta ?? '');
    const rid = Number(l?.regiao_id);
    if (!rid || data < desde || data > ate) continue;
    const dias = porRegiao.get(rid) ?? new Map<string, number>();
    dias.set(data, (dias.get(data) ?? 0) + 1);
    porRegiao.set(rid, dias);
  }
  return [...porRegiao].map(([regiao_id, dias]) => {
    const serie = [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([data, itens]) => ({ data, itens }));
    return { regiao_id, coletas: serie.reduce((s, p) => s + p.itens, 0), serie };
  });
}

export const rotasMercadoSeries: ReturnType<typeof Router> = Router();

// GET /mercado/coletas-recentes — leitura liberada, como a listagem de regiões.
rotasMercadoSeries.get('/mercado/coletas-recentes', async (req: Request, res: Response) => {
  try {
    const ate = new Date().toISOString().slice(0, 10);
    const desde = inicioJanela(ate);
    const linhas = await req.dados!.varrerTudo('mercado_coletas', { filtros: { 'data_coleta[gte]': desde } });
    res.json({ desde, ate, regioes: agregarColetas(linhas, desde, ate) });
  } catch (e: any) {
    console.error('Erro em GET mercado/coletas-recentes:', e);
    res.status(500).json({ erro: true, codigo: 'ERRO_INTERNO', mensagem: e.message });
  }
});

// Permuta física por Grupo, para a aba Viabilidade → Receitas do Avançado.
//
// A permuta física é declarada em Custos (Terreno › Preço › Permuta física:
// tipologia + quantidade) e as unidades permutadas saem de DENTRO das
// alocações de Receitas. O motor (`calcularFluxo`) já as tira do que é vendido;
// a aba Receitas, porém, só mostrava o alocado e o VGV cheio, sem dizer quanto
// sobra para vender. Este módulo devolve, por Grupo, quantas unidades vão para
// a permuta e quanto sobra à venda — com a MESMA reserva do motor
// (`reservarPermutasFisicas`), sobre as linhas no mesmo formato que o servidor
// monta (`montarLinhasReceita`: linha = Grupo, item = alocação). Puro: sem lit
// e sem DOM.

import { chaveTipologiaLinha, reservarPermutasFisicas } from './fluxo-caixa-motor.js';
import { vgvTipologia } from './fluxo-shared.js';

export interface PermutaDoGrupo {
  /** Unidades alocadas no Grupo (inclui as permutadas). */
  unidades: number;
  /** Unidades do Grupo que vão para a permuta física. */
  permutadas: number;
  /** Unidades que sobram para vender: alocadas − permutadas. */
  aVenda: number;
  /** VGV das alocações do Grupo (todas as unidades). */
  vgv: number;
  /** VGV das unidades permutadas. */
  vgvPermuta: number;
  /** VGV das unidades à venda: vgv − vgvPermuta. */
  vgvAVenda: number;
  /** Unidades permutadas por alocação (id da alocação → quantidade). */
  porAlocacao: Map<number, number>;
}

const num = (v: unknown): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/**
 * Ordem do SERVIDOR (`porOrdem` sobre a varredura em `id asc`): `ordem`
 * crescente, desempate pelo `id`. A tela acrescenta a alocação recém-criada no
 * fim da lista local; ordenar aqui garante que a reserva da permuta física
 * percorra Grupos e alocações na mesma ordem que o motor, mesmo com `ordem`
 * repetida em dado antigo.
 */
function ordemDoServidor<T extends { ordem?: unknown; id?: unknown }>(linhas: T[]): T[] {
  return [...(linhas ?? [])].sort((a, b) =>
    ((Number(a.ordem) || 0) - (Number(b.ordem) || 0)) || ((Number(a.id) || 0) - (Number(b.id) || 0)));
}

/** As linhas de receita no formato do motor, a partir dos Grupos da tela e do catálogo. */
export function linhasReceitaDosGrupos(fases: any[], tipologias: any[]): any[] {
  const catalogo = new Map<number, any>((tipologias ?? []).map((t) => [Number(t.id), t]));
  return ordemDoServidor(fases ?? []).map((f) => ({
    id: f.id,
    fase_label: f.nome || '',
    tipologias: ordemDoServidor(f.alocacoes ?? []).map((a: any) => {
      const t = catalogo.get(Number(a.tipologia_id));
      return {
        id: a.id,
        tipologia_id: a.tipologia_id,
        area_privativa_m2: t?.area_privativa_m2 ?? 0,
        area_privativa_aberta_m2: t?.area_privativa_aberta_m2 ?? 0,
        quantidade: a.unidades,
        preco_m2: a.preco_m2,
      };
    }),
  }));
}

/** A permuta física de cada Grupo (chave: id do Grupo). */
export function permutaPorGrupo(fases: any[], tipologias: any[], custos: any[]): Map<number, PermutaDoGrupo> {
  const linhas = linhasReceitaDosGrupos(fases, tipologias);
  const reserva = reservarPermutasFisicas(linhas, custos ?? []);
  const out = new Map<number, PermutaDoGrupo>();
  linhas.forEach((l, li) => {
    let unidades = 0; let permutadas = 0; let vgv = 0; let vgvPermuta = 0;
    const porAlocacao = new Map<number, number>();
    l.tipologias.forEach((t: any, ti: number) => {
      const q = num(t.quantidade);
      const p = reserva.usaFonteNova ? (reserva.porTipologia.get(chaveTipologiaLinha(l, li, t, ti)) ?? 0) : 0;
      unidades += q;
      permutadas += p;
      vgv += vgvTipologia(t);
      vgvPermuta += vgvTipologia({ ...t, quantidade: p });
      if (p > 0) porAlocacao.set(Number(t.id), p);
    });
    out.set(Number(l.id), {
      unidades, permutadas, aVenda: unidades - permutadas,
      vgv, vgvPermuta, vgvAVenda: vgv - vgvPermuta, porAlocacao,
    });
  });
  return out;
}

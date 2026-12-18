// Carimbo de uso do terreno: quais imóveis do módulo imobiliário já têm estudo.
//
// O dado vem de `GET /imoveis/uso`, derivado de `estudo_imoveis` — nada é gravado no módulo.
// A chave é tipo + id: glebas e lotes são tabelas distintas e os ids se repetem entre elas.

export interface EstudoDoUso { id: number; nome: string; status: string }
export interface UsoImovel {
  tipo_imovel: 'gleba' | 'lote';
  imovel_nucleo_id: number;
  em_estudo: number;
  aprovados: number;
  /** Só os estudos que o usuário pode abrir. */
  estudos: EstudoDoUso[];
}
export type SituacaoUso = 'livre' | 'em_estudo' | 'aprovado';

export function chaveUso(tipo: string, id: unknown): string {
  return `${tipo}:${Number(id)}`;
}

export function indexarUso(dados: unknown): Map<string, UsoImovel> {
  const mapa = new Map<string, UsoImovel>();
  if (!Array.isArray(dados)) return mapa;
  for (const d of dados as any[]) {
    if (d?.tipo_imovel !== 'gleba' && d?.tipo_imovel !== 'lote') continue;
    if (!Number.isInteger(Number(d.imovel_nucleo_id))) continue;
    mapa.set(chaveUso(d.tipo_imovel, d.imovel_nucleo_id), {
      tipo_imovel: d.tipo_imovel,
      imovel_nucleo_id: Number(d.imovel_nucleo_id),
      em_estudo: Number(d.em_estudo) || 0,
      aprovados: Number(d.aprovados) || 0,
      estudos: Array.isArray(d.estudos) ? d.estudos : [],
    });
  }
  return mapa;
}

/** Aprovado prevalece: havendo estudo aprovado, o terreno está "Aprovado" mesmo com outros em andamento. */
export function situacaoUso(uso: UsoImovel | undefined | null): SituacaoUso {
  if (!uso) return 'livre';
  if (uso.aprovados > 0) return 'aprovado';
  if (uso.em_estudo > 0) return 'em_estudo';
  return 'livre';
}

export const ROTULO_SITUACAO: Record<SituacaoUso, string> = {
  livre: 'Livre',
  em_estudo: 'Em estudo',
  aprovado: 'Aprovado',
};

const ROTULO_STATUS_ESTUDO: Record<string, string> = {
  rascunho: 'Rascunho', em_analise: 'Em análise', aprovado: 'Aprovado',
};

/** Texto do carimbo: "Aprovado (1) · Em estudo (2)". */
export function resumoUso(uso: UsoImovel | undefined | null): string {
  if (!uso) return ROTULO_SITUACAO.livre;
  const partes: string[] = [];
  if (uso.aprovados > 0) partes.push(`Aprovado (${uso.aprovados})`);
  if (uso.em_estudo > 0) partes.push(`Em estudo (${uso.em_estudo})`);
  return partes.length ? partes.join(' · ') : ROTULO_SITUACAO.livre;
}

/** Estudos que o usuário pode abrir, aprovados primeiro, com o status por extenso. */
export function estudosDoUso(uso: UsoImovel | undefined | null): Array<EstudoDoUso & { rotuloStatus: string }> {
  if (!uso) return [];
  return [...uso.estudos]
    .sort((a, b) => Number(b.status === 'aprovado') - Number(a.status === 'aprovado') || a.nome.localeCompare(b.nome))
    .map((e) => ({ ...e, rotuloStatus: ROTULO_STATUS_ESTUDO[e.status] ?? e.status }));
}

/** Estudos do uso que o usuário não pode abrir (entram só na contagem). */
export function estudosSemAcesso(uso: UsoImovel | undefined | null): number {
  if (!uso) return 0;
  return Math.max(0, uso.em_estudo + uso.aprovados - uso.estudos.length);
}

/** Uso por OUTROS estudos: tira o estudo aberto da contagem. `null` quando não sobra nenhum. */
export function usoPorOutrosEstudos(uso: UsoImovel | undefined | null, estudoAtual: { id: number; status: string }): UsoImovel | null {
  if (!uso) return null;
  const proprio = uso.estudos.find((e) => e.id === Number(estudoAtual.id));
  // O estudo aberto sempre aparece em `estudos` (quem o abre tem acesso); se não aparecer, o
  // status dele não é dos que contam, e não há o que descontar.
  const aprovados = uso.aprovados - (proprio?.status === 'aprovado' ? 1 : 0);
  const emEstudo = uso.em_estudo - (proprio && proprio.status !== 'aprovado' ? 1 : 0);
  if (aprovados + emEstudo <= 0) return null;
  return { ...uso, aprovados, em_estudo: emEstudo, estudos: uso.estudos.filter((e) => e !== proprio) };
}

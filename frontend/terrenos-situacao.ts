import { html, nothing, type TemplateResult } from 'lit';
import { listarSituacoesTerrenos } from './viabilidade-api.js';
import { STATUS_LABEL } from './viab-shared.js';

// A situação de cada terreno (`GET /imoveis/situacao`), para a aba Terrenos do Painel e para o seletor de
// terreno do estudo. A chave é sempre tipo + id: gleba e lote são cadastros distintos e os ids se repetem.
// Situação não lida é `null` e aparece como "—": nunca vira "Livre".

export type Situacao = 'livre' | 'em_estudo' | 'comprometido' | 'usado';
export interface EstudoQueCita { id: number; nome: string; status: string }
export interface SituacaoDoTerreno {
  situacao: Situacao;
  /** Marcada à mão por alguém: a regra automática não a muda. */
  manual: boolean;
  observacao: string;
  /** Quem marcou à mão. `null` na situação automática. */
  autor: { id: number | null; nome: string } | null;
  /** Os estudos que a pessoa pode abrir, aprovados primeiro. */
  estudos: EstudoQueCita[];
  /** Quantos outros citam o terreno sem que a pessoa possa abri-los. */
  semAcesso: number;
}
export type Situacoes = ReadonlyMap<string, SituacaoDoTerreno>;

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  livre: 'Livre', em_estudo: 'Em estudo', comprometido: 'Comprometido', usado: 'Usado',
};
const COR_SITUACAO: Record<Situacao, string> = {
  livre: 'sucesso', em_estudo: 'info', comprometido: 'alerta', usado: 'padrao',
};

const LIVRE: SituacaoDoTerreno = { situacao: 'livre', manual: false, observacao: '', autor: null, estudos: [], semAcesso: 0 };
const chave = (tipo: string, id: unknown): string => `${tipo}:${Number(id)}`;

/** Lança com qualquer resposta que não seja a lista: o terreno que faltasse seria lido como livre. */
export function indexarSituacoes(resposta: any): Situacoes {
  if (resposta?.erro || !Array.isArray(resposta?.dados)) throw new Error(resposta?.mensagem || 'resposta inesperada');
  return new Map(resposta.dados.map((t: any) => {
    const situacao: Situacao = t.situacao ?? 'livre';
    if (!Object.hasOwn(ROTULO_SITUACAO, situacao)) throw new Error('resposta inesperada');
    const estudos = [...(t.estudos ?? [])] as EstudoQueCita[];
    estudos.sort((a, b) => Number(b.status === 'aprovado') - Number(a.status === 'aprovado') || a.nome.localeCompare(b.nome));
    return [chave(t.tipo_imovel, t.imovel_nucleo_id), {
      situacao, manual: t.origem === 'manual', observacao: t.observacao ?? '',
      autor: t.origem === 'manual' ? { id: t.autor_id == null ? null : Number(t.autor_id), nome: String(t.autor_nome ?? '').trim() } : null,
      estudos, semAcesso: Number(t.estudos_sem_acesso) || 0,
    }];
  }));
}

export async function lerSituacoesDosTerrenos(): Promise<Situacoes> {
  return indexarSituacoes(await listarSituacoesTerrenos());
}

/** `null` só quando a situação não foi lida. Terreno ausente da lista lida é livre. */
export function situacaoDe(situacoes: Situacoes | null, tipo: string, id: unknown): SituacaoDoTerreno | null {
  return situacoes && (situacoes.get(chave(tipo, id)) ?? LIVRE);
}

/** Os estudos que citam o terreno, em texto, sem o estudo aberto. Vazio quando não há outro. */
export function textoDosOutros(s: SituacaoDoTerreno | null, estudoAberto: unknown): string {
  if (!s) return '';
  return [
    ...s.estudos.filter((e) => Number(e.id) !== Number(estudoAberto)).map((e) => `${e.nome} (${STATUS_LABEL[e.status] ?? e.status})`),
    ...(s.semAcesso ? [textoSemAcesso(s.semAcesso)] : []),
  ].join(', ');
}

export const textoSemAcesso = (n: number): string => `${n} ${n === 1 ? 'estudo' : 'estudos'} sem acesso para você`;

/**
 * De quem é a marcação que vai ser apagada; vazio só quando é comprovadamente de quem está na tela.
 * Sem saber quem é a pessoa ou quem marcou, o aviso aparece: calar diria que a marcação é dela.
 */
export function avisoDoAutor(s: SituacaoDoTerreno | null, pessoaId: unknown): string {
  if (!s?.autor) return '';
  const { id, nome } = s.autor;
  if (id !== null && pessoaId != null && id === Number(pessoaId)) return '';
  return nome ? `Quem marcou foi ${nome}.` : 'A marcação pode ser de outra pessoa.';
}

export function seloSituacao(s: SituacaoDoTerreno | null): TemplateResult {
  if (!s) return html`<span>—</span>`;
  return html`<urbi-badge cor=${COR_SITUACAO[s.situacao]}>${ROTULO_SITUACAO[s.situacao]}</urbi-badge>${
    s.manual ? html` <urbi-badge cor="padrao">Manual</urbi-badge>` : nothing}`;
}

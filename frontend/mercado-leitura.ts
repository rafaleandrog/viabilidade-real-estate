// Análise de mercado — leitura pura (Rodada 18, fase 12).
//
// O que a página mostra, montado só com o que está gravado: sem lit, sem rede.
// Ausente é ausente: nada daqui devolve zero no lugar de um valor que falta.

import { compararProjetoMercado } from './analise-mercado.js';
import { fmtPct, fmtR$ } from './viab-format.js';

/** Notas do Apelo vão de 1 a 5 (`apelo_comercial.score_geral`, escala 1). */
export const NOTA_MAXIMA_APELO = 5;

/** Abaixo disto o fator aparece em alerta (o mesmo corte de 70% da proposta, na escala de 5). */
export const NOTA_ALERTA_APELO = 3.5;

const ROTULO_TIPO_FONTE: Record<string, string> = {
  anuncios: 'Anúncios',
  populacao: 'População',
  mercado: 'Mercado',
  outro: 'Outro',
};

export const OPCOES_TIPO_FONTE = [
  { valor: 'anuncios', rotulo: 'Anúncios' },
  { valor: 'populacao', rotulo: 'População' },
  { valor: 'mercado', rotulo: 'Mercado' },
  { valor: 'outro', rotulo: 'Outro' },
];

export function rotuloTipoFonte(tipo: unknown): string {
  const t = String(tipo ?? '');
  return Object.prototype.hasOwnProperty.call(ROTULO_TIPO_FONTE, t) ? ROTULO_TIPO_FONTE[t] : (t || 'Fonte');
}

/** Número finito ou `null`; texto vazio e `null` não viram zero. */
export function numeroOuNulo(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' && v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export interface TrechoFrase { texto: string; negrito: boolean }

/**
 * Frase de leitura do topo. `null` quando não há nada gravado para dizer
 * (nem o preço do projeto, nem a nota do apelo).
 */
export function fraseDeLeitura(
  precoProjeto: number | null, precoMercado: number | null, notaApelo: number | null,
): TrechoFrase[] | null {
  const preco = numeroOuNulo(precoProjeto);
  const nota = numeroOuNulo(notaApelo);
  if (preco === null && nota === null) return null;
  const t: TrechoFrase[] = [];
  const cmp = compararProjetoMercado(preco, numeroOuNulo(precoMercado));
  if (preco !== null) {
    t.push({ texto: 'O projeto está a ', negrito: false });
    t.push({ texto: `${fmtR$(preco)}/m²`, negrito: true });
    if (cmp) {
      if (cmp.posicao === 'alinhado') {
        t.push({ texto: ', alinhado', negrito: true });
      } else {
        t.push({ texto: ', ', negrito: false });
        t.push({ texto: `${fmtPct(Math.abs(cmp.deltaPct))} ${cmp.posicao}`, negrito: true });
      }
      t.push({ texto: ' do preço médio de mercado da região', negrito: false });
    }
    if (nota !== null) {
      t.push({ texto: ', com apelo comercial de ', negrito: false });
      t.push({ texto: `${notaFmt(nota)} de ${NOTA_MAXIMA_APELO}`, negrito: true });
    }
    t.push({ texto: '.', negrito: false });
  } else if (nota !== null) {
    t.push({ texto: 'O apelo comercial do projeto é de ', negrito: false });
    t.push({ texto: `${notaFmt(nota!)} de ${NOTA_MAXIMA_APELO}`, negrito: true });
    t.push({ texto: '.', negrito: false });
  }
  return t;
}

export function notaFmt(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
}

export interface FatorApelo { nome: string; nota: number | null; alerta: boolean }

/** Os fatores do resultado do Apelo, com a nota que está gravada (ou `null`). */
export function fatoresDoApelo(apelo: any): FatorApelo[] {
  const fatores = Array.isArray(apelo?.resultado?.fatores) ? apelo.resultado.fatores : [];
  return fatores.map((f: any) => {
    const nota = numeroOuNulo(f?.nota_consolidada);
    return { nome: String(f?.nome ?? ''), nota, alerta: nota !== null && nota < NOTA_ALERTA_APELO };
  });
}

export interface LinhaFonte {
  id: number;
  fonte: string;
  tipo: string;
  arquivo: string;
}

/** Linhas da tabela "Fontes do apelo" a partir de `apelo_comercial_documentos`. */
export function linhasDeFontes(documentos: any[] | null | undefined): LinhaFonte[] {
  return (Array.isArray(documentos) ? documentos : []).filter((d) => d != null).map((d) => {
    const texto = String(d.texto_adicional ?? '').trim();
    const arquivo = String(d.nome_arquivo ?? '').trim();
    const tipo = rotuloTipoFonte(d.tipo_dado);
    const resumo = texto.length > 70 ? `${texto.slice(0, 70).trimEnd()}…` : texto;
    return {
      id: Number(d.id),
      fonte: resumo || arquivo || tipo,
      tipo,
      arquivo: d.documento || arquivo ? (arquivo || 'arquivo') : 'Só texto',
    };
  });
}

export interface LinhaColeta {
  item: string;
  url: string;
  tipo: string;
  precoM2: number | null;
  coleta: string;
}

/** `AAAA-MM-DD` (ou prefixo de data ISO) em `DD/MM/AAAA`; outro texto passa como veio. */
export function dataCurta(v: unknown): string {
  const s = String(v ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

/**
 * Linhas da tabela "Coletado sobre a região". O preço por m² só aparece se a
 * coleta o trouxer (`preco_m2`, na coluna ou no `bruto`): hoje a rotina não o
 * grava, e a coluna fica em "—" em vez de um número inventado.
 */
export function linhasDeColetas(coletas: any[] | null | undefined): LinhaColeta[] {
  return (Array.isArray(coletas) ? coletas : []).filter((c) => c != null).map((c) => ({
    item: String(c.titulo ?? '').trim() || '—',
    url: String(c.url ?? '').trim(),
    tipo: c.tipo === 'anuncio' ? 'Anúncio' : 'Notícia',
    precoM2: numeroOuNulo(c.preco_m2) ?? numeroOuNulo(c.bruto?.preco_m2),
    coleta: dataCurta(c.data_coleta),
  }));
}

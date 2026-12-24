// Análise de mercado — leitura pura (Rodada 18, fase 12).
//
// O que a página mostra, montado só com o que está gravado: sem lit, sem rede.
// Ausente é ausente: nada daqui devolve zero no lugar de um valor que falta.

import { compararProjetoMercado } from './analise-mercado.js';
import { fmtPct, fmtR$ } from './viab-format.js';
import { dataColeta } from './regioes-resumo.js';
import { itemDoApelo, type ItemDataRoom } from './data-room.js';

/**
 * A nota do Apelo é GRAVADA de 1 a 5, com uma casa (é a escala que a IA usa), e EXIBIDA de
 * 0 a 100, em inteiro: 1 vira 0, 3 vira 50 e 5 vira 100. Esta é a única conversão do app; nada
 * é gravado convertido. Quem recebe a nota gravada passa por aqui antes de mostrar.
 * Ausente, não numérica ou fora de 1 a 5 é `null` ("—"): não vira 0 nem 100.
 * A conta sai em décimos (4,2 → 42) para o meio ponto não depender do binário de `(n - 1) * 25`.
 */
export function notaApeloExibida(gravada: unknown): number | null {
  const n = numeroOuNulo(gravada);
  if (n === null || n < 1 || n > 5) return null;
  return Math.round(Math.round(n * 10) * 2.5 - 25);
}

/** Topo da escala exibida. */
export const NOTA_MAXIMA_APELO = 100;

/** Os cortes de cor, na escala exibida: são os 2,5 e 3,5 da nota gravada, pela mesma conversão. */
export const NOTA_CRITICA_APELO = notaApeloExibida(2.5)!;
/** Abaixo disto o fator aparece em alerta. */
export const NOTA_ALERTA_APELO = notaApeloExibida(3.5)!;

/** A nota GRAVADA como a tela e o dossiê a mostram ("80 de 100"); ausente ou inválida é "—". */
export function notaApeloFmt(gravada: unknown): string {
  const n = notaApeloExibida(gravada);
  return n === null ? '—' : `${n} de ${NOTA_MAXIMA_APELO}`;
}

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
 * (nem o preço do projeto, nem a nota do apelo). `notaApelo` é a nota gravada (1 a 5).
 */
export function fraseDeLeitura(
  precoProjeto: number | null, precoMercado: number | null, notaApelo: number | null,
): TrechoFrase[] | null {
  const preco = numeroOuNulo(precoProjeto);
  const nota = notaApeloExibida(notaApelo);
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
      t.push({ texto: notaApeloFmt(notaApelo), negrito: true });
    }
    t.push({ texto: '.', negrito: false });
  } else if (nota !== null) {
    t.push({ texto: 'O apelo comercial do projeto é de ', negrito: false });
    t.push({ texto: notaApeloFmt(notaApelo), negrito: true });
    t.push({ texto: '.', negrito: false });
  }
  return t;
}

export interface FatorApelo { nome: string; nota: string; alerta: boolean }

/** Os fatores do resultado do Apelo, com a nota como ela é mostrada (0 a 100, ou "—"). */
export function fatoresDoApelo(apelo: any): FatorApelo[] {
  const fatores = Array.isArray(apelo?.resultado?.fatores) ? apelo.resultado.fatores : [];
  return fatores.map((f: any) => {
    const nota = notaApeloExibida(f?.nota_consolidada);
    return {
      nome: String(f?.nome ?? ''), nota: notaApeloFmt(f?.nota_consolidada),
      alerta: nota !== null && nota < NOTA_ALERTA_APELO,
    };
  });
}

export interface LinhaFonte {
  id: number;
  fonte: string;
  tipo: string;
  arquivo: string;
  /** A mesma fonte como item do Data room: é dele que saem os botões de abrir e baixar. */
  item: ItemDataRoom;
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
      item: itemDoApelo(d),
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
 * Linhas da tabela "Coletado sobre a região". O preço por m² só aparece se a coleta o
 * trouxe (`preco_m2`); sem ele a coluna fica em "—", nunca um número inventado.
 */
export function linhasDeColetas(coletas: any[] | null | undefined): LinhaColeta[] {
  return (Array.isArray(coletas) ? coletas : []).filter((c) => c != null).map((c) => ({
    item: String(c.titulo ?? '').trim() || '—',
    url: String(c.url ?? '').trim(),
    tipo: c.tipo === 'anuncio' ? 'Anúncio' : 'Notícia',
    precoM2: numeroOuNulo(c.preco_m2),
    coleta: dataCurta(c.data_coleta),
  }));
}

const plural = (n: number): string => `${n} ${n === 1 ? 'item coletado' : 'itens coletados'}`;

/**
 * O que dizer de uma coleta: quantos itens entraram ou por que nenhum entrou. O motivo é o
 * que o servidor gravou; sem ele, um texto que ao menos diz que não deu certo.
 */
export function resultadoDaColeta(status: unknown, itens: unknown, msg: unknown): { texto: string; ok: boolean } {
  const n = numeroOuNulo(itens) ?? 0;
  const motivo = String(msg ?? '').trim();
  if (status === 'ok') return { texto: n > 0 ? plural(n) : (motivo || plural(0)), ok: true };
  return { texto: motivo || 'A coleta não foi concluída', ok: false };
}

/** A última coleta da região: data e hora no fuso do navegador, e o resultado. */
export function ultimaColeta(regiao: any): { quando: string; resultado: string; ok: boolean } | null {
  if (Number.isNaN(Date.parse(String(regiao?.ultima_coleta_em ?? '')))) return null;
  const { texto, ok } = resultadoDaColeta(regiao.ultima_coleta_status, regiao.ultima_coleta_itens, regiao.ultima_coleta_msg);
  return {
    quando: dataColeta(regiao.ultima_coleta_em),
    resultado: texto,
    ok,
  };
}

export interface MedidorPreco {
  /** Preço médio do projeto (R$/m²), o marcador; `null` = sem medidor. */
  valor: number | null;
  min: number;
  max: number;
  faixas: { ate: number; cor: string }[];
  /** Menor e maior preço coletados; `null` com amostra insuficiente. */
  faixa: { menor: number; maior: number; itens: number } | null;
  /** O preço do projeto está fora da faixa (a agulha para no extremo). */
  fora: 'acima' | 'abaixo' | null;
}

/**
 * Medidor de preço: arco do menor ao maior preço por m² coletado na região nos últimos
 * 12 meses (`faixa_preco`, calculada no servidor) e agulha no preço do projeto. Uma cor
 * só, porque a página não diz se estar acima ou abaixo é bom ou ruim. Sem faixa, ou com
 * os itens todos no mesmo preço (o primitivo recusa `min >= max`), o arco é neutro, de
 * zero ao dobro do preço do projeto.
 */
export function medidorDePreco(precoProjeto: number | null, faixaPreco: any): MedidorPreco {
  // Em centavos, como o resto da página: o primitivo mostraria a média crua (12.959,996).
  const bruto = numeroOuNulo(precoProjeto);
  const valor = bruto === null ? null : Math.round(bruto * 100) / 100;
  const menor = numeroOuNulo(faixaPreco?.menor);
  const maior = numeroOuNulo(faixaPreco?.maior);
  const faixa = menor !== null && maior !== null
    ? { menor, maior, itens: numeroOuNulo(faixaPreco?.itens) ?? 0 } : null;
  const fora = faixa === null || valor === null ? null
    : valor > faixa.maior ? 'acima' : valor < faixa.menor ? 'abaixo' : null;
  return faixa !== null && faixa.maior > faixa.menor
    ? { valor, min: faixa.menor, max: faixa.maior, faixas: [{ ate: faixa.maior, cor: 'var(--cor-info)' }], faixa, fora }
    : { valor, min: 0, max: (valor ?? 0) * 2, faixas: [], faixa, fora };
}

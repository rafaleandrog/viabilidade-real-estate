// O terreno de um estudo, sem DOM: de onde ele vem, qual área o cálculo usa e o que o cadastro do
// terreno real (`lote_parametros`, ligado pelo id do imóvel) leva ao estudo. Nada aqui grava.
//
// O estudo guarda só o que o cálculo usa: a área e, na Incorporação, os dois coeficientes. Nome,
// endereço, cidade e parâmetros continuam no módulo e no cadastro, lidos pelo vínculo.

import { paraNumero, statusVinculo, type LoteNucleo } from './lote-parametros.js';
import { somarAreas, somaPendente } from './terreno-soma.js';

/** O terreno vem dos imóveis vinculados do módulo imobiliário? Quem decide é só a origem gravada. */
export function terrenoReal(estudo: any): boolean {
  return estudo?.origem_terreno === 'nucleo';
}

/**
 * A área do terreno que TODO o app usa, em m²; zero quando não há. É a única leitura das duas colunas:
 * a da outra origem pode ter sobra de antes da troca, e nunca entra na conta.
 */
export function areaDoTerreno(estudo: any): number {
  return Math.max(0, paraNumero(terrenoReal(estudo) ? estudo?.area_terreno_nucleo : estudo?.terreno_manual_area) ?? 0);
}

// ── Os imóveis vinculados ───────────────────────────────────────────────────

export interface ImovelDoTerreno {
  vinculoId: number;
  imovelId: number;
  tipo: 'gleba' | 'lote';
  rotulo: string;
  /** `falhou` = o módulo não respondeu ou recusou; `removido` = não existe mais lá. */
  situacao: 'lido' | 'falhou' | 'removido';
  /** `null` quando não foi lido; imóvel lido sem área cadastrada tem `0`. */
  area: number | null;
  /** Rua, número, quadra e conjunto do lote, como o módulo os tem. */
  endereco: string;
  /** O cadastro do app; `null` = não tem; `undefined` = não deu para ler. */
  cadastro: any;
  /** O lote mudou no módulo depois do cadastro: os parâmetros podem ser de outro lote. */
  aConferir: boolean;
}

const texto = (v: unknown): string => String(v ?? '').trim();

export function enderecoDoLote(l: LoteNucleo | null | undefined): string {
  const parte = (rotulo: string, v: unknown) => (texto(v) ? `${rotulo} ${texto(v)}` : '');
  return [texto(l?.rua), parte('nº', l?.numero_lote), parte('quadra', l?.quadra), parte('conjunto', l?.conjunto)]
    .filter(Boolean).join(', ');
}

/** Um vínculo com o que se leu dele: o imóvel do módulo (`null` = não veio) e o cadastro do app. */
export function imovelDoTerreno(vinculo: any, imovel: any, cadastro: any, sumiu = false): ImovelDoTerreno {
  const imovelId = Number(vinculo?.imovel_nucleo_id);
  const tipo = (imovel?.tipo ?? vinculo?.tipo_imovel) === 'gleba' ? 'gleba' : 'lote';
  const situacao = sumiu || imovel?.removido_em ? 'removido' : imovel?.id != null ? 'lido' : 'falhou';
  const lido = situacao === 'lido';
  return {
    vinculoId: Number(vinculo?.id), imovelId, tipo, situacao,
    rotulo: imovel?.id_legivel || `#${imovelId}`,
    area: lido ? paraNumero(imovel.area) ?? 0 : null,
    endereco: tipo === 'lote' ? enderecoDoLote(imovel) : '',
    cadastro,
    aConferir: lido && tipo === 'lote' && statusVinculo(cadastro, imovel) === 'identificacao',
  };
}

/** "Brasília/DF", "Brasília", "DF" ou vazio. */
export function cidadeUf(c: { cidade?: unknown; uf?: unknown } | null | undefined): string {
  return [texto(c?.cidade), texto(c?.uf)].filter(Boolean).join('/');
}

/** As cidades do terreno, sem repetir; `null` se o cadastro não pôde ser lido. */
export function cidadesDoTerreno(imoveis: readonly ImovelDoTerreno[]): string[] | null {
  if (imoveis.some((i) => i.cadastro === undefined)) return null;
  return [...new Set(imoveis.map((i) => cidadeUf(i.cadastro)).filter(Boolean))];
}

// ── Coeficientes ────────────────────────────────────────────────────────────

export interface CoeficientesDoTerreno {
  minimo: number | null;
  maximo: number | null;
  /** Por que um deles não vem do terreno; vazio quando os dois vêm (ou quando não há lote). */
  faltas: string[];
}

const centesimos = (v: number): number => Math.round(v * 100);

/**
 * Média dos coeficientes dos lotes, ponderada pela área. Basta um lote sem coeficiente, sem área, a
 * conferir ou não lido para o coeficiente não sair: média de parte do terreno seria número inventado.
 * Gleba não tem coeficiente, mesmo que o registro dela traga um.
 */
export function coeficientesDoTerreno(imoveis: readonly ImovelDoTerreno[]): CoeficientesDoTerreno {
  const lotes = imoveis.filter((i) => i.tipo === 'lote');
  if (lotes.length === 0) return { minimo: null, maximo: null, faltas: [] };
  if (lotes.some((l) => l.cadastro === undefined)) {
    return { minimo: null, maximo: null, faltas: ['não foi possível ler o cadastro dos terrenos'] };
  }
  const coef = (l: ImovelDoTerreno, campo: string): number | null => {
    const v = paraNumero(l.cadastro?.[campo]);
    return v !== null && v > 0 ? v : null;
  };
  const impedidos: string[] = [];
  const faltas: string[] = [];
  let semMinimo = false;
  let semMaximo = false;
  for (const l of lotes) {
    if (l.situacao === 'falhou') impedidos.push(`${l.rotulo} não pôde ser lido`);
    else if (l.situacao === 'removido') impedidos.push(`${l.rotulo} foi removido do módulo`);
    else if (l.aConferir) impedidos.push(`${l.rotulo} está a conferir`);
    else if (!l.area) impedidos.push(`${l.rotulo} está sem área`);
    const min = coef(l, 'coef_minimo') === null;
    const max = coef(l, 'coef_maximo') === null;
    semMinimo ||= min;
    semMaximo ||= max;
    if (min || max) faltas.push(`${l.rotulo} está sem coeficiente ${min && max ? 'mínimo e máximo' : min ? 'mínimo' : 'máximo'}`);
  }
  if (impedidos.length > 0) return { minimo: null, maximo: null, faltas: impedidos };
  const media = (campo: string): number => {
    const area = lotes.reduce((s, l) => s + l.area!, 0);
    return centesimos(lotes.reduce((s, l) => s + l.area! * coef(l, campo)!, 0) / area) / 100;
  };
  return { minimo: semMinimo ? null : media('coef_minimo'), maximo: semMaximo ? null : media('coef_maximo'), faltas };
}

/** "Lote A está sem área; Lote B está a conferir e mais 4". */
export function textoDasFaltas(faltas: readonly string[], ate = 3): string {
  const resto = faltas.length - ate;
  return `${faltas.slice(0, ate).join('; ')}${resto > 0 ? ` e mais ${resto}` : ''}`;
}

// ── Do terreno para o estudo ────────────────────────────────────────────────

/** `padrao` de `coef_aproveitamento_maximo` no schema: o valor com que todo estudo nasce, sem ninguém digitar. */
export const COEF_MAXIMO_INICIAL = 3;

export const CAMPOS_COEFICIENTE = [
  { campo: 'coef_aproveitamento_basico', chave: 'minimo', rotulo: 'Coeficiente mínimo' },
  { campo: 'coef_aproveitamento_maximo', chave: 'maximo', rotulo: 'Coeficiente máximo' },
] as const;

const igual = (a: number, b: number): boolean => centesimos(a) === centesimos(b);

/**
 * Os coeficientes que o vínculo pode preencher sozinho: o campo vazio, o que ainda está no valor com que
 * o estudo nasce, e o que é o valor do próprio terreno antes desta mudança (`anterior`). Valor que a
 * pessoa escreveu, gravado ou por salvar (`pendentes`), não é tocado: a diferença vira aviso.
 */
export function coeficientesAPreencher(
  estudo: any, novo: CoeficientesDoTerreno, anterior: CoeficientesDoTerreno, pendentes: Record<string, any> = {},
): Record<string, number> {
  const atual = (campo: string) => paraNumero(estudo?.[campo]) ?? 0;
  const intocado = atual('coef_aproveitamento_basico') <= 0 && igual(atual('coef_aproveitamento_maximo'), COEF_MAXIMO_INICIAL);
  const saida: Record<string, number> = {};
  for (const { campo, chave } of CAMPOS_COEFICIENTE) {
    const v = novo[chave];
    if (v === null || campo in pendentes || igual(v, atual(campo))) continue;
    const doTerreno = anterior[chave] !== null && igual(anterior[chave]!, atual(campo));
    if (atual(campo) <= 0 || doTerreno || (chave === 'maximo' && intocado)) saida[campo] = v;
  }
  return saida;
}

export interface DiferencaDoTerreno { campo: string; rotulo: string; noEstudo: number; noTerreno: number }

/** O que o terreno tem hoje e o estudo não: vazio com leitura incompleta, que não compara. */
export function diferencasDoTerreno(estudo: any, imoveis: readonly ImovelDoTerreno[]): DiferencaDoTerreno[] {
  const soma = somarAreas(imoveis.map((i) => i.area));
  if (soma.falhas > 0) return [];
  const numero = (campo: string) => paraNumero(estudo?.[campo]) ?? 0;
  const saida: DiferencaDoTerreno[] = [];
  const comparar = (campo: string, rotulo: string, noTerreno: number | null) => {
    if (noTerreno !== null && !igual(noTerreno, numero(campo))) saida.push({ campo, rotulo, noEstudo: numero(campo), noTerreno });
  };
  if (somaPendente(soma, estudo?.area_terreno_nucleo)) comparar('area_terreno_nucleo', 'Área do terreno', soma.total);
  if (estudo?.tipo_empreendimento === 'incorporacao') {
    const c = coeficientesDoTerreno(imoveis);
    for (const { campo, chave, rotulo } of CAMPOS_COEFICIENTE) comparar(campo, rotulo, c[chave]);
  }
  return saida;
}

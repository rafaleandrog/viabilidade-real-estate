// O que a página Informações mostra, sem DOM: os dados em leitura, a faixa de imagens e
// a lista de projetos e links. Cada dado que tem outra página como dona sai pela mesma
// função dela, para os dois lugares dizerem o mesmo. Sem base, "—": nunca zero nem "null".

import { agruparDataRoom, type ItemDataRoom } from './data-room.js';
import { marcosObra, mesRelativoCompleto, rotuloMesRelativo } from './fluxo-shared.js';
import { totaisTipologias } from './tipologias-totais.js';
import { fmtM2, fmtNum } from './viab-format.js';
import { TIPO_LABEL } from './viab-shared.js';

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

/** A UF já gravada que não está na lista continua escolhida (e visível), sem ser trocada. */
export function opcoesUf(atual: unknown): { valor: string; rotulo: string }[] {
  const valor = typeof atual === 'string' ? atual : '';
  const ufs = valor && !UFS.includes(valor) ? [valor, ...UFS] : UFS;
  return [{ valor: '', rotulo: '—' }, ...ufs.map((u) => ({ valor: u, rotulo: u }))];
}

export const SEM_DADO = '—';
export const NAO_LIDO = 'não foi possível ler';

/** Leitura que falhou é `null`; ainda não lida é `undefined`. */
export interface LeiturasInformacoes {
  tipologias?: any[] | null;
  cronograma?: any[] | null;
  parametros?: Record<string, any> | null;
  /** Os nomes dos imóveis vinculados, lidos no módulo imobiliário. */
  imoveis?: string[] | null;
}

export interface DadoLeitura { id: string; rotulo: string; valor: string }

const positivo = (v: unknown): number | null => {
  const n = Number(v);
  return v !== null && v !== '' && Number.isFinite(n) && n > 0 ? n : null;
};

/** A área que a proforma usa: a somada dos imóveis do Núcleo, ou a digitada. */
export function areaDoTerreno(estudo: any): number | null {
  return positivo(estudo?.origem_terreno === 'nucleo' ? estudo?.area_terreno_nucleo : estudo?.terreno_manual_area);
}

/**
 * A cidade do terreno, e o único lugar que sabe de onde ela vem: o terreno digitado a guarda no
 * estudo. O terreno do módulo imobiliário ainda não tem cadastro de cidade no app: `null` não mostra nada.
 */
export function cidadeDoTerreno(estudo: any): string | null {
  if (estudo?.origem_terreno === 'nucleo') return null;
  return String(estudo?.terreno_manual_cidade ?? '').trim() || SEM_DADO;
}

export function dadosEmLeitura(estudo: any, lido: LeiturasInformacoes): DadoLeitura[] {
  const { tipologias, cronograma, parametros } = lido;
  const dado = (id: string, rotulo: string, valor: string): DadoLeitura => ({ id, rotulo, valor });
  const dependeDe = (leituras: unknown[], valor: () => string): string =>
    leituras.some((l) => l === null) ? NAO_LIDO : leituras.some((l) => l === undefined) ? SEM_DADO : valor();

  const area = areaDoTerreno(estudo);
  const saida: DadoLeitura[] = [
    dado('tipo', 'Tipo', TIPO_LABEL[estudo?.tipo_empreendimento] ?? SEM_DADO),
  ];
  if (estudo?.origem_terreno !== 'nucleo') {
    saida.push(dado('terreno-nome', 'Nome do terreno', String(estudo?.terreno_manual_nome ?? '').trim() || SEM_DADO));
  } else {
    const { imoveis } = lido;
    const vinculos = estudo?.imoveis?.length ?? 0;
    saida.push(dado('terreno-imoveis', 'Imóveis vinculados',
      vinculos === 0 ? SEM_DADO : dependeDe([imoveis], () => imoveis!.join(', ') || SEM_DADO)));
  }
  const cidade = cidadeDoTerreno(estudo);
  if (cidade !== null) saida.push(dado('terreno-cidade', 'Cidade do terreno', cidade));
  saida.push(dado('terreno-area', 'Área do terreno', area === null ? SEM_DADO : fmtM2(area)));
  if (estudo?.tipo_empreendimento === 'incorporacao') {
    for (const [id, rotulo, campo] of [
      ['coef-minimo', 'Coeficiente mínimo', 'coef_aproveitamento_basico'],
      ['coef-maximo', 'Coeficiente máximo', 'coef_aproveitamento_maximo'],
    ]) {
      const v = positivo(estudo?.[campo]);
      saida.push(dado(id, rotulo, v === null ? SEM_DADO : fmtNum(v, 2)));
    }
  }

  saida.push(
    dado('unidades', 'Unidades', dependeDe([tipologias], () => {
      const { unidades } = totaisTipologias(tipologias!);
      return unidades > 0 ? fmtNum(unidades) : SEM_DADO;
    })),
    dado('area-privativa', 'Área privativa', dependeDe([tipologias], () => {
      const { areaPrivativa } = totaisTipologias(tipologias!);
      return areaPrivativa > 0 ? fmtM2(areaPrivativa) : SEM_DADO;
    })),
  );

  const inicio = parametros?.data_inicio_projeto || null;
  // O mês como o Cronograma escreve no Período da linha.
  const mes = (m: number): string => (mesRelativoCompleto(inicio, m) ? rotuloMesRelativo(inicio, m) : `M${m}`);
  const lancamento = cronograma?.find((e) => e.evento === 'lancamento');
  saida.push(
    dado('inicio', 'Início do projeto', dependeDe([parametros], () => inicio ?? SEM_DADO)),
    dado('lancamento', 'Lançamento', dependeDe([parametros, cronograma], () =>
      lancamento ? mes(Number(lancamento.inicio_mes) || 0) : SEM_DADO)),
    dado('entrega', 'Entrega (fim da obra)', dependeDe([parametros, cronograma], () => {
      const obra = marcosObra(cronograma as any);
      return obra ? mes(obra.mesEntrega) : SEM_DADO;
    })),
  );
  return saida;
}

export interface AnexosDaPagina {
  /** Imagens de todas as seções do Data room, a principal primeiro. */
  imagens: ItemDataRoom[];
  /** O que está em Projeto e Comercial e não é uma dessas imagens. */
  projetosELinks: ItemDataRoom[];
}

export function anexosDaPagina(docsEmpreendimento: any[] | null | undefined, docsApelo: any[] | null | undefined): AnexosDaPagina {
  const grupos = agruparDataRoom(docsEmpreendimento, docsApelo);
  const imagens = Object.values(grupos).flat()
    .filter((i) => i.origem === 'empreendimento' && i.familia === 'imagem')
    .sort((a, b) => Number(b.principal) - Number(a.principal));
  const naFaixa = new Set(imagens);
  const projetosELinks = [...grupos.projeto, ...grupos.comercial].filter((i) => !naFaixa.has(i) && !i.soTexto);
  return { imagens, projetosELinks };
}

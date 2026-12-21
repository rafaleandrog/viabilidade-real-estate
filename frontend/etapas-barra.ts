// A barra de etapas do estudo Avançado (Rodada 18, fase 4).
//
// Liga o módulo puro do que falta em cada etapa (`etapas-estado.ts`, fase 2)
// ao que a tela já tem: as leituras do contexto do estudo
// (`estudo-avancado-contexto.ts`, fase 3) e quatro leituras que o contexto não
// guarda — documentos do Empreendimento e fontes do apelo (o checklist do data
// room), a análise de mercado e os cenários salvos. Devolve o que a barra
// (`urbi-abas`) desenha: o rótulo, o ícone e o ponto de cada etapa.
//
// Três partes, e só a última fala com a API:
//   - `entradaDasEtapas`: monta a `EntradaEtapas` a partir das leituras. Pura.
//     O fluxo e as divergências saem da mesma montagem do painel ao vivo
//     (`fluxoAoVivo`) e da mesma lista da Reconciliação
//     (`divergenciasDoFluxo`): a barra acende o que a Reconciliação mostra.
//   - `abasDasEtapas`: o array de `urbi-abas`, com o sinal de cada etapa. Pura.
//   - `carregarExtrasEtapas`: as quatro leituras de fora do contexto.
//
// Leitura que falhou não vira "nada pendente": o campo fica `undefined`, e
// `estadoDasEtapas` não conclui a etapa que dependia dele (fica "a fazer").

import {
  estadoDasEtapas, ETAPAS, estadoDasEtapasPreliminar, ETAPAS_PRELIMINAR,
  type EntradaEtapasPreliminar, type EtapaPreliminarId, type SituacaoEtapaPreliminar,
  type ChecklistDataRoom, type EntradaEtapas, type EtapaId, type SituacaoEtapa,
} from './etapas-estado.js';
import { fluxoAoVivo, type DadosEstudoAvancado } from './indicadores-ao-vivo.js';
import { divergenciasDoFluxo } from './divergencias-estudo.js';
import { impostoDoEstudoAvancado } from './fluxo-shared.js';
import { agruparDataRoom, checklistDataRoom } from './data-room.js';
import {
  listarDocumentosEmpreendimento, buscarApelo, buscarAnaliseMercado, listarCenarios,
} from './viabilidade-api.js';

// ── Entrada ───────────────────────────────────────────────────────────────

/** O que a barra lê fora do contexto do estudo. `undefined` = não carregou. */
export interface ExtrasEtapas {
  checklistDataRoom?: ChecklistDataRoom;
  analiseMercado?: { analise: any; regiao: any } | null;
  cenariosSalvos?: any[];
}

const leu = (r: any): boolean => !!r && !r.erro;
/** A lista `dados` de uma leitura que deu certo; `undefined` se falhou. */
const lista = (r: any): any[] | undefined => (leu(r) ? (r.dados || []) : undefined);

/**
 * A entrada de `estadoDasEtapas` com as leituras do contexto e as extras.
 * Sem leitura do contexto (`null`, antes da primeira carga), só as extras.
 */
export function entradaDasEtapas(dados: DadosEstudoAvancado | null, extras: ExtrasEtapas): EntradaEtapas {
  const e: EntradaEtapas = { ...extras };
  if (!dados) return e;
  e.estudo = dados.estudo;
  e.cronograma = lista(dados.cronograma);
  e.tipologias = lista(dados.tipologias);
  e.custos = lista(dados.custos);
  e.gruposReceita = lista(dados.receitas);
  e.operacoesFunding = lista(dados.operacoesFunding);
  // O fluxo e as divergências só com TODAS as leituras que o cálculo usa: um
  // fluxo montado sobre leitura faltante acenderia pendência que não existe (ou
  // apagaria uma que existe). O funding ilegível também barra: sem ele as
  // divergências de Funding sumiriam.
  const usadas = [dados.receitas, dados.custos, dados.curvas, dados.cronograma, dados.parametros,
    dados.tipologias, dados.operacoesFunding];
  if (usadas.every(leu)) {
    try {
      const fv = fluxoAoVivo(dados, e.operacoesFunding ?? []);
      e.fluxo = fv.livre;
      e.divergencias = divergenciasDoFluxo({
        estudo: dados.estudo,
        receitas: e.gruposReceita ?? [],
        receitasDoCalculo: e.gruposReceita ?? [],
        custos: e.custos ?? [],
        custosDaReserva: e.custos ?? [],
        tipologias: e.tipologias ?? [],
        cronograma: e.cronograma ?? [],
        imposto: impostoDoEstudoAvancado(dados.parametros),
        calc: fv.livre,
        fundingCalc: fv.fundingCalc,
        receitaLiquida: fv.receitaLiquida,
      });
    } catch (erro) {
      // O motor lançou: a barra não inventa estado. Resultados e as etapas que
      // leem divergências ficam "a fazer" até a próxima carga.
      console.error('Erro ao calcular as etapas do estudo:', erro);
    }
  }
  return e;
}

// ── Barra ─────────────────────────────────────────────────────────────────

/** O ícone de cada estado. "A fazer" não tem ícone. */
export const ICONE_ETAPA: Readonly<Record<'concluida' | 'pendente', string>> = {
  concluida: 'fa-solid fa-circle-check',
  pendente: 'fa-solid fa-circle-exclamation',
};

/**
 * O rótulo da etapa na barra. Pendente leva só a contagem no nome ("Viabilidade
 * · 2"): decisão do dono em 2026-12-20, sem a palavra "pendências". O número
 * diferencia uma pendência de três; o ícone e o ponto ficam mudos para o leitor
 * de tela (o `urbi-abas` da plataforma não aceita nome acessível por aba), e o
 * painel "Resultado ao vivo" nomeia o que falta em texto. Concluída e a fazer
 * levam só o nome.
 */
export function rotuloDaEtapa(rotulo: string, situacao?: { estado: string; pendencias: readonly unknown[] }): string {
  if (situacao?.estado !== 'pendente') return rotulo;
  return `${rotulo} · ${situacao.pendencias.length}`;
}

/** Uma aba da barra, no formato do `urbi-abas` (`UrbiAba` do SDK). */
export interface AbaEtapa { id: string; label: string; icone?: string; dot?: string }

/**
 * As abas da barra para as páginas dadas (`id` interno e rótulo, na ordem da
 * tela). A situação de cada página vem pela etapa cuja `pagina` é aquele id;
 * sem situação (antes da primeira carga), a aba sai só com o nome.
 */
export function abasDasEtapas(
  paginas: readonly { id: string; label: string }[],
  situacoes: Record<EtapaId, SituacaoEtapa> | null,
): AbaEtapa[] {
  return paginas.map((p) => {
    const etapa = ETAPAS.find((e) => e.pagina === p.id);
    const s = etapa && situacoes ? situacoes[etapa.id] : undefined;
    const aba: AbaEtapa = { id: p.id, label: rotuloDaEtapa(p.label, s) };
    if (s?.estado === 'concluida') aba.icone = ICONE_ETAPA.concluida;
    if (s?.estado === 'pendente') { aba.icone = ICONE_ETAPA.pendente; aba.dot = 'aviso'; }
    return aba;
  });
}

/**
 * A barra do Preliminar: o mesmo `urbi-abas` e o mesmo desenho. Só Premissas e
 * Análise de Mercado levam sinal (as únicas com regra); Resultado e Gráficos
 * saem só com o nome. Etapa "a fazer" também sai só com o nome.
 */
export function abasDasEtapasPreliminar(
  paginas: readonly { id: string; label: string }[],
  situacoes: Record<EtapaPreliminarId, SituacaoEtapaPreliminar> | null,
): AbaEtapa[] {
  return paginas.map((p) => {
    const etapa = ETAPAS_PRELIMINAR.find((e) => e.pagina === p.id);
    const s = etapa && etapa.id !== 'proforma' && etapa.id !== 'graficos' && situacoes ? situacoes[etapa.id] : undefined;
    const aba: AbaEtapa = { id: p.id, label: rotuloDaEtapa(p.label, s) };
    if (s?.estado === 'concluida') aba.icone = ICONE_ETAPA.concluida;
    if (s?.estado === 'pendente') { aba.icone = ICONE_ETAPA.pendente; aba.dot = 'aviso'; }
    return aba;
  });
}

/** As quatro etapas do Preliminar, ou `null` se nada foi lido. */
export function situacoesDasEtapasPreliminar(
  entrada: EntradaEtapasPreliminar | null,
): Record<EtapaPreliminarId, SituacaoEtapaPreliminar> | null {
  if (!entrada || (entrada.estudo == null && entrada.analiseMercado === undefined)) return null;
  return estadoDasEtapasPreliminar(entrada);
}

/** A situação das oito etapas, ou `null` se nada foi lido ainda. */
export function situacoesDasEtapas(
  dados: DadosEstudoAvancado | null, extras: ExtrasEtapas | null,
): Record<EtapaId, SituacaoEtapa> | null {
  if (!dados && !extras) return null;
  return estadoDasEtapas(entradaDasEtapas(dados, extras ?? {}));
}

// ── Rodapé de passo ────────────────────────────────────────────────────────

/** As páginas de preenchimento, que levam o rodapé "anterior / seguir para". */
export const PAGINAS_COM_RODAPE: readonly string[] = ['empreendimento', 'obra', 'viabilidade', 'funding'];

/** No Preliminar só Premissas, a página de preenchimento, leva o rodapé de passo. */
export const PAGINAS_COM_RODAPE_PRELIMINAR: readonly string[] = ['premissas'];

/** A etapa anterior e a seguinte de uma página, pela ordem da barra. */
export function vizinhasDaPagina(
  paginas: readonly { id: string; label: string }[], id: string,
): { anterior: { id: string; label: string } | null; seguinte: { id: string; label: string } | null } {
  const i = paginas.findIndex((p) => p.id === id);
  if (i < 0) return { anterior: null, seguinte: null };
  return { anterior: paginas[i - 1] ?? null, seguinte: paginas[i + 1] ?? null };
}

// ── Leituras de fora do contexto ───────────────────────────────────────────

export type LeitoresExtras = Record<'documentos' | 'apelo' | 'mercado' | 'cenarios', (id: number) => Promise<any>>;

export const LEITORES_EXTRAS_API: LeitoresExtras = {
  documentos: (id) => listarDocumentosEmpreendimento(id),
  apelo: (id) => buscarApelo(id),
  mercado: (id) => buscarAnaliseMercado(id),
  cenarios: (id) => listarCenarios(id),
};

const semLancar = (p: Promise<any>): Promise<any> =>
  p.catch((e: any) => ({ erro: true, mensagem: e?.message || 'Falha de leitura' }));

/**
 * As quatro leituras, em paralelo. O checklist sai como o data room o monta
 * (`agruparDataRoom` + `checklistDataRoom`), com a fonte que falhou marcada
 * "não verificada" — o item dela não é pendência, mas não deixa concluir.
 */
export async function carregarExtrasEtapas(
  estudoId: number, leitores: LeitoresExtras = LEITORES_EXTRAS_API,
): Promise<ExtrasEtapas> {
  const [docs, apelo, mercado, cenarios] = await Promise.all([
    semLancar(leitores.documentos(estudoId)),
    semLancar(leitores.apelo(estudoId)),
    semLancar(leitores.mercado(estudoId)),
    semLancar(leitores.cenarios(estudoId)),
  ]);
  const docsEmp = leu(docs) ? (docs.dados || []) : null;
  const docsApelo = leu(apelo) ? (apelo.documentos || []) : null;
  const extras: ExtrasEtapas = {
    checklistDataRoom: checklistDataRoom(agruparDataRoom(docsEmp, docsApelo), {
      empreendimento: docsEmp === null, apelo: docsApelo === null,
    }),
  };
  if (leu(mercado)) extras.analiseMercado = { analise: mercado.analise ?? null, regiao: mercado.regiao ?? null };
  if (leu(cenarios)) extras.cenariosSalvos = cenarios.dados || [];
  return extras;
}

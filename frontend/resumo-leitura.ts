// O que o Resumo do estudo Avançado mostra além dos KPIs (Rodada 18, fase 6).
//
// Módulo PURO: sem DOM e sem fetch, e sem motor próprio (o fim da obra sai de
// `marcos`, a mesma função dos gráficos de fluxo). Recebe o
// fluxo que o Resumo JÁ montou (`_aplicar` em `frontend/tela-resumo.ts`) e as
// situações das etapas que a barra JÁ calculou (`situacoesDasEtapas`, em
// `tela-avancado.ts`), e devolve números prontos para dois blocos:
//
//   · os quatro cartões de leitura (Terreno, Obra, Vendas, Funding) — cada um
//     uma soma ou contagem de algo que outra tela já mostra: as linhas de custo
//     do fluxo, o evento Obra do cronograma, as alocações das receitas e as
//     camadas da Estrutura de capital do Funding;
//   · as oito linhas de "O que falta em cada etapa", com o total que a barra
//     de etapas soma.
//
// O formato (R$, %, mês) fica na tela, porque o valor em reais de um cartão é
// figura de card (`fmtR$Kpi`, inventariado em `kpi-casas-decimais.test.ts`).

import type { FluxoCalc } from './fluxo-caixa-motor.js';
import type { FundingCalc } from './funding-motor.js';
import type { EventoCrono } from './fluxo-shared.js';
import { marcos } from './fluxo-graficos.js';
import { precoMedioM2Projeto } from './analise-mercado.js';
import { camadasDoStack, indicadoresEstrutura } from './funding-estrutura.js';
import { CHECKLIST_DATA_ROOM } from './data-room.js';
import type { ChecklistDataRoom, EtapaId, EstadoEtapa, SituacaoEtapa } from './etapas-estado.js';
import { ETAPAS } from './etapas-estado.js';

const n = (v: any): number => Number(v) || 0;

// ── Cartões de leitura ─────────────────────────────────────────────────────

export interface CartoesLeitura {
  /** Σ das linhas de custo do grupo Terreno, e a fração do custo total (`null` sem custo). */
  terreno: { custo: number; pctDoCusto: number | null };
  /**
   * Σ das linhas do grupo Obra; a duração e o mês de término do evento Obra do
   * cronograma (o mesmo "Fim Obra" dos gráficos de fluxo). `null` sem evento.
   */
  obra: { custo: number; duracaoMeses: number | null; termino: string | null };
  /** Unidades alocadas nos grupos de Receitas e o preço médio por m² privativo. */
  vendas: { unidades: number; precoM2: number | null };
  /**
   * Total das camadas de terceiros da Estrutura de capital (a torre do
   * Funding, sem a do incorporador) e o número de operações efetivas.
   * `null` quando a leitura das operações falhou: zero seria dado falso.
   */
  funding: { captado: number; fontes: number } | null;
}

export interface EntradaCartoes {
  /** O fluxo que o Resumo mostra (depois do funding): as linhas de custo da pizza. */
  calc: Pick<FluxoCalc, 'linhasCusto' | 'meses'>;
  /** O fluxo livre, base da Estrutura de capital. */
  livre: Pick<FluxoCalc, 'fluxoMensal'>;
  /** O funding do estudo (`null` sem operação efetiva). */
  funding: FundingCalc | null;
  fundingIlegivel: boolean;
  /** Os grupos de Receitas, com as alocações em `tipologias`. */
  receitas: any[];
  crono: EventoCrono[];
}

export function cartoesDeLeitura(e: EntradaCartoes): CartoesLeitura {
  const linhas = e.calc.linhasCusto;
  const doGrupo = (g: string) => linhas.filter((l) => l.grupo === g).reduce((s, l) => s + l.total, 0);
  const custoTotal = linhas.reduce((s, l) => s + l.total, 0);
  const custoTerreno = doGrupo('terreno');

  const obra = e.crono.find((ev) => ev.evento === 'obra');
  const fim = marcos(e.crono).find((m) => m.rotulo === 'Fim Obra');
  const termino = fim ? (e.calc.meses[fim.mes] ?? null) : null;

  const unidades = (e.receitas ?? []).reduce(
    (s, l) => s + (l?.tipologias ?? []).reduce((si: number, t: any) => si + n(t.quantidade), 0), 0);

  let funding: CartoesLeitura['funding'] = null;
  if (!e.fundingIlegivel) {
    const camadas = camadasDoStack(e.funding, indicadoresEstrutura(e.livre, e.funding));
    funding = {
      captado: camadas.filter((c) => c.tipo !== 'incorporador').reduce((s, c) => s + c.valor, 0),
      fontes: e.funding?.operacoes.length ?? 0,
    };
  }

  return {
    terreno: { custo: custoTerreno, pctDoCusto: custoTotal > 0 ? (custoTerreno / custoTotal) * 100 : null },
    obra: { custo: doGrupo('obra'), duracaoMeses: obra ? n(obra.duracao_meses) : null, termino },
    vendas: { unidades, precoM2: precoMedioM2Projeto(e.receitas ?? []) },
    funding,
  };
}

/** Destino de um clique: a etapa (o slug público dela) e, se houver, a sub-aba. */
export interface DestinoResumo { etapa: EtapaId; subAba?: string }

/** Para onde cada cartão de leitura leva. */
export const DESTINO_CARTAO: Readonly<Record<keyof CartoesLeitura, DestinoResumo>> = {
  terreno: { etapa: 'custos', subAba: 'terreno' },
  obra: { etapa: 'custos', subAba: 'obra' },
  vendas: { etapa: 'viabilidade', subAba: 'receitas' },
  funding: { etapa: 'funding' },
};

// ── O que falta em cada etapa ──────────────────────────────────────────────

export interface LinhaOQueFalta {
  etapa: EtapaId;
  rotulo: string;
  estado: EstadoEtapa;
  /** Quantas pendências a etapa tem (o número que a barra põe no nome). */
  pendencias: number;
  /** A primeira pendência por extenso, ou o que o estado quer dizer. */
  texto: string;
  /** A sub-aba da primeira pendência, quando ela tem. */
  subAba?: string;
}

export const BADGE_ESTADO: Readonly<Record<EstadoEtapa, { texto: string; cor: 'sucesso' | 'alerta' | 'padrao' }>> = {
  concluida: { texto: 'Concluída', cor: 'sucesso' },
  pendente: { texto: 'Pendente', cor: 'alerta' },
  a_fazer: { texto: 'A fazer', cor: 'padrao' },
};

function textoDaLinha(etapa: EtapaId, s: SituacaoEtapa): string {
  if (s.estado === 'pendente') {
    const [primeira, ...resto] = s.pendencias;
    return resto.length > 0 ? `${primeira.mensagem} · e mais ${resto.length}` : primeira.mensagem;
  }
  if (etapa === 'resumo') return 'Leitura do estudo, sem campos a preencher';
  return s.estado === 'concluida' ? 'Nada pendente' : 'Ainda não começou';
}

/**
 * As oito etapas, na ordem da barra, com o estado de cada uma. O total é a
 * soma das pendências de todas: é o mesmo número que a barra mostra somando
 * as contagens dos rótulos (`rotuloDaEtapa`), porque as duas leem a mesma
 * `situacoes`.
 */
export function linhasOQueFalta(
  situacoes: Record<EtapaId, SituacaoEtapa>,
): { linhas: LinhaOQueFalta[]; total: number } {
  const linhas = ETAPAS.map(({ id, rotulo }) => {
    const s = situacoes[id];
    const primeira = s.estado === 'pendente' ? s.pendencias[0] : undefined;
    const linha: LinhaOQueFalta = {
      etapa: id, rotulo, estado: s.estado, pendencias: s.pendencias.length, texto: textoDaLinha(id, s),
    };
    if (primeira?.subAba) linha.subAba = primeira.subAba;
    return linha;
  });
  return { linhas, total: linhas.reduce((t, l) => t + l.pendencias, 0) };
}

/** "2 pendências", "1 pendência", "Nenhuma pendência". */
export function rotuloTotalPendencias(total: number): string {
  if (total === 0) return 'Nenhuma pendência';
  return `${total} ${total === 1 ? 'pendência' : 'pendências'}`;
}

// ── Imagem principal ───────────────────────────────────────────────────────

/**
 * Há imagem principal no data room: o item "Imagem principal" do checklist
 * (que a barra já lê) está presente. Sem checklist lido, não há.
 */
export function temImagemPrincipal(checklist: ChecklistDataRoom | undefined | null): boolean {
  if (!checklist) return false;
  for (const [categoria, modelo] of Object.entries(CHECKLIST_DATA_ROOM)) {
    const i = modelo.findIndex((m) => m.tipo === 'imagem_principal');
    if (i >= 0) return (checklist as any)[categoria]?.[i]?.estado === 'presente';
  }
  return false;
}

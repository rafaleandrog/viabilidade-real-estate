// Consolidação dos estudos de uma Empresa no calendário — módulo PURO.
//
// Sem lit, sem DOM, sem leitura do servidor e sem simulação própria: quem roda o
// motor de cada estudo é a tela, que entrega aqui o resultado já calculado (como
// em `funding-estrutura.ts`). Nada é calculado de novo: é soma do que cada estudo
// publica.
//
// ── Quem soma ───────────────────────────────────────────────────────────
//
// Só estudo APROVADO. O Avançado entra no fluxo mensal e nos totais; o
// Preliminar, que não tem fluxo, entra só nos totais (`foraDoFluxoMensal`). O
// resto sai em `foraDaSoma`, cada um com o motivo: nada é descartado calado.
//
// ── Calendário ──────────────────────────────────────────────────────────
//
// O motor trabalha em meses RELATIVOS: o índice 0 é o mês de
// `estudos.data_inicio_projeto`, texto "mmm/AAAA" ("jan/2027"). Aqui cada série é
// deslocada pela distância entre o início do estudo e o do mais antigo. Texto que
// `parseMesAno` não lê vale como sem data: o motor também o trata assim.
//
// ── As bases ────────────────────────────────────────────────────────────
//
// VGV, custo e resultado são os da Proforma do estudo (`vgv`, `investimentoTotal`
// e `resultado`), nos dois níveis, ANTES do funding: os mesmos da tela de Estudos.
// VGV menos custo não dá o resultado, porque há deduções de receita entre os dois.
// A exposição sai do acumulado do CONJUNTO, nunca da soma das exposições: o pior
// mês de um estudo pode ser coberto pelo caixa de outro. Como no motor, é ≤ 0.

import { formatarMesAno, mesRelativoCompleto, parseMesAno, periodosAnuais, rotuloMesRelativo } from './fluxo-shared.js';
import type { FluxoCalc } from './fluxo-caixa-motor.js';
import type { FundingCalc } from './funding-motor.js';
import type { Proforma } from './proforma.js';
import type { ProformaAvancado } from './proforma-avancado.js';
import { nomeDoEstudo } from './estudo-status.js';
import { terrenoReal } from './terreno-estudo.js';

// ─────────────────────────────────────────────────────────────────────────
// Entrada
// ─────────────────────────────────────────────────────────────────────────

/** A linha do estudo como `GET /estudos` a devolve; só estes campos são lidos. */
export interface LinhaEstudo {
  id: number | string;
  nome?: string | null;
  status?: string | null;
  nivel_analise?: string | null;
  data_inicio_projeto?: string | null;
  tipo_empreendimento?: string | null;
  origem_terreno?: string | null;
  imoveis?: readonly { imovel_nucleo_id: number | string; tipo_imovel?: string | null }[] | null;
}

/** O que a tela calculou de um estudo Avançado. */
export interface CalculoAvancado {
  nivel: 'avancado';
  proforma: Pick<ProformaAvancado, 'vgv' | 'investimentoTotal' | 'resultado'>;
  /** O fluxo antes do funding. */
  calc: Pick<FluxoCalc, 'receitaMensal' | 'custoMensal' | 'fluxoMensal'>;
  /** `null` = estudo SEM funding. Operações que não puderam ser lidas não são isto: aí o `calculo` inteiro é `null`. */
  funding: { noFluxo: Pick<FundingCalc['noFluxo'], 'fluxoMensal'> } | null;
}

/** O que a tela calculou de um estudo Preliminar. */
export interface CalculoPreliminar {
  nivel: 'preliminar';
  proforma: Pick<Proforma, 'vgv' | 'investimentoTotal' | 'resultado' | 'semProdutos'>;
}

export type EstudoDaEmpresa =
  | {
    acesso: true;
    estudo: LinhaEstudo;
    /** `null` = não calculado: leitura que falhou, conta que falhou ou estudo que não soma (não precisa rodar o motor). */
    calculo: CalculoAvancado | CalculoPreliminar | null;
  }
  /** Estudo que a pessoa não pode abrir. Basta saber que existe; o `id` é opcional. */
  | { acesso: false; id?: number | string | null };

// ─────────────────────────────────────────────────────────────────────────
// Saída
// ─────────────────────────────────────────────────────────────────────────

/** Uma posição por mês (ou por ano). Todo valor em R$, 2 casas; custo positivo, como no motor. */
export interface SeriesConsolidadas {
  receita: number[];
  custo: number[];
  /** Receita − custo, antes do funding. */
  fluxoLivre: number[];
  /** O fluxo livre com as entradas e saídas do funding; igual ao livre no estudo sem funding. */
  fluxoAposFunding: number[];
  /** Acumulado do fluxo livre. */
  acumulado: number[];
  /** Acumulado do fluxo após o funding. */
  acumuladoAposFunding: number[];
}

export interface VisaoConsolidada {
  /** "jan/27" na mensal, "2027" na anual. */
  rotulos: string[];
  total: SeriesConsolidadas;
  /** Na ordem de `estudosNoFluxo`; cada série tem o comprimento de `rotulos`. */
  porEstudo: { id: number | string; nome: string; series: SeriesConsolidadas }[];
}

export interface EstudoSomado {
  id: number | string;
  nome: string;
  vgv: number;
  custo: number;
  resultado: number;
}

export interface EstudoNoFluxo extends EstudoSomado {
  /** Primeiro e último mês do estudo, como índice da visão mensal. */
  inicio: number;
  fim: number;
}

export type MotivoForaDaSoma =
  | 'sem_acesso'
  | 'nao_aprovado'
  /** Avançado sem `data_inicio_projeto` legível: não há onde pôr o fluxo dele no calendário. */
  | 'sem_data_inicio'
  /** Preliminar sem produto com preço: a tela dele também não publica número. */
  | 'sem_produtos'
  /** Aprovado, mas os números não chegaram: o total está incompleto. */
  | 'sem_calculo';

export interface EstudoForaDaSoma {
  id: number | string | null;
  /** `null` no estudo sem acesso. */
  nome: string | null;
  motivo: MotivoForaDaSoma;
}

export interface Exposicao {
  /** Pior acumulado do conjunto, com piso em zero (nunca positivo). */
  valor: number;
  /** Índice na visão mensal e o mês por extenso ("ago/2028"); `null` sem exposição. */
  mes: number | null;
  data: string | null;
}

export interface EmpresaConsolidada {
  /** "mmm/AAAA" do primeiro mês do calendário comum; `null` sem estudo no fluxo. */
  dataInicio: string | null;
  mensal: VisaoConsolidada;
  /** Ano-calendário: fluxos somados, acumulado do último mês do ano. */
  anual: VisaoConsolidada;
  totais: {
    vgv: number;
    custo: number;
    resultado: number;
    exposicaoMaxima: Exposicao;
    exposicaoMaximaAposFunding: Exposicao;
  };
  /** Avançados que somam no fluxo e nos totais. */
  estudosNoFluxo: EstudoNoFluxo[];
  /** Preliminares aprovados: somam só nos totais. */
  foraDoFluxoMensal: EstudoSomado[];
  foraDaSoma: EstudoForaDaSoma[];
  /**
   * Terrenos do módulo imobiliário citados por mais de um estudo aprovado, some ele ou não.
   * Gleba e lote podem ter o mesmo id: o terreno é o par tipo e id.
   */
  terrenosRepetidos: { tipo: 'gleba' | 'lote'; imovelId: number; estudos: { id: number | string; nome: string }[] }[];
}

// ─────────────────────────────────────────────────────────────────────────
// Contas
// ─────────────────────────────────────────────────────────────────────────

/** 2 casas, sem produzir -0. */
const r2 = (v: number): number => Math.round(v * 100) / 100 || 0;
const somar = (xs: readonly number[]): number => r2(xs.reduce((s, v) => s + v, 0));

function acumular(fluxo: readonly number[]): number[] {
  let acc = 0;
  return fluxo.map((v) => (acc = r2(acc + v)));
}

type Fluxos = Pick<SeriesConsolidadas, 'receita' | 'custo' | 'fluxoLivre' | 'fluxoAposFunding'>;

const comAcumulados = (f: Fluxos): SeriesConsolidadas => ({
  ...f, acumulado: acumular(f.fluxoLivre), acumuladoAposFunding: acumular(f.fluxoAposFunding),
});

/** Põe a série relativa do estudo no calendário comum: zero antes do início e depois do fim. */
const deslocar = (serie: readonly number[], inicio: number, prazo: number): number[] =>
  Array.from({ length: prazo }, (_, i) => r2(serie[i - inicio] ?? 0));

function somarSeries(prazo: number, partes: readonly SeriesConsolidadas[]): SeriesConsolidadas {
  const soma = (chave: keyof Fluxos) => Array.from({ length: prazo }, (_, i) => somar(partes.map((p) => p[chave][i])));
  return comAcumulados({
    receita: soma('receita'), custo: soma('custo'),
    fluxoLivre: soma('fluxoLivre'), fluxoAposFunding: soma('fluxoAposFunding'),
  });
}

function visaoAnual(mensal: VisaoConsolidada, dataInicio: string | null): VisaoConsolidada {
  const anos = periodosAnuais(dataInicio, mensal.rotulos.length);
  const agregar = (s: SeriesConsolidadas): SeriesConsolidadas => {
    const soma = (xs: number[]) => anos.map((a) => somar(xs.slice(a.inicio, a.fim + 1)));
    const ultimo = (xs: number[]) => anos.map((a) => xs[a.fim]);
    return {
      receita: soma(s.receita), custo: soma(s.custo),
      fluxoLivre: soma(s.fluxoLivre), fluxoAposFunding: soma(s.fluxoAposFunding),
      acumulado: ultimo(s.acumulado), acumuladoAposFunding: ultimo(s.acumuladoAposFunding),
    };
  };
  return {
    rotulos: anos.map((a) => a.rotulo),
    total: agregar(mensal.total),
    porEstudo: mensal.porEstudo.map((e) => ({ ...e, series: agregar(e.series) })),
  };
}

function exposicaoDe(acumulado: readonly number[], dataInicio: string | null): Exposicao {
  const valor = acumulado.reduce((m, v) => (v < m ? v : m), 0);
  const mes = valor < 0 ? acumulado.indexOf(valor) : null;
  return { valor, mes, data: mes === null ? null : mesRelativoCompleto(dataInicio, mes) };
}

/**
 * Um número não finito contaminaria a soma inteira: o estudo que o traz conta
 * como não calculado.
 */
function calculoLegivel(c: CalculoAvancado | CalculoPreliminar): boolean {
  const { vgv, investimentoTotal, resultado } = c.proforma;
  const series = c.nivel === 'avancado'
    ? [c.calc.receitaMensal, c.calc.custoMensal, c.calc.fluxoMensal, c.funding?.noFluxo.fluxoMensal ?? []] : [];
  return [[vgv, investimentoTotal, resultado], ...series].every((s) => s.every(Number.isFinite));
}

function terrenosRepetidos(aprovados: readonly LinhaEstudo[]): EmpresaConsolidada['terrenosRepetidos'] {
  const porTerreno = new Map<string, EmpresaConsolidada['terrenosRepetidos'][number]>();
  for (const e of aprovados) {
    // Com terreno digitado, vínculo de imóvel é sobra de antes da troca de origem.
    if (!terrenoReal(e)) continue;
    const doEstudo = new Set<string>();
    for (const v of e.imoveis ?? []) {
      const imovelId = Number(v.imovel_nucleo_id);
      // Vínculo antigo sem tipo: vale o que o empreendimento exige, como em `backend/terreno-situacao.ts`.
      const tipo = (v.tipo_imovel ?? (e.tipo_empreendimento === 'loteamento' ? 'gleba' : 'lote')) === 'gleba' ? 'gleba' : 'lote';
      const chave = `${tipo}:${imovelId}`;
      if (doEstudo.has(chave)) continue;
      doEstudo.add(chave);
      const terreno = porTerreno.get(chave) ?? { tipo, imovelId, estudos: [] };
      terreno.estudos.push({ id: e.id, nome: nomeDoEstudo(e) });
      porTerreno.set(chave, terreno);
    }
  }
  return [...porTerreno.values()].filter((t) => t.estudos.length > 1);
}

/** Soma os estudos de uma Empresa. Função pura: não muta a entrada e preserva a ordem dela. */
export function consolidarEmpresa(lista: readonly EstudoDaEmpresa[]): EmpresaConsolidada {
  const foraDaSoma: EstudoForaDaSoma[] = [];
  const foraDoFluxoMensal: EstudoSomado[] = [];
  const aprovados: LinhaEstudo[] = [];
  const avancados: { somado: EstudoSomado; mes0: number; calculo: CalculoAvancado }[] = [];

  for (const item of lista) {
    if (!item.acesso) {
      foraDaSoma.push({ id: item.id ?? null, nome: null, motivo: 'sem_acesso' });
      continue;
    }
    const { estudo, calculo } = item;
    const nome = nomeDoEstudo(estudo);
    const fora = (motivo: MotivoForaDaSoma) => { foraDaSoma.push({ id: estudo.id, nome, motivo }); };
    if (estudo.status !== 'aprovado') { fora('nao_aprovado'); continue; }
    aprovados.push(estudo);

    const nivel = estudo.nivel_analise === 'avancado' ? 'avancado' : 'preliminar';
    const inicio = parseMesAno(estudo.data_inicio_projeto);
    if (nivel === 'avancado' && !inicio) { fora('sem_data_inicio'); continue; }
    if (!calculo || calculo.nivel !== nivel || !calculoLegivel(calculo)) { fora('sem_calculo'); continue; }

    const { vgv, investimentoTotal, resultado } = calculo.proforma;
    const somado = { id: estudo.id, nome, vgv: r2(vgv), custo: r2(investimentoTotal), resultado: r2(resultado) };
    if (calculo.nivel === 'preliminar') {
      if (calculo.proforma.semProdutos) fora('sem_produtos');
      else foraDoFluxoMensal.push(somado);
    } else {
      avancados.push({ somado, calculo, mes0: inicio!.ano * 12 + inicio!.mes });
    }
  }

  const primeiro = avancados.reduce((m, a) => Math.min(m, a.mes0), Infinity);
  const dataInicio = avancados.length
    ? formatarMesAno({ mes: primeiro % 12, ano: Math.floor(primeiro / 12) }) : null;
  const estudosNoFluxo: EstudoNoFluxo[] = avancados.map(({ somado, calculo, mes0 }) => {
    const inicio = mes0 - primeiro;
    return { ...somado, inicio, fim: inicio + calculo.calc.fluxoMensal.length - 1 };
  });
  const prazo = estudosNoFluxo.reduce((m, e) => Math.max(m, e.fim + 1), 0);

  const porEstudo = avancados.map(({ somado, calculo: { calc, funding } }, i) => {
    const noCalendario = (serie: readonly number[]) => deslocar(serie, estudosNoFluxo[i].inicio, prazo);
    return {
      id: somado.id,
      nome: somado.nome,
      series: comAcumulados({
        receita: noCalendario(calc.receitaMensal),
        custo: noCalendario(calc.custoMensal),
        fluxoLivre: noCalendario(calc.fluxoMensal),
        fluxoAposFunding: noCalendario(funding ? funding.noFluxo.fluxoMensal : calc.fluxoMensal),
      }),
    };
  });
  const mensal: VisaoConsolidada = {
    rotulos: Array.from({ length: prazo }, (_, i) => rotuloMesRelativo(dataInicio, i)),
    total: somarSeries(prazo, porEstudo.map((e) => e.series)),
    porEstudo,
  };

  const somados = [...estudosNoFluxo, ...foraDoFluxoMensal];
  return {
    dataInicio,
    mensal,
    anual: visaoAnual(mensal, dataInicio),
    totais: {
      vgv: somar(somados.map((e) => e.vgv)),
      custo: somar(somados.map((e) => e.custo)),
      resultado: somar(somados.map((e) => e.resultado)),
      exposicaoMaxima: exposicaoDe(mensal.total.acumulado, dataInicio),
      exposicaoMaximaAposFunding: exposicaoDe(mensal.total.acumuladoAposFunding, dataInicio),
    },
    estudosNoFluxo,
    foraDoFluxoMensal,
    foraDaSoma,
    terrenosRepetidos: terrenosRepetidos(aprovados),
  };
}

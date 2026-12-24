// Motor de cálculo do Fluxo de Caixa (nível Avançado).
// Funções puras, sem DOM e sem I/O — espelha o padrão de proforma.ts e é
// coberto por fluxo-caixa-motor.test.ts. Usado APENAS quando
// estudo.nivel_analise === 'avancado'; o Preliminar não passa por aqui.
//
// Convenções:
// - Tempo em meses RELATIVOS 0-based (mês 0 = data_inicio_projeto).
// - Arrays mensais são 0-based e o índice coincide com o número do mês: índice i = mês i.
// - Receitas positivas; custos positivos nos próprios arrays (o sinal entra na
//   consolidação: fluxo = receita − custo).
// - Permuta física NÃO gera receita em caixa (#195): a unidade permutada é
//   entregue em troca do terreno/serviço, não vendida — a absorção de vendas
//   e o rateio por tipologia usam o VGV VENDÁVEL (`vgvVendavelLinha`), não o
//   VGV bruto. `vgvTotal` continua contando a tipologia inteira — é o KPI
//   informativo do #188 (`vgvTotal`/`vgvPermutaFisica`/`receitaBrutaVgv`).

import {
  absorcaoMensal, periodoAbsorcao, vgvLinha, receitaLiquidaLinha,
  vgvTipologia, vgvVendavelTipologia, vgvVendavelLinha,
  areaPrivativaTotalLinhas, resolverCustoTotal, totalConstrucaoCustos, mesRelativoCompleto, rotuloMesRelativo,
  eCorretagem, eMarketing, vgvVendidoBrutoMensal, vgvVendidoVendavelMensal, ePrecoTerreno, ePermutaFisica, ePermutaFinanceira,
  areaTotalLinha, areaPermutaFisicaLinha, areaVendavelLinha, unidadesVendaveisLinha,
  mesRepasse, ultimoMesFunding, janelaVendasDaCurva, absorcaoComVelocidade,
  type EventoCrono, type ContextoCusto, type PeriodoAgregado, type OperacaoParaHorizonte, type ImpostoReceita,
} from './fluxo-shared.js';
import { pedacosSafraLegado, partirPedaco } from './safra-legado.js';
import { intervaloPrazoFixo, periodicidadeAteMarco, temCalendarioProprio } from './fluxo-pagamento-contrato.js';
const n = (v: any): number => Number(v) || 0;

/** #260: quantiza a 2 casas — contrato C7, valor monetário resultado de fórmula. */
const round2 = (v: number): number => Math.round(v * 100) / 100;

/**
 * #512 — mata o ZERO NEGATIVO que `round2` produz para valor pequeno e negativo.
 *
 * `Math.round(-0.003 * 100) / 100` é `-0`. Ele não é inofensivo: `fmtR$(-0)`
 * imprime **"-R$ 0,00"**, e `-0 >= 0` é `true`, então um limiar de sinal
 * (`c.vpl >= 0 ? 'sucesso' : 'erro'`, `frontend/fluxo-tabela.ts:309`) muda de
 * ramo. Publicar `0` em vez de `-0` tira as duas arestas de uma vez.
 */
const semZeroNegativo = (v: number): number => (v === 0 ? 0 : v);

/**
 * #456: percentual de uma grandeza monetária sobre a Receita Bruta
 * (`receitaBruta`, grandeza 6 da taxonomia #229) — o divisor que os três KPIs
 * novos usam (juros/Receita Bruta, carteira máxima/VGV, exposição máxima/VGV).
 * A EVI nomeia esse denominador `VGVIncorpIndividual`; no app ele corresponde
 * a `c.receitaBruta`, não a `vgvTotal`/`vgvVendavel` (ver corpo da #456).
 * Divisor `<= 0` devolve `0`, nunca `NaN` — contrato C7: derivada NÃO
 * monetária, precisão plena, arredonda só na exibição (`fmtPct`).
 */
export function pctDeReceitaBruta(v: number, receitaBruta: number): number {
  return receitaBruta > 0 ? (v / receitaBruta) * 100 : 0;
}

/**
 * Nome de exibição de uma linha de custo: categoria + subcategoria — mas só
 * para `terreno`, o único grupo com subcategoria editável na tela (#173).
 * Dado legado de subcategoria em outro grupo (categoria "Outro" aceitava
 * texto livre em todos os grupos antes desta issue) fica sem editor na UI e
 * não deve aparecer pendurado no nome.
 */
function nomeLinhaCusto(c: any): string {
  const partes = c.grupo === 'terreno' ? [c.categoria, c.subcategoria] : [c.categoria];
  return partes.filter(Boolean).join(' — ') || 'Custo';
}

type ReservaPermutaFisica = {
  porTipologia: Map<string, number>;
  vgv: number;
  usaFonteNova: boolean;
};

export function chaveTipologiaLinha(linha: any, linhaIndex: number, tipologia: any, tipologiaIndex: number): string {
  return `${linha?.id ?? linhaIndex}:${tipologia?.id ?? tipologiaIndex}`;
}

/** #753: ruído de casa decimal tolerado ao decidir se a quantidade permutada é inteira. */
const TOLERANCIA_QUANTIDADE_PERMUTA = 0.01;

/**
 * Aloca as unidades reservadas em Custos às alocações de Receitas da mesma
 * tipologia. A quantidade é consumida uma única vez, mesmo quando a tipologia
 * aparece em vários Grupos; o preço/m² da alocação correspondente é usado só
 * para medir o VGV informativo. Nenhuma parcela desta reserva entra no caixa.
 * O VGV informativo usa o mesmo preço efetivo de `vgvTipologia` (área
 * privativa × preço/m²), na mesma estrutura da EVI para a permuta física
 * (`F26 = F18 × PrecoMedioResidencial`).
 */
export function reservarPermutasFisicas(linhasReceita: any[], linhasCusto: any[]): ReservaPermutaFisica {
  const custos = (linhasCusto ?? []).filter(ePermutaFisica);
  const usaFonteNova = custos.length > 0;
  const reservas = new Map<number, number>();
  for (const c of custos) {
    // #753: linha INCOMPLETA é ignorada por guarda explícita — sem tipologia,
    // ou com quantidade que não é um inteiro >= 1 (o mesmo critério do alerta
    // `PERMUTA_FISICA_INCOMPLETA` de fluxo-invariantes.ts, com a mesma
    // tolerância de ruído decimal). Antes, `Number(null)` dava 0 — finito — e
    // a linha entrava no mapa sob a chave 0; só não reservava porque a chave 0
    // não casava com nenhuma tipologia de receita (o lado da leitura também
    // converte nulo em 0). Garantia por ausência de colisão não é guarda —
    // achado da revisão do PR 755.
    const semTipologia = c.permuta_tipologia_id == null || c.permuta_tipologia_id === '';
    const tipologiaId = semTipologia ? NaN : Number(c.permuta_tipologia_id);
    const bruta = n(c.permuta_quantidade);
    const inteira = Math.abs(bruta - Math.round(bruta)) <= TOLERANCIA_QUANTIDADE_PERMUTA;
    const quantidade = inteira ? Math.max(0, Math.round(bruta)) : 0;
    if (Number.isFinite(tipologiaId) && quantidade > 0) {
      reservas.set(tipologiaId, (reservas.get(tipologiaId) ?? 0) + quantidade);
    }
  }

  const porTipologia = new Map<string, number>();
  let vgv = 0;
  for (const [tipologiaId, reservadaInicial] of reservas) {
    let restante = reservadaInicial;
    for (let li = 0; li < (linhasReceita ?? []).length && restante > 0; li++) {
      const linha = linhasReceita[li];
      for (let ti = 0; ti < (linha.tipologias ?? []).length && restante > 0; ti++) {
        const t = linha.tipologias[ti];
        const id = Number(t?.tipologia_id ?? t?.id);
        if (id !== tipologiaId) continue;
        const chave = chaveTipologiaLinha(linha, li, t, ti);
        const disponivel = Math.max(0, n(t.quantidade) - (porTipologia.get(chave) ?? 0));
        const usada = Math.min(restante, disponivel);
        if (usada <= 0) continue;
        porTipologia.set(chave, usada);
        vgv += vgvTipologia({ ...t, quantidade: usada });
        restante -= usada;
      }
    }
  }
  return { porTipologia, vgv, usaFonteNova };
}

/**
 * A reserva de permuta física que já está escrita nas linhas
 * (`unidades_permutadas`, de `linhasReceitaComPermutaReservada`), no formato de
 * `reservarPermutasFisicas`. Só para `FluxoConfig.permutaJaReservada`.
 */
function reservaJaFeita(linhasReceita: any[], linhasCusto: any[]): ReservaPermutaFisica {
  const usaFonteNova = (linhasCusto ?? []).some(ePermutaFisica);
  const porTipologia = new Map<string, number>();
  let vgv = 0;
  if (!usaFonteNova) return { porTipologia, vgv, usaFonteNova };
  (linhasReceita ?? []).forEach((l: any, li: number) => {
    (l.tipologias ?? []).forEach((t: any, ti: number) => {
      const usada = Math.min(Math.max(0, n(t.unidades_permutadas)), n(t.quantidade));
      if (usada <= 0) return;
      porTipologia.set(chaveTipologiaLinha(l, li, t, ti), usada);
      vgv += vgvTipologia({ ...t, quantidade: usada });
    });
  });
  return { porTipologia, vgv, usaFonteNova };
}

/**
 * Filtro por Grupo (`fase_label`) das linhas de receita, com a permuta física
 * reservada sobre o estudo INTEIRO antes de filtrar. Cada Grupo que fica no
 * filtro leva só as unidades permutadas que a reserva do estudo pôs nele, e a
 * soma dos Grupos filtrados um a um fecha com o estudo inteiro. Passe o
 * resultado com `permutaJaReservada: true`. Sem filtro, devolve as linhas
 * como estão (o motor reserva sozinho).
 */
export function receitasDoFiltroComPermuta(
  linhasReceita: any[], linhasCusto: any[], faseFiltro: string,
): { linhasReceita: any[]; permutaJaReservada: boolean } {
  if (!faseFiltro) return { linhasReceita, permutaJaReservada: false };
  const reservadas = linhasReceitaComPermutaReservada(linhasReceita, linhasCusto);
  return {
    linhasReceita: reservadas.filter((l: any) => (l.fase_label || '') === faseFiltro),
    permutaJaReservada: true,
  };
}

/**
 * #444: mesma transformação que `calcularFluxo` aplica às linhas de Receita
 * antes de calcular (reserva de permuta física escrita em
 * `unidades_permutadas`), exposta para quem valida fora do motor —
 * `validarContratacao`/`validarSafrasReceita` em `fluxo-invariantes.ts`
 * recebem as linhas CRUAS do banco e precisam da mesma fonte de permuta que
 * o motor usa, senão nunca reconciliam num estudo com permuta física.
 */
export function linhasReceitaComPermutaReservada(linhasReceita: any[], linhasCusto: any[]): any[] {
  const reservas = reservarPermutasFisicas(linhasReceita, linhasCusto);
  if (!reservas.usaFonteNova) return linhasReceita;
  return linhasReceita.map((l: any, li: number) => ({
    ...l,
    tipologias: (l.tipologias ?? []).map((t: any, ti: number) => ({
      ...t,
      unidades_permutadas: reservas.porTipologia.get(chaveTipologiaLinha(l, li, t, ti)) ?? 0,
    })),
  }));
}

export type CurvaPersonalizada = { mes: number; pct: number }[];

// ─────────────────────────────────────────────────────────────────
// 6A. Distribuição mensal de uma linha
// ─────────────────────────────────────────────────────────────────

/**
 * Distribui `total` ao longo de `duracaoMeses` a partir de `inicioMes`
 * (0-based), devolvendo um array de `prazoTotal` posições (zeros fora do
 * intervalo).
 *
 * - 'linear': total/duracao em cada mês
 * - curva personalizada: os percentuais da curva são reamostrados (interpolação
 *   linear do acumulado) para a duração real e normalizados para somar 100%.
 */
export function distribuirLinha(
  total: number,
  inicioMes: number,
  duracaoMeses: number,
  curva: 'linear' | CurvaPersonalizada,
  prazoTotal: number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const dur = Math.max(1, Math.round(duracaoMeses));
  const inicio = Math.max(0, Math.round(inicioMes));

  let pesos: number[];
  if (curva === 'linear' || !Array.isArray(curva) || curva.length === 0) {
    pesos = new Array(dur).fill(1 / dur);
  } else {
    pesos = reamostrarCurva(curva, dur);
  }

  for (let i = 0; i < dur; i++) {
    const idx = inicio + i; // mês 0-based coincide com o índice do array
    if (idx >= 0 && idx < saida.length) saida[idx] += total * pesos[i];
  }
  return saida;
}

/**
 * Reamostra uma curva de N pontos (% por mês) para `dur` meses via
 * interpolação linear do ACUMULADO, normalizando para somar 1.
 */
export function reamostrarCurva(curva: CurvaPersonalizada, dur: number): number[] {
  const ordenada = [...curva].sort((a, b) => n(a.mes) - n(b.mes));
  const brutos = ordenada.map((p) => Math.max(0, n(p.pct)));
  const somaBruta = brutos.reduce((s, x) => s + x, 0) || 1;
  // Acumulado da curva-fonte em N+1 nós: 0, c1, c1+c2, ... , 1
  const N = brutos.length;
  const acum: number[] = [0];
  for (let i = 0; i < N; i++) acum.push(acum[i] + brutos[i] / somaBruta);

  // Acumulado alvo avaliado em frações j/dur (interp. linear entre nós i/N).
  const acumEm = (f: number): number => {
    if (f <= 0) return 0;
    if (f >= 1) return 1;
    const pos = f * N;
    const i = Math.floor(pos);
    const frac = pos - i;
    return acum[i] + (acum[i + 1] - acum[i]) * frac;
  };
  const pesos: number[] = [];
  for (let j = 1; j <= dur; j++) pesos.push(acumEm(j / dur) - acumEm((j - 1) / dur));
  return pesos;
}

// ─────────────────────────────────────────────────────────────────
// Tipos do fluxo consolidado
// ─────────────────────────────────────────────────────────────────

export interface FluxoConfig {
  dataInicio: string | null;       // "mmm/AAAA" (ancora os rótulos; pode faltar)
  // #446: PISO do horizonte, nunca teto. Um prazo digitado pode ESTICAR o
  // fluxo; jamais encurtá-lo. Ausente ⇒ vale só o derivado.
  prazoMeses?: number;
  taxaDescontoAa: number;          // % a.a. para o VPL
  cronograma: EventoCrono[];
  linhasReceita: any[];            // { id, nome, fase_label, tipologias[], absorcao, fluxo_pagamento }
  linhasCusto: any[];              // { id, grupo, categoria, subcategoria, orcamento_*, curva_id, inicio_mes, duracao_meses }
  /**
   * As linhas de receita JÁ trazem a reserva da permuta física em
   * `unidades_permutadas`, feita sobre o estudo INTEIRO
   * (`receitasDoFiltroComPermuta`). Usado pelo filtro por Grupo: sem isto, o
   * motor reservaria de novo a quantidade permutada inteira dentro só dos
   * Grupos que sobraram no filtro, e descontaria a permuta duas vezes no
   * conjunto. Ausente: o motor reserva a partir das linhas de Custos.
   */
  permutaJaReservada?: boolean;
  curvas?: any[];                  // avancado_curvas (lookup de curva_id → valores)
  areaTerreno: number;             // m² (Premissas)
  // #834: imposto sobre a receita, RET ou padrão (`impostoDoEstudoAvancado`); nome por compatibilidade.
  ret?: ImpostoReceita;
  /**
   * #585: a taxa de tabela do ESTUDO, em % a.a. — `estudos.juros_tabela_aa_padrao`,
   * digitada na aba Viabilidade → Financeiro. **Obrigatória de propósito**: é
   * a única fonte da taxa desde a #585, e um campo opcional aqui deixaria a
   * suíte inteira verde se uma tela parasse de passá-la (classe de defeito
   * nº 1 do `CLAUDE.md`). Mesma disciplina do 5º parâmetro de
   * `validarSafrasReceita` (#444). `0` é resposta legítima — estudo sem juros
   * de tabela —, não ausência.
   */
  jurosTabelaAaEstudo: number;
  // #446: as operações de Funding, lidas SÓ para derivar o horizonte — o
  // motor de caixa não as simula (quem simula é `fundingDoEstudo`, depois).
  // Sem elas, uma operação que amortiza além do último evento operacional é
  // cortada, e `saldoFinal` passa a exibir um saldo truncado que não
  // corresponde a compromisso nenhum. Tipo estrutural, para não fechar ciclo
  // de import com `funding-motor.ts` — ver `OperacaoParaHorizonte`.
  operacoesFunding?: OperacaoParaHorizonte[];
}

export interface LinhaCalc {
  id: any;
  nome: string;
  grupo: 'receita' | 'terreno' | 'obra' | 'diretos' | 'indireto' | 'financeiro';
  faseLabel?: string;
  inicio: number;                  // 1º mês com valor (0-based; use duracao===0 p/ "sem valores")
  duracao: number;                 // nº de meses entre o 1º e o último valor (0 = sem valores)
  total: number;
  vpl: number;
  mensal: number[];
  itens?: LinhaCalc[];             // tipologias (receita) — sub-linhas
  // #238/#459: só em linha de Permuta financeira em % VGV. O motor calcula a
  // base ESCOLHIDA (os dois booleanos `permuta_financeira_deduzir_imposto`/
  // `_corretagem`) e a base OPOSTA (os dois booleanos invertidos), exposta
  // aqui para auditoria — generaliza a antiga oposição bruta×líquida para as
  // quatro combinações possíveis: a oposta de qualquer combinação é sempre
  // bem definida (inverte os dois flags), e reduz exatamente ao par
  // bruta/líquida quando a escolha é um dos dois extremos.
  permutaAlternativa?: { deduzirImposto: boolean; deduzirCorretagem: boolean; total: number };
}

/**
 * Quantiza uma série monetária sem deixar centavos "sumirem" no total: todos
 * os meses recebem duas casas e o resíduo fica no último mês não nulo. Assim,
 * a soma da linha é exatamente o total informado, inclusive em rateios.
 */
function quantizarSerieMonetaria(valores: number[], total?: number): number[] {
  const alvo = round2(total ?? valores.reduce((s, v) => s + v, 0));
  const ultimo = valores.reduce((idx, v, i) => Math.abs(v) > 1e-9 ? i : idx, -1);
  if (ultimo < 0) return valores.map(() => 0);
  let acumulado = 0;
  return valores.map((v, i) => {
    if (i === ultimo) return round2(alvo - acumulado);
    const q = round2(v);
    acumulado += q;
    return q;
  });
}

function quantizarLinhaMonetaria(linha: LinhaCalc, taxaAa: number): LinhaCalc {
  if (linha.itens?.length) {
    const itens = linha.itens.map((item) => quantizarLinhaMonetaria(item, taxaAa));
    const mensal = linha.mensal.map((_, i) => round2(itens.reduce((s, item) => s + (item.mensal[i] ?? 0), 0)));
    const total = round2(mensal.reduce((s, v) => s + v, 0));
    return { ...linha, itens, mensal, total, vpl: round2(vplFluxo(mensal, taxaAa)) };
  }
  const mensal = quantizarSerieMonetaria(linha.mensal, linha.total);
  const total = round2(mensal.reduce((s, v) => s + v, 0));
  return { ...linha, mensal, total, vpl: round2(vplFluxo(mensal, taxaAa)) };
}

// ─────────────────────────────────────────────────────────────────
// #229 — Taxonomia de grandezas (EVI-009 + emenda Calliandra 2026-08-01)
// ─────────────────────────────────────────────────────────────────
//
// Oito grandezas, sem nome ambíguo entre si. Desde a #283, todas têm valor no
// motor para linhas que optam pelo contrato canônico de componentes; linhas
// legadas preservam o cálculo anterior e expõem juros/carteira/repasse zerados.
//
//  1. VGV potencial          = `vgvTotal`          — produto inteiro, antes da permuta física
//  2. VGV vendável           = `vgvVendavel`        — potencial − permuta física (#195)
//     (nome correto de `receitaBrutaVgv`, preservado por compat — ver nota abaixo)
//  3. Valor bruto contratado = `vendaBrutaContratada` — Σ `vendaBrutaContratadaMensal` (#227)
//  4. Descontos              = `descontoComercial`    — Σ `descontoComercialMensal` (#227)
//  5. Valor contratado líquido = `vendaLiquidaContratada` — bruto − descontos (#227)
//  6. Receita Bruta          = `receitaBruta`        — Σ `recebimentoBrutoMensal` (#228);
//     "sem juros, Receita Bruta = vendas contratadas" (critério de aceite da #228) —
//     verificado em fluxo-caixa-motor.test.ts
//  7. Principal recebido     = `principalRecebidoMensal` — caixa sem juros
//  8. Juros                  = `jurosClientesMensal` / `jurosClientes`
//
// `receitaMensal`/`fluxoMensal` (o que efetivamente entra no fluxo) usam o
// RECEBIMENTO LÍQUIDO (`recebimentoLiquidoMensal`, #228) — Receita Bruta menos
// o imposto (RET). Nenhuma dessas oito grandezas é o mesmo número que outra;
// consumidor que precisar de mais de uma tem de nomear qual está lendo.
//
// ✅ #260 (2026-08-02): as séries de #227/#228 (`vendaBrutaContratadaMensal`,
// `descontoComercialMensal`, `vendaLiquidaContratadaMensal`,
// `recebimentoBrutoMensal`, `impostoMensal`, `recebimentoLiquidoMensal`) e os
// quatro totais agregados de `calcularFluxo` (`vendaBrutaContratada`,
// `descontoComercial`, `vendaLiquidaContratada`, `receitaBruta`) agora
// quantizam a 2 casas (`round2`, contrato C7) — a dívida técnica registrada
// na verificação da Fase 4 foi fechada aqui.
//
// ✅ #473 (2026-08-24): a corretagem (`corretagemMensal`) usava sempre VGV
// BRUTO (`vgvVendidoMensal`/`vgvLinha`) como base, enquanto a série canônica
// de contratação (`vendaBrutaContratadaMensal`) usa VGV VENDÁVEL — o corpo da
// #227 pedia uma função única para as duas, e a distinção "bruto" × "vendável"
// ficou explícita no NOME das funções: `vgvVendidoBrutoMensal` (permuta física
// inclusa) e `vgvVendidoVendavelMensal` (exclui a permuta física, mesma base de
// `vendaBrutaContratadaMensal`). `corretagemMensal` usa sempre a segunda.
// O Preço do Terreno em `distribuicao_modo: 'sales_revenue'` segue na base
// bruta (fora do escopo da base vendável).

export interface FluxoCalc {
  prazo: number;
  meses: string[];                 // rótulos "jan/27" (ou "M1" sem data)
  receitaMensal: number[];
  custoMensal: number[];
  fluxoMensal: number[];
  fluxoAcumulado: number[];
  vgvTotal: number;                // #229 — grandeza 1: VGV potencial
  vpl: number;
  tir: number | null;              // % a.a.
  paybackMes: number | null;       // índice 0-based no array mensal
  paybackData: string | null;      // "jul/2030"
  /** Só na visão por período, onde `paybackMes` é índice de coluna (`paybackPorPeriodo`). */
  paybackMesDoProjeto?: number;
  exposicaoMaxima: number;         // min(fluxoAcumulado) com piso em zero — nunca positivo
  /**
   * #456: mês (0-based) em que `exposicaoMaxima` ocorre —
   * `fluxoAcumulado.indexOf(exposicaoMaxima)`. Único lugar que calcula isto:
   * `frontend/fluxo-graficos.ts` lia por conta própria antes desta issue; ler
   * o campo em vez de recalcular evita a segunda fonte. `null` quando não há
   * exposição (`exposicaoMaxima === 0`: fluxo sem meses ou acumulado sempre >= 0).
   */
  mesExposicaoMaxima: number | null;
  vgvPermutaFisica: number;        // #188 — VGV atribuído às unidades permutadas (informativo)
  /**
   * #427 — total ISOLADO da dedução de Permuta financeira (`ePermutaFinanceira`),
   * já com o sinal ESTORNADO: positivo, pronto para SOMAR de volta ao Resultado
   * — o mesmo mecanismo de `Premissas e Resultados!P37 = P39 − P15 − P16` da
   * EVI. Soma direto de `calcDeducoesReceita` (que já filtra só essas linhas);
   * NÃO reconstruir por `Σ min(0, total)` sobre `linhasReceita` — funciona só
   * por acidente de sinal e quebra na primeira dedução nova. Zero quando não
   * há linha de permuta financeira.
   */
  permutaFinanceiraTotal: number;
  // #188/#229: nome histórico, MANTIDO por compatibilidade (8+ consumidores em
  // fluxo-tabela.ts/exportar.ts) — mas o valor NÃO é "Receita Bruta" no sentido
  // do EVI (recebimento em caixa); é VGV VENDÁVEL. Use `vgvVendavel` (idêntico,
  // nome correto) em código novo. O rótulo de UI já foi corrigido (fluxo-tabela.ts).
  receitaBrutaVgv: number;
  vgvVendavel: number;              // #229 — grandeza 2, alias correto de receitaBrutaVgv
  vendaBrutaContratada: number;     // #229 — grandeza 3: Σ vendaBrutaContratadaMensal
  descontoComercial: number;        // #229 — grandeza 4: Σ descontoComercialMensal
  vendaLiquidaContratada: number;   // #229 — grandeza 5: bruto − descontos
  vendaBrutaContratadaMensal: number[];
  descontoComercialMensal: number[];
  vendaLiquidaContratadaMensal: number[];
  receitaBruta: number;             // #229 — grandeza 6: Σ recebimentoBrutoMensal (#228)
  // #283: séries econômicas do contrato canônico por componentes. Em estudos
  // legados, `receitaBrutaMensal`/`principalRecebidoMensal` reproduzem o caixa
  // vigente e as séries novas ficam zeradas — nenhum resultado retroativo.
  receitaBrutaMensal: number[];
  principalRecebidoMensal: number[];
  jurosClientesMensal: number[];
  carteiraClientesMensal: number[];
  repasseMensal: number[];
  receitaPorComponenteMensal: SeriesComponentesReceita;
  carteiraPorComponenteMensal: SeriesComponentesCarteira;
  jurosClientes: number;
  carteiraClientesMaxima: number;
  mesCarteiraClientesMaxima: number | null;
  /** #851 — recebimentos por safra, somados entre as linhas canônicas (ver `RecebimentoPorSafra`). */
  recebimentoPorSafraMensal: RecebimentoPorSafra;
  // #237/#241: mesma Receita Bruta canônica, aberta por linha de receita e
  // tipologia. `linhasReceita` permanece sendo o recebimento líquido que
  // alimenta o fluxo (incluindo deduções de permuta financeira).
  linhasReceitaBruta: LinhaCalc[];
  linhasVendasContratadas: LinhaCalc[];
  linhasReceita: LinhaCalc[];
  linhasCusto: LinhaCalc[];
}

// ─────────────────────────────────────────────────────────────────
// 6B. Motor de receita
// ─────────────────────────────────────────────────────────────────

const INTERVALO_PERIODICIDADE: Record<string, number> = {
  mensal: 1, trimestral: 3, semestral: 6, anual: 12,
};

// #345: o Repasse é travado no 1º mês após o fim da Obra, em qualquer
// estudo (novo ou legado) — `fluxo_pagamento.repasse.apos_entrega_meses`
// persistido (se houver, de estudo legado) deixou de ser lido pelo motor.
const REPASSE_MESES_APOS_ENTREGA = 1;

/**
 * Normaliza um bloco de pagamento (Entrada / Parcelamento) para uma LISTA de
 * linhas. O modelo vigente (Lote 6 · #20) permite múltiplas linhas em cada
 * bloco; o legado guardava um único objeto — aqui ele vira uma lista de 1.
 */
export function normalizarLinhasPagamento(bloco: any): any[] {
  if (Array.isArray(bloco)) return bloco.filter(Boolean);
  if (bloco && typeof bloco === 'object') return [bloco];
  return [];
}

/**
 * #190/#191: nº de parcelas do parcelamento "Ao longo da obra", fixo pela
 * duração do evento `obra` do Cronograma e pela PERIODICIDADE da linha:
 *
 *     nº de parcelas = max(1, floor(duração da obra / intervalo))
 *
 * Mensal (intervalo 1) → uma parcela por mês de obra (regra do #190, que este
 * caso geral reproduz exatamente). Trimestral/Semestral/Anual (3/6/12) → uma a
 * cada `intervalo` meses (#191). O RESTO da divisão não vira parcela: obra de
 * 10 meses em Trimestral dá 3 parcelas (meses 0, 3, 6) e sobra 1 mês sem
 * vencimento — é a regra pedida na issue, não arredondamento acidental.
 *
 * É o número que a tela mostra no campo "Nº parcelas" (travado) e o mesmo que
 * `vencimentosAoLongoObra` distribui, para não haver duas fontes de verdade.
 * Obra ausente, sem duração, ou duração menor que um intervalo → 1 parcela.
 */
export function parcelasAoLongoObra(cronograma: EventoCrono[], periodicidade?: string): number {
  const obra = cronograma.find((e) => e.evento === 'obra');
  const dur = Math.max(0, Math.round(n(obra?.duracao_meses)));
  const intervalo = INTERVALO_PERIODICIDADE[periodicidade ?? 'mensal'] ?? 1;
  return Math.max(1, Math.floor(dur / intervalo));
}

/**
 * #190/#191: meses de vencimento do parcelamento "Ao longo da obra".
 *
 * ANTES: as parcelas saíam do mês da venda (`fimObra − mesVenda` parcelas, uma
 * por mês a partir de `mesVenda + 1`), então CADA mês de venda gerava um número
 * diferente de parcelas — não existia um "nº de parcelas" único para exibir na
 * tela, e o campo ficava travado e vazio. A periodicidade era simplesmente
 * ignorada neste ramo: Trimestral/Semestral/Anual pagavam todo mês (#191).
 *
 * AGORA os vencimentos saem do CRONOGRAMA DA OBRA: o primeiro no `inicio_mes`
 * e os demais a cada `intervalo` meses (1/3/6/12 conforme a periodicidade),
 * `parcelasAoLongoObra` vencimentos ao todo — independentes do mês da venda. O
 * parcelamento acompanha o andamento da obra, que é o que "ao longo da obra"
 * significa.
 *
 * Venda depois do início da obra: parcelas já vencidas não são recuperadas — a
 * primeira cai no primeiro vencimento **≥ mês da venda** e o total é repartido
 * entre os vencimentos restantes (o valor da parcela sobe; a receita se
 * conserva). Venda depois do último vencimento, obra sem duração ou sem evento
 * de obra: 1 parcela no mês da venda.
 */
export function vencimentosAoLongoObra(
  cronograma: EventoCrono[],
  mesVenda: number,
  periodicidade?: string,
): number[] {
  const obra = cronograma.find((e) => e.evento === 'obra');
  const dur = Math.max(0, Math.round(n(obra?.duracao_meses)));
  if (!obra || dur <= 0) return [mesVenda];
  const intervalo = INTERVALO_PERIODICIDADE[periodicidade ?? 'mensal'] ?? 1;
  const meses = vencimentosDesdeInicio(n(obra.inicio_mes), dur, intervalo, mesVenda);
  return meses.length > 0 ? meses : [mesVenda];
}

/** Os vencimentos a cada `intervalo` meses desde `inicio`, só os que caem no mês da venda ou depois. */
function vencimentosDesdeInicio(inicio: number, duracao: number, intervalo: number, mesVenda: number): number[] {
  const nParc = Math.max(1, Math.floor(duracao / intervalo));
  return Array.from({ length: nParc }, (_, k) => inicio + k * intervalo).filter((mes) => mes >= mesVenda);
}

// ─────────────────────────────────────────────────────────────────
// 6B.1 Série canônica de contratação — bruto / desconto / líquido (#227)
// ─────────────────────────────────────────────────────────────────
//
// Três grandezas distintas, todas em meses relativos, SEM juros futuros:
//  - venda BRUTA contratada = área vendável × %absorção do mês × preço/m²;
//  - desconto comercial = abatimento sobre a parcela de ENTRADA (à vista),
//    quando configurado (`entrada[].descontoPct`) — série própria, nunca
//    embutida multiplicativamente no recebível;
//  - venda LÍQUIDA contratada = bruto − desconto.
// É a fonte única reusada pela baixa de estoque, pela corretagem (base = bruto,
// decisão do autor 2026-08-01) e pelas safras (#232+). `receitaMensalLinha`
// usa `vendaBrutaContratadaMensal` como a "venda" de cada mês e aplica o
// desconto na formação do recebível — ver ali.

/** #227: venda BRUTA contratada de uma linha/fase, por mês — SEM desconto e SEM
 * juros futuros. Usa o VGV VENDÁVEL (#195): permuta física não contrata caixa. */
export function vendaBrutaContratadaMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const vgv = vgvVendavelLinha(linha?.tipologias ?? []);
  if (vgv <= 0) return saida;
  const abs = absorcaoMensal(linha?.absorcao ?? { modo: 'linear' }, cronograma);
  if (!abs) return saida;
  for (let i = 0; i < abs.pcts.length; i++) {
    const idx = abs.inicio + i; // mês 0-based coincide com o índice
    if (idx >= 0 && idx < saida.length) saida[idx] += (vgv * abs.pcts[i]) / 100;
  }
  return saida.map(round2); // #260 — C7
}

// ─────────────────────────────────────────────────────────────────
// #457: livro de estoque — área (m²), unidades e VSO
// ─────────────────────────────────────────────────────────────────
//
// Camada 2 do invariante de conservação (#429): a EVI carrega um livro de
// estoque (`cfINC!M/N`) que o app não carregava — foi a ausência dele que
// deixou R$ 2.007.856,95 sumirem em silêncio no estudo 6. As séries abaixo
// derivam SÓ das tipologias já carregadas e da mesma `absorcaoMensal` usada
// por `vendaBrutaContratadaMensal` — nenhum input novo, nenhum número
// financeiro muda.
//
// Semente e timing seguem a EVI (BRIEF-EVI.md T4, `Areas e Precos!F14` e
// `cfINC!G19`), não o critério original da issue (que partia da área já
// líquida e teria baixado a permuta duas vezes):
//  - a semente é a área privativa TOTAL da linha (`areaTotalLinha`), não a
//    "área de venda" já líquida — essa é RESULTADO (`F17 = F14 − F18`);
//  - a permuta física baixa o estoque integralmente no mês do LANÇAMENTO
//    (`cfINC!G/H`), não no início do período de absorção (que, havendo
//    Pré-lançamento, vem antes).
//
// Contrato C7: nenhuma destas séries é monetária — carregam precisão plena
// e NÃO são quantizadas a 2 casas (diferente de `vendaBrutaContratadaMensal`
// acima). Unidades são fracionárias no cálculo; a exibição arredonda.

/** Mês ABSOLUTO (0-based, mesma base dos arrays mensais) em que a permuta
 * física baixa o estoque — o mês do Lançamento (`cfINC!G/H`). `null` sem
 * evento de Lançamento no cronograma (mesma guarda de `faixasAbsorcao`). */
function mesLancamento(cronograma: EventoCrono[]): number | null {
  const lanc = (cronograma ?? []).find((e) => e.evento === 'lancamento');
  return lanc ? Math.max(0, Math.round(n(lanc.inicio_mes))) : null;
}

/** #457: área vendida mensal (m²) de uma linha — espelha
 * `vendaBrutaContratadaMensal`, trocando o VGV vendável pela ÁREA vendável
 * (`areaVendavelLinha`). Sem arredondamento — derivada não monetária (C7). */
export function areaVendidaMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const area = areaVendavelLinha(linha?.tipologias ?? []);
  if (area <= 0) return saida;
  const abs = absorcaoMensal(linha?.absorcao ?? { modo: 'linear' }, cronograma);
  if (!abs) return saida;
  for (let i = 0; i < abs.pcts.length; i++) {
    const idx = abs.inicio + i;
    if (idx >= 0 && idx < saida.length) saida[idx] += (area * abs.pcts[i]) / 100;
  }
  return saida;
}

/** #457: unidades vendidas mensal de uma linha — mesma distribuição de
 * `areaVendidaMensal`, em unidades vendáveis (`unidadesVendaveisLinha`). Sem
 * oráculo na planilha (a EVI não tem coluna de unidades, BRIEF-EVI.md T4);
 * assegura coerência interna com `areaVendidaMensal`, não paridade externa. */
export function unidadesVendidasMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const unidades = unidadesVendaveisLinha(linha?.tipologias ?? []);
  if (unidades <= 0) return saida;
  const abs = absorcaoMensal(linha?.absorcao ?? { modo: 'linear' }, cronograma);
  if (!abs) return saida;
  for (let i = 0; i < abs.pcts.length; i++) {
    const idx = abs.inicio + i;
    if (idx >= 0 && idx < saida.length) saida[idx] += (unidades * abs.pcts[i]) / 100;
  }
  return saida;
}

/** #457: valor SEMENTE do livro de estoque (m²) de uma linha — a área
 * privativa TOTAL, antes de qualquer baixa (permuta ou venda). Ver
 * `estoqueM2Mensal` para o saldo mês a mês. */
export function estoqueM2Semente(linha: any): number {
  return areaTotalLinha(linha?.tipologias ?? []);
}

/** #457: estoque em m² ao FIM de cada mês de uma linha — `estoqueM2Semente`
 * menos a permuta física (baixada integralmente no mês do Lançamento) menos
 * `areaVendidaMensal` acumulada. Fecha em 0 (tolerância de ponto flutuante)
 * quando a absorção soma 100%; sobra > 0 quando ela não fecha — é o mesmo
 * resíduo visível que faltava no estudo 6 (#429). */
export function estoqueM2Mensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const permuta = areaPermutaFisicaLinha(linha?.tipologias ?? []);
  const vendida = areaVendidaMensal(linha, cronograma, prazoTotal);
  const mesBaixa = mesLancamento(cronograma);
  let saldo = estoqueM2Semente(linha);
  for (let mes = 0; mes < saida.length; mes++) {
    if (mesBaixa !== null && mes === mesBaixa) saldo -= permuta;
    saldo -= vendida[mes];
    saida[mes] = saldo;
  }
  return saida;
}

/** #457: VSO mensal de uma linha = vendas do mês ÷ estoque disponível no
 * INÍCIO do mês (antes da baixa do próprio mês, depois da permuta já baixada
 * nos meses anteriores/no mês do Lançamento). `0` quando o estoque de início
 * é `<= 0` — nunca `NaN`/divisão por zero. Sem oráculo na planilha
 * (BRIEF-EVI.md T4: a EVI não calcula VSO) — verifica coerência interna. */
export function vsoMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const permuta = areaPermutaFisicaLinha(linha?.tipologias ?? []);
  const vendida = areaVendidaMensal(linha, cronograma, prazoTotal);
  const mesBaixa = mesLancamento(cronograma);
  let saldo = estoqueM2Semente(linha);
  for (let mes = 0; mes < saida.length; mes++) {
    if (mesBaixa !== null && mes === mesBaixa) saldo -= permuta;
    saida[mes] = saldo > 0 ? vendida[mes] / saldo : 0;
    saldo -= vendida[mes];
  }
  return saida;
}

/**
 * #227: desconto comercial mensal de uma linha — soma, mês a mês, o abatimento
 * configurado em cada linha de Entrada (`entrada[].descontoPct`, ex.: 5% no
 * pagamento à vista) sobre a fração da venda bruta que cabe a essa entrada.
 * Sem `entrada[]` configurada (fluxo_pagamento ausente/legado sem desconto),
 * a série é zero — nenhum estudo existente muda de valor.
 */
export function descontoComercialMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
): number[] {
  const bruto = vendaBrutaContratadaMensal(linha, cronograma, prazoTotal);
  const saida = new Array<number>(bruto.length).fill(0);
  if (Array.isArray(linha?.fluxo_pagamento?.componentes)) {
    const obra = cronograma.find((e) => e.evento === 'obra');
    const mesEntrega = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : 0;
    const componentes = componentesPagamento(linha.fluxo_pagamento, cronograma, jurosTabelaAaEstudo);
    // #460: mesma política de resíduo que `recebiveisComponentesLinha` lê da
    // linha — o desconto comercial só se aplica a componentes `imediato`, mas
    // a LISTA de componentes efetivos da safra (quem vira `imediato` por
    // N_s ≤ 0) tem de ser a mesma dos dois caminhos.
    const residuoAteMarco: ResiduoAteMarco = linha?.fluxo_pagamento?.residuoAteMarco ?? 'imediato';
    for (let safra = 0; safra < bruto.length; safra++) {
      if (bruto[safra] <= 0) continue;
      const efetivos = componentesIntegradosSafra(componentes, safra, mesEntrega, residuoAteMarco);
      const partes = partesDaSafra(efetivos, bruto[safra]);
      efetivos.forEach((c, i) => {
        if (c.tipo === 'imediato' && c.descontoPct > 0) {
          saida[safra] += partes[i] * (c.descontoPct / 100);
        }
      });
    }
    return saida.map(round2);
  }
  const entradas = normalizarLinhasPagamento(linha?.fluxo_pagamento?.entrada);
  if (entradas.length === 0) return saida;
  for (let i = 0; i < bruto.length; i++) {
    if (bruto[i] <= 0) continue;
    for (const e of entradas) {
      const parcela = bruto[i] * (n(e?.pct) / 100);
      if (parcela > 0 && n(e?.descontoPct) > 0) saida[i] += parcela * (n(e.descontoPct) / 100);
    }
  }
  return saida.map(round2); // #260 — C7
}

/** #227: venda LÍQUIDA contratada = bruta − desconto comercial. */
export function vendaLiquidaContratadaMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
): number[] {
  const bruto = vendaBrutaContratadaMensal(linha, cronograma, prazoTotal);
  const desconto = descontoComercialMensal(linha, cronograma, prazoTotal, jurosTabelaAaEstudo);
  return bruto.map((v, i) => round2(v - desconto[i])); // #260 — C7
}

/** % do Repasse = 100 − Σ(entrada) − Σ(parcelas), derivado (Lote 6 · #20). */
export function pctRepasseDerivado(fp: any): number {
  const somaEntrada = normalizarLinhasPagamento(fp?.entrada).reduce((s, e) => s + n(e?.pct), 0);
  const somaParcelas = normalizarLinhasPagamento(fp?.parcelas).reduce((s, p) => s + n(p?.pct), 0);
  return Math.max(0, 100 - somaEntrada - somaParcelas);
}

/**
 * #850 — o destino do saldo de chaves, lido do espelho legado
 * (`fluxo_pagamento.repasse`): quanto dele (% do SALDO, não do total) vai ao
 * banco no repasse, e em que prazo a carteira própria amortiza o resto.
 *
 * Ausente = 100% banco — o comportamento anterior à #850, que é o de todo
 * plano já gravado. Valor fora de [0, 100] é corrigido para a borda, e prazo
 * inválido cai em 1 parcela: este leitor alimenta o motor, e quem RECUSA a
 * digitação é `erroFormularioPagamento`.
 */
export function destinoSaldoChaves(fp: any): { pctBanco: number; prazoMeses: number; carenciaMeses: number } {
  const r = fp?.repasse;
  // Fail-closed (armadilha 14 do `CLAUDE.md`): só NÚMERO vale. `Number('')`,
  // `Number(false)` e `Number([])` valem 0 — lidos assim, um `pct_banco` sujo
  // mandaria o saldo inteiro para a carteira. Qualquer coisa que não seja um
  // número no domínio cai no comportamento de antes da #850 (100% banco), e
  // quem recusa a escrita é `erroDestinoSaldoChaves`.
  const objeto = r !== null && typeof r === 'object' && !Array.isArray(r) ? r : {};
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const pctBanco = num(objeto.pct_banco) && objeto.pct_banco >= 0 && objeto.pct_banco <= 100
    ? objeto.pct_banco : 100;
  const prazo = objeto.carteira_parcelas;
  const carencia = objeto.carteira_carencia_meses;
  return {
    pctBanco,
    prazoMeses: num(prazo) && Number.isInteger(prazo) && prazo >= 1 ? prazo : 1,
    carenciaMeses: num(carencia) && Number.isInteger(carencia) && carencia >= 0 ? carencia : 0,
  };
}

// ─────────────────────────────────────────────────────────────────
// #230 — Contrato de componentes de pagamento (EVI-010 + emenda Calliandra)
// ─────────────────────────────────────────────────────────────────
//
// Substitui o modelo rígido por rótulo comercial (à vista / tabela curta /
// tabela longa) por QUATRO REGRAS ECONÔMICAS, a mesma taxonomia do oráculo
// dourado (`frontend/fixtures/calliandra-golden.ts`, #220):
//
//  - `imediato`     — pago no mês da contratação, com desconto comercial (#227).
//  - `prazo_fixo`   — N parcelas iguais para toda safra; 1º vencimento em
//                     `s + defasagemMeses` (default 1, salvo legado de entrada
//                     parcelada, que usa 0 — 1ª parcela no próprio mês).
//  - `ate_marco`    — parcelas de `s + defasagemMeses` até um MARCO fixo M;
//                     N_s = M − s varia com a safra (implementado em #232+).
//  - `concentrado`  — pagamento único num mês fixo (repasse/liquidação).
//
// ESTRATÉGIA CONSERVADORA (corpo da #230): definir o shape canônico → criar o
// normalizador do dado ATUAL → preservar a leitura legada → só migrar
// persistência se o ganho justificar. A #230 entregou o TIPO e o ADAPTER
// (`componentesDoLegado`); a matemática de safra/PMT veio em #232+; e a #283
// LIGOU as duas ao fluxo consolidado. Hoje `recebimentoBrutoMensal` (:1335)
// consulta `recebiveisComponentesLinha` PRIMEIRO e só cai no motor legado
// (`entrada`/`parcelas`/`repasse`) quando a linha não tem
// `fluxo_pagamento.componentes` persistido.

/** Componente de pagamento — 4 regras econômicas, campos mínimos da #230. */
export type ComponentePagamento =
  | {
      tipo: 'imediato';
      participacaoPct: number;
      descontoPct: number;
      rotulo?: string;
    }
  | {
      tipo: 'prazo_fixo';
      participacaoPct: number;
      sinalPct: number;
      prazoMeses: number;
      defasagemMeses: number;      // 1º vencimento = s + defasagemMeses (default 1)
      intervaloMeses?: number;     // 3, 6 ou 12 meses entre as parcelas; sem ele, mensal
      taxaMensal: number;
      jurosNoMesDaContratacao: boolean; // default false (#234)
      rotulo?: string;
    }
  | {
      tipo: 'ate_marco';
      participacaoPct: number;
      sinalPct: number;
      marcoMes: number;            // N_s = marcoMes − s (#233)
      // Vence a cada `intervaloMeses` (1, 3, 6 ou 12) a partir de `inicioMes` (o início da
      // obra), como no plano antigo. Os dois juntos; sem eles, todo mês a partir da venda.
      intervaloMeses?: number;
      inicioMes?: number;
      defasagemMeses: number;
      taxaMensal: number;
      jurosNoMesDaContratacao: boolean;
      rotulo?: string;
    }
  | {
      tipo: 'concentrado';
      participacaoPct: number;
      mesPagamento: number;
      taxaMensal: number;           // #234: juros entre a safra e o pagamento (0 = repasse legado)
      rotulo?: string;
      // Só em cópia de cálculo, nunca persistido: o repasse estava configurado
      // antes desta venda e é pago no mês dela (`componentesEfetivosSafra`).
      antecipadoParaVenda?: true;
    }
  | {
      // #850 — a parte do saldo de chaves que NÃO vai ao banco: a empresa fica
      // com a carteira e financia o comprador direto (o caso comum de
      // loteamento). Os juros de tabela correm da safra até o mês anterior ao
      // 1º vencimento — como no `concentrado` —, e dali o saldo amortiza em
      // Price, `prazoMeses` parcelas. O 1º vencimento é ABSOLUTO, ancorado no
      // marco (fim da obra), e não relativo à venda como no `prazo_fixo`:
      // `max(marcoMes + 1 + carenciaMeses, safra + 1)` (`primeiroVencimentoCarteira`).
      tipo: 'carteira_pos_marco';
      participacaoPct: number;
      marcoMes: number;
      carenciaMeses: number;
      prazoMeses: number;
      taxaMensal: number;
      rotulo?: string;
    };

// ─────────────────────────────────────────────────────────────────
// #428 — juros de tabela do plano: UMA taxa por Grupo (decisão D-Q02)
// ─────────────────────────────────────────────────────────────────
//
// A EVI Urbitá pratica juros de tabela em toda venda a prazo
// (`Premissas e Resultados!H14`, `ClienteJurosAA = 12,5% a.a.`). A matemática
// já estava ligada — `calcularRecebiveisComponentes` consome `taxaMensal` —,
// mas não havia onde digitar a taxa: `componentesDoLegado` escrevia `0` nos
// quatro caminhos. Estas três funções são a ponte entre o número que o usuário
// digita (% a.a.) e o que o motor consome (taxa mensal).

/**
 * Taxa anual de tabela DIGITADA (em pontos percentuais) → taxa mensal
 * equivalente, pela composição da EVI: `i_m = (1 + i_aa)^(1/12) − 1`.
 * **Nunca `i_aa / 12`** — a planilha define `ClienteJurosAM` como fórmula
 * composta pura, sem arredondamento (12,5% a.a. → 0,00986358055321146).
 *
 * Contrato C7: `taxaMensal` é derivada NÃO monetária. O retorno carrega
 * precisão plena e não é arredondado aqui nem na persistência; quem arredonda
 * é só a exibição.
 */
export function taxaMensalDeAnual(anualPct: number): number {
  const aa = Number(anualPct);
  if (!Number.isFinite(aa) || aa === 0) return 0;
  // Revisao da #428, B2 — fora do dominio (queda de mais de 100% ao ano) a base
  // `1 + aa/100` fica negativa e `Math.pow` com expoente fracionario devolve
  // NaN. NaN NAO fica contido: `JSON.stringify(NaN)` e `null`, entao um unico
  // "Aplicar" gravaria `taxaMensal: null` em todo componente financiado e
  // apagaria a taxa persistida sem aviso — a classe de defeito da #431 de volta
  // por esta porta. Quem barra a digitacao e `erroFormularioPagamento`; este
  // `return` existe para que nem um caminho NOVO consiga persistir o NaN.
  if (aa <= -100) return 0;
  return Math.pow(1 + aa / 100, 1 / 12) - 1;
}

/** O caminho de volta: taxa mensal → % a.a. equivalente, `(1 + i_m)^12 − 1`. */
export function taxaAnualDeMensal(mensal: number): number {
  const m = Number(mensal);
  if (!Number.isFinite(m) || m === 0) return 0;
  return (Math.pow(1 + m, 12) - 1) * 100;
}

/**
 * A taxa de tabela do estudo, em taxa MENSAL — o que todo componente
 * financiado passa a carregar.
 *
 * ⚠️ **#585 supersede a granularidade da #428/#477, por decisão do autor de
 * 2026-08-26:** *"campo juros de tabela funciona para todos os imóveis
 * igualmente e o valor não é inserido aqui. será na aba financeiro"*. A taxa
 * deixou de ser do PLANO (uma por Grupo, D-Q02) e passou a ser do ESTUDO —
 * uma só, digitada em Viabilidade → Financeiro
 * (`estudos.juros_tabela_aa_padrao`).
 *
 * Quem for "arrumar" isto de volta para uma taxa por Grupo: a taxa única é o
 * pedido, não um descuido. O que a #428 chamava de duas fontes com
 * precedência — a chave `fluxo_pagamento.juros_tabela_aa` e a derivação a
 * partir da primeira `taxaMensal` persistida — **não existe mais**: as duas
 * eram leituras por linha de receita, e não há mais taxa por linha para ler.
 * A chave legada segue nos JSONs já gravados e é INERTE; `fluxoPagamentoParaSalvar`
 * a descarta na primeira escrita de cada linha.
 *
 * O custo declarado da decisão: a EVI Urbitá pratica taxas diferentes para
 * Residencial × Não Residencial, e esse cenário **deixa de ser representável**
 * — era exatamente o que o aviso de múltiplas taxas do modal servia.
 */
/**
 * Os tipos de componente que CARREGAM taxa — os financiados. `imediato` fica
 * de fora: paga no mês da venda e não tem juros a receber.
 *
 * ⚠️ É uma allowlist, e não `tipo !== 'imediato'`, de propósito. A negação
 * dava taxa a componente com `tipo` ausente, `null` ou desconhecido — dado que
 * `validarFluxoPagamento` barra hoje, mas que pode existir persistido de antes
 * da validação. Sob a regra anterior (presença da chave `taxaMensal`) esse
 * dado NÃO recebia taxa; a negação teria mudado isso em silêncio. A allowlist
 * fecha nos dois sentidos: tipo conhecido e financiado recebe, todo o resto
 * não.
 */
export const TIPOS_FINANCIADOS: ReadonlySet<string> = new Set(['prazo_fixo', 'ate_marco', 'concentrado', 'carteira_pos_marco']);

export function taxaMensalDoEstudo(jurosTabelaAaEstudo: number): number {
  return taxaMensalDeAnual(Number(jurosTabelaAaEstudo) || 0);
}

/**
 * Adapter do JSON legado (`fluxo_pagamento`: `entrada[]`/`parcelas[]`/
 * `repasse`) para o contrato de componentes (#230). Leitura pura, sem
 * persistência — não substitui `normalizarLinhasPagamento` nem
 * `pctRepasseDerivado`, que continuam sendo o que o motor usa até #232+
 * migrar o cálculo para os componentes.
 *
 * Mapeamento (preserva 100% da semântica atual):
 *  - cada linha de `entrada` com `parcelas ≤ 1` → `imediato` (paga no mês da
 *    venda, com o desconto de #227); com `parcelas > 1` → `prazo_fixo` com
 *    `defasagemMeses = 0` (1ª parcela NO mês da venda, como hoje — distinto
 *    do padrão `1` de uma tabela curta/longa nova, #232+);
 *  - cada linha de `parcelas` com `ao_longo_obra` → `ate_marco`, com
 *    `marcoMes` = fim do evento Obra do cronograma (o "marco" de hoje); se a
 *    parcela é trimestral, semestral ou anual, ou se a linha é de um plano
 *    antigo (`desdeInicioObra`, posto pela janela), leva também `intervaloMeses`
 *    e `inicioMes`, para o calendário do caixa não mudar ao aplicar o plano;
 *    sem `ao_longo_obra` → `prazo_fixo` com `defasagemMeses` = a periodicidade
 *    (1/3/6/12, conforme hoje) e 1ª parcela em `s + intervalo`; a não mensal
 *    leva também `intervaloMeses` — menos a de um componente gravado sem ele
 *    (`mensalAposCarencia`, posto pelo formulário), que segue como está;
 *  - `repasse` (% derivado) → `concentrado`, no mês fixo (fim da Obra +
 *    `REPASSE_MESES_APOS_ENTREGA`, travado em 1 — #345).
 * Sem `fluxo_pagamento` (null/legado sem config) → um único `imediato` de
 * 100%, sem desconto — o "recebe à vista no mês da venda" de hoje.
 */
export function componentesDoLegado(
  fluxoPagamento: any,
  cronograma: EventoCrono[],
  // #585: OBRIGATÓRIO. Omitir vira TS2554, não silêncio — é a defesa da classe
  // de defeito nº 1 do `CLAUDE.md` (o defeito mora na fiação), no mesmo padrão
  // que a #444 aplicou a `validarSafrasReceita`. Com um parâmetro opcional,
  // apagar a ligação entre o campo da aba Financeiro e o motor deixaria a
  // suíte inteira verde.
  jurosTabelaAaEstudo: number,
): ComponentePagamento[] {
  const fp = fluxoPagamento ?? null;
  if (!fp) return [{ tipo: 'imediato', participacaoPct: 100, descontoPct: 0 }];

  // #585: a taxa de tabela do ESTUDO, a MESMA em todos os componentes
  // financiados de todas as linhas de receita. Ela chega pelo TERCEIRO
  // argumento, obrigatório — a #428 a lia do primeiro (o próprio
  // `fluxo_pagamento`) justamente porque era uma taxa por plano; deixar de
  // lê-la de lá é a mudança.
  const taxaMensal = taxaMensalDoEstudo(jurosTabelaAaEstudo);

  const componentes: ComponentePagamento[] = [];

  for (const e of normalizarLinhasPagamento(fp.entrada)) {
    const nParc = Math.max(1, Math.round(n(e?.parcelas) || 1));
    if (nParc <= 1) {
      componentes.push({ tipo: 'imediato', participacaoPct: n(e?.pct), descontoPct: n(e?.descontoPct) });
    } else {
      // #455: Entrada parcelada NÃO ganhou campo de sinal — a issue é
      // "sinal na contratação por componente PARCELADO" (a seção
      // "Parcelamento" do modal), e Entrada já é, ela própria, o adiantamento
      // da venda (% do TOTAL, não deste componente). Sobrepor os dois
      // conceitos na mesma linha confundiria a distinção que a tela agora
      // explicita. `sinalPct` fica 0, como sempre — decisão declarada, não
      // esquecida.
      componentes.push({
        tipo: 'prazo_fixo', participacaoPct: n(e?.pct), sinalPct: 0, prazoMeses: nParc,
        defasagemMeses: 0, taxaMensal, jurosNoMesDaContratacao: false, rotulo: 'entrada (legado)',
      });
    }
  }

  const obra = cronograma.find((ev) => ev.evento === 'obra');
  const fimObra = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : 0;

  for (const p of normalizarLinhasPagamento(fp.parcelas)) {
    // #455: o sinal é % DESTE componente (Parcelamento), lido direto da linha
    // do espelho — ao contrário de `taxaMensal` (#428, um valor por PLANO
    // inteiro, `juros_tabela_aa`), `sinalPct` é por LINHA, então não precisa
    // do eixo "foi editado": o espelho já sabe dizê-lo, e `CAMPOS_DO_ESPELHO`
    // em `fluxo-pagamento-editor.ts` o trata como qualquer outro campo direto
    // (`pct`, `descontoPct`, ...), não mais como campo só-canônico.
    if (p?.ao_longo_obra) {
      const intervaloObra = INTERVALO_PERIODICIDADE[p?.periodicidade] ?? 1;
      componentes.push({
        tipo: 'ate_marco', participacaoPct: n(p?.pct), sinalPct: n(p?.sinalPct), marcoMes: fimObra,
        defasagemMeses: 1, taxaMensal, jurosNoMesDaContratacao: false, rotulo: 'ao longo da obra (legado)',
        ...(intervaloObra > 1 || p?.desdeInicioObra === true ? { intervaloMeses: intervaloObra, inicioMes: inicioDaObra(obra, fimObra) } : {}),
      });
    } else {
      const intervalo = INTERVALO_PERIODICIDADE[p?.periodicidade] ?? 1;
      componentes.push({
        tipo: 'prazo_fixo', participacaoPct: n(p?.pct), sinalPct: n(p?.sinalPct),
        prazoMeses: Math.max(1, Math.round(n(p?.parcelas) || 1)),
        defasagemMeses: intervalo, taxaMensal, jurosNoMesDaContratacao: false,
        ...(intervalo > 1 && p?.mensalAposCarencia !== p?.periodicidade ? { intervaloMeses: intervalo } : {}),
        rotulo: `parcelamento ${p?.periodicidade ?? 'mensal'} (legado)`,
      });
    }
  }

  const pctRepasse = pctRepasseDerivado(fp);
  if (pctRepasse > 0) {
    // #850: o saldo de chaves se divide entre o banco (o `concentrado` de
    // sempre) e a carteira própria. Sem `repasse.pct_banco` no espelho a
    // divisão é 100/0 — exatamente o componente que este adaptador sempre
    // produziu, para todo plano gravado antes da #850.
    //
    // ⚠️ Sem `round2`: percentual é derivada NÃO monetária (contrato C7) e
    // carrega precisão plena. E com 100% banco o `concentrado` recebe
    // `pctRepasse` CRU, pelo atalho — a mesma participação de antes, bit a bit,
    // inclusive para percentual com mais de duas casas (33,333% de entrada →
    // 66,667% de repasse, não 66,67%). Achado de revisão.
    const destino = destinoSaldoChaves(fp);
    const pctBanco = destino.pctBanco >= 100 ? pctRepasse : pctRepasse * destino.pctBanco / 100;
    const pctCarteira = pctRepasse - pctBanco;
    if (pctBanco > 0) {
      const mesRepasse = fimObra + REPASSE_MESES_APOS_ENTREGA;
      componentes.push({ tipo: 'concentrado', participacaoPct: pctBanco, mesPagamento: mesRepasse, taxaMensal, rotulo: 'repasse (legado)' });
    }
    if (pctCarteira > 0) {
      componentes.push({
        tipo: 'carteira_pos_marco', participacaoPct: pctCarteira, marcoMes: fimObra,
        carenciaMeses: destino.carenciaMeses, prazoMeses: destino.prazoMeses, taxaMensal,
        rotulo: 'carteira própria',
      });
    }
  }

  return componentes;
}

/** O mês em que a obra começa; sem obra ou sem duração, o próprio fim dela. */
function inicioDaObra(obra: EventoCrono | undefined, fimObra: number): number {
  return obra ? Math.max(0, Math.min(n(obra.inicio_mes), fimObra)) : 0;
}

/**
 * Resolve o único contrato de domínio da #230. Novos estudos podem persistir
 * `fluxo_pagamento.componentes`; estudos existentes seguem pelo adaptador
 * legado, sem alteração de resultado. Desde a #283, o motor real consome o
 * contrato canônico quando ele está explicitamente persistido na linha.
 */
export function componentesPagamento(
  fluxoPagamento: any,
  cronograma: EventoCrono[],
  // #585: OBRIGATÓRIO — ver a nota em `componentesDoLegado`.
  jurosTabelaAaEstudo: number,
): ComponentePagamento[] {
  // #585: este é o ponto em que a taxa do estudo entra no caminho de LEITURA —
  // e é por ele que ela vale para linha existente também, o coração da issue.
  //
  // ⚠️ Não é o único produtor de `taxaMensal`, e dizer que era seria falso:
  // `componentesDoLegado` (logo acima) faz o mesmo bake-in e tem um chamador
  // direto FORA daqui — `componentesParaSalvar`, em
  // `frontend/fluxo-pagamento-editor.ts`, que é o caminho de ESCRITA. São dois
  // produtores, coordenados só porque ambos recebem `jurosTabelaAaEstudo` em
  // todo call site. Quem for acrescentar um terceiro precisa saber disso.
  //
  // Sem o override abaixo, editar o campo da aba Financeiro não mudaria nada
  // em nenhuma linha já gravada: desde a #248 toda linha editada persiste
  // `fluxo_pagamento.componentes`, e este ramo devolvia o array persistido
  // verbatim, com a `taxaMensal` que estava lá. A #431 é quem garante que o
  // array persistido não seja destruído; ela continua valendo — o que muda é
  // que a `taxaMensal` deixou de ser dado da linha e passou a ser projeção do
  // estudo, então lê-la do persistido seria ler um espelho vencido.
  //
  // ⚠️ Quem decide se o componente recebe a taxa é o **TIPO**, não a presença
  // da chave — e a diferença não é estilo.
  //
  // O override testava `'taxaMensal' in c`, e o contrato do backend
  // (`validarFluxoPagamento`, em `backend/rotas/avancado.ts`) **aceita**
  // componente financiado sem a chave: um `prazo_fixo` só com
  // `participacaoPct`/`prazoMeses` é shape válido, e há teste de backend que o
  // exercita. Numa linha assim a taxa do estudo nunca era aplicada, e o motor
  // seguia lendo `undefined` como zero — a tela mostraria 12,5% no estudo
  // enquanto as parcelas dele não rendiam juros nenhum. Achado do revisor
  // externo.
  //
  // Quem recebe é `TIPOS_FINANCIADOS` — allowlist, não a negação de `imediato`.
  // Ver a nota lá.
  //
  // #658 (revisor externo): as ÂNCORAS DE CRONOGRAMA — `marcoMes` do
  // `ate_marco` e `mesPagamento` do `concentrado` — são o outro caso, e ele NÃO
  // é igual ao da taxa. O ramo legado deriva o fim da obra a CADA cálculo, então
  // sempre acompanhou o cronograma vigente; o array persistido congela a âncora
  // no instante da gravação. Um Grupo criado antes de o cronograma existir
  // nasceria pagando nos meses errados — e criar o Grupo antes de fechar a obra
  // é a ordem normal de trabalho.
  //
  // ⚠️ Mas reancorar TODA linha canônica seria destruir configuração real, e
  // isso está medido: a fixture de KPI da #468 grava `mesPagamento: 42` com a
  // obra terminando no mês 40 — o derivado seria 41. Repasse dois meses após a
  // entrega era configurável antes da #345, e esse dado existe. Reancoragem
  // cega movia os quatro KPIs de cinco baselines e derrubava os dois testes de
  // `ate_marco` degenerado da #444. Ou seja: `mesPagamento` NÃO é projeção pura,
  // ao contrário de `taxaMensal`, e tratá-los igual foi um erro meu.
  //
  // Então a reancoragem é OPT-IN, por um marcador que só o nascimento põe:
  // `ancorasVivas`. Ele diz "este plano foi derivado pelo app e o usuário nunca
  // o confirmou" — e morre sozinho no primeiro Aplicar, porque
  // `formularioPagamento` monta um objeto de chaves conhecidas e não o carrega
  // adiante. A partir daí a linha é do usuário, e as âncoras dele mandam.
  const taxaMensal = taxaMensalDoEstudo(jurosTabelaAaEstudo);
  const obra = cronograma.find((e) => e.evento === 'obra');
  // Sem evento de obra, o persistido é PRESERVADO: derivar `fimObra = 0` de um
  // cronograma vazio trocaria um dado velho por um dado errado.
  const fimObra = fluxoPagamento?.ancorasVivas === true && obra
    ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1
    : null;
  // #850: a âncora da CARTEIRA PRÓPRIA é sempre a entrega VIGENTE, viva ou não
  // — ao contrário do `mesPagamento` do `concentrado` acima. A tela define a
  // carência como relativa à entrega e não oferece campo para o marco, e o
  // tipo nasceu agora: não há dado gravado com marco customizado a preservar.
  // Congelá-lo no primeiro Aplicar faria a carteira cobrar antes da entrega
  // depois de a obra ser alongada. Achado P1 do App do Codex. Sem evento de
  // obra o persistido fica, pelo mesmo motivo do caso acima.
  const fimObraVigente = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : null;
  if (Array.isArray(fluxoPagamento?.componentes)) {
    return fluxoPagamento.componentes.map((c: any) => {
      const saida: any = { ...c };
      if (c && TIPOS_FINANCIADOS.has(c.tipo)) saida.taxaMensal = taxaMensal;
      if (fimObra !== null) {
        if (c?.tipo === 'ate_marco') saida.marcoMes = fimObra;
        if (periodicidadeAteMarco(c)) saida.inicioMes = inicioDaObra(obra, fimObra);
        if (c?.tipo === 'concentrado') saida.mesPagamento = fimObra + REPASSE_MESES_APOS_ENTREGA;
      }
      if (fimObraVigente !== null && c?.tipo === 'carteira_pos_marco') saida.marcoMes = fimObraVigente;
      return saida;
    }) as ComponentePagamento[];
  }
  return componentesDoLegado(fluxoPagamento, cronograma, jurosTabelaAaEstudo);
}

// ─────────────────────────────────────────────────────────────────
// #232/#233/#234 — Motor de safras: PMT, prazo fixo, até marco, concentrado
// ─────────────────────────────────────────────────────────────────
//
// Cada mês de contratação (venda líquida contratada, #227) forma uma SAFRA.
// Estas funções calculam os pagamentos de UMA safra para UM componente —
// reconciliadas mês a mês contra o oráculo dourado Calliandra
// (`frontend/fixtures/calliandra-golden.ts`, #220). São o motor de cálculo
// que o corpo de #230 previa para #232+, e desde a #283 ele É o caminho de
// cálculo real: `calcularRecebiveisComponentes` (:1463) consolida as safras
// de uma linha e `calcularFluxo` (:2593-2634) agrega principal, juros,
// carteira, repasse e as séries por componente. A porta de entrada é
// `fluxo_pagamento.componentes` na linha; sem ele, a linha segue pelo motor
// legado (`entrada`/`parcelas`/`repasse`), que continua existindo para
// estudo nunca reeditado. Como `fluxoPagamentoParaSalvar`
// (`frontend/fluxo-pagamento-editor.ts`) grava `componentes` em toda
// escrita, todo Grupo já editado desde a #248 usa este caminho.
//
// ⚠️ **Este parágrafo descrevia o estado de ANTES da #428 e ficou vencido em
// duas ondas — está reescrito, não apagado, porque a linha de produção que ele
// cita continua sendo o caso de teste real.** Há linha em produção com
// `taxaMensal` diferente de 0 (estudo 5 de Pinguim: 0.0098636 = 12,5% a.a.,
// R$ 1.259.273,59). O texto original dizia que faltava a ENTRADA e que
// `componentesDoLegado` fixava `taxaMensal: 0` e `sinalPct: 0` em quatro
// pontos, com os números de linha de cada um.
//
// Nada disso vale mais: a #428 deu campo à taxa, a #455 deu campo ao sinal, e a
// #585 mudou a FONTE da taxa do plano para o ESTUDO. Os números de linha que a
// nota carregava já apontavam para outro código antes da #585 e foram
// retirados — endereço que não resolve é pior que endereço ausente.
//
// O que MUDOU na #431: quem grava não é mais este adaptador. Toda escrita do
// modal passa por `componentesParaSalvar`
// (`frontend/fluxo-pagamento-editor.ts`), que devolve o array persistido
// verbatim quando o espelho não mudou e transplanta os campos só-canônicos
// quando mudou. Ou seja: abrir o modal e clicar "Aplicar" NÃO apaga mais os
// juros da linha. Escrever "`jurosClientes` é sempre 0" continua errado — os
// juros existem, e agora sobrevivem à edição.

/** PMT — parcela fixa que amortiza `principal` em `n` períodos à `taxaMensal`.
 * Taxa zero → divisão simples (sem juros). `n` ≤ 0 → 0 (guarda defensiva). */
export function pmt(taxaMensal: number, n: number, principal: number): number {
  if (n <= 0) return 0;
  if (taxaMensal === 0) return principal / n;
  return (principal * taxaMensal) / (1 - Math.pow(1 + taxaMensal, -n));
}

/** Um pagamento de uma safra: sinal (no mês da contratação), parcela (prazo
 * fixo ou até marco) ou concentrado (repasse/liquidação). */
export interface PagamentoSafra {
  safra: number;    // mês da contratação (0-based)
  mes: number;       // mês do pagamento
  tipo: 'sinal' | 'parcela' | 'concentrado';
  valor: number;
}

/**
 * #824: as PARTES de uma safra — o valor contratado repartido entre os
 * componentes sem perder (nem criar) centavo. Cada componente com participação
 * > 0 recebe `round2(valorContratado × pct/100)`, exceto o ÚLTIMO deles, que
 * fica com o RESTO: `round2(valorContratado × Σpct/100) − Σ(partes
 * anteriores)`. Com Σpct = 100 a soma das partes é exatamente o valor
 * contratado da safra a 2 casas. Sem isto, cada componente arredondava a sua
 * fatia sozinho e uma safra de centavos ímpares repartida 50/50 virava duas
 * metades de meio centavo que arredondam para cima (+R$ 0,01 por safra).
 * Componente com participação ≤ 0 recebe 0 e nunca o resto.
 */
export function partesDaSafra(
  componentes: ComponentePagamento[],
  valorContratado: number,
): number[] {
  const partes = new Array<number>(componentes.length).fill(0);
  let ultimo = -1;
  let somaPct = 0;
  componentes.forEach((c, i) => {
    if (c.participacaoPct > 0) { ultimo = i; somaPct += c.participacaoPct; }
  });
  if (ultimo < 0) return partes;
  let anteriores = 0;
  for (let i = 0; i < componentes.length; i++) {
    if (componentes[i].participacaoPct <= 0) continue;
    if (i === ultimo) {
      partes[i] = round2(round2(valorContratado * (somaPct / 100)) - anteriores);
    } else {
      partes[i] = round2(valorContratado * (componentes[i].participacaoPct / 100));
      anteriores = round2(anteriores + partes[i]);
    }
  }
  return partes;
}

/**
 * #232: pagamentos de um componente `prazo_fixo` para a safra iniciada em
 * `safra`, sobre `valorContratado` do mês (líquido de desconto, #227).
 *
 * Sinal (se `sinalPct > 0`) no próprio mês da safra. As `prazoMeses` parcelas
 * (PMT) começam em `safra + defasagemMeses` — por padrão do modelo novo,
 * `defasagemMeses = 1` (1º vencimento no mês SEGUINTE à contratação, nunca no
 * próprio mês — a convenção reconciliada contra o Anexo G.1); o adapter do
 * legado (`componentesDoLegado`) usa `defasagemMeses = 0` só para reproduzir
 * o comportamento atual de uma entrada parcelada (1ª parcela no mês da
 * venda), que é INTENCIONALMENTE diferente deste modelo novo. Com
 * `intervaloMeses`, as parcelas vencem a cada intervalo, e não a cada mês.
 */
export function pagamentosPrazoFixo(
  c: Extract<ComponentePagamento, { tipo: 'prazo_fixo' }>,
  safra: number,
  valorContratado: number,
  /** #824: parte já resolvida por `partesDaSafra`; sem ela, a fatia isolada. */
  parte: number = round2(valorContratado * (c.participacaoPct / 100)),
): PagamentoSafra[] {
  const valor = parte;
  if (valor <= 0) return [];
  // O plano de uma safra também é monetário (C7): sinal e principal já
  // nascem em centavos. As 36 PMTs podem deixar um resíduo de arredondamento;
  // ele vai exclusivamente para a última parcela, sem criar uma 37ª.
  const sinal = round2(valor * (c.sinalPct / 100));
  const principal = round2(valor - sinal);
  const out: PagamentoSafra[] = [];
  if (sinal > 0) out.push({ safra, mes: safra, tipo: 'sinal', valor: sinal });
  const meses = vencimentosPrazoFixo(c, safra);
  const parcelaBruta = temCalendarioProprio(c)
    ? parcelaNosMeses(c.taxaMensal, meses, safra, principal)
    : pmt(c.taxaMensal, c.prazoMeses, principal);
  const totalParcelas = round2(parcelaBruta * c.prazoMeses);
  const parcela = round2(parcelaBruta);
  let parcelasAnteriores = 0;
  for (let k = 1; k <= c.prazoMeses; k++) {
    const valorParcela = k === c.prazoMeses
      ? round2(totalParcelas - parcelasAnteriores)
      : parcela;
    out.push({ safra, mes: meses[k - 1], tipo: 'parcela', valor: valorParcela });
    parcelasAnteriores = round2(parcelasAnteriores + valorParcela);
  }
  return out;
}

/** Os meses em que um `prazo_fixo` vence para a safra `safra`: a cada mês, ou a cada `intervaloMeses`. */
export function vencimentosPrazoFixo(c: Extract<ComponentePagamento, { tipo: 'prazo_fixo' }>, safra: number): number[] {
  const passo = intervaloPrazoFixo(c) ?? 1;
  return Array.from({ length: c.prazoMeses }, (_, k) => safra + c.defasagemMeses + k * passo);
}

/**
 * Os meses em que um `ate_marco` vence para a safra `safra`; vazio quando não
 * resta nenhum (a venda é do mês do marco ou posterior ao último vencimento).
 * Mensal: de `safra + defasagemMeses` até o marco. Com `intervaloMeses`: a cada
 * intervalo desde o início da obra, só os que caem no mês da venda ou depois —
 * a mesma conta de `vencimentosAoLongoObra`, com a obra congelada no plano.
 */
export function vencimentosAteMarco(
  c: Extract<ComponentePagamento, { tipo: 'ate_marco' }>, safra: number,
): number[] {
  const periodica = periodicidadeAteMarco(c);
  if (periodica) {
    const duracao = c.marcoMes - periodica.inicioMes + 1;
    return vencimentosDesdeInicio(periodica.inicioMes, duracao, periodica.intervaloMeses, safra);
  }
  const quantos = Math.max(0, c.marcoMes - safra - (c.defasagemMeses - 1));
  return Array.from({ length: quantos }, (_, k) => safra + c.defasagemMeses + k);
}

/**
 * A parcela igual que quita `principal` em meses quaisquer: o principal dividido
 * pela soma dos fatores de desconto de cada vencimento. Os juros correm da venda
 * a cada vencimento (nenhum no próprio mês da venda), então a carência até a
 * primeira parcela entra na conta e a carteira zera no último vencimento.
 */
function parcelaNosMeses(taxaMensal: number, meses: number[], safra: number, principal: number): number {
  return principal / meses.reduce((soma, mes) => soma + Math.pow(1 + taxaMensal, safra - mes), 0);
}

/**
 * #233: pagamentos de um componente `ate_marco` para a safra iniciada em
 * `safra` — a regra que corrige a premissa errada do corpo publicado no
 * GitHub ("1ª parcela no mês da venda"). A correta, reconciliada contra o
 * Anexo G.2 (Calliandra até Obra + repasse):
 *
 *   N_s = marcoMes − safra    (varia por safra — venda tardia tem MENOS
 *                              parcelas e cada parcela é MAIOR, mesmo principal)
 *   1ª parcela em safra + defasagemMeses (default 1 — nunca no mês da venda)
 *   última parcela em marcoMes
 *
 * `N_s ≤ 0` (venda no mês do marco ou depois) é ERRO — o motor não cria
 * prazo negativo nem concentra tudo de qualquer jeito; quem chama decide se
 * bloqueia a configuração ou converte para `imediato`/`concentrado`.
 */
export function pagamentosAteMarco(
  c: Extract<ComponentePagamento, { tipo: 'ate_marco' }>,
  safra: number,
  valorContratado: number,
  /** #824: parte já resolvida por `partesDaSafra`; sem ela, a fatia isolada. */
  parte: number = round2(valorContratado * (c.participacaoPct / 100)),
): PagamentoSafra[] {
  const valor = parte;
  if (valor <= 0) return [];
  const sinal = round2(valor * (c.sinalPct / 100));
  const principal = round2(valor - sinal);
  const meses = vencimentosAteMarco(c, safra);
  if (meses.length === 0) {
    const nParcelas = c.marcoMes - safra - (c.defasagemMeses - 1);
    throw new Error(
      `pagamentosAteMarco: N_s = ${nParcelas} ≤ 0 na safra ${safra} (marco ${c.marcoMes}). ` +
      'O motor não cria prazo negativo — converta o componente para imediato ou concentrado.',
    );
  }
  const out: PagamentoSafra[] = [];
  if (sinal > 0) out.push({ safra, mes: safra, tipo: 'sinal', valor: sinal });
  const nParcelas = meses.length;
  const parcelaBruta = periodicidadeAteMarco(c)
    ? parcelaNosMeses(c.taxaMensal, meses, safra, principal)
    : pmt(c.taxaMensal, nParcelas, principal);
  const totalParcelas = round2(parcelaBruta * nParcelas);
  const parcela = round2(parcelaBruta);
  let parcelasAnteriores = 0;
  for (let k = 1; k <= nParcelas; k++) {
    const valorParcela = k === nParcelas
      ? round2(totalParcelas - parcelasAnteriores)
      : parcela;
    out.push({ safra, mes: meses[k - 1], tipo: 'parcela', valor: valorParcela });
    parcelasAnteriores = round2(parcelasAnteriores + valorParcela);
  }
  return out;
}

/**
 * #234: pagamento único (concentrado) de uma safra — repasse ou liquidação
 * final, num mês fixo (`mesPagamento`, independente da safra). Repasse
 * anterior à safra lança: o `Math.max(mesPagamento, safra)` é aplicado antes,
 * em `componentesEfetivosSafra`, por onde todo caminho do motor passa — o
 * lançamento aqui é a defesa de quem chamar esta função direto. Convenção de juros explícita: **juros começam DEPOIS da
 * contratação** — `saldo_s,s = principal_s` (a própria emenda da #234) — ou
 * seja, o principal só passa a capitalizar a partir do mês SEGUINTE à safra,
 * não no mês da venda. Com `taxaMensal = 0` (o repasse legado, #230), o
 * valor pago é exatamente o principal — "o repasse é apenas a soma dos
 * principais", como o Anexo G.2 reconcilia.
 *
 * Liquidação integral: por construção, um único pagamento no mês do marco
 * fecha o saldo daquela safra em zero (não sobra resíduo) — a carteira (#236)
 * confirma isso agregando por safra.
 */
export function pagamentosConcentrado(
  c: Extract<ComponentePagamento, { tipo: 'concentrado' }>,
  safra: number,
  valorContratado: number,
  /** #824: parte já resolvida por `partesDaSafra`; sem ela, a fatia isolada. */
  parte: number = round2(valorContratado * (c.participacaoPct / 100)),
): PagamentoSafra[] {
  const principal = parte;
  if (principal <= 0) return [];
  if (c.mesPagamento < safra) {
    throw new Error(
      `pagamentosConcentrado: mês de pagamento ${c.mesPagamento} anterior à safra ${safra}. ` +
      'O repasse não pode ser antecipado para antes da contratação.',
    );
  }
  // #234: saldo_s,s = principal (0 períodos decorridos no próprio mês da
  // safra); em mesPagamento já decorreram (mesPagamento − safra) períodos —
  // nunca negativo, pagamento na própria safra ou antes não acumula juros.
  const mesesDeJuros = Math.max(0, c.mesPagamento - safra);
  const valor = round2(principal * Math.pow(1 + c.taxaMensal, mesesDeJuros));
  return [{ safra, mes: c.mesPagamento, tipo: 'concentrado', valor }];
}

/**
 * #850: o mês do 1º vencimento da carteira própria para a safra `safra` —
 * `marcoMes + 1 + carenciaMeses` para quem comprou até a entrega, e nunca
 * antes do mês seguinte à venda (a venda Após-chaves começa a pagar em
 * `safra + 1`, a convenção de defasagem 1 do `prazo_fixo`).
 */
export function primeiroVencimentoCarteira(
  c: Extract<ComponentePagamento, { tipo: 'carteira_pos_marco' }>,
  safra: number,
): number {
  return Math.max(c.marcoMes + 1 + c.carenciaMeses, safra + 1);
}

/**
 * #850: pagamentos da carteira própria de UMA safra. O principal capitaliza
 * aos juros de tabela da safra até o mês ANTERIOR ao 1º vencimento (mesma
 * convenção do `concentrado`: sem juros no mês da contratação) e o saldo
 * capitalizado amortiza em Price, `prazoMeses` parcelas mensais. Com
 * `prazoMeses = 1` e vencimento no mês M, o pagamento é exatamente o do
 * `concentrado` pago em M: `principal × (1+i)^(M − safra)`.
 */
export function pagamentosCarteiraPosMarco(
  c: Extract<ComponentePagamento, { tipo: 'carteira_pos_marco' }>,
  safra: number,
  valorContratado: number,
  /** #824: parte já resolvida por `partesDaSafra`; sem ela, a fatia isolada. */
  parte: number = round2(valorContratado * (c.participacaoPct / 100)),
): PagamentoSafra[] {
  const principal = parte;
  if (principal <= 0) return [];
  const primeiro = primeiroVencimentoCarteira(c, safra);
  // Sem `round2` aqui, de propósito: o capitalizado é intermediário da PMT, e
  // arredondá-lo antes desviava 1 centavo da identidade com o `concentrado`.
  const capitalizado = principal * Math.pow(1 + c.taxaMensal, primeiro - 1 - safra);
  const parcelaBruta = pmt(c.taxaMensal, c.prazoMeses, capitalizado);
  const totalParcelas = round2(parcelaBruta * c.prazoMeses);
  const parcela = round2(parcelaBruta);
  const out: PagamentoSafra[] = [];
  let parcelasAnteriores = 0;
  for (let k = 1; k <= c.prazoMeses; k++) {
    const valorParcela = k === c.prazoMeses ? round2(totalParcelas - parcelasAnteriores) : parcela;
    out.push({ safra, mes: primeiro + (k - 1), tipo: 'parcela', valor: valorParcela });
    parcelasAnteriores = round2(parcelasAnteriores + valorParcela);
  }
  return out;
}

/** Os pagamentos das três famílias que amortizam em parcelas (sem `concentrado`). */
function pagamentosParcelados(
  c: Extract<ComponentePagamento, { tipo: 'prazo_fixo' | 'ate_marco' | 'carteira_pos_marco' }>,
  safra: number,
  valorContratado: number,
  parte: number,
): PagamentoSafra[] {
  if (c.tipo === 'prazo_fixo') return pagamentosPrazoFixo(c, safra, valorContratado, parte);
  if (c.tipo === 'ate_marco') return pagamentosAteMarco(c, safra, valorContratado, parte);
  return pagamentosCarteiraPosMarco(c, safra, valorContratado, parte);
}

/** O sinal do componente parcelado — a carteira própria não tem sinal. */
function sinalPctDe(c: ComponentePagamento): number {
  return c.tipo === 'prazo_fixo' || c.tipo === 'ate_marco' ? c.sinalPct : 0;
}

/** Saldo devedor de UMA safra em UM mês (#236). */
export interface SaldoSafra {
  safra: number;
  mes: number;
  saldo: number;
}

/**
 * #236: carteira — saldo devedor por SAFRA e COMPONENTE, mês a mês. Nunca
 * agrega safras num saldo único: essa é exatamente a recorrência que produz
 * o defeito do Urbitá (saldo agregado que pode ficar negativo e depois
 * "ressurgir" quando uma safra nova aporta enquanto outra ainda amortiza).
 * Cada safra decai isolada, com sua própria taxa e seu próprio principal —
 * quem quiser a carteira total do estudo SOMA as séries desta função, nunca
 * substitui por um único acumulador recorrente.
 *
 * Sem parcela no mês da contratação (1º vencimento no mês seguinte ou
 * depois): `saldo_{s,s} = principal_s` (após o sinal, se houver — mesma
 * convenção da #234: sem juros no mês da contratação); `saldo_{s,t} = saldo_{s,t-1} ×
 * (1+taxa) − pagamentos_s(t)`, nunca negativo — o último mês da safra é
 * grampeado em zero (liquidação exata; resíduo de ponto flutuante não é
 * saldo real), exceto quando alguma parcela vence ANTES da venda (essa nunca
 * é abatida da série) ou quando a parcela não capitaliza a carência (1º
 * vencimento dois ou mais meses depois da venda, taxa > 0, fora da carteira
 * própria): nos dois casos o que sobra no fim é saldo, não resíduo, e fica
 * para o `CARTEIRA_NAO_ZERA` acusar. `imediato` não tem saldo (paga e encerra no mesmo mês).
 *
 * Parcela que vence NO PRÓPRIO mês da contratação (`defasagemMeses = 0`, o
 * plano da EVI de 25/09 e a entrada parcelada do legado): ela abate o saldo
 * já no mês `s`. A convenção, escolhida porque é a única em que a carteira
 * espelha os pagamentos que o motor já gera (o recebimento não muda):
 *
 *   saldo_{s,s} = principal_s × (1+taxa) − parcela_s(s)
 *
 * — a PMT do plano é a de uma anuidade postecipada, então a 1ª parcela, ainda
 * que paga no mês da venda, carrega um período de juros (`principal × taxa`)
 * e só a sua AMORTIZAÇÃO sai do saldo. A parcela quita esse juro no próprio
 * mês: nada dele sobra acumulado no saldo da contratação. Com taxa 0
 * a fórmula se reduz a `principal − parcela`. Assim o saldo decresce até o
 * último vencimento e zera nele — inclusive com N_s = 1 (venda no mês do
 * marco: uma parcela só, paga no próprio mês, saldo 0). Antes, `porMes` nunca
 * era lido no mês `s`: com N_s = 1 a carteira terminava com o principal
 * inteiro (`CARTEIRA_NAO_ZERA` falso) e, com N_s > 1, ficava superestimada
 * pela 1ª parcela até o grampo final (#789). O `concentrado` pago no próprio
 * mês da safra segue a mesma regra: zera em `s`.
 */
export function carteiraSaldoSafra(
  c: ComponentePagamento,
  safra: number,
  valorContratado: number,
  /** #824: parte já resolvida por `partesDaSafra`; sem ela, a fatia isolada. */
  parte: number = round2(valorContratado * (c.participacaoPct / 100)),
): SaldoSafra[] {
  if (c.tipo === 'imediato') return [];

  if (c.tipo === 'concentrado') {
    const pagamentos = pagamentosConcentrado(c, safra, valorContratado, parte);
    if (pagamentos.length === 0) return [];
    const principal = parte;
    // Repasse no próprio mês da safra: pago e liquidado em `s`, sem saldo.
    if (c.mesPagamento === safra) return [{ safra, mes: safra, saldo: 0 }];
    const out: SaldoSafra[] = [{ safra, mes: safra, saldo: principal }];
    let saldo = principal;
    for (let mes = safra + 1; mes <= c.mesPagamento; mes++) {
      saldo = mes === c.mesPagamento ? 0 : round2(saldo * (1 + c.taxaMensal));
      out.push({ safra, mes, saldo: Math.max(0, saldo) });
    }
    return out;
  }

  const pagamentos = pagamentosParcelados(c, safra, valorContratado, parte);
  if (pagamentos.length === 0) return [];

  const valor = parte;
  const sinal = round2(valor * (sinalPctDe(c) / 100));
  const principal = round2(valor - sinal);
  const porMes = new Map<number, number>();
  let ultimoMes = safra;
  let primeiroMes = Infinity;
  let pagouAntesDaVenda = false;
  for (const p of pagamentos) {
    if (p.tipo === 'sinal') continue;
    porMes.set(p.mes, (porMes.get(p.mes) ?? 0) + p.valor);
    ultimoMes = Math.max(ultimoMes, p.mes);
    primeiroMes = Math.min(primeiroMes, p.mes);
    if (p.mes < safra) pagouAntesDaVenda = true;
  }
  // Os grampos abaixo zeram o resíduo de ARREDONDAMENTO do último vencimento.
  // Parcela antes da venda (defasagem negativa persistida) nunca é abatida do
  // saldo — a série começa em `s` —, então o que sobra no fim não é resíduo, e
  // zerar esconderia o `CARTEIRA_NAO_ZERA` que a carteira deve acusar.
  //
  // O mesmo vale para a carência que a parcela NÃO capitaliza: `prazo_fixo` e
  // `ate_marco` com o 1º vencimento dois ou mais meses depois da venda (o
  // parcelamento legado trimestral/semestral/anual, ou um plano gravado pela
  // API) e taxa > 0. A PMT deles é a de uma tabela com o 1º vencimento um
  // período depois da venda, mas a carteira capitaliza cada mês da carência,
  // e o que sobra no último vencimento são esses juros — saldo, não resíduo.
  // A `carteira_pos_marco` capitaliza a carência na própria parcela, então o
  // que sobra nela é só arredondamento. O mesmo vale para o componente com
  // `intervaloMeses` (`parcelaNosMeses`).
  const periodica = temCalendarioProprio(c);
  const carenciaNaoCapitalizada = c.tipo !== 'carteira_pos_marco' && !periodica
    && c.taxaMensal !== 0 && primeiroMes > safra + 1;
  const grampear = !pagouAntesDaVenda && !carenciaNaoCapitalizada;

  // #789: a parcela que vence no mês da contratação (defasagem 0) abate o
  // saldo já em `s` — ver a convenção no comentário da função.
  // A parcela não mensal que vence no mês da venda não carrega juros
  // (`parcelaNosMeses`): ela é toda amortização.
  let saldo = porMes.has(safra)
    ? round2(principal * (periodica ? 1 : 1 + c.taxaMensal) - (porMes.get(safra) ?? 0))
    : principal;
  // Grampo só quando o último vencimento É o mês da contratação (N_s = 1).
  // `ultimoMes` nasce em `safra`; sem parcela nele, o principal NÃO foi pago
  // aqui.
  if (grampear && safra === ultimoMes && porMes.has(safra)) saldo = 0;
  const out: SaldoSafra[] = [{ safra, mes: safra, saldo: Math.max(0, saldo) }];
  for (let mes = safra + 1; mes <= ultimoMes; mes++) {
    saldo = round2(saldo * (1 + c.taxaMensal) - (porMes.get(mes) ?? 0));
    if (grampear && mes === ultimoMes) saldo = 0;
    out.push({ safra, mes, saldo: Math.max(0, saldo) });
  }
  return out;
}

/**
 * #237: juros pagos por UM componente de UMA safra — a diferença entre o
 * total efetivamente recebido (parcelas/liquidação, exclui o sinal, que não
 * carrega juros) e o principal daquele componente. Para `prazo_fixo`/
 * `ate_marco` a PMT já embute juros e amortização; para `concentrado` é a
 * capitalização entre a safra e `mesPagamento` (#234). `imediato` não gera
 * juros (paga no próprio mês). Taxa zero → sempre 0, por construção.
 */
export function jurosSafra(
  c: ComponentePagamento,
  safra: number,
  valorContratado: number,
  /** #824: parte já resolvida por `partesDaSafra`; sem ela, a fatia isolada. */
  parte: number = round2(valorContratado * (c.participacaoPct / 100)),
): number {
  if (c.tipo === 'imediato') return 0;
  if (c.taxaMensal === 0) return 0;

  if (c.tipo === 'concentrado') {
    const pagamentos = pagamentosConcentrado(c, safra, valorContratado, parte);
    if (pagamentos.length === 0) return 0;
    const principal = parte;
    return round2(pagamentos[0].valor - principal);
  }

  const pagamentos = pagamentosParcelados(c, safra, valorContratado, parte);
  if (pagamentos.length === 0) return 0;

  const valor = parte;
  const sinal = round2(valor * (sinalPctDe(c) / 100));
  const principal = round2(valor - sinal);
  const totalParcelas = round2(pagamentos
    .filter((p) => p.tipo === 'parcela')
    .reduce((soma, p) => soma + p.valor, 0));
  return round2(totalParcelas - principal);
}

/**
 * #237: invariante da emenda — Receita Bruta = líquido + juros = bruto −
 * descontos + juros. Verificada aqui por SAFRA, na granularidade em que o
 * motor de componentes (#232–#236) já opera: soma de TODOS os pagamentos de
 * TODOS os componentes daquela safra (`receitaBrutaSafra`) contra o valor
 * líquido contratado da safra mais a soma dos juros de cada componente
 * (`jurosSafra`). Sem juros (taxa 0 em todo componente), a identidade se
 * reduz a "Receita Bruta = líquido" — o comportamento preservado para linhas
 * legadas; a #283 liga este motor a `calcularFluxo` somente por opt-in.
 */
export function receitaBrutaSafra(
  componentes: ComponentePagamento[],
  safra: number,
  valorContratado: number,
): number {
  const partes = partesDaSafra(componentes, valorContratado);
  if (componentes.every((c) => c.tipo === 'imediato' || c.taxaMensal === 0)) {
    const descontos = componentes
      .reduce((total, c, i) => (c.tipo === 'imediato' ? total + partes[i] * (c.descontoPct / 100) : total), 0);
    return round2(valorContratado - descontos);
  }
  let total = 0;
  for (let i = 0; i < componentes.length; i++) {
    const c = componentes[i];
    if (c.tipo === 'imediato') {
      total += partes[i] * (1 - c.descontoPct / 100);
    } else if (c.tipo === 'concentrado') {
      total += pagamentosConcentrado(c, safra, valorContratado, partes[i]).reduce((s, p) => s + p.valor, 0);
    } else {
      const pagamentos = pagamentosParcelados(c, safra, valorContratado, partes[i]);
      total += pagamentos.reduce((s, p) => s + p.valor, 0);
    }
  }
  return round2(total);
}

/**
 * #235: vendas contratadas DEPOIS da entrega (safra posterior ao fim da
 * Obra — janela "Após-chaves", #226) são recebidas 100% à vista no mês da
 * contratação, independentemente do fluxo de pagamento configurado no
 * Grupo: depois da entrega a incorporadora não concede o financiamento
 * direto do padrão (tabela curta/longa, até marco). O comprador pode
 * combinar entrada própria com financiamento bancário, mas ambos chegam no
 * mesmo mês para a incorporadora — sem sinal futuro, parcela nem repasse
 * para essa venda. Vendas anteriores ou NO próprio mês da entrega continuam
 * pelos componentes normais; contratos antigos (de safras anteriores) não
 * são afetados — cada safra é tratada isoladamente, como em todo este motor.
 *
 * ⚠️ #850: a exceção é a CARTEIRA PRÓPRIA. Com `carteira_pos_marco` no plano,
 * a fração dela continua financiada também na venda Após-chaves (a partir de
 * `safra + 1`); só o resto chega à vista. Quem aplica a regra é
 * `componentesEfetivosSafra`; esta função só diz se a venda é Após-chaves.
 */
export function ehVendaAposChaves(safra: number, mesEntrega: number): boolean {
  return safra > mesEntrega;
}

/**
 * Os componentes que valem para UMA safra. Duas regras, as duas por safra:
 *
 *  1. venda Após-chaves → à vista no mês, exceto a fração da carteira
 *     própria, que segue financiada (#850; ver `ehVendaAposChaves`);
 *  2. repasse (`concentrado`) com `mesPagamento` ANTERIOR à safra → pago no
 *     próprio mês da venda: `Math.max(mesPagamento, safra)`. Receber antes de
 *     vender não existe, e `pagamentosConcentrado` lança nesse caso — a
 *     promessa da função é que quem chama já aplica o `Math.max`, e é AQUI que
 *     ele mora, porque todo caminho do motor (`componentesIntegradosSafra`,
 *     `consolidarCarteiraClientes`, os invariantes) passa por esta função. O
 *     caso surge da tela: o repasse é uma âncora fixa do plano do Grupo, e
 *     uma venda contratada depois dela (mas antes da entrega) cai antes do
 *     repasse configurado. Sem juros: o repasse é pago na contratação, como o
 *     `concentrado` cujo `mesPagamento` é a própria safra. A cópia leva
 *     `antecipadoParaVenda`, e o fluxo a conta como recebimento à vista: ela
 *     não é o repasse do Grupo (que liquida a carteira num mês só — o
 *     invariante `REPASSE_EM_MULTIPLOS_MESES`), é dinheiro que entra na venda.
 *
 * Nunca muta o componente persistido — o ajuste devolve uma cópia.
 */
export function componentesEfetivosSafra(
  componentes: ComponentePagamento[],
  safra: number,
  mesEntrega: number,
): ComponentePagamento[] {
  if (ehVendaAposChaves(safra, mesEntrega)) {
    // #850 (decisão do autor): com carteira própria no plano, a venda
    // Após-chaves continua financiada — é o loteamento que segue vendendo lote
    // a prazo com a infraestrutura pronta. A parte da carteira amortiza a
    // partir de `safra + 1` (`primeiroVencimentoCarteira`); todo o resto chega
    // à vista no mês, como sempre (inclusive o que seria repasse bancário: o
    // banco paga no ato quando a obra já está entregue).
    const carteiras = componentes.filter(
      (c): c is Extract<ComponentePagamento, { tipo: 'carteira_pos_marco' }> =>
        c.tipo === 'carteira_pos_marco' && c.participacaoPct > 0,
    );
    const pctCarteira = carteiras.reduce((soma, c) => soma + c.participacaoPct, 0);
    if (pctCarteira <= 0) return [{ tipo: 'imediato', participacaoPct: 100, descontoPct: 0 }];
    // Sem `round2`: percentual em precisão plena (C7). Arredondar só o
    // complemento fazia os componentes somarem 100,0035% com carteira de mais
    // de duas casas — recebimento acima do contratado. Achado do App do Codex.
    const aVista = 100 - pctCarteira;
    return [
      ...(aVista > 0 ? [{ tipo: 'imediato' as const, participacaoPct: aVista, descontoPct: 0 }] : []),
      ...carteiras,
    ];
  }
  if (!componentes.some((c) => c.tipo === 'concentrado' && c.mesPagamento < safra)) return componentes;
  return componentes.map((c) => (c.tipo === 'concentrado' && c.mesPagamento < safra
    ? { ...c, mesPagamento: safra, antecipadoParaVenda: true as const }
    : c));
}

/** Uma contratação mensal usada para consolidar a carteira econômica (#236). */
export interface ContratacaoSafra {
  safra: number;
  valorContratado: number;
}

/** Saldos mensais abertos pelas três famílias financiadas do contrato. */
export interface CarteiraClientesMensal {
  mes: number;
  prazoFixo: number;
  ateMarco: number;
  concentrado: number;
  carteiraPropria: number;
  total: number;
}

export interface CarteiraClientesConsolidada {
  mensal: CarteiraClientesMensal[];
  carteiraMaxima: number;
  mesCarteiraMaxima: number | null;
}

/** Séries que a integração da #283 entrega ao fluxo consolidado. */
export interface RecebiveisComponentesCalc {
  recebimentoBrutoMensal: number[];
  principalRecebidoMensal: number[];
  jurosMensal: number[];
  carteiraMensal: number[];
  repasseMensal: number[];
  receitaPorComponenteMensal: SeriesComponentesReceita;
  carteiraPorComponenteMensal: SeriesComponentesCarteira;
  carteiraMaxima: number;
  mesCarteiraMaxima: number | null;
  /** #851 — o lastro da antecipação: os pagamentos de cada safra, mês a mês. */
  recebimentoPorSafraMensal: RecebimentoPorSafra;
  /** O mesmo recebimento bruto, aberto pela forma como o comprador paga. */
  recebidoPorForma: RecebidoPorForma;
}

/**
 * Como o dinheiro do comprador entra: na venda (`sinal`: entrada, sinal de
 * componente e venda à vista), em `parcelas` mensais (obra e carteira própria
 * inclusive), em `reforcos` (parcelas trimestrais, semestrais ou anuais) ou no
 * `repasse` do banco. Totais em reais, com os juros de tabela.
 */
export type FormaRecebimento = 'sinal' | 'parcelas' | 'reforcos' | 'repasse';
export type RecebidoPorForma = Record<FormaRecebimento, number>;
const recebidoZerado = (): RecebidoPorForma => ({ sinal: 0, parcelas: 0, reforcos: 0, repasse: 0 });

/**
 * A forma de um `prazo_fixo`, pelos CAMPOS dele: o rótulo é texto livre, que a API aceita
 * como vier. Primeira parcela no mês da venda é entrada dividida, qualquer que seja o intervalo.
 * Reforço é a parcela trimestral, semestral ou anual, que traz `intervaloMeses`. O plano aplicado antes de o intervalo
 * existir tem só a defasagem de 3, 6 ou 12 meses; como uma carência escrita pela API teria a mesma defasagem, exige também a
 * marca "(legado)" que o app põe no rótulo. O que não casa é `parcelas`.
 */
export function formaPrazoFixo(c: { defasagemMeses?: number; rotulo?: string }): 'sinal' | 'parcelas' | 'reforcos' {
  if (c.defasagemMeses === 0) return 'sinal';
  if (intervaloPrazoFixo(c) !== null) return 'reforcos';
  const doApp = typeof c.rotulo === 'string' && c.rotulo.endsWith('(legado)');
  return doApp && [3, 6, 12].includes(Number(c.defasagemMeses)) ? 'reforcos' : 'parcelas';
}

function formaDoPagamento(c: ComponentePagamento, tipo: PagamentoSafra['tipo'], antecipado: boolean): FormaRecebimento {
  if (tipo === 'sinal' || c.tipo === 'imediato' || antecipado) return 'sinal';
  if (c.tipo === 'concentrado') return 'repasse';
  if ((periodicidadeAteMarco(c)?.intervaloMeses ?? 1) > 1) return 'reforcos';
  return c.tipo === 'prazo_fixo' ? formaPrazoFixo(c) : 'parcelas';
}

/**
 * #851 — os recebimentos do contrato canônico abertos por SAFRA (mês da venda):
 * `[safra] → série mensal` do que aquela safra paga em cada mês (sinal,
 * parcelas, repasse e carteira própria). É o lastro de uma antecipação de
 * recebíveis: no mês da cessão `m`, o que se cede é o que as safras `≤ m`
 * ainda vão pagar depois de `m` (`recebiveisFuturosDeSafras`, em
 * `funding-motor.ts`). Esparso — só as safras com venda têm entrada.
 *
 * Só as linhas com `fluxo_pagamento.componentes` entram: a linha legada não é
 * calculada por safra, e não tem lastro identificável.
 */
export type RecebimentoPorSafra = Record<number, number[]>;

/** #241: categorias econômicas estáveis compartilhadas por motor, tela e
 * exportações. `outros` preserva estudos legados sem reclassificá-los. */
export interface SeriesComponentesReceita {
  aVista: number[];
  tabelaCurta: number[];
  tabelaLongaObra: number[];
  repasse: number[];
  aposChaves: number[];
  carteiraPropria: number[];
  outros: number[];
}

export interface SeriesComponentesCarteira {
  tabelaCurta: number[];
  tabelaLongaObra: number[];
  saldoARepassar: number[];
  carteiraPropria: number[];
}

/** #460: os dois destinos declarados para o resíduo de um `ate_marco` sem
 * prazo (`N_s ≤ 0`) — venda contratada no próprio mês do marco ou depois
 * dele. `imediato` é o comportamento de sempre e o default (preserva todo
 * estudo existente); `concentrado` é o que a EVI faz (`cfINC!AH`): o saldo
 * rola inteiro para o repasse, e passa a capitalizar com ele. */
export type ResiduoAteMarco = 'concentrado' | 'imediato';

/** #460: a fração de um `ate_marco` cujo N_s ≤ 0 nesta safra — parâmetro
 * OBRIGATÓRIO de propósito (não tem default aqui): os dois call sites deste
 * módulo precisam decidir explicitamente, e omitir a passagem tem de estourar
 * `TS2554` na compilação, não cair calado num comportamento não pretendido. */
export function componentesIntegradosSafra(
  componentes: ComponentePagamento[],
  safra: number,
  mesEntrega: number,
  residuoAteMarco: ResiduoAteMarco,
): ComponentePagamento[] {
  const efetivos = componentesEfetivosSafra(componentes, safra, mesEntrega);
  const semPrazo = (c: ComponentePagamento): c is Extract<ComponentePagamento, { tipo: 'ate_marco' }> =>
    c.tipo === 'ate_marco' && vencimentosAteMarco(c, safra).length === 0;

  // #460: com o destino 'concentrado' E um componente `concentrado` na MESMA
  // linha, a participação do resíduo é TRANSFERIDA para ele — nunca mutando o
  // componente persistido (`efetivos` pode ser o próprio array `componentes`
  // de entrada, quando a safra não é Após-chaves — ver `componentesEfetivosSafra`),
  // sempre devolvendo uma CÓPIA. O resíduo transferido passa a ser pago (e
  // capitalizado) no calendário do `concentrado`, exatamente como
  // `pagamentosConcentrado` já faz — sem lógica nova ali.
  if (residuoAteMarco === 'concentrado' && efetivos.some((c) => c.tipo === 'concentrado')) {
    let transferido = 0;
    const semResiduo: ComponentePagamento[] = [];
    for (const c of efetivos) {
      if (semPrazo(c)) { transferido += c.participacaoPct; continue; }
      semResiduo.push(c);
    }
    if (transferido <= 0) return semResiduo;
    return semResiduo.map((c) => (c.tipo === 'concentrado'
      ? { ...c, participacaoPct: c.participacaoPct + transferido }
      : c));
  }

  // #233 delega ao chamador a decisão para N_s <= 0. Sem `concentrado` na
  // linha, ou com o destino 'imediato' (default): a fração "até o marco"
  // contratada no próprio marco vence imediatamente; não se cria prazo
  // negativo nem se invalida toda a safra.
  return efetivos.map((c) => semPrazo(c)
    ? { tipo: 'imediato' as const, participacaoPct: c.participacaoPct, descontoPct: 0, rotulo: c.rotulo }
    : c);
}

function pagamentosComponenteSafra(
  componente: ComponentePagamento,
  safra: number,
  valorContratado: number,
  parte: number,
): PagamentoSafra[] {
  if (componente.tipo === 'imediato') {
    const valor = round2(parte * (1 - componente.descontoPct / 100));
    return valor > 0 ? [{ safra, mes: safra, tipo: 'parcela', valor }] : [];
  }
  if (componente.tipo === 'prazo_fixo') return pagamentosPrazoFixo(componente, safra, valorContratado, parte);
  if (componente.tipo === 'ate_marco') return pagamentosAteMarco(componente, safra, valorContratado, parte);
  if (componente.tipo === 'carteira_pos_marco') return pagamentosCarteiraPosMarco(componente, safra, valorContratado, parte);
  return pagamentosConcentrado(componente, safra, valorContratado, parte);
}

/**
 * #283: consolida pagamentos, principal, juros, carteira e repasse de todas as
 * safras de uma linha que optou por `fluxo_pagamento.componentes`.
 */
export function calcularRecebiveisComponentes(
  componentes: ComponentePagamento[],
  contratacoes: ContratacaoSafra[],
  mesEntrega: number,
  prazoTotal: number,
  // #460: OPCIONAL aqui — ao contrário do parâmetro interno de
  // `componentesIntegradosSafra`, esta é a fronteira pública, chamada por
  // dezenas de testes que não conhecem o campo novo. Default 'imediato'
  // preserva 100% do comportamento anterior a esta issue.
  residuoAteMarco: ResiduoAteMarco = 'imediato',
): RecebiveisComponentesCalc {
  const tamanho = Math.max(0, prazoTotal);
  const bruto = new Array<number>(tamanho).fill(0);
  const principal = new Array<number>(tamanho).fill(0);
  const juros = new Array<number>(tamanho).fill(0);
  const carteira = new Array<number>(tamanho).fill(0);
  const repasse = new Array<number>(tamanho).fill(0);
  const vazia = () => new Array<number>(tamanho).fill(0);
  const receitaPorComponenteMensal: SeriesComponentesReceita = {
    aVista: vazia(), tabelaCurta: vazia(), tabelaLongaObra: vazia(),
    repasse: vazia(), aposChaves: vazia(), carteiraPropria: vazia(), outros: vazia(),
  };
  const carteiraPorComponenteMensal: SeriesComponentesCarteira = {
    tabelaCurta: vazia(), tabelaLongaObra: vazia(), saldoARepassar: vazia(), carteiraPropria: vazia(),
  };

  const recebimentoPorSafraMensal: RecebimentoPorSafra = {};
  const recebidoPorForma = recebidoZerado();
  const deposita = (serie: number[], mes: number, valor: number) => {
    if (valor === 0) return;
    if (mes >= 0 && mes < serie.length) serie[mes] = round2(serie[mes] + valor);
    else console.warn(
      `fluxo-caixa-motor: recebível canônico de ${valor.toFixed(2)} no mês ${mes} ` +
      `cai fora do horizonte (${serie.length} meses) e não foi computado.`,
    );
  };

  for (const contratacao of contratacoes) {
    if (contratacao.valorContratado <= 0) continue;
    const efetivos = componentesIntegradosSafra(componentes, contratacao.safra, mesEntrega, residuoAteMarco);
    const aposChaves = ehVendaAposChaves(contratacao.safra, mesEntrega);
    const partes = partesDaSafra(efetivos, contratacao.valorContratado);
    for (const [idx, componente] of efetivos.entries()) {
      const parte = partes[idx];
      // Repasse antecipado para a venda (`componentesEfetivosSafra`): entra à
      // vista, fora da série de repasse e da carteira a repassar.
      const antecipado = componente.tipo === 'concentrado' && componente.antecipadoParaVenda === true;
      const chaveReceita: keyof SeriesComponentesReceita = aposChaves ? 'aposChaves'
        : componente.tipo === 'imediato' || antecipado ? 'aVista'
          : componente.tipo === 'prazo_fixo' ? 'tabelaCurta'
            : componente.tipo === 'ate_marco' ? 'tabelaLongaObra'
              : componente.tipo === 'carteira_pos_marco' ? 'carteiraPropria' : 'repasse';
      const chaveCarteira: keyof SeriesComponentesCarteira | null = componente.tipo === 'prazo_fixo'
        ? 'tabelaCurta' : componente.tipo === 'ate_marco'
          ? 'tabelaLongaObra' : componente.tipo === 'carteira_pos_marco'
            ? 'carteiraPropria' : componente.tipo === 'concentrado' && !antecipado ? 'saldoARepassar' : null;
      const pagamentos = pagamentosComponenteSafra(componente, contratacao.safra, contratacao.valorContratado, parte);
      const jurosTotal = jurosSafra(componente, contratacao.safra, contratacao.valorContratado, parte);
      const pagamentosComJuros = pagamentos.filter((p) => p.tipo !== 'sinal');
      const saldos = componente.tipo === 'imediato'
        ? new Map<number, number>()
        : new Map(carteiraSaldoSafra(componente, contratacao.safra, contratacao.valorContratado, parte)
          .map((p) => [p.mes, p.saldo]));
      let jurosAlocados = 0;
      // #789: a parcela que vence no próprio mês da contratação (defasagem 0)
      // incide sobre o principal financiado — é o mesmo período de juros que
      // `carteiraSaldoSafra` reconhece em `saldo_{s,s}`. Sem isso o juro dela
      // saía 0 e o período inteiro caía como resíduo na última parcela.
      const principalFinanciado = round2(
        pagamentosComJuros.reduce((soma, p) => soma + p.valor, 0) - jurosTotal,
      );
      // #850: a carteira própria chega ao 1º vencimento com juros JÁ
      // capitalizados (do mês da venda até a entrega mais a carência). Eles são
      // pagos antes da amortização — a imputação de qualquer financiamento —,
      // então cada parcela abate primeiro o juro acumulado. Sem isto o juro
      // capitalizado inteiro cairia na ÚLTIMA parcela, e o principal dela
      // sairia negativo.
      let jurosPendentes = 0;
      const periodica = temCalendarioProprio(componente);
      let principalEmAberto = principalFinanciado;
      if (componente.tipo === 'carteira_pos_marco' && pagamentosComJuros.length > 0) {
        const primeiro = pagamentosComJuros[0].mes;
        const capitalizado = saldos.get(primeiro - 1) ?? principalFinanciado;
        jurosPendentes = Math.max(0, round2(capitalizado - principalFinanciado));
      }

      for (const pagamento of pagamentos) {
        let jurosPagamento = 0;
        if (componente.tipo !== 'imediato' && pagamento.tipo !== 'sinal' && jurosTotal > 0) {
          const ultimo = pagamento === pagamentosComJuros[pagamentosComJuros.length - 1];
          if (ultimo) {
            jurosPagamento = round2(jurosTotal - jurosAlocados);
          } else {
            const saldoAnterior = pagamento.mes === contratacao.safra
              ? principalFinanciado
              : saldos.get(pagamento.mes - 1) ?? 0;
            // Na parcela não mensal, os juros devidos são os de todos os meses desde
            // o vencimento anterior: o que o saldo tem acima do principal em aberto.
            const devido = periodica
              ? (pagamento.mes === contratacao.safra ? 0
                : saldoAnterior * (1 + componente.taxaMensal) - principalEmAberto)
              : saldoAnterior * componente.taxaMensal + jurosPendentes;
            // Teto no juro que o plano ainda tem a pagar (`jurosTotal −
            // jurosAlocados`): o juro de cada parcela sai do saldo da carteira,
            // e quando a parcela não capitaliza a carência esse saldo carrega
            // juros que o plano nunca paga. Sem o teto, as primeiras parcelas
            // levavam mais juro do que existe e a última o devolvia como juro
            // NEGATIVO (e principal acima do valor recebido). O que a carteira
            // não recebe fica nela e o `CARTEIRA_NAO_ZERA` acusa.
            jurosPagamento = round2(Math.max(0, Math.min(pagamento.valor, devido, jurosTotal - jurosAlocados)));
            jurosPendentes = Math.max(0, round2(devido - jurosPagamento));
            jurosAlocados = round2(jurosAlocados + jurosPagamento);
            principalEmAberto = round2(principalEmAberto - (pagamento.valor - jurosPagamento));
          }
        }
        const principalPagamento = round2(pagamento.valor - jurosPagamento);
        deposita(bruto, pagamento.mes, pagamento.valor);
        if (pagamento.mes >= 0 && pagamento.mes < tamanho) {
          const forma = formaDoPagamento(componente, pagamento.tipo, antecipado);
          recebidoPorForma[forma] = round2(recebidoPorForma[forma] + pagamento.valor);
        }
        deposita(
          recebimentoPorSafraMensal[contratacao.safra] ??= new Array<number>(tamanho).fill(0),
          pagamento.mes, pagamento.valor,
        );
        deposita(receitaPorComponenteMensal[chaveReceita], pagamento.mes, pagamento.valor);
        deposita(principal, pagamento.mes, principalPagamento);
        deposita(juros, pagamento.mes, jurosPagamento);
        if (componente.tipo === 'concentrado' && !antecipado) deposita(repasse, pagamento.mes, pagamento.valor);
      }

      if (componente.tipo !== 'imediato') {
        for (const ponto of carteiraSaldoSafra(componente, contratacao.safra, contratacao.valorContratado, parte)) {
          deposita(carteira, ponto.mes, ponto.saldo);
          if (chaveCarteira) deposita(carteiraPorComponenteMensal[chaveCarteira], ponto.mes, ponto.saldo);
        }
      }
    }
  }

  let carteiraMaxima = 0;
  let mesCarteiraMaxima: number | null = null;
  for (let mes = 0; mes < carteira.length; mes++) {
    if (carteira[mes] > carteiraMaxima) {
      carteiraMaxima = carteira[mes];
      mesCarteiraMaxima = mes;
    }
  }
  return {
    recebimentoBrutoMensal: bruto,
    principalRecebidoMensal: principal,
    jurosMensal: juros,
    carteiraMensal: carteira,
    repasseMensal: repasse,
    receitaPorComponenteMensal,
    carteiraPorComponenteMensal,
    carteiraMaxima,
    mesCarteiraMaxima,
    recebimentoPorSafraMensal,
    recebidoPorForma,
  };
}

function recebiveisComponentesLinha(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
): RecebiveisComponentesCalc | null {
  if (!Array.isArray(linha?.fluxo_pagamento?.componentes)) return null;
  const contratada = vendaBrutaContratadaMensal(linha, cronograma, prazoTotal);
  const contratacoes = contratada
    .map((valorContratado, safra) => ({ safra, valorContratado }))
    .filter((c) => c.valorContratado > 0);
  const obra = cronograma.find((e) => e.evento === 'obra');
  const mesEntrega = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : 0;
  return calcularRecebiveisComponentes(
    componentesPagamento(linha.fluxo_pagamento, cronograma, jurosTabelaAaEstudo),
    contratacoes,
    mesEntrega,
    prazoTotal,
    // #460: a política vive na LINHA (`fluxo_pagamento.residuoAteMarco`), não
    // no componente — é aqui, e só aqui, que ela entra na assinatura.
    linha?.fluxo_pagamento?.residuoAteMarco ?? 'imediato',
  );
}

/**
 * #236: soma as carteiras por safra sem criar uma recorrência agregada.
 * Vendas Após-chaves passam antes por `componentesEfetivosSafra` e, portanto,
 * entram à vista sem criar saldo. A série começa no mês zero e termina somente
 * quando todos os componentes financiados zeram.
 */
export function consolidarCarteiraClientes(
  componentes: ComponentePagamento[],
  contratacoes: ContratacaoSafra[],
  mesEntrega: number,
): CarteiraClientesConsolidada {
  type Parcial = Omit<CarteiraClientesMensal, 'mes' | 'total'>;
  const porMes = new Map<number, Parcial>();
  let ultimoMes = 0;

  for (const contratacao of contratacoes) {
    const efetivos = componentesEfetivosSafra(componentes, contratacao.safra, mesEntrega);
    const partes = partesDaSafra(efetivos, contratacao.valorContratado);
    for (const [idx, componente] of efetivos.entries()) {
      if (componente.tipo === 'imediato') continue;
      const campo: keyof Parcial = componente.tipo === 'prazo_fixo'
        ? 'prazoFixo'
        : componente.tipo === 'ate_marco' ? 'ateMarco'
          : componente.tipo === 'carteira_pos_marco' ? 'carteiraPropria' : 'concentrado';
      for (const ponto of carteiraSaldoSafra(componente, contratacao.safra, contratacao.valorContratado, partes[idx])) {
        const atual = porMes.get(ponto.mes) ?? { prazoFixo: 0, ateMarco: 0, concentrado: 0, carteiraPropria: 0 };
        atual[campo] = round2(atual[campo] + ponto.saldo);
        porMes.set(ponto.mes, atual);
        ultimoMes = Math.max(ultimoMes, ponto.mes);
      }
    }
  }

  const mensal: CarteiraClientesMensal[] = [];
  for (let mes = 0; mes <= ultimoMes; mes++) {
    const parcial = porMes.get(mes) ?? { prazoFixo: 0, ateMarco: 0, concentrado: 0, carteiraPropria: 0 };
    mensal.push({
      mes,
      ...parcial,
      total: round2(parcial.prazoFixo + parcial.ateMarco + parcial.concentrado + parcial.carteiraPropria),
    });
  }

  let carteiraMaxima = 0;
  let mesCarteiraMaxima: number | null = null;
  for (const ponto of mensal) {
    if (ponto.total > carteiraMaxima) {
      carteiraMaxima = ponto.total;
      mesCarteiraMaxima = ponto.mes;
    }
  }
  return { mensal, carteiraMaxima, mesCarteiraMaxima };
}

// ─────────────────────────────────────────────────────────────────
// #231 — Horizonte derivado de todos os componentes e todas as safras
// ─────────────────────────────────────────────────────────────────

/**
 * #231: último mês com recebimento possível de UMA linha — considera TODOS
 * os componentes do fluxo de pagamento (entrada, parcelamento — ao longo da
 * obra ou por periodicidade — e repasse), não só o cronograma e o repasse
 * como antes (`ultimoCrono + maxRepasse`, que ignorava entrada/parcelamento
 * longos). Usado por `calcularFluxo` para derivar o horizonte sem truncar
 * nenhum recebimento.
 *
 * Cobre o "pior caso" por SAFRA sem iterar mês a mês: como entrada e
 * parcelamento (fora de "ao longo da obra") têm deslocamento CONSTANTE a
 * partir do mês da venda, o pior caso é sempre a ÚLTIMA safra (`periodo.fim`
 * — o fim do Após-chaves; na curva de cenário, a última venda, #971). "Ao longo da obra" já é absoluto (ancorado no
 * Cronograma da Obra, não no mês da venda — #190/#191), então seu horizonte
 * não depende da safra.
 */
export function ultimoMesRecebivelLinha(
  linha: any,
  cronograma: EventoCrono[],
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
): number {
  // A última safra é o fim da janela Pós-chaves (12 meses) — ou a última venda da curva de cenário (#971).
  const periodo = periodoAbsorcao(cronograma);
  if (!periodo) return 0;
  const ultimoMesVenda = janelaVendasDaCurva(linha?.absorcao, periodo)!.fim;
  const fp = linha?.fluxo_pagamento ?? null;
  if (!fp) return ultimoMesVenda; // sem config → à vista no mês da venda (#190/#191 não se aplicam)

  // #283: o contrato canônico é opt-in. Vendas posteriores à entrega são à
  // vista; por isso só a última safra até a entrega pode estender o horizonte.
  if (Array.isArray(fp.componentes)) {
    const obra = cronograma.find((ev) => ev.evento === 'obra');
    const mesEntrega = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : 0;
    const ultimaSafraFinanciada = Math.min(ultimoMesVenda, mesEntrega);
    let ultimo = ultimoMesVenda;
    for (const c of componentesPagamento(fp, cronograma, jurosTabelaAaEstudo)) {
      if (c.tipo === 'imediato') continue;
      if (c.tipo === 'prazo_fixo') {
        ultimo = Math.max(ultimo, vencimentosPrazoFixo(c, ultimaSafraFinanciada).at(-1)!);
      } else if (c.tipo === 'ate_marco') {
        ultimo = Math.max(ultimo, c.marcoMes);
      } else if (c.tipo === 'carteira_pos_marco') {
        // #850: a carteira também financia a venda Após-chaves, então a pior
        // safra é a ÚLTIMA venda, não a da entrega.
        ultimo = Math.max(ultimo, primeiroVencimentoCarteira(c, ultimoMesVenda) + c.prazoMeses - 1);
      } else {
        ultimo = Math.max(ultimo, c.mesPagamento);
      }
    }
    return ultimo;
  }

  let ultimo = ultimoMesVenda;

  // Entrada: nParc parcelas consecutivas a partir do mês da venda.
  for (const e of normalizarLinhasPagamento(fp.entrada)) {
    const nParc = Math.max(1, Math.round(n(e?.parcelas) || 1));
    ultimo = Math.max(ultimo, ultimoMesVenda + nParc - 1);
  }

  const obra = cronograma.find((ev) => ev.evento === 'obra');
  const fimObra = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : 0;

  // Parcelamento.
  for (const p of normalizarLinhasPagamento(fp.parcelas)) {
    if (p?.ao_longo_obra) {
      // Vencimentos ancorados no Cronograma da Obra (absoluto) — o último
      // possível é o fim da própria janela de vencimentos.
      const nParcObra = parcelasAoLongoObra(cronograma, p?.periodicidade);
      const intervalo = INTERVALO_PERIODICIDADE[p?.periodicidade ?? 'mensal'] ?? 1;
      const inicioObra = obra ? n(obra.inicio_mes) : 0;
      ultimo = Math.max(ultimo, inicioObra + (nParcObra - 1) * intervalo);
    } else {
      // nParc parcelas espaçadas por `intervalo`, a partir de mesVenda+intervalo.
      const intervalo = INTERVALO_PERIODICIDADE[p?.periodicidade] ?? 1;
      const nParc = Math.max(1, Math.round(n(p?.parcelas) || 1));
      ultimo = Math.max(ultimo, ultimoMesVenda + intervalo * nParc);
    }
  }

  // Repasse: mês fixo (fim da Obra + carência), independente da safra.
  const pctRepasse = pctRepasseDerivado(fp);
  if (pctRepasse > 0) {
    const mesRepasse = fimObra + REPASSE_MESES_APOS_ENTREGA;
    ultimo = Math.max(ultimo, mesRepasse);
  }

  return ultimo;
}

/**
 * #228: recebimento BRUTO mensal de uma linha — o que o cliente efetivamente
 * paga, em meses relativos, SEM nenhuma dedução fiscal ou de corretagem (essas
 * são séries próprias — ver `impostoMensal` e a linha de custo obrigatória de
 * Corretagem, #227). O desconto comercial de #227 JÁ está aqui: é uma redução
 * real do valor devido pelo cliente, não um imposto — reduz o bruto, não o
 * líquido.
 *
 * Aplica a venda BRUTA contratada do mês (#227) ao fluxo de pagamento: cada
 * linha de Entrada (parcelável a partir do mês da venda, com desconto sobre
 * sua própria fração), cada linha de Parcelamento (ao longo da obra ou por
 * periodicidade) e o Repasse — % derivado (100 − entradas − parcelas) —
 * concentrado N meses após a Obra.
 */
export function recebimentoBrutoMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
): number[] {
  const canonico = recebiveisComponentesLinha(linha, cronograma, prazoTotal, jurosTabelaAaEstudo);
  if (canonico) return canonico.recebimentoBrutoMensal;
  return recebimentoLegado(linha, cronograma, prazoTotal);
}

/**
 * Total recebido de uma linha por forma de pagamento, no horizonte inteiro dela.
 * É a mesma conta de `recebimentoBrutoMensal`, pelo mesmo ramo (canônico ou
 * legado): a soma das quatro formas é a receita bruta da linha.
 */
export function recebidoPorForma(
  linha: any, cronograma: EventoCrono[], jurosTabelaAaEstudo: number,
): RecebidoPorForma {
  const prazo = ultimoMesRecebivelLinha(linha, cronograma, jurosTabelaAaEstudo) + 1;
  const canonico = recebiveisComponentesLinha(linha, cronograma, prazo, jurosTabelaAaEstudo);
  if (canonico) return canonico.recebidoPorForma;
  const total = recebidoZerado();
  recebimentoLegado(linha, cronograma, prazo, (forma, valor) => { total[forma] = round2(total[forma] + valor); });
  return total;
}

function recebimentoLegado(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  aoReceber?: (forma: FormaRecebimento, valor: number) => void,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  const bruto = vendaBrutaContratadaMensal(linha, cronograma, prazoTotal);
  const vgv = vgvVendavelLinha(linha?.tipologias ?? []);
  if (vgv <= 0) return saida;

  const fp = linha?.fluxo_pagamento ?? null;
  const entradas = normalizarLinhasPagamento(fp?.entrada);
  const parcelasLinhas = normalizarLinhasPagamento(fp?.parcelas);
  const pctRepasse = pctRepasseDerivado(fp);
  // Sem fluxo configurado (null) → recebe à vista no mês da venda.
  const semConfig = !fp;

  const obra = cronograma.find((e) => e.evento === 'obra');
  const fimObra = obra ? n(obra.inicio_mes) + n(obra.duracao_meses) - 1 : 0;
  const mesRepasse = fimObra + REPASSE_MESES_APOS_ENTREGA;

  // #231: o fallback SILENCIOSO que empilhava excedente no último mês foi
  // removido — `ultimoMesRecebivelLinha` agora deriva o horizonte para caber
  // todo recebimento desta linha, então este ramo não deveria disparar nunca
  // em uso normal. Se disparar (ex.: `config.prazoMeses` explícito mais curto
  // que o necessário), o aviso é visível — nunca mais um número errado sem
  // rastro. Também não estoura fora do array: em vez de deslocar o valor,
  // funciona como um limite (o total da linha deixa de bater com a soma dos
  // meses, e o aviso aponta a causa).
  const deposita = (mes: number, valor: number, forma: FormaRecebimento) => {
    if (valor === 0) return;
    const idx = Math.max(0, mes); // mês 0-based = índice; recebimentos antes do mês 0 caem no mês 0
    if (idx < saida.length) { saida[idx] += valor; aoReceber?.(forma, valor); return; }
    console.warn(
      `fluxo-caixa-motor: recebimento de ${valor.toFixed(2)} no mês ${mes} cai fora do horizonte ` +
      `(${saida.length} meses) — o horizonte deveria cobrir todo mês em que algo entra ou sai ` +
      `(#446). Valor NÃO computado.`,
    );
  };

  for (let i = 0; i < bruto.length; i++) {
    const mesVenda = i;
    const venda = bruto[i]; // #227: venda BRUTA contratada do mês — série canônica
    if (venda <= 0) continue;

    if (semConfig) { deposita(mesVenda, venda, 'sinal'); continue; }

    // Entrada, parcelamento e repasse da safra.
    //
    // #227: o desconto comercial (ex.: 5% no pagamento à vista) reduz o valor
    // ANTES da formação do recebível — a base é a venda bruta contratada, e a
    // dedução se aplica só à fração da entrada que a declara, nunca ao total
    // da linha.
    //
    // #190/#191 — "Ao longo da obra": os vencimentos são ancorados no
    // CRONOGRAMA da obra (a cada `intervalo` meses, conforme a periodicidade),
    // não contados a partir do mês da venda (ver `vencimentosAoLongoObra`).
    //
    // Arredondamento: os pedaços (cada linha de entrada, cada parcelamento, o
    // repasse) repartem o líquido contratado da safra por ARREDONDAMENTO
    // ACUMULADO, para Σ recebido = líquido contratado ao centavo, sem pedaço
    // negativo e sem centavo perdido em safra minúscula. As parcelas de cada
    // pedaço seguem a mesma regra. A repartição mora em `safra-legado.ts`.
    //
    // Sem isso, cada parcela arredondava a própria fatia e a soma das fatias
    // de uma safra de centavos fracionados (curva de vendas com percentuais
    // como 33,33%) saía alguns centavos acima ou abaixo do contratado, e a
    // invariante de Receita Bruta acusava a diferença mesmo sem cenário
    // nenhum. O número de referência é o de `vendaLiquidaContratadaMensal`
    // (venda bruta da safra menos o desconto comercial dela). Sem fluxo
    // configurado a venda entra à vista, e nada disto se aplica.
    //
    // O repasse é o % derivado e fica concentrado na entrega, independente do
    // mês da venda; um recebimento que cairia fora do horizonte é avisado por
    // `deposita` e não computado.
    const pedacos = pedacosSafraLegado(venda, mesVenda, entradas, parcelasLinhas, pctRepasse, mesRepasse,
      (p) => INTERVALO_PERIODICIDADE[p?.periodicidade] ?? 1,
      (p) => vencimentosAoLongoObra(cronograma, mesVenda, p?.periodicidade));
    for (const pedaco of pedacos) {
      const forma: FormaRecebimento = pedaco.origem === 'entrada' ? 'sinal' : pedaco.origem === 'repasse' ? 'repasse'
        : (INTERVALO_PERIODICIDADE[pedaco.periodicidade ?? ''] ?? 1) > 1 ? 'reforcos' : 'parcelas';
      partirPedaco(pedaco).forEach((v, k) => deposita(pedaco.meses[k], v, forma));
    }
  }
  return saida.map(round2); // #260 — C7
}

/**
 * #228: imposto mensal sobre a receita — a ÚNICA entrada fiscal do Avançado.
 * #834 (dono, 2026-11-22): RET (`ret_pct`) ou imposto padrão do estudo
 * (`imposto_percentual`), resolvidos por `impostoDoEstudoAvancado`
 * (`fluxo-shared.ts`); a conta é a mesma nos dois. Zero só sem imposto
 * (`ret` ausente, falha de carga) ou com alíquota zero. Proporcional ao
 * recebimento bruto do mesmo mês: como o % é constante, aplicá-lo por mês
 * (linear) é matematicamente idêntico a aplicá-lo por venda antes de
 * distribuir no tempo — só muda ONDE a dedução é contabilizada.
 *
 * #346: RET é GLOBAL do estudo (era por Grupo, `linha.fluxo_pagamento.ret`)
 * — o único parâmetro que decide é `ret`, passado explicitamente por quem
 * chama (`calcularFluxo` usa `config.ret`); a função não lê mais o
 * `fluxo_pagamento` da linha para isso.
 */
export function impostoMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
  ret?: ImpostoReceita | null,
): number[] {
  const bruto = recebimentoBrutoMensal(linha, cronograma, prazoTotal, jurosTabelaAaEstudo);
  if (!ret?.ativo) return bruto.map(() => 0);
  const pct = n(ret.pct) / 100;
  return bruto.map((v) => round2(v * pct)); // #260 — C7
}

/**
 * #228: recebimento LÍQUIDO = bruto − imposto. É o valor que entra no fluxo
 * consolidado (`receitaMensal`, via `receitaMensalLinha`) — a corretagem NÃO
 * participa desta conta: já é uma linha de custo separada em `linhasCusto`
 * (#227), somada uma única vez no consolidado. Somar aqui TAMBÉM a
 * duplicaria — exatamente o defeito que esta issue corrige (marcar a
 * comissão como "Destacada" não muda mais o Resultado).
 */
export function recebimentoLiquidoMensal(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
  ret?: ImpostoReceita | null,
): number[] {
  const bruto = recebimentoBrutoMensal(linha, cronograma, prazoTotal, jurosTabelaAaEstudo);
  const imposto = impostoMensal(linha, cronograma, prazoTotal, jurosTabelaAaEstudo, ret);
  return bruto.map((v, i) => round2(v - imposto[i])); // #260 — C7
}

/**
 * Recebimentos mensais de uma linha de receita (fase), em meses relativos —
 * a série que alimenta o fluxo consolidado. Alias de `recebimentoLiquidoMensal`
 * (#228); o nome é mantido por compatibilidade com os chamadores existentes.
 */
export function receitaMensalLinha(
  linha: any,
  cronograma: EventoCrono[],
  prazoTotal: number,
  // #585: OBRIGATÓRIO — a taxa de tabela do estudo (`estudos.juros_tabela_aa_padrao`,
  // aba Viabilidade → Financeiro). Omitir vira TS2554, não silêncio.
  jurosTabelaAaEstudo: number,
  ret?: ImpostoReceita | null,
): number[] {
  return recebimentoLiquidoMensal(linha, cronograma, prazoTotal, jurosTabelaAaEstudo, ret);
}

// ─────────────────────────────────────────────────────────────────
// 6C. Corretagem de vendas (#121)
// ─────────────────────────────────────────────────────────────────

/**
 * Distribuição mensal da linha de Corretagem de vendas (Custos Diretos, #121).
 *
 * Regra de negócio: a corretagem é paga INTEGRALMENTE no mês em que a unidade é
 * vendida — não é espalhada por um período como os demais custos. Por isso a
 * linha não tem Distribuição/Cronograma/Início/Duração: seu calendário é o das
 * vendas (absorção das linhas de receita).
 *
 * Em `pct_vgv` (única unidade oferecida na UI) aplica o % sobre o VGV vendido em
 * cada mês. Outras unidades (dado legado) caem no mesmo calendário: o total
 * resolvido é rateado proporcionalmente ao VGV vendido no mês. Sem vendas no
 * horizonte, não há corretagem a pagar.
 *
 * Base única de corretagem: o **VGV vendável** (sem a permuta física),
 * exatamente esta linha de custo obrigatória em `pct_vgv`. A
 * dedução concorrente que existia em `vglLinha` (comissão `destacada`, que
 * reduzia o recebível) foi REMOVIDA pela #228 — contaria a corretagem duas
 * vezes se as duas ficassem ativas ao mesmo tempo (o defeito do EVI-008).
 * Esta linha de custo é a única fonte oficial.
 *
 * A base é sempre o VGV VENDÁVEL (`vgvVendidoVendavelMensal`: exclui a permuta
 * física, a mesma base de `vendaBrutaContratadaMensal`): a corretagem não paga
 * comissão sobre unidade que não é vendida. O percentual derivado de um
 * canônico congelado usa a mesma base (`ctx.vgvVendavel`).
 */
export function corretagemMensal(
  custo: any,
  linhasReceita: any[],
  cronograma: EventoCrono[],
  prazoTotal: number,
  ctx: ContextoCusto,
): number[] {
  const vendas = vgvVendidoVendavelMensal(linhasReceita, cronograma, prazoTotal);
  const somaVendas = vendas.reduce((s, v) => s + v, 0);
  if (somaVendas <= 0) return new Array<number>(Math.max(prazoTotal, 0)).fill(0);

  if ((custo?.orcamento_unidade || 'rs') === 'pct_vgv') {
    // Com `orcamento_valor_canonico` persistido (o caso comum: toda edição do
    // valor pela tela grava o R$ congelado junto), o % efetivo sai do
    // canônico sobre o VGV VENDÁVEL (`ctx.vgvVendavel`, a mesma base que
    // `converterUnidade` usa na tela de Custos) e é aplicado à base mensal
    // de vendas vendáveis (`vendas`) — nunca o R$ congelado direto. Sem
    // canônico, cai no percentual digitado cru.
    const pct = custo?.orcamento_valor_canonico !== null && custo?.orcamento_valor_canonico !== undefined
      ? (ctx.vgvVendavel > 0 ? resolverCustoTotal(custo, ctx) / ctx.vgvVendavel : 0)
      : n(custo?.orcamento_valor) / 100;
    return vendas.map((v) => v * pct);
  }
  const total = resolverCustoTotal(custo, ctx);
  return vendas.map((v) => (total * v) / somaVendas);
}

/**
 * Rateia o total resolvido de `custo` proporcionalmente a `pesos` (mesmo
 * mecanismo de `corretagemMensal`, generalizado para os modos `unit_delivery`/
 * `sales_revenue` da linha de Preço do Terreno, #194): em `pct_vgv` aplica o %
 * direto sobre cada peso; nas demais unidades, rateia o total resolvido
 * proporcionalmente. Sem peso no horizonte (soma ≤ 0), não distribui nada.
 */
export function distribuirProporcional(custo: any, pesos: number[], ctx: ContextoCusto): number[] {
  const somaPesos = pesos.reduce((s, v) => s + v, 0);
  if (somaPesos <= 0) return pesos.map(() => 0);
  if ((custo?.orcamento_unidade || 'rs') === 'pct_vgv'
    && (custo?.orcamento_valor_canonico === null || custo?.orcamento_valor_canonico === undefined)) {
    const pct = n(custo?.orcamento_valor) / 100;
    return pesos.map((v) => v * pct);
  }
  const total = resolverCustoTotal(custo, ctx);
  return pesos.map((v) => (total * v) / somaPesos);
}

/**
 * #238/#459 (padrao-incorporacao.md §15.2): a base da permuta financeira, no
 * regime de caixa — só quando o orçamento é `% VGV`; em valor fixo (`rs`) não
 * há distinção de base (um total fixo distribuído proporcionalmente à
 * receita de caixa é o mesmo valor em qualquer combinação).
 *
 *   base = receita de caixa
 *          − (deduzirImposto    ? imposto    : 0)
 *          − (deduzirCorretagem ? corretagem : 0)
 *   permuta = MAX(0, base) × % de permuta
 *
 * #459 separou a dedução em DOIS booleanos independentes por linha de custo
 * (`permuta_financeira_deduzir_imposto`/`_corretagem` — a EVI declara
 * exatamente essa dupla, `Premissas!N17`/`N18`), no lugar do enum único
 * `bruta`/`liquida` da #238. A base nunca fica negativa (clamp em 0): imposto
 * e corretagem que excedam a receita do mês não geram permuta negativa.
 */
export function permutaFinanceiraDeduzidaMensal(
  receitaCaixaMensal: number[],
  impostoMensalTotal: number[],
  corretagemMensalSerie: number[],
  pctPermuta: number,
  deduzirImposto: boolean,
  deduzirCorretagem: boolean,
): number[] {
  const f = pctPermuta / 100;
  return receitaCaixaMensal.map((v, i) => {
    const base = Math.max(0, v
      - (deduzirImposto ? (impostoMensalTotal[i] ?? 0) : 0)
      - (deduzirCorretagem ? (corretagemMensalSerie[i] ?? 0) : 0));
    return round2(base * f);
  });
}

/**
 * `(false, false)` de `permutaFinanceiraDeduzidaMensal` — o extremo "bruta"
 * histórico (enum pré-#459). Mantida com a assinatura original: é o oráculo
 * dos testes de #238, que continuam valendo sem alteração.
 */
export function permutaFinanceiraBrutaMensal(receitaCaixaMensal: number[], pctPermuta: number): number[] {
  return permutaFinanceiraDeduzidaMensal(receitaCaixaMensal, [], [], pctPermuta, false, false);
}

/**
 * `(true, true)` de `permutaFinanceiraDeduzidaMensal` — o extremo "líquida"
 * histórico (enum pré-#459). Mantida com a assinatura original pelo mesmo
 * motivo de `permutaFinanceiraBrutaMensal`.
 */
export function permutaFinanceiraLiquidaMensal(
  receitaCaixaMensal: number[],
  impostoMensalTotal: number[],
  corretagemMensalSerie: number[],
  pctPermuta: number,
): number[] {
  return permutaFinanceiraDeduzidaMensal(
    receitaCaixaMensal, impostoMensalTotal, corretagemMensalSerie, pctPermuta, true, true,
  );
}

/**
 * #465 — "Receita líquida de proforma": `Receita Bruta − imposto − corretagem
 * − marketing − permuta financeira`. É a composição da EVI
 * (`Premissas e Resultados!P19`, `referencia/fluxo-investidor-formulas.md`
 * §4.2), exposta aqui como grandeza NOMEADA e TESTÁVEL — sem substituir
 * nenhuma outra "líquida" que o app já tem:
 *
 *   · `receitaMensal` (`FluxoCalc`, este arquivo) — líquida de RET +
 *     permuta financeira (#228). É a que `proformaAvancado` usa hoje em
 *     `= Receita líquida`; NÃO deduz corretagem nem marketing;
 *   · `permutaFinanceiraLiquidaMensal` (acima) — líquida de imposto +
 *     corretagem, mas é a base de RATEIO da permuta financeira, não uma
 *     leitura do projeto inteiro;
 *   · `receitaLiquidaComCorretagemMensal` (`funding-motor.ts:73-81`) — a
 *     base do RETORNO DE EQUITY: `receitaMensal` menos corretagem, SEM
 *     marketing, por decisão do autor (nota datada ao lado da assinatura).
 *   · **esta função** — a única das quatro que deduz as QUATRO parcelas da
 *     EVI juntas. Nenhum cálculo existente muda: ela é aditiva.
 *
 * `receitaMensal` já entra aqui líquida de RET + permuta financeira — só
 * falta subtrair corretagem e marketing (que hoje só aparecem como linha de
 * custo em `linhasCusto`, nunca pré-deduzidos de `receitaMensal`). Mesmo
 * padrão de busca de `receitaLiquidaComCorretagemMensal`: casa a linha RAW
 * (`custosRaw`, que tem `categoria`) com a linha CALCULADA (`linhasCusto`,
 * que tem `.mensal`) pelo `id` — `LinhaCalc` não carrega `categoria`.
 */
export function receitaLiquidaDeProformaMensal(
  receitaMensal: number[],
  linhasCusto: { id: any; mensal: number[] }[],
  custosRaw: any[],
): number[] {
  const linhaCorretagem = custosRaw.find(eCorretagem);
  const corretagem = linhaCorretagem
    ? linhasCusto.find((l) => l.id === linhaCorretagem.id)?.mensal ?? []
    : [];
  const idsMarketing = new Set(custosRaw.filter(eMarketing).map((c) => c.id));
  const seriesMarketing = linhasCusto.filter((l) => idsMarketing.has(l.id)).map((l) => l.mensal);
  return receitaMensal.map((v, i) => {
    const corr = corretagem[i] ?? 0;
    const mkt = seriesMarketing.reduce((s, serie) => s + (serie[i] ?? 0), 0);
    return round2(v - corr - mkt);
  });
}


// ─────────────────────────────────────────────────────────────────
// Indicadores financeiros
// ─────────────────────────────────────────────────────────────────

/** Escala do fluxo descontado à taxa mensal `r`: Σ|cf|/(1+r)^(i+1). Base do critério relativo de TIR. */
function escalaDescontada(fluxoMensal: number[], r: number): number {
  return fluxoMensal.reduce((s, cf, i) => s + Math.abs(cf) / Math.pow(1 + r, i + 1), 0);
}

/** VPL de um fluxo mensal à taxa anual dada (desconto mensal equivalente). */
export function vplFluxo(fluxoMensal: number[], taxaAa: number): number {
  const tm = Math.pow(1 + n(taxaAa) / 100, 1 / 12) - 1;
  return fluxoMensal.reduce((s, cf, i) => s + cf / Math.pow(1 + tm, i + 1), 0);
}

/**
 * TIR anual (%) por Newton-Raphson sobre a taxa mensal, com bisseção se ele não convergir.
 * Retorna null se o fluxo não muda de sinal ou se nenhum dos dois achar a raiz.
 * O aceite do Newton usa o mesmo critério relativo da bisseção (`escalaDescontada`).
 */
export function tirFluxo(fluxoMensal: number[]): number | null {
  const temPos = fluxoMensal.some((v) => v > 0);
  const temNeg = fluxoMensal.some((v) => v < 0);
  if (!temPos || !temNeg) return null;

  const npv = (r: number) => fluxoMensal.reduce((s, cf, i) => s + cf / Math.pow(1 + r, i + 1), 0);
  const dnpv = (r: number) => fluxoMensal.reduce((s, cf, i) => s - ((i + 1) * cf) / Math.pow(1 + r, i + 2), 0);

  let r = 0.01;
  for (let iter = 0; iter < 100; iter++) {
    const f = npv(r);
    if (Math.abs(f) < 1e-7) break;
    const d = dnpv(r);
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return tirBissecaoFluxo(fluxoMensal);
    const novo = r - f / d;
    if (!Number.isFinite(novo) || novo <= -0.999) return tirBissecaoFluxo(fluxoMensal);
    if (Math.abs(novo - r) < 1e-10) { r = novo; break; }
    r = novo;
  }
  if (!(Math.abs(npv(r)) <= 1e-6 * escalaDescontada(fluxoMensal, r))) return tirBissecaoFluxo(fluxoMensal); // não convergiu
  return (Math.pow(1 + r, 12) - 1) * 100;
}

// ─────────────────────────────────────────────────────────────────
// View agregada (S17 · #127) — colunas por período em vez de por mês
// ─────────────────────────────────────────────────────────────────

/**
 * Reagrupa um `FluxoCalc` mensal em COLUNAS POR PERÍODO (view "Anual", #127) —
 * função pura, não muta a entrada. Cada coluna passa a valer uma faixa de meses
 * (`periodosAnuais` produz as faixas de ano-calendário).
 *
 * Como cada tipo de série é agregado:
 * - **Séries de fluxo** (receita, custo, cada linha e cada tipologia, fluxo do
 *   período): SOMA dos meses da faixa. Como as faixas são contíguas e cobrem
 *   todos os meses, `Σ colunas = Σ meses` em toda linha — o total de cada linha
 *   continua batendo com a coluna "Total".
 * - **Acumulado**: ÚLTIMO mês da faixa (somar acumulados seria contar o mesmo
 *   caixa várias vezes); o valor da coluna é o saldo no fim do período.
 * - **Indicadores** (`vpl`, `tir`, `exposicaoMaxima`, `paybackMes`,
 *   `paybackData`, `vgvTotal`, `vgvPermutaFisica`, `receitaBrutaVgv`,
 *   `vgvVendavel`, `vendaBrutaContratada`, `descontoComercial`,
 *   `vendaLiquidaContratada`, `receitaBruta` (#229), e o
 *   `total`/`vpl` de cada linha): **inalterados**.
 *   São grandezas do fluxo mensal e independem de como as colunas são exibidas —
 *   o VPL desconta mês a mês e a exposição máxima é o pior saldo de um MÊS, não
 *   de um fim de ano. Agrupar colunas não pode mexer nesses números.
 * - `paybackMes` e o `inicio`/`duracao` das linhas continuam em MESES relativos
 *   (é o calendário real da linha); quem desenha as colunas converte para índice
 *   de período.
 */
export function agregarFluxoPorPeriodos(c: FluxoCalc, periodos: PeriodoAgregado[]): FluxoCalc {
  const soma = (serie: number[]): number[] => periodos.map((p) => {
    let acc = 0;
    for (let i = p.inicio; i <= p.fim; i++) acc += serie[i] ?? 0;
    return acc;
  });
  const ultimo = (serie: number[]): number[] => periodos.map((p) => serie[p.fim] ?? 0);
  const agregarLinha = (l: LinhaCalc): LinhaCalc => ({
    ...l,
    mensal: soma(l.mensal),
    itens: l.itens ? l.itens.map(agregarLinha) : undefined,
  });

  // #456 — achado de auto-revisão: `exposicaoMaxima` (o valor) é preservado
  // sem recálculo pelo spread abaixo — é o MÍNIMO MENSAL verdadeiro, e a view
  // Anual só mostra fim de período (comentário de `fluxo-graficos.ts`). Mas
  // `mesExposicaoMaxima` é um ÍNDICE, e o índice do mês na série mensal não é
  // o índice do período na série agregada — sem recalcular aqui, o consumidor
  // (`graficoFluxoAcumulado`, chamado com `exib`) armaria o marcador na
  // posição errada do eixo X em vez de -1 (ausente), que era o que o
  // `indexOf` inline de antes desta issue produzia sempre que o mínimo não
  // caísse exatamente num fim de período. Mesma semântica, agora recalculada
  // contra a série JÁ agregada (`fluxoAcumuladoAgregado`, computada uma vez).
  const fluxoAcumuladoAgregado = ultimo(c.fluxoAcumulado);
  const mesExposicaoMaximaAgregado = fluxoAcumuladoAgregado.length && c.exposicaoMaxima < 0
    ? fluxoAcumuladoAgregado.indexOf(c.exposicaoMaxima)
    : null;
  return {
    ...c,
    prazo: periodos.length,
    meses: periodos.map((p) => p.rotulo),
    mesExposicaoMaxima: mesExposicaoMaximaAgregado === -1 ? null : mesExposicaoMaximaAgregado,
    receitaMensal: soma(c.receitaMensal),
    vendaBrutaContratadaMensal: soma(c.vendaBrutaContratadaMensal),
    descontoComercialMensal: soma(c.descontoComercialMensal),
    vendaLiquidaContratadaMensal: soma(c.vendaLiquidaContratadaMensal),
    receitaBrutaMensal: soma(c.receitaBrutaMensal),
    principalRecebidoMensal: soma(c.principalRecebidoMensal),
    jurosClientesMensal: soma(c.jurosClientesMensal),
    carteiraClientesMensal: ultimo(c.carteiraClientesMensal),
    repasseMensal: soma(c.repasseMensal),
    receitaPorComponenteMensal: {
      aVista: soma(c.receitaPorComponenteMensal.aVista),
      tabelaCurta: soma(c.receitaPorComponenteMensal.tabelaCurta),
      tabelaLongaObra: soma(c.receitaPorComponenteMensal.tabelaLongaObra),
      repasse: soma(c.receitaPorComponenteMensal.repasse),
      aposChaves: soma(c.receitaPorComponenteMensal.aposChaves),
      carteiraPropria: soma(c.receitaPorComponenteMensal.carteiraPropria),
      outros: soma(c.receitaPorComponenteMensal.outros),
    },
    carteiraPorComponenteMensal: {
      tabelaCurta: ultimo(c.carteiraPorComponenteMensal.tabelaCurta),
      tabelaLongaObra: ultimo(c.carteiraPorComponenteMensal.tabelaLongaObra),
      saldoARepassar: ultimo(c.carteiraPorComponenteMensal.saldoARepassar),
      carteiraPropria: ultimo(c.carteiraPorComponenteMensal.carteiraPropria),
    },
    custoMensal: soma(c.custoMensal),
    fluxoMensal: soma(c.fluxoMensal),
    fluxoAcumulado: fluxoAcumuladoAgregado,
    linhasReceitaBruta: c.linhasReceitaBruta.map(agregarLinha),
    linhasVendasContratadas: c.linhasVendasContratadas.map(agregarLinha),
    linhasReceita: c.linhasReceita.map(agregarLinha),
    linhasCusto: c.linhasCusto.map(agregarLinha),
  };
}

// ─────────────────────────────────────────────────────────────────
// Cenários (Etapa 8 · #56) — reparametrização do fluxo
// ─────────────────────────────────────────────────────────────────

/**
 * Parâmetros de um cenário: variações percentuais (deltas) aplicadas sobre a configuração-base. `0` = cenário-base (sem alteração).
 *  - `precoVendaPct`: varia o preço/m² de TODAS as tipologias de receita.
 *  - `custoObraPct`: varia o orçamento das linhas de custo do grupo `obra`.
 */
export interface CenarioParams {
  precoVendaPct: number;
  custoObraPct: number;
  velocidadeVendasPct?: number; // #971: vende (1+v)× mais por mês, prazo ÷ (1+v) — `curvaComVelocidade`. Ausente = 0.
}

/**
 * Devolve uma NOVA `FluxoConfig` com o cenário aplicado — função pura, não muta
 * a entrada. Escala `preco_m2` das tipologias (preço de venda) e `orcamento_valor`
 * das linhas de obra (custo de obra) pelos fatores derivados dos deltas. As demais
 * linhas de custo (terreno/indiretos/…) e o restante da config ficam intactos.
 * `calcularFluxo(aplicarCenario(base, params))` produz o fluxo do cenário.
 */
export function aplicarCenario(config: FluxoConfig, params: CenarioParams): FluxoConfig {
  const fPreco = 1 + n(params?.precoVendaPct) / 100;
  const fCusto = 1 + n(params?.custoObraPct) / 100;
  return {
    ...config,
    linhasReceita: (config.linhasReceita ?? []).map((l) => ({
      ...l, ...absorcaoComVelocidade(l, config.cronograma ?? [], n(params?.velocidadeVendasPct)),
      tipologias: (l.tipologias ?? []).map((t: any) => ({ ...t, preco_m2: n(t?.preco_m2) * fPreco })),
    })),
    linhasCusto: (config.linhasCusto ?? []).map((c) => (
      c?.grupo === 'obra' ? {
        ...c,
        orcamento_valor: n(c?.orcamento_valor) * fCusto,
        ...(c?.orcamento_valor_canonico !== null && c?.orcamento_valor_canonico !== undefined
          ? { orcamento_valor_canonico: round2(n(c.orcamento_valor_canonico) * fCusto) } : {}),
      } : c
    )),
  };
}

// ─────────────────────────────────────────────────────────────────
// 6D. Fluxo consolidado
// ─────────────────────────────────────────────────────────────────

function recorte(mensal: number[]): { inicio: number; duracao: number } {
  let primeiro = -1; let ultimo = -1;
  for (let i = 0; i < mensal.length; i++) {
    if (Math.abs(mensal[i]) > 1e-9) { if (primeiro < 0) primeiro = i; ultimo = i; }
  }
  // mês 0-based coincide com o índice → o 1º mês com valor é o próprio índice.
  if (primeiro < 0) return { inicio: 0, duracao: 0 };
  return { inicio: primeiro, duracao: ultimo - primeiro + 1 };
}

/**
 * #429: a curva de absorção que não fecha 100% dentro da janela derivada
 * deixa de sumir calada. Mesmo padrão dos dois `deposita` deste módulo
 * (recebível fora do horizonte): o motor **não corrige** — segue computando
 * só o que cabe na janela —, mas o descarte passa a deixar rastro. A
 * denúncia visível ao usuário é a `ABSORCAO_NAO_FECHA` do painel de
 * Reconciliação (`fluxo-invariantes.ts`); este aviso é o rastro de console.
 */
function avisarAbsorcaoDescartada(linhasReceita: any[], crono: EventoCrono[]): void {
  for (const linha of linhasReceita ?? []) {
    const abs = absorcaoMensal(linha?.absorcao ?? { modo: 'linear' }, crono);
    if (!abs) continue;
    const efetivo = abs.pctTotal - abs.pctDescartado;
    // Mesmas duas condições da invariante: o descarte precisa avisar mesmo
    // quando a soma truncada, por coincidência, fecha 100 (curva que declara
    // 110% e perde 10 pp fora da janela).
    if (Math.abs(efetivo - 100) <= 0.01 && abs.pctDescartado <= 0.01) continue;
    const nome = String(linha?.nome || 'Receita');
    const meses = abs.mesesDescartados.map((m) => m + 1).join(', ');
    console.warn(
      `fluxo-caixa-motor: absorção da linha "${nome}" soma ${efetivo.toFixed(2)}% ` +
      `(curva declara ${abs.pctTotal.toFixed(2)}%); ${abs.pctDescartado.toFixed(2)} pp ` +
      `caem fora da janela de vendas${meses ? ` (mês ${meses}; a janela vai até o mês ` +
      `${abs.inicio + abs.pcts.length})` : ''} e NÃO foram computados.`,
    );
  }
}

/** Taxa de desconto % a.a.: ausente (null/undefined/vazio/não numérico) → 12; `0` fica 0. */
export function taxaDescontoOuPadrao(v: unknown): number {
  // Fail-closed: só número ou texto não vazio chegam ao `Number()`, que converteria
  // `' '`, `false` e `[]` em 0 — taxa válida — onde antes o valor caía em 12.
  if (typeof v === 'string' ? v.trim() === '' : typeof v !== 'number') return 12;
  const t = Number(v);
  return Number.isFinite(t) ? t : 12;
}

export function calcularFluxo(config: FluxoConfig): FluxoCalc {
  const crono = config.cronograma ?? [];
  const linhasReceitaOriginal = config.linhasReceita ?? [];
  // #429: antes de qualquer conta — a absorção que não fecha deixa rastro.
  avisarAbsorcaoDescartada(linhasReceitaOriginal, crono);
  const linhasCusto = config.linhasCusto ?? [];
  // `0` é taxa válida (VPL = soma do fluxo); o 12 vale só para valor ausente.
  const taxa = taxaDescontoOuPadrao(config.taxaDescontoAa);

  // Horizonte: cobre TODO mês em que algo entra ou sai (#446 — decisão do
  // autor, 2026-08-22: "o fluxo vai até o último mês que é enquanto alguma
  // coisa está entrando ou saindo do fluxo"). Meses 0-based: o último mês
  // usado é `ultimo*`, então o comprimento do array é `ultimo* + 1`.
  //
  // #446: `config.prazoMeses` é PISO, não teto — ver logo abaixo.
  //
  // #231: `ultimoRecebivel` considera TODOS os componentes de pagamento de
  // cada linha (entrada, parcelamento — ao longo da obra ou por
  // periodicidade —, repasse), não só o repasse como antes
  // (`ultimoCrono + maxRepasse` ignorava entrada/parcelamento longos — ex.:
  // uma tabela de 36 parcelas mensais iniciada no Pré-lançamento facilmente
  // extrapola o fim da Obra, e o horizonte antigo não via isso).
  const ultimoCrono = Math.max(0, ...crono.map((e) => n(e.inicio_mes) + n(e.duracao_meses) - 1));
  const ultimoCustos = Math.max(0, ...linhasCusto.map((c) => n(c.inicio_mes) + n(c.duracao_meses) - 1));
  const ultimoRecebivel = Math.max(0, ...linhasReceitaOriginal.map((l) => ultimoMesRecebivelLinha(l, crono, config.jurosTabelaAaEstudo)));
  // #446: o termo que faltava. Cronograma, custos e recebíveis entravam no
  // `max`; dívida e equity NÃO — e o funding herda o horizonte já fechado
  // (`funding-motor.ts`: `const prazo = fluxoLivreMensal.length`), então a
  // operação era truncada sem que nada avisasse.
  // #587: uma `financiamento_producao` DESLIGADA (`ativo === false`) não pode
  // esticar o horizonte — ela não entra no cálculo (`funding-motor.ts` zera a
  // série inteira), e um horizonte maior só por causa dela violaria
  // `HORIZONTE_TRUNCA_FUNDING` na direção oposta: o fluxo teria meses a mais
  // sem nenhum lançamento que os justifique.
  const ultimoFunding = Math.max(0, ...(config.operacoesFunding ?? [])
    .filter((op) => op.ativo !== false)
    .map((op) => ultimoMesFunding(op, mesRepasse(crono))));
  const prazoDerivado = Math.max(ultimoCrono, ultimoRecebivel, ultimoCustos, ultimoFunding, 11) + 1;
  // #446: PISO, não teto. O `||` anterior descartava o derivado inteiro assim
  // que houvesse um valor digitado — armadilha armada para o primeiro chamador
  // que preenchesse o campo.
  const prazo = Math.max(prazoDerivado, Math.round(n(config.prazoMeses) || 0), 1);

  const reservasPermuta = config.permutaJaReservada
    ? reservaJaFeita(linhasReceitaOriginal, linhasCusto)
    : reservarPermutasFisicas(linhasReceitaOriginal, linhasCusto);
  const usaFonteNovaPermuta = reservasPermuta.usaFonteNova;

  // #268 (correção pós-CI): as séries mensais de caixa (`vendaBrutaContratadaMensal`,
  // `recebimentoBrutoMensal` e tudo que deriva delas) leem `t.unidades_permutadas`
  // diretamente da tipologia — não passam pelo `vgvVendavelLinhaMotor` abaixo, que só
  // alimenta os KPIs informativos e a proporção por tipologia. Sem este ajuste, a
  // reserva feita em Custos (#266) nunca chegava ao caixa: os testes confirmaram (ver
  // `receitaMensal`/`fluxoMensal` de `#268: permuta física...`) que o valor mensal
  // continuava contando a unidade permutada como vendida, mesmo com os KPIs corretos.
  // Escrever `unidades_permutadas` aqui, uma única vez, torna toda função antiga que já
  // sabe ler esse campo automaticamente correta — sem replicar a reserva função a função.
  const linhasReceita = usaFonteNovaPermuta
    ? linhasReceitaOriginal.map((l: any, li: number) => ({
      ...l,
      tipologias: (l.tipologias ?? []).map((t: any, ti: number) => ({
        ...t,
        unidades_permutadas: reservasPermuta.porTipologia.get(chaveTipologiaLinha(l, li, t, ti)) ?? 0,
      })),
    }))
    : linhasReceitaOriginal;
  const vgvVendavelLinhaMotor = (linha: any, linhaIndex: number): number =>
    (linha.tipologias ?? []).reduce((total: number, t: any, tipologiaIndex: number) => {
      const chave = chaveTipologiaLinha(linha, linhaIndex, t, tipologiaIndex);
      const unidades = usaFonteNovaPermuta ? (reservasPermuta.porTipologia.get(chave) ?? 0) : undefined;
      return total + vgvVendavelTipologia(t, unidades);
    }, 0);

  const ctxCusto: ContextoCusto = {
    areaPrivativaTotal: areaPrivativaTotalLinhas(linhasReceita),
    areaTerreno: n(config.areaTerreno),
    vgvTotal: linhasReceita.reduce((s, l) => s + vgvLinha(l.tipologias), 0),
    vgvVendavel: linhasReceita.reduce((s, l, i) => s + vgvVendavelLinhaMotor(l, i), 0),
  };
  ctxCusto.receitaTotal = linhasReceita.reduce(
    (s, l, i) => s + receitaLiquidaLinha(vgvVendavelLinhaMotor(l, i), config.ret), 0);

  // Receitas por linha (e por tipologia, proporcional ao VGV VENDÁVEL da
  // tipologia, #195 — uma tipologia 100% permutada não recebe fatia de caixa).
  // #237/#241: construímos as visões bruta e líquida pela mesma rotina para
  // que Grupo/tipologia reconciliem exatamente com seus respectivos totais.
  const montarLinhasReceita = (
    serie: (linha: any, cronograma: EventoCrono[], prazoTotal: number) => number[],
  ): LinhaCalc[] => linhasReceita.map((l) => {
    const mensal = serie(l, crono, prazo);
    const vgvVendavelL = vgvVendavelLinhaMotor(l, linhasReceita.indexOf(l));
    const r = recorte(mensal);
    const itens: LinhaCalc[] = (l.tipologias ?? []).map((t: any, tipologiaIndex: number) => {
      const chave = chaveTipologiaLinha(l, linhasReceita.indexOf(l), t, tipologiaIndex);
      const unidades = usaFonteNovaPermuta ? (reservasPermuta.porTipologia.get(chave) ?? 0) : undefined;
      const propor = vgvVendavelL > 0 ? vgvVendavelTipologia(t, unidades) / vgvVendavelL : 0;
      const mensalTip = mensal.map((v) => v * propor);
      const rt = recorte(mensalTip);
      return {
        id: t.id, nome: t.nome || 'Tipologia', grupo: 'receita' as const,
        inicio: rt.inicio, duracao: rt.duracao,
        total: mensalTip.reduce((s, v) => s + v, 0),
        vpl: vplFluxo(mensalTip, taxa),
        mensal: mensalTip,
      };
    });
    return {
      id: l.id, nome: l.nome || 'Receita', grupo: 'receita' as const,
      faseLabel: l.fase_label || undefined,
      inicio: r.inicio, duracao: r.duracao,
      total: mensal.reduce((s, v) => s + v, 0),
      vpl: vplFluxo(mensal, taxa),
      mensal, itens,
    };
  }).map((linha) => quantizarLinhaMonetaria(linha, taxa));
  const calcReceitasBrutas = montarLinhasReceita((l, c, p) => recebimentoBrutoMensal(l, c, p, config.jurosTabelaAaEstudo));
  // Bases dos custos que dependem do recebimento ou de outros custos — antes de
  // qualquer custo ser resolvido. `receitaRecebida` é a Σ de
  // `recebimentoBrutoMensal`, com juros de tabela, agregada com o MESMO
  // arredondamento de `receitaBrutaMensal`/`receitaBruta` (centavo por mês, e no
  // total) — é o número que a tela de Custos lê de `receitaBruta`, e os dois
  // têm de bater ao centavo. `totalConstrucao` vem depois de `totalObra` porque
  // a Gestão da obra costuma estar em `pct_obra`.
  const recebidoMensal = new Array<number>(prazo).fill(0);
  for (const l of linhasReceita) {
    const bruto = recebimentoBrutoMensal(l, crono, prazo, config.jurosTabelaAaEstudo);
    for (let mes = 0; mes < prazo; mes++) recebidoMensal[mes] = round2(recebidoMensal[mes] + (bruto[mes] ?? 0));
  }
  ctxCusto.receitaRecebida = round2(recebidoMensal.reduce((s, v) => s + v, 0));
  ctxCusto.totalObra = linhasCusto
    .filter((c) => c.grupo === 'obra' && (c.orcamento_unidade || 'rs') !== 'pct_obra')
    .reduce((s, c) => s + resolverCustoTotal(c, ctxCusto), 0);
  ctxCusto.totalConstrucao = totalConstrucaoCustos(linhasCusto, ctxCusto);
  const calcVendasContratadas = montarLinhasReceita((l, c, p) => vendaBrutaContratadaMensal(l, c, p));
  // #346: RET é global (config.ret) — a série líquida de cada linha usa o
  // mesmo valor para todas, em vez de ler `linha.fluxo_pagamento.ret`.
  const calcReceitas = montarLinhasReceita((l, c, p) => receitaMensalLinha(l, c, p, config.jurosTabelaAaEstudo, config.ret));

  // Receita mensal SÓ das vendas (caixa efetivo: entrada + parcelas + repasse
  // na entrega) — calculada aqui, antes dos custos, porque o modo
  // `unit_delivery` do Preço do Terreno (#194) e a Permuta financeira (#196)
  // precisam dela como peso de distribuição. A receita FINAL (com a dedução
  // da Permuta financeira) é calculada mais abaixo, depois de `calcCustos`.
  const receitaMensalVendas = new Array<number>(prazo).fill(0);
  for (const l of calcReceitas) for (let i = 0; i < prazo; i++) receitaMensalVendas[i] += l.mensal[i];

  // Permuta financeira (#196) é dedução da receita, não custo — sai de
  // `linhasCusto` antes do loop de custos. Permuta física (#268) não é custo
  // NEM receita — não há caixa envolvido (a unidade é entregue, não vendida
  // nem paga); o valor declarado (#266) só alimenta o KPI informativo
  // `vgvPermutaFisica` mais abaixo.
  const linhasCustoSemPermutas = linhasCusto.filter((c) => !ePermutaFinanceira(c) && !ePermutaFisica(c));
  const linhasPermutaFinanceira = linhasCusto.filter(ePermutaFinanceira);
  const linhasPermutaFisica = linhasCusto.filter(ePermutaFisica);

  // Custos por linha (valores positivos; sinal aplicado na consolidação).
  const curvasPorId = new Map<number, CurvaPersonalizada>(
    (config.curvas ?? []).map((k: any) => [Number(k.id), (k.valores ?? []) as CurvaPersonalizada]));
  let calcCustos: LinhaCalc[] = linhasCustoSemPermutas.map((c) => {
    const nome = nomeLinhaCusto(c);
    // Preserva o grupo real (5 grupos das abas de Custos: Terreno · Obra ·
    // Diretos · Indiretos · Financeiro, #125) para o Proforma exibir cada seção;
    // grupo desconhecido/legado cai em 'indireto'.
    const grupo = (['terreno', 'obra', 'diretos', 'indireto', 'financeiro'].includes(c.grupo)
      ? c.grupo : 'indireto') as LinhaCalc['grupo'];

    // Corretagem: paga no mês da venda, sem cronograma próprio (#121). Início e
    // duração são o RECORTE das vendas, e o total é o que de fato entra no fluxo.
    if (eCorretagem(c)) {
      const mensal = corretagemMensal(c, linhasReceita, crono, prazo, ctxCusto);
      const r = recorte(mensal);
      return {
        id: c.id, nome, grupo,
        inicio: r.inicio, duracao: r.duracao,
        total: mensal.reduce((s, v) => s + v, 0),
        vpl: vplFluxo(mensal, taxa),
        mensal,
      };
    }

    // Preço do Terreno em `unit_delivery`/`sales_revenue` (#194): sem
    // cronograma próprio, distribuído proporcionalmente a um peso mensal —
    // `sales_revenue` acompanha o VGV VENDIDO BRUTO (igual à base histórica
    // da Corretagem antiga, absorção das vendas — esta linha segue na base
    // bruta; a base vendável vale para `pct_vgv` e a Corretagem);
    // `unit_delivery` acompanha a RECEITA EM CAIXA (entrada + parcelas +
    // repasse na entrega das unidades). `fixo` (padrão) cai no caminho normal
    // abaixo, igual às demais linhas de Terreno.
    if (ePrecoTerreno(c) && (c.distribuicao_modo === 'unit_delivery' || c.distribuicao_modo === 'sales_revenue')) {
      const pesos = c.distribuicao_modo === 'sales_revenue'
        ? vgvVendidoBrutoMensal(linhasReceita, crono, prazo)
        : receitaMensalVendas;
      const mensal = distribuirProporcional(c, pesos, ctxCusto);
      const r = recorte(mensal);
      return {
        id: c.id, nome, grupo,
        inicio: r.inicio, duracao: r.duracao,
        total: mensal.reduce((s, v) => s + v, 0),
        vpl: vplFluxo(mensal, taxa),
        mensal,
      };
    }

    const total = resolverCustoTotal(c, ctxCusto);
    const curva = c.curva_id ? (curvasPorId.get(Number(c.curva_id)) ?? 'linear') : 'linear';
    const mensal = distribuirLinha(total, n(c.inicio_mes), n(c.duracao_meses), curva, prazo);
    return {
      id: c.id, nome, grupo,
      inicio: n(c.inicio_mes), duracao: n(c.duracao_meses),
      total,
      vpl: vplFluxo(mensal, taxa),
      mensal,
    };
  });
  calcCustos = calcCustos.map((linha) => quantizarLinhaMonetaria(linha, taxa));

  // Permuta financeira (#196/#238/#459): sai da RECEITA DAS VENDAS (em
  // caixa), sempre — não é mais escolha de `distribuicao_modo` (armadilha
  // A10, Anexo D: quem classifica é a subcategoria; a UI antes lia
  // `distribuicao_modo`, que é curva de rateio do Preço do Terreno, não
  // critério de permuta). O resultado entra NEGATIVO em `linhasReceita` —
  // dedução da receita, não custo. Em `% VGV`, calcula a base ESCOLHIDA pelos
  // dois flags independentes (`permuta_financeira_deduzir_imposto`/
  // `_corretagem`, #459) sobre a receita de caixa BRUTA
  // (`recebimentoBrutoMensal`, ANTES do RET — nunca `receitaMensalVendas`,
  // que já é líquida de RET/#228: usá-la subtrairia o imposto duas vezes) e
  // também a base OPOSTA (os dois flags invertidos), para auditoria; em
  // valor fixo (`rs`), distribui proporcionalmente à receita de caixa (sem
  // distinção de base — um total fixo não tem base a que aplicar deduções).
  const receitaCaixaBrutaMensal = new Array<number>(prazo).fill(0);
  const impostoTotalMensal = new Array<number>(prazo).fill(0);
  for (const l of linhasReceita) {
    const bruto = recebimentoBrutoMensal(l, crono, prazo, config.jurosTabelaAaEstudo);
    const imp = impostoMensal(l, crono, prazo, config.jurosTabelaAaEstudo, config.ret);
    for (let i = 0; i < prazo; i++) {
      receitaCaixaBrutaMensal[i] += bruto[i] ?? 0;
      impostoTotalMensal[i] += imp[i] ?? 0;
    }
  }
  const linhaCorretagem = linhasCusto.find(eCorretagem);
  const corretagemSerie = linhaCorretagem
    ? corretagemMensal(linhaCorretagem, linhasReceita, crono, prazo, ctxCusto)
    : new Array<number>(prazo).fill(0);

  let calcDeducoesReceita: LinhaCalc[] = linhasPermutaFinanceira.map((c) => {
    const nome = nomeLinhaCusto(c);
    let mensalBruto: number[];
    // #459: a base OPOSTA (flags invertidos) vira auditoria em vez de ser
    // descartada — generaliza o antigo "base NÃO escolhida" da #238.
    let alternativa: { deduzirImposto: boolean; deduzirCorretagem: boolean; total: number } | undefined;
    if ((c.orcamento_unidade || 'rs') === 'pct_vgv') {
      // Quando existe canônico, o percentual é somente a representação dele.
      const pct = c.orcamento_valor_canonico !== null && c.orcamento_valor_canonico !== undefined
        ? (ctxCusto.vgvVendavel > 0 ? resolverCustoTotal(c, ctxCusto) / ctxCusto.vgvVendavel * 100 : 0)
        : n(c.orcamento_valor);
      const deduzImposto = c.permuta_financeira_deduzir_imposto === true;
      const deduzCorretagem = c.permuta_financeira_deduzir_corretagem === true;
      mensalBruto = permutaFinanceiraDeduzidaMensal(
        receitaCaixaBrutaMensal, impostoTotalMensal, corretagemSerie, pct, deduzImposto, deduzCorretagem,
      );
      const oposta = permutaFinanceiraDeduzidaMensal(
        receitaCaixaBrutaMensal, impostoTotalMensal, corretagemSerie, pct, !deduzImposto, !deduzCorretagem,
      );
      alternativa = {
        deduzirImposto: !deduzImposto,
        deduzirCorretagem: !deduzCorretagem,
        total: round2(oposta.reduce((t, v) => t + v, 0)),
      };
    } else {
      mensalBruto = distribuirProporcional(c, receitaMensalVendas, ctxCusto);
    }
    const mensal = mensalBruto.map((v) => -v);
    const r = recorte(mensal);
    return {
      id: c.id, nome, grupo: 'receita' as const,
      inicio: r.inicio, duracao: r.duracao,
      total: mensal.reduce((s, v) => s + v, 0),
      vpl: vplFluxo(mensal, taxa),
      ...(alternativa ? { permutaAlternativa: alternativa } : {}),
      mensal,
    };
  });
  calcDeducoesReceita = calcDeducoesReceita.map((linha) => quantizarLinhaMonetaria(linha, taxa));

  // #427 — total isolado da permuta financeira, positivo (estornado): a
  // proforma do Avançado precisa dele para fechar `Resultado + Perm. Financ.`
  // sem agregar o RET junto (o que a linha única de deduções da proforma faz).
  const permutaFinanceiraTotal = round2(-calcDeducoesReceita.reduce((s, l) => s + l.total, 0)) || 0;

  const linhasReceitaFinal = [...calcReceitas, ...calcDeducoesReceita];
  const receitaMensal = new Array<number>(prazo).fill(0);
  for (const l of linhasReceitaFinal) for (let i = 0; i < prazo; i++) receitaMensal[i] = round2(receitaMensal[i] + l.mensal[i]);

  const custoMensal = new Array<number>(prazo).fill(0);
  for (const c of calcCustos) for (let i = 0; i < prazo; i++) custoMensal[i] = round2(custoMensal[i] + c.mensal[i]);

  const fluxoMensal = receitaMensal.map((r, i) => round2(r - custoMensal[i]));
  const fluxoAcumulado: number[] = [];
  let acc = 0;
  for (const v of fluxoMensal) { acc = round2(acc + v); fluxoAcumulado.push(acc); }

  // #910 — payback e exposição leem a MESMA série (o acumulado): payback é o
  // primeiro mês com acumulado >= 0 depois de algum acumulado < 0; a exposição
  // é o pior ponto do acumulado com piso em zero (nunca positiva, sem -0).
  let ficouNegativo = false;
  const paybackMes = fluxoAcumulado.findIndex((v) => {
    if (v < 0) { ficouNegativo = true; return false; }
    return ficouNegativo;
  });
  const menorAcumulado = fluxoAcumulado.length ? Math.min(...fluxoAcumulado) : 0;
  const exposicaoMaxima = menorAcumulado < 0 ? menorAcumulado : 0;
  // #456: mesmo padrão de `mesCarteiraClientesMaxima` — a derivação mora no
  // motor, não na tela que a consome.
  const mesExposicaoMaxima = exposicaoMaxima < 0 ? fluxoAcumulado.indexOf(exposicaoMaxima) : null;

  // #188/#268 — VGV Total / VGV Permuta Física (sem caixa) / Receita Bruta
  // (VGV): grandezas informativas. A permuta física agora é medida pelas
  // unidades reservadas em Custos e pelas alocações/preços correspondentes em
  // Receitas; nunca é orçamento e nunca entra em calcCustos ou no caixa.
  // Sem linha de custo `Permuta física`, não há fallback para o campo legado
  // `unidades_permutadas` — decisão do autor (2026-08-02, ver #267): o campo é
  // código morto no Avançado real. O KPI é 0, não uma derivação da tipologia.
  const vgvPermutaFisica = usaFonteNovaPermuta ? reservasPermuta.vgv : 0;
  const receitaBrutaVgv = ctxCusto.vgvTotal - vgvPermutaFisica;

  // #512 — os valores PUBLICADOS, em 2 casas, com a identidade preservada.
  //
  // ⚠️ **Arredondar os três de forma independente QUEBRA
  // `vgvVendavel = vgvTotal − vgvPermutaFisica` por um centavo** — achado do
  // revisor externo, com contraexemplo: 50 unidades de 10,01 m² a R$ 1.000,01/m²
  // com uma permutada publicam `500505,01`, `10010,10` e `490494,90`, mas os
  // dois primeiros subtraem para `490494,91`. O card do Fluxo mostra a
  // reconciliação, então a diferença é visível.
  //
  // Por isso o terceiro é DERIVADO dos dois primeiros já publicados: a
  // subtração de dois valores de 2 casas é exata em 2 casas, e a identidade
  // fecha por construção em vez de fechar por sorte.
  const vgvTotalPub = semZeroNegativo(round2(ctxCusto.vgvTotal));
  const vgvPermutaFisicaPub = semZeroNegativo(round2(vgvPermutaFisica));
  const receitaBrutaVgvPub = semZeroNegativo(round2(vgvTotalPub - vgvPermutaFisicaPub));

  // #283: séries econômicas agregadas. Apenas linhas com `componentes`
  // produzem juros/carteira/repasse novos; as legadas continuam com principal
  // igual ao recebimento bruto e zeros nas séries opt-in.
  const receitaBrutaMensal = new Array<number>(prazo).fill(0);
  const principalRecebidoMensal = new Array<number>(prazo).fill(0);
  const jurosClientesMensal = new Array<number>(prazo).fill(0);
  const carteiraClientesMensal = new Array<number>(prazo).fill(0);
  const repasseMensal = new Array<number>(prazo).fill(0);
  const vazia = () => new Array<number>(prazo).fill(0);
  const receitaPorComponenteMensal: SeriesComponentesReceita = {
    aVista: vazia(), tabelaCurta: vazia(), tabelaLongaObra: vazia(),
    repasse: vazia(), aposChaves: vazia(), carteiraPropria: vazia(), outros: vazia(),
  };
  const carteiraPorComponenteMensal: SeriesComponentesCarteira = {
    tabelaCurta: vazia(), tabelaLongaObra: vazia(), saldoARepassar: vazia(), carteiraPropria: vazia(),
  };
  const recebimentoPorSafraMensal: RecebimentoPorSafra = {};
  for (const linha of linhasReceita) {
    const brutoLinha = recebimentoBrutoMensal(linha, crono, prazo, config.jurosTabelaAaEstudo);
    const detalhe = recebiveisComponentesLinha(linha, crono, prazo, config.jurosTabelaAaEstudo);
    for (const [safra, serie] of Object.entries(detalhe?.recebimentoPorSafraMensal ?? {})) {
      const alvo = recebimentoPorSafraMensal[Number(safra)] ??= new Array<number>(prazo).fill(0);
      for (let mes = 0; mes < prazo; mes++) alvo[mes] = round2(alvo[mes] + (serie[mes] ?? 0));
    }
    for (let mes = 0; mes < prazo; mes++) {
      receitaBrutaMensal[mes] = round2(receitaBrutaMensal[mes] + (brutoLinha[mes] ?? 0));
      principalRecebidoMensal[mes] = round2(principalRecebidoMensal[mes]
        + (detalhe?.principalRecebidoMensal[mes] ?? brutoLinha[mes] ?? 0));
      jurosClientesMensal[mes] = round2(jurosClientesMensal[mes] + (detalhe?.jurosMensal[mes] ?? 0));
      carteiraClientesMensal[mes] = round2(carteiraClientesMensal[mes] + (detalhe?.carteiraMensal[mes] ?? 0));
      repasseMensal[mes] = round2(repasseMensal[mes] + (detalhe?.repasseMensal[mes] ?? 0));
      if (detalhe) {
        for (const chave of Object.keys(receitaPorComponenteMensal) as (keyof SeriesComponentesReceita)[]) {
          receitaPorComponenteMensal[chave][mes] = round2(receitaPorComponenteMensal[chave][mes]
            + (detalhe.receitaPorComponenteMensal[chave][mes] ?? 0));
        }
        for (const chave of Object.keys(carteiraPorComponenteMensal) as (keyof SeriesComponentesCarteira)[]) {
          carteiraPorComponenteMensal[chave][mes] = round2(carteiraPorComponenteMensal[chave][mes]
            + (detalhe.carteiraPorComponenteMensal[chave][mes] ?? 0));
        }
      } else {
        receitaPorComponenteMensal.outros[mes] = round2(
          receitaPorComponenteMensal.outros[mes] + (brutoLinha[mes] ?? 0));
      }
    }
  }
  const jurosClientes = round2(jurosClientesMensal.reduce((s, v) => s + v, 0));
  const carteiraClientesMaxima = Math.max(0, ...carteiraClientesMensal);
  const mesCarteiraClientesMaxima = carteiraClientesMaxima > 0
    ? carteiraClientesMensal.indexOf(carteiraClientesMaxima) : null;

  // #229 — grandezas 3–6 da taxonomia: contratação (bruto/desconto/líquido,
  // #227) e Receita Bruta (recebimento em caixa, #228). Somadas por linha de
  // receita ORIGINAL (`linhasReceita`, não `linhasReceitaFinal`) — a Permuta
  // Financeira (`calcDeducoesReceita`) é dedução de receita, não contratação.
  const somaMensal = (fn: (l: any, c: EventoCrono[], p: number) => number[]): number =>
    linhasReceita.reduce((s, l) => s + fn(l, crono, prazo).reduce((s2, v) => s2 + v, 0), 0);
  const agregarSerie = (fn: (l: any, c: EventoCrono[], p: number) => number[]): number[] => {
    const out = new Array<number>(prazo).fill(0);
    for (const linha of linhasReceita) {
      const serie = fn(linha, crono, prazo);
      for (let mes = 0; mes < prazo; mes++) out[mes] = round2(out[mes] + (serie[mes] ?? 0));
    }
    return out;
  };
  const vendaBrutaContratadaSerie = agregarSerie((l, c, p) => vendaBrutaContratadaMensal(l, c, p));
  const descontoComercialSerie = agregarSerie((l, c, p) => descontoComercialMensal(l, c, p, config.jurosTabelaAaEstudo));
  const vendaLiquidaContratadaSerie = vendaBrutaContratadaSerie.map((v, mes) =>
    round2(v - (descontoComercialSerie[mes] ?? 0)));
  const vendaBrutaContratada = round2(somaMensal((l, c, p) => vendaBrutaContratadaMensal(l, c, p))); // #260 — C7
  const descontoComercial = round2(somaMensal((l, c, p) => descontoComercialMensal(l, c, p, config.jurosTabelaAaEstudo)));
  const vendaLiquidaContratada = round2(vendaBrutaContratada - descontoComercial);
  const receitaBruta = round2(receitaBrutaMensal.reduce((s, v) => s + v, 0));

  return {
    prazo,
    meses: Array.from({ length: prazo }, (_, i) => rotuloMesRelativo(config.dataInicio, i)),
    receitaMensal, custoMensal, fluxoMensal, fluxoAcumulado,
    // #512 — C7 na SAÍDA, e só na saída.
    //
    // As séries mensais deste retorno já passam por `round2` a cada depósito;
    // estes agregados escalares saíam com precisão plena, contra o contrato
    // "todo valor monetário resultado de fórmula tem 2 casas decimais — na
    // apresentação, na entrada e no motor". Não é caso de borda: `vgvTotal`
    // acumula `usada × area_privativa_m2 × preco_m2` e o VPL divide por
    // `(1 + tm)^(i+1)` — os dois produzem fração de centavo com facilidade.
    //
    // ⚠️ **Quantizado aqui, NÃO na origem, e a diferença é de escopo.**
    // `ctxCusto.vgvVendavel` continua com precisão plena, e é ele que alimenta o
    // rateio dos custos em `pct_vgv` (`resolverCustoTotal`). Arredondar lá
    // moveria o resultado de todo estudo existente, e isso é decisão do autor,
    // não desta issue — é também o que o contrato manda, porque representações
    // derivadas carregam precisão plena internamente e arredondam para publicar.
    //
    // (Uma versão anterior deste comentário dizia que a origem alimenta também
    // `receitaTotal` e `pct_receita`. **É falso, e foi medido:**
    // `ctxCusto.receitaTotal` vem do VGV VENDÁVEL por linha
    // (`receitaLiquidaLinha(vgvVendavelLinhaMotor(...))`), não de
    // `ctxCusto.vgvTotal`. `pct_vgv` consome `ctxCusto.vgvVendavel`.)
    //
    // Hoje o dano era contido por acidente, porque todo consumidor formata com
    // `fmtR$`. Vira dano real no dia em que algo ler o campo direto: exportação,
    // BI, uma rotina. É o mesmo formato de defeito da #442.
    vgvTotal: vgvTotalPub,
    vpl: semZeroNegativo(round2(vplFluxo(fluxoMensal, taxa))),
    tir: tirFluxo(fluxoMensal),
    paybackMes: paybackMes >= 0 ? paybackMes : null,
    paybackData: paybackMes >= 0 ? mesRelativoCompleto(config.dataInicio, paybackMes) : null,
    exposicaoMaxima,
    mesExposicaoMaxima,
    vgvPermutaFisica: vgvPermutaFisicaPub,
    permutaFinanceiraTotal,
    receitaBrutaVgv: receitaBrutaVgvPub,
    // `vgvVendavel` é ALIAS de `receitaBrutaVgv` (mesmo valor, dois nomes por
    // razões históricas). Os dois saem da MESMA constante, e não de duas
    // chamadas iguais de `round2`: chamadas gêmeas dessincronizam em silêncio no
    // dia em que alguém editar uma só.
    vgvVendavel: receitaBrutaVgvPub,
    vendaBrutaContratada,
    descontoComercial,
    vendaLiquidaContratada,
    vendaBrutaContratadaMensal: vendaBrutaContratadaSerie,
    descontoComercialMensal: descontoComercialSerie,
    vendaLiquidaContratadaMensal: vendaLiquidaContratadaSerie,
    receitaBruta,
    receitaBrutaMensal,
    principalRecebidoMensal,
    jurosClientesMensal,
    carteiraClientesMensal,
    repasseMensal,
    receitaPorComponenteMensal,
    carteiraPorComponenteMensal,
    jurosClientes,
    carteiraClientesMaxima,
    mesCarteiraClientesMaxima,
    recebimentoPorSafraMensal,
    linhasReceitaBruta: calcReceitasBrutas,
    linhasVendasContratadas: calcVendasContratadas,
    linhasReceita: linhasReceitaFinal,
    linhasCusto: calcCustos,
  };
}

/**
 * Fallback da `tirFluxo` quando o Newton-Raphson não converge: bisseção sobre a taxa
 * mensal em (−0,999; 10). Só há TIR se o VPL muda de sinal nas pontas; com várias trocas de
 * sinal no fluxo pode haver mais de uma raiz e vale a que a bisseção encontra. Usa o mesmo
 * VPL (desconto a partir de i+1). O critério de parada é relativo à escala do fluxo
 * DESCONTADO à taxa testada (Σ|cf|/(1+r)^(i+1)) — um critério absoluto aceitaria taxa
 * absurda quando o fluxo começa tarde, porque o VPL fica minúsculo em taxa alta.
 */
export function tirBissecaoFluxo(fluxoMensal: number[]): number | null {
  const npv = (r: number) => fluxoMensal.reduce((s, cf, i) => s + cf / Math.pow(1 + r, i + 1), 0);
  const escala = (r: number) => escalaDescontada(fluxoMensal, r);
  let lo = -0.999;
  let hi = 10;
  // Em fluxos longos, (1+r)^-N estoura no extremo inferior: sobe o limite até o VPL ser finito.
  while (!Number.isFinite(npv(lo)) && lo < hi) lo = -1 + (lo + 1) * 2;
  let flo = npv(lo);
  const fhi = npv(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo === 0 || fhi === 0 || Math.sign(flo) === Math.sign(fhi)) return null;
  let r = lo;
  for (let iter = 0; iter < 200; iter++) {
    r = (lo + hi) / 2;
    const f = npv(r);
    if (!Number.isFinite(f)) return null;
    if (Math.abs(f) < 1e-7 * escala(r) || hi - lo < 1e-12) break;
    if (Math.sign(f) === Math.sign(flo)) { lo = r; flo = f; } else { hi = r; }
  }
  const e = escala(r);
  if (!(Math.abs(npv(r)) <= 1e-6 * e)) return null; // intervalo esgotado sem raiz de fato
  return (Math.pow(1 + r, 12) - 1) * 100;
}

/**
 * VGV VENDÁVEL de cada linha de receita, na ordem das linhas: a unidade da
 * permuta física é entregue, não vendida, e fica fora — a mesma conta que
 * `calcularFluxo` faz com `vgvVendavelLinhaMotor`. Exportada para a tela de
 * Custos não ter uma segunda conta: ela usava o VGV total e, com permuta
 * física, mostrava um custo `% da receita` maior que o do fluxo (#834).
 */
export function vgvVendavelPorLinha(linhasReceita: any[], linhasCusto: any[]): number[] {
  const reservas = reservarPermutasFisicas(linhasReceita ?? [], linhasCusto ?? []);
  return (linhasReceita ?? []).map((l: any, li: number) =>
    (l.tipologias ?? []).reduce((total: number, t: any, ti: number) => {
      const unidades = reservas.usaFonteNova
        ? (reservas.porTipologia.get(chaveTipologiaLinha(l, li, t, ti)) ?? 0) : undefined;
      return total + vgvVendavelTipologia(t, unidades);
    }, 0));
}

/**
 * VGV VENDÁVEL total (Σ de `vgvVendavelPorLinha`): a base de `pct_vgv`
 * (`ContextoCusto.vgvVendavel`) para quem monta o contexto fora de
 * `calcularFluxo` — a tela de Custos, em que as linhas de permuta física mudam
 * sem recarregar. Mesma conta do motor, não uma cópia da regra.
 */
export function vgvVendavelTotalBase(linhasReceita: any[], linhasCusto: any[]): number {
  return vgvVendavelPorLinha(linhasReceita, linhasCusto).reduce((s, v) => s + v, 0);
}

/**
 * Base dos custos em `% da receita` (`ContextoCusto.receitaTotal`): o VGV
 * vendável de cada linha, líquido do imposto sobre a receita (RET ou imposto
 * padrão, #834). É o número que `calcularFluxo` aplica às linhas `pct_receita`.
 */
export function receitaTotalBaseCusto(
  linhasReceita: any[],
  linhasCusto: any[],
  imposto: ImpostoReceita | null | undefined,
): number {
  return vgvVendavelPorLinha(linhasReceita, linhasCusto)
    .reduce((s, vgv) => s + receitaLiquidaLinha(vgv, imposto), 0);
}

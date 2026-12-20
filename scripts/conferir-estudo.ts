/**
 * Conferência de contas de um estudo, contra a instância viva.
 *
 *     URBI_BASE=https://homolog.urbiverso.com.br \
 *     URBI_TOKEN=<token> \
 *     node --import tsx/esm scripts/conferir-estudo.ts <id> [<id> ...]
 *
 * Por que este script existe: **o backend do app não calcula nada**. Todas as
 * rotas são CRUD sobre `req.dados` e devolvem apenas INPUTS — não existe `GET`
 * de fluxo, proforma, TIR ou VPL, e o `schema.json` não tem uma coluna
 * derivada sequer. Conferir número, portanto, exige puxar os inputs pela API e
 * **reexecutar os motores do próprio repo** (funções puras, sem DOM).
 *
 * O `FluxoConfig` montado aqui é cópia literal de `frontend/tela-fluxo-ver.ts`
 * (`_carregar` + `_recalcular`); o `ProformaInput`, de `frontend/tela-proforma.ts`
 * (`_entrada`). Se um dos dois mudar, este script mente — mantenha-os juntos.
 *
 * ⚠️ O token NUNCA é embutido nem impresso: vem só de `process.env.URBI_TOKEN`.
 * ⚠️ Só emite `GET`. A credencial de auditoria *pode* escrever (a flag
 *    `somente_leitura` é falsa e imutável) — a postura é disciplina, não trava.
 *
 * #474 (Passos 23–25, D-Q03 2026-08-22): a montagem `resultadoFinal →
 * fundingDoEstudo` logo abaixo (`:171-172`) é LOCAL — o app não tem uma
 * função única para essa sequência
 * (`referencia/inteligencia-evi-incorporacao.md:1584-1594`). Cada
 * consumidor remonta à mão e pode divergir (R-A36); fonte única foi
 * CONSIDERADA E RECUSADA pelo autor — ver
 * `referencia/fluxo-investidor-formulas.md` §9. Os outros seis:
 * frontend/tela-fluxo-ver.ts:435 · frontend/tela-funding.ts:366 ·
 * frontend/tela-cenarios.ts:311 · frontend/tela-resumo.ts ·
 * frontend/tela-dashboard.ts · frontend/indicadores-ao-vivo.ts.
 */

import { calcularFluxo, type FluxoCalc, type FluxoConfig } from '../frontend/fluxo-caixa-motor.js';
import { calcularProforma, type ProformaInput } from '../frontend/proforma.js';
import {
  fundingDoEstudo, receitaLiquidaComCorretagemMensal,
  type FundingCalc, type OperacaoFunding,
} from '../frontend/funding-motor.js';
import { proformaAvancado } from '../frontend/proforma-avancado.js';
import { somaLegadoAplicavel } from './conferir-legado.js';
import { vgvAlocacoes, vgvCatalogo } from './conferir-vgv.js';
import {
  mesRepasse, areaPrivativaTotalLinhas, absorcaoMensal, pctPosChavesDerivado, ePermutaFisica,
  impostoDoEstudoAvancado,
  type EventoCrono,
} from '../frontend/fluxo-shared.js';
import {
  validarFluxoCalc, validarProduto, validarContratacao, validarSafrasReceita,
  validarFunding, validarPermutaFisica, validarCustosDuplicados, validarReconciliacaoCamadas, validarImposto,
  permutaFisicaPorTipologia,
  type Divergencia,
} from '../frontend/fluxo-invariantes.js';
import {
  contarConfiguracoesAvancadas,
  type LinhaReceitaAuditavel, type ContagemConfiguracoesAvancadas,
} from '../frontend/auditoria-configuracoes.js';
import {
  camadasDoStack, indicadoresEstrutura, kpisDaOperacao, sequenciaDeEstrutura, totaisDaEstrutura,
  type CamadaStack, type KpisOperacao, type SequenciaEstrutura, type TotaisEstrutura,
} from '../frontend/funding-estrutura.js';

const BASE = process.env.URBI_BASE || 'https://homolog.urbiverso.com.br';
const TOKEN = process.env.URBI_TOKEN || '';
if (!TOKEN) {
  console.error('Defina URBI_TOKEN no ambiente (nunca em arquivo).');
  process.exit(2);
}

/** Único verbo permitido. Erro de rede/HTTP vira `{ _http }` para o chamador decidir. */
async function GET(rota: string): Promise<any> {
  const r = await fetch(`${BASE}/api/viabilidade${rota}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' },
  });
  const txt = await r.text();
  let body: any;
  try { body = JSON.parse(txt); } catch { body = { _naoJson: txt.slice(0, 200) }; }
  if (!r.ok) return { _http: r.status, ...body };
  return body;
}

const n = (v: any): number => Number(v ?? 0) || 0;
const R$ = (v: number): string =>
  (v < 0 ? '-' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface Conferencia {
  id: number;
  nivel: string;
  nome: string;
  estudo: any;
  proforma: ReturnType<typeof calcularProforma> | null;
  calc: FluxoCalc | null;
  funding: FundingCalc | null;
  divergencias: Divergencia[];
  /** Checagens aritméticas próprias deste script (não são invariantes do app). */
  contas: { rotulo: string; esperado: number; obtido: number; delta: number; ok: boolean }[];
  brutos: Record<string, any>;
  /** Estrutura de capital: sequência por senioridade, camadas do stack e KPIs por operação. */
  estrutura?: EstruturaConferida | null;
}

export async function conferir(id: number): Promise<Conferencia> {
  const estudo = await GET(`/estudos/${id}`);
  const cfg = await GET('/config');
  const produtos = (await GET(`/estudos/${id}/preliminar/produtos`))?.dados ?? [];
  const nivel = estudo?.nivel_analise ?? estudo?.nivel ?? '?';

  const out: Conferencia = {
    id, nivel, nome: estudo?.nome ?? '?', estudo,
    proforma: null, calc: null, funding: null, divergencias: [], contas: [], brutos: {},
  };

  // ── Preliminar: só a proforma (tela-proforma.ts:168) ──
  const entrada = {
    ...estudo,
    aliquota_ret_pct: Number(cfg?.parametros?.aliquota_ret_pct) || 4,
    produtos,
  } as ProformaInput;
  out.proforma = calcularProforma(entrada);

  if (nivel !== 'avancado') return out;

  // ── Avançado: o FluxoConfig de tela-fluxo-ver.ts:103-147 ──
  const [receitas, custos, curvas, crono, params, operacoes, tipologias] = await Promise.all([
    GET(`/estudos/${id}/avancado/receitas`),
    GET(`/estudos/${id}/avancado/custos`),
    GET('/avancado/curvas'),
    GET(`/estudos/${id}/avancado/cronograma`),
    GET(`/estudos/${id}/avancado/parametros`),
    GET(`/estudos/${id}/avancado/funding`),
    GET(`/estudos/${id}/avancado/tipologias`),
  ]);

  const d = {
    receitas: receitas?.erro || receitas?._http ? [] : (receitas.dados || []),
    custos: custos?.erro || custos?._http ? [] : (custos.dados || []),
    curvas: curvas?.erro || curvas?._http ? [] : (curvas.dados || []),
    tipologias: tipologias?.erro || tipologias?._http ? [] : (tipologias.dados || []),
    crono: (crono?.erro || crono?._http ? [] : (crono.dados || [])) as EventoCrono[],
    dataInicio: params?.erro || params?._http ? null : (params.data_inicio_projeto ?? null),
    taxa: params?.erro || params?._http ? 12 : Number(params.taxa_desconto_aa ?? 12),
    ret: impostoDoEstudoAvancado(params),
  };
  const ops: OperacaoFunding[] = (operacoes?.erro || operacoes?._http ? [] : (operacoes.dados || []));
  out.brutos = { ...d, operacoes: ops, params };

  const config: FluxoConfig = {
    dataInicio: d.dataInicio,
    taxaDescontoAa: d.taxa,
    cronograma: d.crono,
    linhasReceita: d.receitas,
    linhasCusto: d.custos,
    curvas: d.curvas,
    areaTerreno: Number(estudo?.terreno_manual_area) || Number(estudo?.area_terreno_nucleo) || 0,
    ret: d.ret,
    // #585: a taxa de tabela é GLOBAL do estudo (aba Viabilidade → Financeiro).
    jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
    // #446: o horizonte precisa cobrir a quitação das operações, senão a série
    // é cortada e `saldoFinal` exibe um saldo truncado.
    operacoesFunding: ops,
  };
  const calc = calcularFluxo(config);
  out.calc = calc;

  // #445: içada para fora do `if` — a checagem (b) de `validarFunding` a
  // usa mesmo com `out.funding` nulo.
  let receitaLiquida: number[] | undefined;
  if (ops.length > 0) {
    receitaLiquida = receitaLiquidaComCorretagemMensal(calc.receitaMensal, calc.linhasCusto, d.custos);
    const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
    out.funding = fundingDoEstudo(
      ops, calc.fluxoMensal, receitaLiquida, resultadoFinal, mesRepasse(d.crono), d.taxa,
      {
        custosRaw: d.custos, linhasCusto: calc.linhasCusto, cronograma: d.crono,
        recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal,
      },
    );
  }

  // Estrutura de capital: cada passo da sequência refaz o fluxo e o funding
  // para o subconjunto de operações (só leitura, como o resto do script).
  if (out.funding) out.estrutura = estruturaDoEstudo(config, d, ops, calc, out.funding);

  out.divergencias = [
    ...validarProduto(d.receitas, d.custos, d.tipologias, d.crono, calc.prazo),
    ...validarPermutaFisica(d.custos, d.tipologias),
    ...validarCustosDuplicados(d.custos),
    ...validarContratacao(d.receitas, d.crono, calc.prazo, calc.vendaBrutaContratada, undefined, d.custos),
    ...validarSafrasReceita(d.receitas, d.crono, calc.prazo, undefined, d.custos, Number(estudo?.juros_tabela_aa_padrao) || 0),
    ...validarFluxoCalc(calc),
    ...validarImposto(d.ret),
    ...(out.funding ? validarFunding(out.funding, calc.fluxoMensal, undefined, receitaLiquida) : []),
    // #441: reconciliação Catálogo × Premissas.
    ...validarReconciliacaoCamadas(estudo, d.custos, d.tipologias),
  ];

  // ── Contas próprias (b): o que TEM que somar ──
  const conta = (rotulo: string, esperado: number, obtido: number, tol = 0.01) =>
    out.contas.push({ rotulo, esperado, obtido, delta: obtido - esperado, ok: Math.abs(obtido - esperado) <= tol });

  // VGV do catálogo × VGV das linhas de receita × VGV do motor. As contas somam
  // área fechada + aberta e usam o preço da alocação (ver `conferir-vgv.ts`).
  const vgvCatalogoTotal = vgvCatalogo(d.tipologias, d.receitas);
  const vgvLinhas = vgvAlocacoes(d.receitas);
  conta('VGV Σ tipologias do catálogo → vgvTotal do motor', vgvCatalogoTotal, calc.vgvTotal);
  conta('VGV Σ alocações nas linhas → vgvTotal do motor', vgvLinhas, calc.vgvTotal);

  // Unidades: catálogo × alocado. A permuta física sai de DENTRO das unidades
  // alocadas (é como o motor a lê), então não soma contra o catálogo — ela é
  // conferida contra o alocado (permutado ≤ alocado).
  for (const t of d.tipologias) {
    const alocado = d.receitas.reduce((s: number, l: any) =>
      s + (l.tipologias ?? []).filter((a: any) => Number(a.tipologia_id) === Number(t.id))
        .reduce((a: number, x: any) => a + n(x.quantidade), 0), 0);
    const permutado = d.custos.filter((c: any) => ePermutaFisica(c) && Number(c.permuta_tipologia_id) === Number(t.id))
      .reduce((s: number, c: any) => s + n(c.permuta_quantidade), 0);
    conta(`unidades "${t.nome}" (alocado ${alocado}) vs estoque`, n(t.quantidade), alocado);
    if (permutado > 0) {
      conta(`permuta física "${t.nome}" (${permutado}) dentro do alocado (${alocado})`, 0, Math.max(0, permutado - alocado));
    }
  }

  // Absorção: cada linha tem que fechar 100% no calendário efetivo do motor
  for (const l of d.receitas) {
    const abs = absorcaoMensal(l.absorcao ?? { modo: 'linear' }, d.crono);
    const soma = abs ? abs.pcts.reduce((a, b) => a + b, 0) : NaN;
    conta(`absorção efetiva "${l.nome}" (modo=${l.absorcao?.modo})`, 100, soma, 0.01);
    const blocos = (l.absorcao?.blocos ?? []);
    const somaBlocos = blocos.reduce((a: number, b: any) => a + n(b.pct), 0);
    const posGravado = blocos.find((b: any) => b.evento === 'pos_obra');
    if (posGravado) {
      conta(`pós-chaves "${l.nome}": pct GRAVADO vs DERIVADO (100−pre−lanc−obra)`,
        pctPosChavesDerivado(blocos), n(posGravado.pct));
    }
    void somaBlocos;
    // Σ participacaoPct dos componentes canônicos
    const comp = l.fluxo_pagamento?.componentes;
    if (Array.isArray(comp)) {
      conta(`Σ participacaoPct "${l.nome}"`, 100, comp.reduce((a: number, c: any) => a + n(c.participacaoPct), 0));
    }
    // Σ do legado (entrada + parcelas): só vale para a fase SEM `componentes`.
    // Com `componentes`, o motor não lê o legado (é só o espelho da tela) e a
    // conferência que importa é a Σ participacaoPct acima. No legado, o repasse
    // é o complemento (100 − entrada − parcelas): a conta é que ele não fique
    // negativo, ou seja, entrada + parcelas ≤ 100 — e não que somem 100.
    const legado = somaLegadoAplicavel(l.fluxo_pagamento);
    if (legado !== null) conta(`Σ legado entrada+parcelas ≤ 100 "${l.nome}"`, Math.min(legado, 100), legado);
  }

  // Custos: Σ das séries por linha vs Σ da série mensal consolidada
  const somaLinhasCusto = calc.linhasCusto.reduce((s: number, l: any) => s + l.mensal.reduce((a: number, b: number) => a + b, 0), 0);
  const somaCustoMensal = calc.custoMensal.reduce((a: number, b: number) => a + b, 0);
  conta('Σ linhasCusto[].mensal vs Σ custoMensal', somaCustoMensal, somaLinhasCusto);

  // Fluxo: receita − custo = fluxo, mês a mês
  let maxDeltaFluxo = 0;
  for (let i = 0; i < calc.prazo; i++) {
    maxDeltaFluxo = Math.max(maxDeltaFluxo, Math.abs((calc.receitaMensal[i] - calc.custoMensal[i]) - calc.fluxoMensal[i]));
  }
  conta('max |receitaMensal − custoMensal − fluxoMensal|', 0, maxDeltaFluxo);

  return out;
}

// ── Relatório ──
function imprimir(c: Conferencia) {
  console.log('');
  console.log('━'.repeat(78));
  console.log(`ESTUDO ${c.id} — ${c.nome}  [${c.nivel}]`);
  console.log('━'.repeat(78));

  if (c.proforma) {
    const p: any = c.proforma;
    console.log('PROFORMA (motor do Preliminar)');
    console.log(`  VGV .................. ${R$(p.vgv)}`);
    console.log(`  Receita líquida ...... ${R$(p.receitaLiquida)}`);
    console.log(`  Custo direto ......... ${R$(p.custoDiretoTotal)}`);
    console.log(`  Custo indireto ....... ${R$(p.custoIndiretoTotal)}`);
    console.log(`  Investimento total ... ${R$(p.investimentoTotal)}`);
    console.log(`  Resultado ............ ${R$(p.resultado)}`);
    console.log(`  Margem líquida ....... ${(p.margemLiquidaPct ?? 0).toFixed(2)}%`);
    // #611 (achado do Codex, rodada 1): `roiPct` virou `number | null` — o
    // `?? 0` antigo imprimia "0.00%" inventado para um ROI indefinido,
    // inconsistente com a linha do Avançado (:291), que já mostra "—".
    console.log(`  ROI .................. ${p.roiPct === null ? '—' : `${p.roiPct.toFixed(2)}%`}`);
  }

  if (c.calc) {
    const k = c.calc;
    const areaPriv = areaPrivativaTotalLinhas(k.linhasReceita.length ? c.brutos.receitas : []);
    // Desalavancada nos dois lados desde o conserto do D14 — a função não
    // recebe mais `funding`. Ver a nota do topo de `proforma-avancado.ts`.
    const pa = proformaAvancado(k, areaPriv);
    console.log('FLUXO (motor do Avançado)');
    console.log(`  prazo ................ ${k.prazo} meses  (início ${c.brutos.dataInicio}, taxa ${c.brutos.taxa}% a.a.)`);
    console.log(`  VGV potencial ........ ${R$(k.vgvTotal)}`);
    console.log(`  VGV vendável ......... ${R$(k.vgvVendavel)}`);
    console.log(`  VGV permuta física ... ${R$(k.vgvPermutaFisica)}`);
    console.log(`  Venda bruta contrat. . ${R$(k.vendaBrutaContratada)}`);
    console.log(`  Desconto comercial ... ${R$(k.descontoComercial)}`);
    console.log(`  Venda líq. contrat. .. ${R$(k.vendaLiquidaContratada)}`);
    console.log(`  Receita bruta (caixa)  ${R$(k.receitaBruta)}`);
    console.log(`  Receita líquida ...... ${R$(k.receitaMensal.reduce((a, b) => a + b, 0))}`);
    console.log(`  Custo total .......... ${R$(k.custoMensal.reduce((a, b) => a + b, 0))}`);
    console.log(`  Resultado (acum.) .... ${R$(k.fluxoAcumulado[k.fluxoAcumulado.length - 1] ?? 0)}`);
    console.log(`  VPL .................. ${R$(k.vpl)}`);
    console.log(`  TIR .................. ${k.tir === null ? 'n/d' : k.tir.toFixed(2) + '% a.a.'}`);
    console.log(`  Payback .............. ${k.paybackData ?? 'n/d'} (mês ${k.paybackMes === null ? '—' : k.paybackMes + 1})`);
    console.log(`  Exposição máxima ..... ${R$(k.exposicaoMaxima)}`);
    console.log(`  Juros de clientes .... ${R$(k.jurosClientes)}`);
    console.log(`  Carteira máxima ...... ${R$(k.carteiraClientesMaxima)} (mês ${k.mesCarteiraClientesMaxima === null ? '—' : k.mesCarteiraClientesMaxima + 1})`);
    console.log(`  Repasse Σ ............ ${R$(k.repasseMensal.reduce((a, b) => a + b, 0))}`);
    console.log(`  [proformaAvancado] resultado ${R$(pa.resultado)} · margem ${pa.margemPct === null ? '—' : `${pa.margemPct.toFixed(2)}%`} · ROI ${pa.roiPct === null ? '—' : `${pa.roiPct.toFixed(2)}%`}`);
  }

  if (c.funding) {
    const f = c.funding.noFluxo;
    console.log('FUNDING');
    for (const s of c.funding.operacoes) {
      const ent = s.entradas.reduce((a, b) => a + b, 0);
      const sai = s.saidas.reduce((a, b) => a + b, 0);
      console.log(`  ${s.operacao.tipo} "${s.operacao.nome}": entradas ${R$(ent)} · saídas ${R$(sai)} · custo ${R$(sai - ent)}`);
    }
    console.log(`  fluxo alavancado final ${R$(f.fluxoAcumulado[f.fluxoAcumulado.length - 1] ?? 0)} · VPL líq. funding ${R$(f.vplLiquido)}`);
    console.log(`  mín. do alavancado ... ${R$(Math.min(...f.fluxoAcumulado))}`);
  }

  if (c.estrutura) imprimirEstrutura(c.estrutura);

  console.log('CONTAS');
  for (const t of c.contas) {
    console.log(`  ${t.ok ? 'ok  ' : 'FALHA'} ${t.rotulo}: esperado ${t.esperado.toFixed(2)} · obtido ${t.obtido.toFixed(2)} · Δ ${t.delta.toFixed(2)}`);
  }

  console.log(`INVARIANTES DO APP — ${c.divergencias.length} divergência(s)`);
  for (const d of c.divergencias) {
    const num = Number.isFinite(d.esperado) && Number.isFinite(d.encontrado)
      ? `  [esperado ${d.esperado} · encontrado ${d.encontrado} · Δ ${d.diferenca}]` : '';
    console.log(`  [${d.severidade}] ${d.codigo}${d.linha ? ' · ' + d.linha : ''}${d.mes !== undefined ? ' · mês ' + (d.mes + 1) : ''}: ${d.mensagem}${num}`);
  }
}

// ── Estrutura de capital: sequência, camadas e KPIs por operação ─────────

interface EstruturaConferida {
  sequencia: SequenciaEstrutura;
  camadas: CamadaStack[];
  totais: TotaisEstrutura;
  kpis: { nome: string; kpis: KpisOperacao }[];
}

function estruturaDoEstudo(
  config: FluxoConfig,
  d: { custos: any[]; crono: EventoCrono[]; taxa: number },
  ops: OperacaoFunding[],
  calc: FluxoCalc,
  funding: FundingCalc,
): EstruturaConferida | null {
  const simular = (sub: OperacaoFunding[]) => {
    const c = calcularFluxo({ ...config, operacoesFunding: sub });
    const rl = receitaLiquidaComCorretagemMensal(c.receitaMensal, c.linhasCusto, d.custos);
    const rf = c.fluxoAcumulado[c.fluxoAcumulado.length - 1] ?? 0;
    const f = fundingDoEstudo(sub, c.fluxoMensal, rl, rf, mesRepasse(d.crono), d.taxa, {
      custosRaw: d.custos, linhasCusto: c.linhasCusto, cronograma: d.crono,
      recebimentoPorSafraMensal: c.recebimentoPorSafraMensal,
    });
    return indicadoresEstrutura(c, f);
  };
  const sequencia = sequenciaDeEstrutura(ops, simular);
  if (!sequencia) return null;
  const completa = indicadoresEstrutura(calc, funding);
  const camadas = camadasDoStack(funding, completa);
  const kpis = funding.operacoes.map((s) => {
    const passo = sequencia.passos.find((p) => p.operacao === s.operacao
      || (p.operacao.id != null && p.operacao.id === s.operacao.id)) ?? null;
    return { nome: s.operacao.nome, kpis: kpisDaOperacao(s, calc.vgvTotal, passo) };
  });
  return { sequencia, camadas, totais: totaisDaEstrutura(calc, camadas, completa), kpis };
}

function imprimirEstrutura(e: EstruturaConferida) {
  const tir = (v: number | null | undefined) => (v === null || v === undefined ? 'n/d' : `${v.toFixed(2)}% a.a.`);
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v.toFixed(2)}%`);
  const exp = (v: number | null) => (v === null ? '—' : R$(v));
  console.log('ESTRUTURA DE CAPITAL (senioridade)');
  console.log(`  sem funding .......... TIR ${tir(e.sequencia.base.tirAlavancada)} · exposição ${R$(Math.abs(e.sequencia.base.exposicaoMaxima))}`);
  for (const p of e.sequencia.passos) {
    console.log(`  + ${p.operacao.tipo} "${p.operacao.nome}": TIR ${tir(p.antes.tirAlavancada)} → ${tir(p.depois.tirAlavancada)}`
      + ` · exposição ${R$(Math.abs(p.antes.exposicaoMaxima))} → ${R$(Math.abs(p.depois.exposicaoMaxima))}`);
  }
  console.log('  camadas do stack (da base ao topo):');
  for (const c of e.camadas) console.log(`    ${c.tipo} "${c.nome}": ${R$(c.valor)} · ${pct(c.pct)}`);
  const t = e.totais;
  console.log(`  usos ${R$(t.usosTotais)} · dívida ${R$(t.divida)} · equity de terceiros ${R$(t.equityTerceiros)} · incorporador no pico ${R$(t.incorporadorNoPico)}`);
  console.log('  KPIs por operação:');
  for (const { nome, kpis: k } of e.kpis) {
    const especificos = k.tipo === 'divida' ? `LTV ${pct(k.ltvPct)} · custo efetivo ${tir(k.custoEfetivoPct)}`
      : k.tipo === 'equity' ? `ROI do investidor ${pct(k.roiInvestidorPct)} · TIR do investidor ${tir(k.tirInvestidorPct)}`
        : k.tipo === 'antecipacao_recebiveis' ? `deságio ${pct(k.desagioPct)} · custo efetivo ${tir(k.custoEfetivoPct)}`
          : '';
    console.log(`    ${k.tipo} "${nome}": ${especificos}${especificos ? ' · ' : ''}`
      + `TIR alav. ${tir(k.tirAlavancadaAntes)} → ${tir(k.tirAlavancadaDepois)} · exposição ${exp(k.exposicaoAntes)} → ${exp(k.exposicaoDepois)}`);
  }
}

/**
 * #464 (item 2) — subcomando `GET`-only: varre estudos Avançados e imprime o
 * inventário de `contarConfiguracoesAvancadas` (item 1, `auditoria-
 * configuracoes.ts`) numa tabela pronta para colar. NÃO reimplementa a
 * contagem — só busca `/avancado/receitas` de cada estudo e passa `dados`
 * direto para a função pura.
 *
 * `ids`: se vazio, varre TODOS os estudos com `nivel_analise === 'avancado'`
 * que a credencial enxerga (`GET /estudos`, o mesmo endpoint da listagem —
 * admin de app vê todos, membro só os seus, exatamente como o resto do
 * script já respeita).
 */
async function inventario(ids: number[]): Promise<void> {
  let alvos: { id: number; nome: string }[];
  if (ids.length > 0) {
    alvos = ids.map((id) => ({ id, nome: '' }));
  } else {
    const lista = await GET('/estudos');
    const dados = lista?.erro || lista?._http ? [] : (lista.dados ?? []);
    alvos = dados
      .filter((e: any) => e?.nivel_analise === 'avancado')
      .map((e: any) => ({ id: Number(e.id), nome: String(e.nome ?? '') }));
  }
  if (alvos.length === 0) {
    console.log('Nenhum estudo Avançado encontrado (ou nenhum id passado resolveu).');
    return;
  }

  const linhas: { id: number; nome: string; c: ContagemConfiguracoesAvancadas }[] = [];
  for (const alvo of alvos) {
    const receitas = await GET(`/estudos/${alvo.id}/avancado/receitas`);
    const dados: LinhaReceitaAuditavel[] = receitas?.erro || receitas?._http ? [] : (receitas.dados ?? []);
    let nome = alvo.nome;
    if (!nome) {
      const estudo = await GET(`/estudos/${alvo.id}`);
      nome = estudo?.erro || estudo?._http ? '?' : String(estudo?.nome ?? '?');
    }
    linhas.push({ id: alvo.id, nome, c: contarConfiguracoesAvancadas(dados) });
  }

  console.log(`HOST ${BASE}`);
  console.log('INVENTÁRIO DE CONFIGURAÇÕES DO AVANÇADO (#464)');
  const col = (s: string, w: number) => s.padEnd(w).slice(0, w);
  console.log(
    col('id', 6) + col('nome', 30) + col('total', 7) + col('comTaxa', 9)
    + col('comSinal', 10) + col('comJuros', 10) + col('absPers', 9) + col('legado', 8)
    + col('ilegivel', 9),
  );
  const soma: ContagemConfiguracoesAvancadas = {
    total: 0, comTaxa: 0, comSinal: 0, comJurosNaContratacao: 0, absorcaoPersonalizada: 0, ramoLegado: 0,
    comComponenteIlegivel: 0,
  };
  for (const { id, nome, c } of linhas) {
    console.log(
      col(String(id), 6) + col(nome, 30) + col(String(c.total), 7) + col(String(c.comTaxa), 9)
      + col(String(c.comSinal), 10) + col(String(c.comJurosNaContratacao), 10)
      + col(String(c.absorcaoPersonalizada), 9) + col(String(c.ramoLegado), 8)
      + col(String(c.comComponenteIlegivel), 9),
    );
    soma.total += c.total; soma.comTaxa += c.comTaxa; soma.comSinal += c.comSinal;
    soma.comJurosNaContratacao += c.comJurosNaContratacao;
    soma.absorcaoPersonalizada += c.absorcaoPersonalizada; soma.ramoLegado += c.ramoLegado;
    soma.comComponenteIlegivel += c.comComponenteIlegivel;
  }
  console.log(
    col('TOTAL', 6) + col('', 30) + col(String(soma.total), 7) + col(String(soma.comTaxa), 9)
    + col(String(soma.comSinal), 10) + col(String(soma.comJurosNaContratacao), 10)
    + col(String(soma.absorcaoPersonalizada), 9) + col(String(soma.ramoLegado), 8)
    + col(String(soma.comComponenteIlegivel), 9),
  );
}

// Só roda o CLI quando ESTE arquivo é o ponto de entrada — o módulo também é
// importado por scripts de análise, que só querem `conferir()`.
const ehEntrada = /conferir-estudo\.ts$/.test(String(process.argv[1] ?? '').replace(/\\/g, '/'));
if (ehEntrada) {
  const argv = process.argv.slice(2);
  if (argv[0] === 'inventario') {
    const ids = argv.slice(1).map(Number).filter((x) => Number.isFinite(x));
    await inventario(ids);
  } else {
    const ids = argv.map(Number).filter((x) => Number.isFinite(x));
    if (ids.length === 0) {
      console.error(
        'uso: node --import tsx/esm scripts/conferir-estudo.ts <id> [<id> ...]\n' +
        '  ou: node --import tsx/esm scripts/conferir-estudo.ts inventario [<id> ...]  (#464)',
      );
      process.exit(2);
    }
    console.log(`HOST ${BASE}`);
    for (const id of ids) {
      imprimir(await conferir(id));
    }
  }
}

import { Router, type Request, type Response } from 'express';
import { varrerTudo } from './varrer-tudo.js';
import { exigirMembro, exigirEditor, exigirAprovador, leituraBloqueadaPorStatus, type ExecutorDados } from '../permissoes-estudo.js';
import { omitirValoresNulos } from './duplicar-utils.js';
import { coagirNumericosDeclarados, coagirNumericosOuLancar, idDeRota, numeroEstrito } from './coercao-numerica.js';
import { eSemeaduraObrigatoria, pctPosChavesDerivado, TETO_ALIQUOTA_IMPOSTO } from '../../frontend/fluxo-shared.js';
import { erroComponentePagamento, erroDestinoSaldoChaves } from '../../frontend/fluxo-pagamento-contrato.js';
import { espelhoDescreveComponentes, fluxoPagamentoParaSalvar, planoDeNascimento } from '../../frontend/fluxo-pagamento-editor.js';
import { normalizarLinhasPagamento } from '../../frontend/fluxo-caixa-motor.js';

// Rotas do nível AVANÇADO (fluxo de caixa temporal). Todo o conjunto só opera
// sobre estudos com nivel_analise === 'avancado' — em estudos preliminares as
// rotas respondem 422 NIVEL_INVALIDO e nada é lido/escrito. O Preliminar não
// passa por aqui.
//
// Entidades (schema.json): avancado_cronograma (5 eventos fixos por estudo),
// avancado_curvas (globais da instância), avancado_linhas_receita +
// avancado_tipologias, avancado_linhas_custo. Parâmetros globais
// (data_inicio_projeto, taxa_desconto_aa) vivem na própria tabela estudos.

export const rotasAvancado: ReturnType<typeof Router> = Router();

// ─────────────────────────────────────────────────────────────────
// Lógica pura (exportada para testes unitários)
// ─────────────────────────────────────────────────────────────────

export const EVENTOS_CRONOGRAMA = ['planejamento', 'pre_lancamento', 'lancamento', 'obra', 'pos_obra'] as const;
export type EventoCronograma = (typeof EVENTOS_CRONOGRAMA)[number];

export interface LinhaCronograma {
  evento: EventoCronograma;
  inicio_mes: number;
  duracao_meses: number;
  travado_inicio: boolean;
  travado_duracao: boolean;
}

// Defaults de um cronograma novo (48 meses no total, espelhando a referência).
// Convenção 0-based: mês 0 = início do projeto (Lote 4 · #16).
export function cronogramaPadrao(): LinhaCronograma[] {
  const base: LinhaCronograma[] = [
    { evento: 'planejamento', inicio_mes: 0, duracao_meses: 6, travado_inicio: false, travado_duracao: false },
    { evento: 'pre_lancamento', inicio_mes: 6, duracao_meses: 6, travado_inicio: true, travado_duracao: false },
    { evento: 'lancamento', inicio_mes: 12, duracao_meses: 1, travado_inicio: true, travado_duracao: false },
    // #485: Obra nasce no fim do Planejamento (mesmo default da #224), mas
    // como campo LIVRE — travado_inicio: false. O usuário pode mover a âncora;
    // recalcularTravados não a reimpõe mais.
    { evento: 'obra', inicio_mes: 6, duracao_meses: 24, travado_inicio: false, travado_duracao: false },
    { evento: 'pos_obra', inicio_mes: 30, duracao_meses: 12, travado_inicio: true, travado_duracao: false },
  ];
  return recalcularTravados(base);
}

/**
 * Recalcula os campos travados do cronograma:
 *  - Pré-lançamento: início = fim do Planejamento (travado — #165)
 *  - Obra:           início LIVRE (#485 — revoga a trava da #224). O default de
 *                     um cronograma novo continua ancorado no fim do
 *                     Planejamento (mesmo mês do Pré-lançamento), mas é só
 *                     ponto de partida: o usuário pode mover a obra para
 *                     depois do Lançamento (ou de qualquer outro ponto), e o
 *                     valor sobrevive a `recalcularTravados` porque este não
 *                     mais re-deriva `obra.inicio_mes` a cada leitura/escrita.
 *  - Lançamento:     início = fim do Pré-lançamento (travado); duração LIVRE (#166 —
 *                     antes fixa em 1 mês, o usuário já podia editá-la na tela e
 *                     tomava 422 do backend, que ainda forçava o valor). Sem
 *                     Pré-lançamento no cronograma (#330), ancora no fim do
 *                     Planejamento em vez disso.
 *  - Pós-obra:       início = fim da Obra (travado; duração livre)
 *
 * #246: `travado_duracao` é sempre `false` para os 5 eventos — nenhum dos
 * defaults (cronogramaPadrao) trava duração, e nenhuma rota escreve `true`.
 * O único jeito de existir `true` é dado LEGADO de antes da #166 (quando o
 * Lançamento tinha duração fixa em 1 mês) — o valor sobrevivia para sempre no
 * banco porque só `travado_inicio` era recalculado aqui, nunca `travado_duracao`.
 * A normalização roda em TODO recálculo (leitura e PATCH via lerCronograma),
 * corrigindo o legado sem migração.
 *
 * Retorna um novo array (não muta o de entrada).
 */
export function recalcularTravados(eventos: LinhaCronograma[]): LinhaCronograma[] {
  const porEvento = new Map(eventos.map((e) => [e.evento, { ...e, travado_duracao: false }]));
  const plan = porEvento.get('planejamento');
  const pre = porEvento.get('pre_lancamento');
  const lanc = porEvento.get('lancamento');
  const obra = porEvento.get('obra');
  const pos = porEvento.get('pos_obra');
  // #485: obra.travado_inicio é sempre false, incondicionalmente — mesmo
  // padrão de normalização do #246 (travado_duracao acima), para que um
  // estudo já existente, com `true` persistido de antes desta issue, destrave
  // no primeiro GET/PATCH em vez de precisar de migração.
  if (obra) obra.travado_inicio = false;
  if (plan && pre) {
    pre.inicio_mes = plan.inicio_mes + plan.duracao_meses; // fim do planejamento
    pre.travado_inicio = true;
  }
  // #485: obra.inicio_mes deixou de ser derivado/travado aqui — a #224 travava
  // este bloco; agora é campo livre, e o valor gravado (ou o delta acabado de
  // aplicar em `aplicarDeltaEvento`) atravessa sem ser sobrescrito.
  if (pre && lanc) {
    lanc.inicio_mes = pre.inicio_mes + pre.duracao_meses; // fim do pré-lançamento
    lanc.travado_inicio = true;
  } else if (plan && lanc) {
    // #330: sem Pré-lançamento, o Lançamento ancora direto no fim do Planejamento.
    lanc.inicio_mes = plan.inicio_mes + plan.duracao_meses;
    lanc.travado_inicio = true;
  }
  if (obra && pos) {
    pos.inicio_mes = obra.inicio_mes + obra.duracao_meses; // fim da obra
    pos.travado_inicio = true;
  }
  return EVENTOS_CRONOGRAMA
    .map((ev) => porEvento.get(ev))
    .filter((e): e is LinhaCronograma => Boolean(e));
}

/**
 * Resolve início/duração de uma linha de custo ancorada a um evento do
 * cronograma. Para 'customizado' (ou evento ausente) retorna null — campos
 * livres, não são sobrescritos.
 */
export function ancorarLinhaCusto(
  cronogramaEvento: string,
  cronograma: LinhaCronograma[],
): { inicio_mes: number; duracao_meses: number } | null {
  if (cronogramaEvento === 'customizado') return null;
  const ev = cronograma.find((e) => e.evento === cronogramaEvento);
  if (!ev) return null;
  return { inicio_mes: ev.inicio_mes, duracao_meses: ev.duracao_meses };
}

export interface ResultadoTravamentoCusto {
  /** Campos a aplicar em `dados` — vazio quando a linha não está ancorada. */
  campos: Partial<{ inicio_mes: number; duracao_meses: number }>;
  /** Presente quando o PATCH violou o travamento — a rota deve responder 422. */
  erroCampoTravado?: string;
}

/**
 * Decide o que fazer com início/duração de uma linha de custo dada a âncora
 * final (#249) — usada pelos dois ramos do PATCH (fase e evento), que têm a
 * mesma regra: início E duração são simétricos, os dois SEMPRE derivados
 * quando ancorada.
 *
 * - `trocandoAncora`: a própria âncora está sendo alterada nesta chamada
 *   (fase_ancora_id ou cronograma_evento vieram no corpo). Nesse caso início e
 *   duração são derivados incondicionalmente — um valor enviado junto é
 *   ignorado, pois a linha está migrando de âncora, sem "override" coerente a
 *   preservar.
 * - Permanecendo na mesma âncora (`trocandoAncora=false`): início e duração
 *   continuam calculados; enviar QUALQUER um dos dois é erro — o cliente
 *   precisa trocar a âncora para `customizado` para editar. Antes só início
 *   travava (duração podia ser sobrescrita em silêncio enquanto a linha
 *   continuava ancorada — a assimetria que esta issue corrige).
 * - `ancora === null`: linha não ancorada (customizado) — nada a derivar/travar.
 */
export function resolverTravamentoCusto(
  trocandoAncora: boolean,
  ancora: { inicio_mes: number; duracao_meses: number } | null,
  enviouInicio: boolean,
  enviouDuracao: boolean,
  mensagemErro: string,
): ResultadoTravamentoCusto {
  if (!ancora) return { campos: {} };
  if (trocandoAncora) {
    return { campos: { inicio_mes: ancora.inicio_mes, duracao_meses: ancora.duracao_meses } };
  }
  if (enviouInicio || enviouDuracao) {
    return { campos: {}, erroCampoTravado: mensagemErro };
  }
  return { campos: {} };
}

/**
 * Resolve início/duração de uma linha de custo ancorada a uma FASE do
 * Cronograma (#167 — só depois do #168 separar fases de Cronograma/Receitas
 * era seguro oferecer isso: antes, a lista de fases misturava as duas telas).
 * `null` = `fase_ancora_id` inválido (fase inexistente, de outro estudo, ou
 * do tipo `receita` — só fases `cronograma` servem de âncora).
 */
export async function ancorarLinhaCustoEmFase(
  req: Request,
  estudoId: number,
  faseAncoraId: number,
): Promise<{ inicio_mes: number; duracao_meses: number } | null> {
  const fase = await req.dados!.buscar('avancado_fases', faseAncoraId);
  if (!fase || Number(fase.estudo_id) !== estudoId || fase.tipo !== 'cronograma') return null;
  return { inicio_mes: Number(fase.inicio_mes) || 0, duracao_meses: Number(fase.duracao_meses) || 1 };
}

// Curva S padrão: distribuição em S normalizada para 12 meses (soma = 100).
// O motor interpola para a duração real de cada linha.
export function curvaSPadrao(): { mes: number; pct: number }[] {
  const pcts = [2, 4, 7, 10, 13, 14, 14, 13, 10, 7, 4, 2];
  return pcts.map((pct, i) => ({ mes: i + 1, pct }));
}

/** Valida o array `valores` de uma curva: {mes, pct}[] com soma 100 (±0.01). */
export function validarValoresCurva(valores: any): string | null {
  if (!Array.isArray(valores) || valores.length === 0) return 'valores deve ser uma lista de { mes, pct }';
  let soma = 0;
  for (const v of valores) {
    const pct = Number(v?.pct);
    if (!Number.isFinite(pct) || pct < 0) return 'cada linha da curva precisa de pct numérico ≥ 0';
    soma += pct;
  }
  if (Math.abs(soma - 100) > 0.01) return `a soma da curva deve ser 100% (atual: ${soma.toFixed(2)}%)`;
  return null;
}

/**
 * Valida o JSON de absorção de vendas de uma FASE (Lote 6 · #20).
 * Modelo vigente: **Distribuído** em até 4 períodos — Pré-lançamento (bloco
 * `pre_lancamento`, opcional — #330), Lançamento (`lancamento`), Durante a
 * obra (`obra`) e Pós-obra (derivado, nunca informado), este último numa
 * janela fixa de 12 meses (`pos_chaves_meses` não existe mais; valor gravado é ignorado). Modos legados
 * (`linear`/`personalizado`) são tolerados na leitura, sem exigência de soma.
 *
 * #347: a soma dos períodos INFORMADOS (tudo exceto `pos_obra`, que é
 * `100 − soma`) não pode superar 100% — sem isso o Pós-obra clampava em 0 e
 * o total real da absorção fechava abaixo de 100%, em silêncio.
 */
export function validarAbsorcao(a: any): string | null {
  if (a === null || a === undefined) return null; // ausente = default
  if (typeof a !== 'object') return 'absorcao deve ser um objeto';
  const modo = a.modo;
  if (modo !== undefined && !['linear', 'distribuido', 'personalizado'].includes(modo)) {
    return 'absorcao.modo deve ser distribuido (ou linear/personalizado legado)';
  }
  if (modo === 'distribuido' && a.blocos !== undefined) {
    if (!Array.isArray(a.blocos)) return 'absorcao.blocos deve ser uma lista';
    const soma = a.blocos
      .filter((b: any) => b?.evento !== 'pos_obra')
      .reduce((s: number, b: any) => s + (Number(b?.pct) || 0), 0);
    if (soma > 100.01) return `a soma dos períodos informados não pode superar 100% (atual: ${soma.toFixed(2)}%)`;
  }
  return null;
}

/**
 * Valida o JSON de fluxo de pagamento de uma FASE (Lote 6 · #20).
 * O contrato canônico (`componentes`) exige soma de 100%. Entrada e
 * Parcelamento ainda aceitam múltiplas linhas (lista) ou objeto único legado;
 * nesse shape o Repasse é derivado (100 − Σentrada − Σparcelas).
 */
export function validarFluxoPagamento(fp: any): string | null {
  if (fp === null || fp === undefined) return null; // ausente = default
  if (typeof fp !== 'object') return 'fluxo_pagamento deve ser um objeto';
  // #850: o destino do saldo de chaves (`repasse.pct_banco` e a carteira
  // própria) vale nos dois shapes — é o espelho que o modal lê para montar o
  // plano. Mesma regra do modal, pela função compartilhada.
  const destinoInvalido = erroDestinoSaldoChaves(fp.repasse);
  if (destinoInvalido) return destinoInvalido;
  // #230: o contrato novo é opt-in (`componentes`). O JSON legado continua
  // aceito sem reinterpretação; a soma de 100% só é obrigatória no shape novo.
  if (fp.componentes !== undefined) {
    if (!Array.isArray(fp.componentes) || fp.componentes.length === 0) {
      return 'fluxo_pagamento.componentes deve ser uma lista não vazia';
    }
    // O que o motor lê de cada componente — sinal, defasagem, desconto e as
    // âncoras — é conferido por `erroComponentePagamento`, a mesma regra que o
    // inventário usa para contar o que já está gravado. Antes só as âncoras
    // eram exigidas, e um plano sem `sinalPct` ou `defasagemMeses` era gravado
    // com 200 e calculado como receita `NaN` (ou derrubava o fluxo).
    let soma = 0;
    for (const c of fp.componentes) {
      const invalido = erroComponentePagamento(c);
      if (invalido) return invalido;
      soma += c.participacaoPct;
    }
    if (Math.abs(soma - 100) > 0.01) return `a soma dos componentes deve ser 100% (atual: ${soma.toFixed(2)}%)`;
    return null;
  }
  for (const chave of ['entrada', 'parcelas']) {
    const v = fp[chave];
    if (v !== undefined && v !== null && !Array.isArray(v) && typeof v !== 'object') {
      return `fluxo_pagamento.${chave} deve ser uma lista de linhas (ou objeto)`;
    }
  }
  return null;
}

// Defaults de uma fase nova (absorção Distribuída + fluxo com listas de linhas).
// #347: o bloco `pre_lancamento` só entra quando o estudo TEM a fase no
// Cronograma (#330) — nasce em 0%, editável; sem ela, nem aparece no JSON
// (a tela também não mostra a linha). lancamento/obra/pos_obra preservam
// exatamente o default de antes da #347.
export function absorcaoPadrao(temPreLancamento: boolean): Record<string, any> {
  const blocos: any[] = [];
  if (temPreLancamento) blocos.push({ evento: 'pre_lancamento', pct: 0 });
  blocos.push({ evento: 'lancamento', pct: 30 }, { evento: 'obra', pct: 40 });
  // Pós-chaves grava o valor EFETIVO (100 − 30 − 40 = 30), pela mesma função
  // da tela e do motor (`pctPosChavesDerivado`) — nunca um placeholder 0.
  // (Comentário mantido neste tamanho: as citações de doc abaixo dependem das linhas.)
  blocos.push({ evento: 'pos_obra', pct: pctPosChavesDerivado(blocos) });
  return { modo: 'distribuido', correcao_estoque: false, blocos };
}
export function fluxoPagamentoPadrao(): Record<string, any> {
  return {
    // #346: comissao/ret sobrevivem como campos inertes (pass-through) — a
    // corretagem já era só informativa (#228) e o RET virou controle GLOBAL
    // do estudo (estudos.considerar_ret/ret_pct); nenhum dos dois é mais
    // lido pelo motor nem editável nesta tela.
    comissao: { ativo: true, tipo: 'embutida', pct: 6 },
    ret: { ativo: false, pct: 4 },
    entrada: [{ pct: 15, parcelas: 1 }],
    parcelas: [{ periodicidade: 'mensal', parcelas: 0, ao_longo_obra: true, juros: false, pct: 15 }],
    repasse: { apos_entrega_meses: 1 }, // #345: repasse travado em 1 mês após a obra; pct derivado = 100 − 15 − 15 = 70
  };
}

/**
 * Leva o `fluxo_pagamento` escrito POR API ao contrato CANÔNICO (`componentes`) — o que a tela faz ao "Aplicar".
 *
 * Por que a API precisa disto: o motor só calcula juros de tabela, carteira de clientes e repasse pelo
 * ramo canônico. Um `fluxo_pagamento` só com `entrada[]`/`parcelas[]` passava na validação e era
 * calculado pelo ramo legado, SEM juros e sem nenhum erro. Quem escreve por API (QA, importação, agente)
 * caía nesse ramo; a tela já não cai, porque o grupo nasce canônico.
 *
 * Com `componentes` já presentes o plano volta INTACTO: quem manda o canônico decide o conteúdo, e
 * regravá-lo aqui apagaria o que o espelho legado não sabe representar (sinal, defasagem, taxa).
 *
 * `entrada` e `parcelas` podem vir como lista OU como objeto único (a validação aceita os dois, e o ramo
 * legado do motor também): são normalizados pela MESMA função do motor, e a ausência vale lista vazia —
 * exatamente o que o ramo legado lia —, nunca um placeholder, para a conversão não inventar uma entrada.
 * `jurosTabelaAa` é OBRIGATÓRIO de propósito: omiti-lo vira erro de compilação, não um estudo sem juros.
 */
export function fluxoPagamentoCanonico(
  fp: Record<string, any> | null | undefined,
  cronograma: { evento: string; inicio_mes: number; duracao_meses: number }[],
  jurosTabelaAa: number,
): Record<string, any> | null {
  if (fp === null || fp === undefined) return null;
  if (Array.isArray(fp.componentes) && fp.componentes.length > 0) return fp;
  const padrao = fluxoPagamentoPadrao();
  const form = {
    comissao: fp.comissao ?? padrao.comissao,
    entrada: normalizarLinhasPagamento(fp.entrada),
    parcelas: normalizarLinhasPagamento(fp.parcelas),
    repasse: fp.repasse ?? padrao.repasse,
    componentes: null,
  };
  return { ...fp, ...fluxoPagamentoParaSalvar(form as any, cronograma as any, jurosTabelaAa) };
}

/**
 * O plano com que um grupo de receita NASCE: o MESMO que a tela cria (`planoDeNascimento`) — canônico, sem
 * `aplicado` (ninguém configurou ainda) e com `ancorasVivas` (as âncoras de cronograma seguem o cronograma
 * até o primeiro Aplicar). Nascer por aqui em vez de por `fluxoPagamentoCanonico` é o que mantém o ponto
 * verde da tela e a reancoragem do cronograma funcionando para o grupo criado pela própria tela.
 */
export function fluxoPagamentoDeNascimento(
  cronograma: { evento: string; inicio_mes: number; duracao_meses: number }[],
  jurosTabelaAa: number,
): Record<string, any> {
  return planoDeNascimento(fluxoPagamentoPadrao(), cronograma as any, jurosTabelaAa);
}

// #585: `fluxoPagamentoComDefaultJuros` FOI REMOVIDA. Ela semeava
// `juros_tabela_aa` no `fluxo_pagamento` de cada linha nova, a partir de
// `estudos.juros_tabela_aa_padrao` — o modelo da #477, em que a coluna do
// estudo era DEFAULT DE CRIAÇÃO e a taxa vigente morava na linha.
//
// Desde a #585 a coluna do estudo É a taxa vigente, e o motor a lê a cada
// cálculo (`componentesPagamento`, 3º argumento obrigatório). Semear a chave na
// linha passaria a gravar um dado que ninguém lê — a definição de feature
// invisível do `CLAUDE.md`. Linha nova nasce com `fluxoPagamentoPadrao()` e
// pronto; a taxa vem do estudo, na hora do cálculo.

// #590/#514: as quatro listas abaixo são allowlists de validação de PATCH,
// escritas à mão em paralelo aos `opcoes` do `schema.json` — e nada acusava
// as duas divergindo. `pct_obra` estava no schema, na tela e no motor, mas
// FALTAVA aqui: PATCH `orcamento_unidade: 'pct_obra'` tomava 400
// UNIDADE_INVALIDA (a única badge percentual que a linha `Gestão da obra`
// oferece — sem esta entrada não havia alternativa). Exportadas para que
// `avancado-schema-enums.test.ts` compare cada uma contra `schema.json` por
// IGUALDADE EXATA (entrada a mais ou a menos reprova) — não é comentário
// pedindo sincronia, é teste que reprova quando ela quebra.
export const GRUPOS_CUSTO = ['terreno', 'obra', 'diretos', 'indireto', 'financeiro'];
export const UNIDADES_ORCAMENTO = ['rs', 'rs_m2_priv', 'rs_m2_terreno', 'pct_vgv', 'pct_receita', 'pct_obra', 'pct_recebido', 'pct_constr'];
export const EVENTOS_ANCORA = ['planejamento', 'pre_lancamento', 'lancamento', 'obra', 'pos_obra', 'customizado']; // #339
// `unit_delivery`/`sales_revenue` (#194): só a linha de Preço do Terreno usa —
// o motor (fluxo-caixa-motor.ts) ignora o campo em qualquer outra linha.
export const MODOS_DISTRIBUICAO = ['fixo', 'unit_delivery', 'sales_revenue'];

// #335: reverte a #179/#256 — categoria de custo não trava mais renomeação,
// remoção nem some do combo. `avancado_linhas_custo.obrigatoria` continua no
// schema (migração 025 zera o dado existente), mas nada volta a escrevê-la
// nem a lê-la para bloquear operação; uma categoria repetida no mesmo grupo
// vira alerta na Reconciliação (`validarCustosDuplicados`, fluxo-invariantes.ts),
// não bloqueio.
const REGEX_MES_ANO = /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\/\d{4}$/i;

/** Projeta só os campos listados, ignorando ausentes (para cópia de linhas). */
export function extrairCampos(obj: any, campos: string[]): Record<string, any> {
  const saida: Record<string, any> = {};
  for (const c of campos) {
    if (obj?.[c] !== undefined) saida[c] = obj[c];
  }
  return saida;
}

// ─────────────────────────────────────────────────────────────────
// Guards e helpers de rota
// ─────────────────────────────────────────────────────────────────

function erro(res: Response, http: number, codigo: string, mensagem: string) {
  res.status(http).json({ erro: true, codigo, mensagem });
}

/** Carrega o estudo e garante nível avançado (422 NIVEL_INVALIDO se preliminar). */
async function estudoAvancado(req: Request, res: Response): Promise<any | null> {
  const estudoId = idDeRota(req.params.id);
  if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return null; }
  const estudo = await req.dados!.buscar('estudos', estudoId);
  if (!estudo) { erro(res, 404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado'); return null; }
  if (estudo.nivel_analise !== 'avancado') {
    erro(res, 422, 'NIVEL_INVALIDO', 'Este estudo é Preliminar — o Fluxo de Caixa existe apenas no nível Avançado');
    return null;
  }
  return estudo;
}

/** Leitura: exige membro do estudo (ou admin de app). */
async function exigirLeitura(req: Request, res: Response, estudo: any): Promise<boolean> {
  const perm = await exigirMembro(req, estudo.id);
  if (!perm) { erro(res, 403, 'SEM_PERMISSAO', 'Sem acesso a este estudo'); return false; }
  // Leitor não vê Rascunho/Arquivado — a mesma regra do `GET /estudos/:id`.
  if (leituraBloqueadaPorStatus(estudo.status, perm)) {
    erro(res, 403, 'SEM_PERMISSAO', 'Sem acesso a este estudo neste status'); return false;
  }
  return true;
}

/**
 * Escrita: editor+ em status abertos; apenas aprovador quando o estudo está
 * Aprovado/Reprovado/Arquivado (mesma regra do PATCH /estudos/:id).
 */
async function exigirEscrita(req: Request, res: Response, estudo: any): Promise<boolean> {
  const travado = estudo.status === 'aprovado' || estudo.status === 'reprovado' || estudo.status === 'arquivado';
  const perm = travado ? await exigirAprovador(req, estudo.id) : await exigirEditor(req, estudo.id);
  if (!perm) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para editar este estudo'); return false; }
  return true;
}

function exigirAdminApp(req: Request, res: Response): boolean {
  if (req.contexto?.nivelApp !== 'admin') {
    erro(res, 403, 'SEM_PERMISSAO', 'Apenas administradores podem gerenciar curvas');
    return false;
  }
  return true;
}

/**
 * Lê o cronograma persistido do estudo; completa com defaults os eventos
 * ausentes. #330: quando `estudo.tem_pre_lancamento === false`, o evento
 * `pre_lancamento` é excluído do resultado — `recalcularTravados` ancora o
 * Lançamento direto no fim do Planejamento nesse caso.
 */
export async function lerCronograma(req: Request, estudo: { id: number; tem_pre_lancamento?: unknown }): Promise<{ linhas: LinhaCronograma[]; ids: Map<string, number> }> {
  const r = await req.dados!.listar('avancado_cronograma', { filtros: { estudo_id: estudo.id }, por_pagina: 10 });
  const ids = new Map<string, number>();
  const salvos = new Map<string, LinhaCronograma>();
  for (const linha of r.dados) {
    ids.set(String(linha.evento), Number(linha.id));
    salvos.set(String(linha.evento), {
      evento: linha.evento,
      inicio_mes: Number(linha.inicio_mes),
      duracao_meses: Number(linha.duracao_meses),
      travado_inicio: Boolean(linha.travado_inicio),
      travado_duracao: Boolean(linha.travado_duracao),
    });
  }
  const temPreLancamento = estudo.tem_pre_lancamento !== false;
  const padrao = cronogramaPadrao().filter((p) => temPreLancamento || p.evento !== 'pre_lancamento');
  const linhas = recalcularTravados(padrao.map((p) => salvos.get(p.evento) ?? p));
  return { linhas, ids };
}

/** Persiste (upsert) as 5 linhas do cronograma e retorna o estado final. */
async function salvarCronograma(
  dados: ExecutorDados,
  estudoId: number,
  linhas: LinhaCronograma[],
  ids: Map<string, number>,
): Promise<void> {
  for (const linha of linhas) {
    const id = ids.get(linha.evento);
    const valores = {
      inicio_mes: linha.inicio_mes,
      duracao_meses: linha.duracao_meses,
      travado_inicio: linha.travado_inicio,
      travado_duracao: linha.travado_duracao,
    };
    if (id) await dados.atualizar('avancado_cronograma', id, valores);
    else await dados.criar('avancado_cronograma', { estudo_id: estudoId, evento: linha.evento, ...valores });
  }
}

/** Reancora as linhas de custo presas a eventos do cronograma recém-alterado. */
async function reancorarCustos(dados: ExecutorDados, estudoId: number, cronograma: LinhaCronograma[]): Promise<number> {
  const r = await dados.listar('avancado_linhas_custo', { filtros: { estudo_id: estudoId }, por_pagina: 500 });
  let alteradas = 0;
  for (const custo of r.dados) {
    const ancora = ancorarLinhaCusto(String(custo.cronograma_evento), cronograma);
    if (!ancora) continue;
    if (Number(custo.inicio_mes) !== ancora.inicio_mes || Number(custo.duracao_meses) !== ancora.duracao_meses) {
      await dados.atualizar('avancado_linhas_custo', custo.id, ancora);
      alteradas++;
    }
  }
  return alteradas;
}

// ─────────────────────────────────────────────────────────────────
// Parâmetros globais do fluxo
// ─────────────────────────────────────────────────────────────────

rotasAvancado.get('/estudos/:id/avancado/parametros', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    res.json({
      data_inicio_projeto: estudo.data_inicio_projeto ?? null,
      taxa_desconto_aa: estudo.taxa_desconto_aa !== null && estudo.taxa_desconto_aa !== undefined
        ? Number(estudo.taxa_desconto_aa) : 12,
      tem_pre_lancamento: estudo.tem_pre_lancamento !== false,
      // #346: RET era controle por Grupo (avancado_fases.fluxo_pagamento.ret) —
      // agora é global, mesma leitura em qualquer tela que precise dele.
      considerar_ret: estudo.considerar_ret === true,
      ret_pct: estudo.ret_pct !== null && estudo.ret_pct !== undefined ? Number(estudo.ret_pct) : 4,
      imposto_percentual: impostoPercentualDaRota(estudo.imposto_percentual),
    });
  } catch (e: any) {
    console.error('Erro em GET /avancado/parametros:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.patch('/estudos/:id/avancado/parametros', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const dados: Record<string, any> = {};
    if (req.body.data_inicio_projeto !== undefined) {
      const v = String(req.body.data_inicio_projeto || '').toLowerCase().trim();
      if (v && !REGEX_MES_ANO.test(v)) {
        erro(res, 400, 'DATA_INVALIDA', 'data_inicio_projeto deve estar no formato mmm/AAAA (ex.: jan/2027)');
        return;
      }
      dados.data_inicio_projeto = v || null;
    }
    if (req.body.taxa_desconto_aa !== undefined) {
      // `numeroEstrito`, não `Number()`: este é o MESMO campo que
      // `montarPatchEstudo` valida, e dois validadores com regras diferentes
      // para a mesma coluna é o corolário mais caro da armadilha 14 do
      // `CLAUDE.md`. `Number('0x10')` vale 16 e passaria a faixa 0–100.
      const t = numeroEstrito(req.body.taxa_desconto_aa);
      if (t === null || t < 0 || t > 100) {
        erro(res, 400, 'TAXA_INVALIDA', 'taxa_desconto_aa deve ser um percentual entre 0 e 100');
        return;
      }
      dados.taxa_desconto_aa = t;
    }
    if (req.body.tem_pre_lancamento !== undefined) {
      dados.tem_pre_lancamento = Boolean(req.body.tem_pre_lancamento);
    }
    if (req.body.considerar_ret !== undefined) {
      dados.considerar_ret = Boolean(req.body.considerar_ret);
    }
    if (req.body.ret_pct !== undefined) {
      // Mesma razão do `taxa_desconto_aa` acima: parser único.
      const t = numeroEstrito(req.body.ret_pct);
      if (t === null || t < 0 || t > 100) {
        erro(res, 400, 'RET_PCT_INVALIDO', 'ret_pct deve ser um percentual entre 0 e 100');
        return;
      }
      dados.ret_pct = t;
    }
    if (req.body.imposto_percentual !== undefined && (dados.imposto_percentual = aliquotaImpostoDoCorpo(req.body.imposto_percentual)) === null) { erro(res, 400, 'IMPOSTO_PCT_INVALIDO', `imposto_percentual deve ser um percentual entre 0 e ${TETO_ALIQUOTA_IMPOSTO}`); return; }
    if (Object.keys(dados).length === 0) { erro(res, 400, 'NENHUM_CAMPO', 'Nenhum campo para atualizar'); return; }

    const atualizado = await req.dados!.atualizar('estudos', estudo.id, dados);
    // `atualizar` devolve `null` quando o registro sumiu entre a leitura e a
    // escrita. Sem esta guarda o acesso às propriedades abaixo estourava e o
    // catch devolvia 500 ERRO_INTERNO — 404 é a resposta correta, e é o mesmo
    // tratamento que o PATCH de curvas já dava (`CURVA_NAO_ENCONTRADA`).
    if (!atualizado) { erro(res, 404, 'ESTUDO_NAO_ENCONTRADO', 'Estudo não encontrado'); return; }
    res.json({
      data_inicio_projeto: atualizado.data_inicio_projeto ?? null,
      taxa_desconto_aa: Number(atualizado.taxa_desconto_aa ?? 12),
      tem_pre_lancamento: atualizado.tem_pre_lancamento !== false,
      considerar_ret: atualizado.considerar_ret === true,
      ret_pct: Number(atualizado.ret_pct ?? 4),
      imposto_percentual: impostoPercentualDaRota(atualizado.imposto_percentual),
    });
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/parametros:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// ─────────────────────────────────────────────────────────────────
// Cronograma
// ─────────────────────────────────────────────────────────────────

rotasAvancado.get('/estudos/:id/avancado/cronograma', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    // Sem escrita no GET: eventos ainda não salvos vêm com defaults calculados.
    const { linhas } = await lerCronograma(req, estudo);
    res.json({ dados: linhas });
  } catch (e: any) {
    console.error('Erro em GET /avancado/cronograma:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

/**
 * Aplica um delta `{inicio_mes?, duracao_meses?}` a UM evento (mutação local,
 * não persistida) — extraída para que o endpoint em lote (#252) valide cada
 * evento do lote exatamente como o antigo PATCH de evento único validava.
 * Retorna a falha (código + mensagem HTTP) ou `null` se aplicou.
 */
export function aplicarDeltaEvento(
  alvo: LinhaCronograma,
  delta: { inicio_mes?: unknown; duracao_meses?: unknown },
): { codigo: string; mensagem: string } | null {
  if (delta.inicio_mes !== undefined) {
    if (alvo.travado_inicio) return { codigo: 'CAMPO_TRAVADO', mensagem: `O início de ${alvo.evento} é calculado automaticamente` };
    const v = Number(delta.inicio_mes);
    if (!Number.isInteger(v) || v < 0) return { codigo: 'INICIO_INVALIDO', mensagem: 'inicio_mes deve ser inteiro ≥ 0 (mês 0 = início do projeto)' };
    alvo.inicio_mes = v;
  }
  if (delta.duracao_meses !== undefined) {
    if (alvo.travado_duracao) return { codigo: 'CAMPO_TRAVADO', mensagem: `A duração de ${alvo.evento} é calculada automaticamente` };
    const v = Number(delta.duracao_meses);
    if (!Number.isInteger(v) || v < 1) return { codigo: 'DURACAO_INVALIDA', mensagem: 'duracao_meses deve ser inteiro ≥ 1' };
    alvo.duracao_meses = v;
  }
  return null;
}

/**
 * #252: salvamento em lote do cronograma — substitui o antigo
 * `PATCH .../cronograma/:evento` (um evento por chamada, removido: "UI e API
 * andam sempre juntas" — a tela passou a usar só o lote, mesmo para 1 evento
 * só). Um clique em "Salvar cronograma" na tela envia todos os eventos
 * alterados numa ÚNICA chamada, em vez de um PATCH por evento (que reancorava
 * custos e emitia um toast a cada um).
 *
 * Atomicidade em duas camadas: todo delta do lote é validado contra o
 * cronograma lido UMA vez, antes de qualquer escrita (um evento inválido
 * recusa o lote inteiro, sem tocar o banco), e a gravação — `salvarCronograma`
 * + `reancorarCustos`, cada um UMA vez para o lote — roda numa única transação
 * (`req.dados!.transaction`): se uma escrita falhar, o cronograma e os custos
 * voltam juntos ao estado anterior.
 */
rotasAvancado.patch('/estudos/:id/avancado/cronograma', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const eventos = req.body.eventos;
    if (!eventos || typeof eventos !== 'object' || Array.isArray(eventos) || Object.keys(eventos).length === 0) {
      erro(res, 400, 'NENHUM_CAMPO', 'eventos deve ser um objeto { evento: { inicio_mes?, duracao_meses? } } com ao menos uma entrada');
      return;
    }
    for (const evento of Object.keys(eventos)) {
      if (!EVENTOS_CRONOGRAMA.includes(evento as EventoCronograma)) {
        erro(res, 400, 'EVENTO_INVALIDO', `evento "${evento}" deve ser um de: ${EVENTOS_CRONOGRAMA.join(', ')}`);
        return;
      }
    }

    const { linhas, ids } = await lerCronograma(req, estudo);

    // Fase 1: valida TODOS os deltas contra o cronograma lido, sem escrever
    // nada — se qualquer um falhar, a resposta é 422/400 e o rascunho do
    // cliente permanece intacto (nada foi persistido).
    for (const [evento, delta] of Object.entries(eventos)) {
      const alvo = linhas.find((l) => l.evento === evento);
      // #330: pre_lancamento some de `linhas` quando o estudo tem a fase
      // desabilitada — sem esta guarda o `!` original estourava (TypeError).
      if (!alvo) { erro(res, 422, 'EVENTO_DESABILITADO', `${evento} não existe no cronograma deste estudo`); return; }
      const falha = aplicarDeltaEvento(alvo, delta as Record<string, unknown>);
      if (falha) { erro(res, falha.codigo === 'CAMPO_TRAVADO' ? 422 : 400, falha.codigo, falha.mensagem); return; }
    }

    // Fase 2: todos os deltas validaram — recalcula, persiste e reancora
    // UMA VEZ para o cronograma inteiro (não uma vez por evento do lote).
    const recalculado = recalcularTravados(linhas);
    const custosReancorados = await req.dados!.transaction(async (trx) => {
      await salvarCronograma(trx, estudo.id, recalculado, ids); return reancorarCustos(trx, estudo.id, recalculado); });
    res.json({ dados: recalculado, custos_reancorados: custosReancorados });
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/cronograma:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// ─────────────────────────────────────────────────────────────────
// Curvas (globais da instância)
// ─────────────────────────────────────────────────────────────────

async function semearCurvaS(req: Request): Promise<boolean> {
  const existentes = await req.dados!.listar('avancado_curvas', { filtros: { is_padrao: true }, por_pagina: 1 });
  if (existentes.total > 0) return false;
  try {
    await req.dados!.criar('avancado_curvas', {
      nome: 'Curva S',
      is_padrao: true,
      valores: curvaSPadrao(),
      criado_por: req.contexto?.usuario?.id ?? null,
    });
    return true;
  } catch {
    return false; // corrida com outra requisição (nome único) — já existe
  }
}

/**
 * Em quantos estudos cada curva está numa linha de custo: estudos DISTINTOS e não excluídos (a
 * leitura padrão já omite os removidos pelo soft delete; arquivado conta). Só o número sai daqui —
 * a aba Curvas não precisa saber quais, e quem lê o catálogo não tem acesso a todos eles.
 */
async function estudosPorCurva(req: Request): Promise<Map<number, number>> {
  const linhas = await req.dados!.varrerTudo('avancado_linhas_custo', { filtros: { 'curva_id[nulo]': 'false' } });
  const ids = [...new Set((linhas as any[]).map((l) => Number(l.estudo_id)))];
  if (ids.length === 0) return new Map();
  const vivos = new Set(((await req.dados!.varrerTudo('estudos', { filtros: { id: ids } })) as any[]).map((e) => Number(e.id)));
  const porCurva = new Map<number, Set<number>>();
  for (const l of linhas as any[]) {
    const estudo = Number(l.estudo_id);
    if (!vivos.has(estudo)) continue;
    const curva = Number(l.curva_id);
    porCurva.set(curva, (porCurva.get(curva) ?? new Set()).add(estudo));
  }
  return new Map([...porCurva].map(([curva, estudos]) => [curva, estudos.size]));
}

rotasAvancado.get('/avancado/curvas', async (req: Request, res: Response) => {
  try {
    // Criação lazy da Curva S na primeira leitura (idempotente).
    await semearCurvaS(req);
    const r = await req.dados!.listar('avancado_curvas', { ordenar: 'nome', ordem: 'asc', por_pagina: 200 });
    // O uso só é contado quando pedido: a contagem varre as linhas de custo, e o catálogo é lido
    // por várias telas do Avançado que não mostram o número.
    if (req.query.com_uso !== '1') { res.json(r); return; }
    const emUso = await estudosPorCurva(req);
    res.json({ ...r, dados: (r.dados as any[]).map((c) => ({ ...c, estudos_em_uso: emUso.get(Number(c.id)) ?? 0 })) });
  } catch (e: any) {
    console.error('Erro em GET /avancado/curvas:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.post('/avancado/curvas/semear', async (req: Request, res: Response) => {
  try {
    if (!exigirAdminApp(req, res)) return;
    const criada = await semearCurvaS(req);
    res.json({ ok: true, criadas: criada ? 1 : 0 });
  } catch (e: any) {
    console.error('Erro em POST /avancado/curvas/semear:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.post('/avancado/curvas', async (req: Request, res: Response) => {
  try {
    if (!exigirAdminApp(req, res)) return;
    const nome = String(req.body.nome || '').trim();
    if (!nome) { erro(res, 400, 'NOME_OBRIGATORIO', 'Informe o nome da curva'); return; }
    const invalido = validarValoresCurva(req.body.valores);
    if (invalido) { erro(res, 400, 'CURVA_INVALIDA', invalido); return; }

    const existente = await req.dados!.listar('avancado_curvas', { filtros: { nome }, por_pagina: 1 });
    if (existente.total > 0) { erro(res, 409, 'CURVA_DUPLICADA', `Já existe uma curva chamada "${nome}"`); return; }

    const criada = await req.dados!.criar('avancado_curvas', {
      nome,
      is_padrao: false,
      valores: req.body.valores,
      criado_por: req.contexto?.usuario?.id ?? null,
    });
    res.status(201).json(criada);
  } catch (e: any) {
    console.error('Erro em POST /avancado/curvas:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.patch('/avancado/curvas/:cid', async (req: Request, res: Response) => {
  try {
    if (!exigirAdminApp(req, res)) return;
    const id = idDeRota(req.params.cid);
    if (isNaN(id)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }

    const dados: Record<string, any> = {};
    if (req.body.nome !== undefined) {
      const nome = String(req.body.nome || '').trim();
      if (!nome) { erro(res, 400, 'NOME_OBRIGATORIO', 'Informe o nome da curva'); return; }
      dados.nome = nome;
    }
    if (req.body.valores !== undefined) {
      const invalido = validarValoresCurva(req.body.valores);
      if (invalido) { erro(res, 400, 'CURVA_INVALIDA', invalido); return; }
      dados.valores = req.body.valores;
    }
    // is_padrao nunca é editável via API.
    if (Object.keys(dados).length === 0) { erro(res, 400, 'NENHUM_CAMPO', 'Nenhum campo para atualizar'); return; }

    const atualizada = await req.dados!.atualizar('avancado_curvas', id, dados);
    if (!atualizada) { erro(res, 404, 'CURVA_NAO_ENCONTRADA', 'Curva não encontrada'); return; }
    res.json(atualizada);
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/curvas/:cid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.delete('/avancado/curvas/:cid', async (req: Request, res: Response) => {
  try {
    if (!exigirAdminApp(req, res)) return;
    const id = idDeRota(req.params.cid);
    if (isNaN(id)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const curva = await req.dados!.buscar('avancado_curvas', id);
    if (!curva) { erro(res, 404, 'CURVA_NAO_ENCONTRADA', 'Curva não encontrada'); return; }
    if (curva.is_padrao) { erro(res, 422, 'CURVA_PADRAO', 'A Curva S padrão não pode ser excluída'); return; }
    await req.dados!.deletar('avancado_curvas', id);
    res.json({ ok: true });
  } catch (e: any) {
    console.error('Erro em DELETE /avancado/curvas/:cid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});
// ─────────────────────────────────────────────────────────────────
// Receitas (Lote 6 · #19–21): catálogo de Tipologias (nível estudo) +
// Fases (Absorção/Fluxo por fase) + Alocações de venda (tipologia → fase).
//
// Modelo:
//  - avancado_tipologias  = catálogo do estudo (cadastrado em Empreendimento).
//  - avancado_fases       = fase estruturada, dona da Absorção e do Fluxo de
//                           Pagamento (antes viviam na linha de receita).
//  - avancado_alocacoes   = venda de N unidades de uma tipologia, a um preço/m²,
//                           dentro de uma fase (várias linhas por tipologia).
//
// GET /receitas devolve as FASES no formato que o motor do fluxo consome
// (fase = "linha de receita"; alocações joinadas ao catálogo = "tipologias"),
// mantendo tela-fluxo-ver/gráficos/exportar sem mudança.
// ─────────────────────────────────────────────────────────────────

const TIPOS_UNIDADE = ['apartamento', 'cobertura', 'loja', 'lote', 'outro'];
// #253: `unidades_permutadas` retirada da entrada — a fonte de verdade da
// permuta física do Avançado agora é a linha de custo Preço/Permuta física
// (#266/#267/#268: permuta_tipologia_id + permuta_quantidade + valor
// declarado). A coluna em si permanece no schema (dado histórico
// preservado); só o CRUD deixa de ler/escrever nela.
// #984: `area_privativa_aberta_m2` também saiu da entrada. POST e PATCH a
// descartam em silêncio: cliente antigo que ainda a mande grava o resto e não
// toca no valor guardado. Sozinha no PATCH, ela dá o `400 NENHUM_CAMPO` de
// sempre, em vez de responder sucesso a algo que não foi gravado.
const CAMPOS_TIPOLOGIA = ['nome', 'tipo_unidade', 'area_privativa_m2', 'dormitorios', 'vagas', 'quantidade', 'preco_m2', 'ordem'];
// A duplicação copia também o valor guardado: a cópia não perde dado que o original tem.
const CAMPOS_COPIA_TIPOLOGIA = [...CAMPOS_TIPOLOGIA, 'area_privativa_aberta_m2'];

// ── Catálogo de tipologias (nível estudo) ──

async function tipologiaDoEstudo(req: Request, res: Response, estudoId: number): Promise<any | null> {
  const tid = idDeRota(req.params.tid);
  if (isNaN(tid)) { erro(res, 400, 'ID_INVALIDO', 'ID da tipologia inválido'); return null; }
  const tip = await req.dados!.buscar('avancado_tipologias', tid);
  if (!tip || Number(tip.estudo_id) !== estudoId) {
    erro(res, 404, 'TIPOLOGIA_NAO_ENCONTRADA', 'Tipologia não encontrada neste estudo');
    return null;
  }
  return tip;
}

rotasAvancado.get('/estudos/:id/avancado/tipologias', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    const r = await req.dados!.listar('avancado_tipologias', {
      filtros: { estudo_id: estudo.id }, ordenar: 'ordem', ordem: 'asc', por_pagina: 500,
    });
    res.json(r);
  } catch (e: any) {
    console.error('Erro em GET /avancado/tipologias:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.post('/estudos/:id/avancado/tipologias', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const lote = estudo.tipo_empreendimento === 'loteamento';
    const existentes = await req.dados!.listar('avancado_tipologias', { filtros: { estudo_id: estudo.id }, por_pagina: 500 });
    const dados: Record<string, any> = {
      estudo_id: estudo.id,
      nome: lote ? 'Lote' : '',
      tipo_unidade: lote ? 'lote' : 'apartamento',
      quantidade: 0,
      ordem: existentes.total,
    };
    for (const campo of CAMPOS_TIPOLOGIA) {
      if (req.body[campo] !== undefined) dados[campo] = req.body[campo];
    }
    if (!TIPOS_UNIDADE.includes(dados.tipo_unidade)) {
      erro(res, 400, 'TIPO_UNIDADE_INVALIDO', `tipo_unidade deve ser um de: ${TIPOS_UNIDADE.join(', ')}`);
      return;
    }
    const coagida = coagirOuRecusar(res, 'avancado_tipologias', dados);
    if (!coagida) return;
    const criada = await req.dados!.criar('avancado_tipologias', coagida);
    res.status(201).json(criada);
  } catch (e: any) {
    console.error('Erro em POST /avancado/tipologias:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

/**
 * Unidades de uma tipologia já COMPROMETIDAS no estudo — as alocações de venda.
 * A permuta física não soma: as unidades permutadas são PARTE das alocadas (é
 * como o motor as lê, `reservarPermutasFisicas`), então quem limita o catálogo
 * é só o alocado. É o complemento aritmético do saldo devolvido por
 * `saldoTipologiaNoEstudo` (`quantidade − alocado`), e por isso não reconta
 * nada: recebe a quantidade do catálogo e o saldo, e devolve a diferença.
 *
 * Saldo negativo é entrada legítima — é exatamente o estado que a #433 encontrou
 * na instância (234 no catálogo, 276 comprometidas ⇒ saldo −42).
 */
export function comprometidasDeTipologia(quantidadeCatalogo: unknown, saldo: unknown): number {
  const q = Number(quantidadeCatalogo);
  const s = Number(saldo);
  const total = Number.isFinite(q) ? q : 0;
  const disponivel = Number.isFinite(s) ? s : 0;
  return Math.max(0, total - disponivel);
}

/**
 * Regra do portão de `PATCH .../tipologias/:tid` (#433): a `quantidade` nova não
 * pode ficar abaixo do que já está comprometido (as alocações de venda — a
 * permuta física é parte delas, não soma).
 * Devolve a mensagem do 422 `SALDO_EXCEDIDO`, ou `null` quando o PATCH passa.
 *
 * ⚠️ Pura de propósito — a contagem do comprometido é assíncrona (lê
 * `req.dados`), a **decisão** não. Enquanto morasse dentro do handler nenhum
 * teste a alcançaria: nenhum arquivo de teste deste repositório sobe servidor.
 * Mesmo desenho de `montarPatchEstudo` (#486) e `validarCamposOperacao`.
 *
 * Dois casos que **não** são assunto desta regra, e passam:
 *  - `quantidade` ausente ou não numérica — `PATCH` parcial (nome, preço, ordem)
 *    não pode ser barrado, e tipo de campo é do validador do shell.
 *    ⚠️ **Ausente e presente-mas-inaproveitável não são a mesma coisa**, e esta
 *    função não distingue as duas: ela recebe só o valor. Quem distingue é
 *    `montarPatchTipologia`, que barra `quantidade` **presente** e não numérica
 *    com `400 QUANTIDADE_INVALIDA` antes de chegar aqui — senão
 *    `PATCH {"quantidade": null}` cairia no ramo `NaN`, sairia `null` daqui e
 *    gravaria `quantidade = NULL` numa tipologia com unidades comprometidas:
 *    o mesmo estado impossível que a #433 existe para impedir, um degrau pior;
 *  - nada comprometido — sem alocação não há o que proteger, e
 *    zerar (ou até um valor negativo, que esta regra não fiscaliza) segue livre.
 */
export function quantidadeNumerica(valor: unknown): number | null {
  const n = typeof valor === 'number'
    ? valor
    : (typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : NaN);
  return Number.isFinite(n) ? n : null;
}

export function erroQuantidadeTipologia(quantidadeNova: unknown, comprometidas: unknown): string | null {
  const nova = quantidadeNumerica(quantidadeNova);
  if (nova === null) return null;

  const c = Number(comprometidas);
  const usadas = Number.isFinite(c) ? Math.max(0, c) : 0;
  if (usadas <= 0) return null;
  if (nova >= usadas) return null;

  return `Já há ${usadas} unidade(s) comprometida(s) desta tipologia (alocações de venda, permuta física inclusa) — a quantidade não pode ser reduzida para ${nova}`;
}

/**
 * Decide o que um `PATCH .../tipologias/:tid` grava, ou qual erro devolve —
 * mesmo desenho de `montarPatchEstudo` (#486): decisão pura, handler de despacho.
 *
 * `saldoNoEstudo` é **preguiçoso** de propósito: contar o saldo é uma consulta,
 * e `PATCH` parcial (nome, preço/m², ordem) não pode pagá-la nem ser barrado por
 * ela. Quem testa passa um stub e confere também que ele **não** foi chamado.
 *
 * Devolve `{ dados }` quando o PATCH pode prosseguir, ou
 * `{ http, codigo, mensagem }` quando deve ser recusado.
 */
export async function montarPatchTipologia(
  body: Record<string, any>,
  tipologia: { quantidade?: unknown },
  saldoNoEstudo: () => Promise<number>,
): Promise<{ dados: Record<string, any> } | { http: number; codigo: string; mensagem: string }> {
  let dados: Record<string, any> = {};
  for (const campo of CAMPOS_TIPOLOGIA) {
    if (body?.[campo] !== undefined) dados[campo] = body[campo];
  }
  if (dados.tipo_unidade !== undefined && !TIPOS_UNIDADE.includes(dados.tipo_unidade)) {
    return { http: 400, codigo: 'TIPO_UNIDADE_INVALIDO', mensagem: `tipo_unidade deve ser um de: ${TIPOS_UNIDADE.join(', ')}` };
  }
  if (Object.keys(dados).length === 0) {
    return { http: 400, codigo: 'NENHUM_CAMPO', mensagem: 'Nenhum campo para atualizar' };
  }
  // #433: a quarta porta do saldo. POST/PATCH de alocações e a permuta física já
  // recusam estourar o catálogo; reduzir o catálogo por baixo do comprometido
  // chegava ao mesmo estado impossível sem 422 nenhum.
  if (dados.quantidade !== undefined) {
    // Presente e inaproveitável não é "PATCH parcial": é uma escrita que o
    // cliente pediu e o portão do saldo não sabe julgar. `null`, `''` e
    // `'abc'` chegavam aqui, `erroQuantidadeTipologia` devolvia `null` pelo
    // ramo `NaN` e a coluna — que não é `obrigatorio` no schema — recebia
    // `NULL`. É o gesto normal da tela: apagar o campo com backspace.
    if (quantidadeNumerica(dados.quantidade) === null) {
      return {
        http: 400,
        codigo: 'QUANTIDADE_INVALIDA',
        mensagem: 'quantidade precisa ser um número; para não alterá-la, omita o campo do PATCH',
      };
    }
  }
  // Coerção ANTES do portão do saldo: ele lê `dados.quantidade`, e `'1e3'` ou
  // `'0x10'` passam por `quantidadeNumerica` (que usa `Number()`) mas não são
  // string decimal estrita.
  const coagido = coagirNumericosDeclarados('avancado_tipologias', dados);
  if ('falha' in coagido) return { http: 400, codigo: 'CAMPO_INVALIDO', mensagem: coagido.falha.mensagem };
  dados = coagido.dados;
  if (dados.quantidade !== undefined) {
    const comprometidas = comprometidasDeTipologia(tipologia?.quantidade, await saldoNoEstudo());
    const msg = erroQuantidadeTipologia(dados.quantidade, comprometidas);
    if (msg) return { http: 422, codigo: 'SALDO_EXCEDIDO', mensagem: msg };
  }
  return { dados };
}

rotasAvancado.patch('/estudos/:id/avancado/tipologias/:tid', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const tip = await tipologiaDoEstudo(req, res, estudo.id);
    if (!tip) return;

    const decisao = await montarPatchTipologia(req.body, tip, () => saldoCatalogoNoEstudo(req, tip));
    if ('codigo' in decisao) { erro(res, decisao.http, decisao.codigo, decisao.mensagem); return; }

    const atualizada = await req.dados!.atualizar('avancado_tipologias', tip.id, decisao.dados);
    res.json(atualizada);
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/tipologias/:tid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

async function removerTipologia(req: Request, res: Response): Promise<void> {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const tip = await tipologiaDoEstudo(req, res, estudo.id);
    if (!tip) return;
    // Integridade (Lote 6 · #19): excluir uma tipologia com alocações é bloqueado.
    const usos = await req.dados!.listar('avancado_alocacoes', { filtros: { tipologia_id: tip.id }, por_pagina: 1 });
    if (usos.total > 0) {
      erro(res, 422, 'TIPOLOGIA_EM_USO', 'Esta tipologia tem alocações de venda — remova as alocações antes de excluí-la');
      return;
    }
    await req.dados!.deletar('avancado_tipologias', tip.id);
    res.json({ ok: true });
  } catch (e: any) {
    console.error('Erro ao remover (PATCH …/remover ou DELETE) /avancado/tipologias/:tid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasAvancado.patch('/estudos/:id/avancado/tipologias/:tid/remover', removerTipologia);
rotasAvancado.delete('/estudos/:id/avancado/tipologias/:tid', removerTipologia);

// ── Fases (dona da Absorção e do Fluxo de Pagamento) ──

async function faseDoEstudo(req: Request, res: Response, estudoId: number): Promise<any | null> {
  const fid = idDeRota(req.params.fid);
  if (isNaN(fid)) { erro(res, 400, 'ID_INVALIDO', 'ID da fase inválido'); return null; }
  const fase = await req.dados!.buscar('avancado_fases', fid);
  if (!fase || Number(fase.estudo_id) !== estudoId) {
    erro(res, 404, 'FASE_NAO_ENCONTRADA', 'Fase não encontrada neste estudo');
    return null;
  }
  return fase;
}

/** Alocações de uma fase (cru), ordenadas. */
async function alocacoesDaFase(req: Request, faseId: number): Promise<any[]> {
  const r = await req.dados!.listar('avancado_alocacoes', {
    filtros: { fase_id: faseId }, ordenar: 'ordem', ordem: 'asc', por_pagina: 500,
  });
  return r.dados;
}

const TIPOS_FASE = ['cronograma', 'receita'];

rotasAvancado.get('/estudos/:id/avancado/fases', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    // `tipo` separa as fases do Cronograma das fases de Receitas (#168) —
    // sem filtro, devolve as duas (uso legado/relatórios que precisem de tudo).
    const tipo = typeof req.query.tipo === 'string' ? req.query.tipo : undefined;
    if (tipo !== undefined && !TIPOS_FASE.includes(tipo)) {
      erro(res, 400, 'TIPO_INVALIDO', `tipo deve ser um de: ${TIPOS_FASE.join(', ')}`);
      return;
    }
    const filtrosFases: Record<string, any> = { estudo_id: estudo.id };
    if (tipo) filtrosFases.tipo = tipo;
    const [fases, alocacoes] = await Promise.all([
      // Todos os grupos, como `GET .../receitas`: o motor e o saldo da permuta
      // contam todos, e a tela que os edita não pode esconder os que passarem
      // de uma página.
      req.dados!.varrerTudo('avancado_fases', { filtros: filtrosFases }).then(porOrdem),
      // Varre em `id asc` (default) e ordena em memória: `ordenar` numa varredura
      // paginada com a app no ar pode repetir ou pular linha (doc do SDK).
      req.dados!.varrerTudo('avancado_alocacoes', { filtros: { estudo_id: estudo.id } }).then(porOrdem),
    ]);
    const porFase = new Map<number, any[]>();
    for (const a of alocacoes) {
      const chave = Number(a.fase_id);
      if (!porFase.has(chave)) porFase.set(chave, []);
      porFase.get(chave)!.push(a);
    }
    res.json({
      dados: fases.map((f: any) => ({ ...f, alocacoes: porFase.get(Number(f.id)) ?? [] })),
      total: fases.length,
    });
  } catch (e: any) {
    console.error('Erro em GET /avancado/fases:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// #341: nome padrão da próxima fase — "1º Grupo"/"2º Grupo"… para Receitas
// (`tipo='receita'`, #222 renomeou o termo na tela), "Fase N" para Cronograma
// (onde "Fase" continua correto — representa tempo, não agrupamento
// comercial). Usa o MAIOR sufixo numérico já usado no nome padrão, não a
// contagem de linhas — `existentes.total + 1` repetia nome depois de apagar
// um grupo (ex.: 3 grupos, apaga o "3º Grupo", cria outro → "3º Grupo" de
// novo, colidindo se o nome ainda não tivesse sido trocado). Nomes
// renomeados pelo usuário (fora do padrão) não contam para o maior sufixo.
export function proximoNumeroFase(nomesExistentes: string[], tipo: string): number {
  const padrao = tipo === 'receita' ? /^(\d+)º Grupo$/ : /^Fase (\d+)$/;
  let maior = 0;
  for (const nome of nomesExistentes) {
    const m = padrao.exec(String(nome || '').trim());
    if (m) maior = Math.max(maior, Number(m[1]));
  }
  return maior + 1;
}

rotasAvancado.post('/estudos/:id/avancado/fases', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    // `tipo` (#168): Cronograma cria marcadores do gantt (`cronograma`);
    // Receitas cria fases estruturadas com Absorção/Fluxo de Pagamento
    // (`receita`, padrão do schema — mantém o comportamento pré-#168 para
    // chamadas legadas sem o campo). Numeração/ordem contam só dentro do
    // próprio tipo, para as duas listas não brigarem por "Fase N".
    const tipo = req.body.tipo !== undefined ? String(req.body.tipo) : 'receita';
    if (!TIPOS_FASE.includes(tipo)) {
      erro(res, 400, 'TIPO_INVALIDO', `tipo deve ser um de: ${TIPOS_FASE.join(', ')}`);
      return;
    }
    const existentes = await req.dados!.varrerTudo('avancado_fases', { filtros: { estudo_id: estudo.id, tipo } });
    const n = proximoNumeroFase(existentes.map((f: any) => f.nome), tipo);
    const nomePadrao = tipo === 'receita' ? `${n}º Grupo` : `Fase ${n}`;
    const dados: Record<string, any> = {
      estudo_id: estudo.id,
      tipo,
      nome: String(req.body.nome || nomePadrao).trim() || nomePadrao,
      ordem: proximaOrdem(existentes),
    };
    if (req.body.inicio_mes !== undefined) dados.inicio_mes = Math.max(0, Number(req.body.inicio_mes) || 0);
    if (req.body.duracao_meses !== undefined) dados.duracao_meses = Math.max(1, Number(req.body.duracao_meses) || 1);
    // Absorção/Fluxo de Pagamento só fazem sentido para fases de receita — o
    // Cronograma nunca lê/edita esses campos.
    if (tipo === 'receita') {
      dados.absorcao = absorcaoPadrao(estudo.tem_pre_lancamento !== false);
      // #585: sem semear juros na linha — a taxa é do estudo e o motor a lê de
      // lá. Ver a nota em `fluxoPagamentoPadrao`.
      dados.fluxo_pagamento = fluxoPagamentoDeNascimento(
        (await lerCronograma(req, estudo)).linhas, Number(estudo.juros_tabela_aa_padrao) || 0,
      );
    }
    const criada = await req.dados!.criar('avancado_fases', dados);
    res.status(201).json({ ...criada, alocacoes: [] });
  } catch (e: any) {
    console.error('Erro em POST /avancado/fases:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.patch('/estudos/:id/avancado/fases/:fid', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const fase = await faseDoEstudo(req, res, estudo.id);
    if (!fase) return;

    const dados: Record<string, any> = {};
    if (req.body.nome !== undefined) dados.nome = String(req.body.nome).trim();
    if (req.body.ordem !== undefined) dados.ordem = Number(req.body.ordem) || 0;
    if (req.body.inicio_mes !== undefined) dados.inicio_mes = Math.max(0, Number(req.body.inicio_mes) || 0);
    if (req.body.duracao_meses !== undefined) dados.duracao_meses = Math.max(1, Number(req.body.duracao_meses) || 1);
    if (req.body.absorcao !== undefined) {
      const invalido = validarAbsorcao(req.body.absorcao);
      if (invalido) { erro(res, 400, 'ABSORCAO_INVALIDA', invalido); return; }
      dados.absorcao = absorcaoComPosChavesDerivado(req.body.absorcao);
    }
    let linhasDoCronograma: LinhaCronograma[] = [];
    if (req.body.fluxo_pagamento !== undefined) {
      const invalido = validarFluxoPagamento(req.body.fluxo_pagamento);
      if (invalido) { erro(res, 400, 'FLUXO_PAGAMENTO_INVALIDO', invalido); return; }
      linhasDoCronograma = (await lerCronograma(req, estudo)).linhas;
      const canonico = fluxoPagamentoCanonico(
        req.body.fluxo_pagamento, linhasDoCronograma, Number(estudo.juros_tabela_aa_padrao) || 0,
      );
      // O plano CONVERTIDO passa pela mesma validação que o canônico enviado passaria: entrada + parcelas acima de 100%
      // zeram o repasse e geram componentes que somam mais que 100 — o que a rota recusaria se viesse como `componentes`.
      const invalidoConvertido = canonico !== req.body.fluxo_pagamento ? validarFluxoPagamento(canonico) : null;
      if (invalidoConvertido) { erro(res, 400, 'FLUXO_PAGAMENTO_INVALIDO', invalidoConvertido); return; }
      dados.fluxo_pagamento = canonico;
    }
    if (Object.keys(dados).length === 0) { erro(res, 400, 'NENHUM_CAMPO', 'Nenhum campo para atualizar'); return; }
    const atualizada = await req.dados!.atualizar('avancado_fases', fase.id, dados);
    res.json(respostaFaseComAviso(atualizada, dados.fluxo_pagamento, linhasDoCronograma));
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/fases/:fid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

async function removerFase(req: Request, res: Response): Promise<void> {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const fase = await faseDoEstudo(req, res, estudo.id);
    if (!fase) return;
    // As alocações caem por cascata: a permuta física não pode ficar acima do
    // que sobra alocado em cada tipologia do grupo.
    const doGrupo = await req.dados!.varrerTudo('avancado_alocacoes', { filtros: { fase_id: fase.id } });
    if (!(await permutaCabeAposReducao(req, res, estudo.id, doGrupo.map((a: any) => Number(a.tipologia_id)),
      (a: any) => (Number(a.fase_id) === Number(fase.id) ? 0 : Number(a.unidades) || 0)))) return;
    // #940 (decisão do dono: soltar): as linhas de custo presas a esta fase
    // passam a `customizado` com o início e a duração que já tinham — o fluxo
    // não muda de número na remoção. O schema declara `ao_deletar: "anular"`
    // na âncora, mas isso só anula o id: o `cronograma_evento` e o resto ficam
    // por conta da rota, e soltar aqui não depende de como a plataforma aplica a
    // ação referencial (se ela anular também, o estado final é o mesmo). Soltas
    // ANTES de apagar a fase: se algo falhar no meio, a fase continua lá e a
    // linha solta é editável, em vez de presa a uma fase inexistente.
    // `atualizarVarios` com o filtro da âncora: filtrar e gravar é um comando só,
    // então uma linha que outro editor reancorou no meio do caminho já não casa
    // e não é tocada (achado do App do Codex na revisão).
    const presas = { estudo_id: estudo.id, fase_ancora_id: fase.id };
    const soltar = { fase_ancora_id: null, cronograma_evento: 'customizado' };
    const linhasSoltas = await req.dados!.atualizarVarios('avancado_linhas_custo', { filtros: presas }, soltar);
    // A operação de funding aceita a mesma âncora. Se a âncora ficasse apontando
    // para a fase apagada, todo PATCH dela responderia 400: `resolverInicio`
    // (funding.ts) lê `dados.fase_ancora_id ?? atual.fase_ancora_id`, então até
    // mandar `null` cairia nela. Solta igual, com o `inicio_mes` que já tinha.
    const operacoesSoltas = await req.dados!.atualizarVarios('avancado_funding_operacoes', { filtros: presas }, soltar);
    await req.dados!.deletar('avancado_fases', fase.id); // alocações caem por cascata
    res.json({
      ok: true,
      linhas_soltas: linhasSoltas,
      operacoes_soltas: operacoesSoltas,
    });
  } catch (e: any) {
    console.error('Erro ao remover (PATCH …/remover ou DELETE) /avancado/fases/:fid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasAvancado.patch('/estudos/:id/avancado/fases/:fid/remover', removerFase);
rotasAvancado.delete('/estudos/:id/avancado/fases/:fid', removerFase);

// ── Alocações de venda (tipologia → fase) ──

/**
 * A `ordem` de uma linha NOVA: a maior `ordem` entre as existentes, mais um (0
 * sem nenhuma). Antes era `existentes.length`, que REPETE uma ordem já usada
 * depois de uma remoção (removidas as de ordem 0 e 1, a nova recebia 1 e ia
 * para ANTES da de ordem 2). A aba Receitas põe a nova no fim; com a ordem
 * repetida, a reserva da permuta física da tela e a do motor (que lê na ordem
 * do servidor) caíam em alocações diferentes.
 */
export function proximaOrdem(existentes: { ordem?: unknown }[]): number {
  let maior = -1;
  for (const l of existentes) {
    const o = Number(l?.ordem);
    if (Number.isFinite(o) && o > maior) maior = o;
  }
  return maior + 1;
}

/** Ordena linhas por `ordem` crescente (desempate pelo `id asc` da varredura). */
function porOrdem<T extends { ordem?: unknown }>(linhas: T[]): T[] {
  return [...linhas].sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
}

/**
 * Saldo de unidades de uma tipologia no ESTUDO INTEIRO (#52 · trava agregada por
 * todas as fases): quantidade do catálogo − Σ unidades já alocadas em qualquer
 * fase (ignorando, opcionalmente, uma alocação em edição). Como cada tipologia
 * pertence a um único estudo, filtrar por `tipologia_id` já cobre todo o
 * estudo. Pode ser **negativo** em estudo com o estado que a #433 fechou.
 *
 * A permuta física NÃO entra aqui: as unidades permutadas são PARTE das
 * alocadas — o motor as reserva de dentro das alocações de Receitas
 * (`reservarPermutasFisicas`, `frontend/fluxo-caixa-motor.ts`). Subtraí-las de
 * novo deixava alocar só `catálogo − permutadas`, e o motor tirava as
 * permutadas uma segunda vez dessas alocações: VGV vendável perdido sem aviso.
 * Quem limita a permuta é `saldoPermutaDisponivel` (permutadas ≤ alocadas), na
 * escrita da permuta e — por `permutaCabeAposReducao` — nas portas que reduzem
 * o alocado.
 */
async function saldoTipologiaNoEstudo(
  req: Request, tipologia: any, ignorarAlocId?: number,
): Promise<number> {
  const alocacoes = await req.dados!.varrerTudo('avancado_alocacoes', { filtros: { tipologia_id: tipologia.id } });
  return saldoTipologia(tipologia.quantidade, alocacoes, ignorarAlocId);
}

/**
 * Saldo que o PATCH da tipologia protege: catálogo − max(alocado, permutado).
 * Num estudo válido a permuta cabe no alocado e isto é o mesmo que
 * `saldoTipologiaNoEstudo`. Num estudo gravado na regra antiga com permuta
 * ACIMA do alocado (ex.: 0 alocadas, 20 permutadas), reduzir o catálogo abaixo
 * das 20 apagaria unidades já prometidas fisicamente — então a permuta que o
 * motor reserva também é piso. Alocar continua lendo `saldoTipologiaNoEstudo`:
 * alocar o restante é justamente o caminho de saída desse estado.
 */
async function saldoCatalogoNoEstudo(req: Request, tipologia: any): Promise<number> {
  const [alocacoes, custos] = await Promise.all([
    req.dados!.varrerTudo('avancado_alocacoes', { filtros: { tipologia_id: tipologia.id } }),
    req.dados!.varrerTudo('avancado_linhas_custo', { filtros: { estudo_id: Number(tipologia.estudo_id) } }),
  ]);
  const alocado = (Number(tipologia.quantidade) || 0) - saldoTipologia(tipologia.quantidade, alocacoes);
  const permutado = -saldoPermutaDisponivel([], custos, tipologia.id);
  return (Number(tipologia.quantidade) || 0) - Math.max(alocado, permutado);
}

/** Decisão pura do saldo de `saldoTipologiaNoEstudo`: catálogo − alocado. */
export function saldoTipologia(quantidadeCatalogo: unknown, alocacoes: any[], ignorarAlocId?: number): number {
  const vendido = (alocacoes ?? [])
    .filter((a: any) => Number(a.id) !== Number(ignorarAlocId))
    .reduce((s: number, a: any) => s + (Number(a.unidades) || 0), 0);
  return (Number(quantidadeCatalogo) || 0) - vendido;
}

/**
 * Unidades de uma tipologia ainda disponíveis para PERMUTA FÍSICA: Σ alocado
 * em Receitas − Σ já permutado nas outras linhas `terreno / Preço / Permuta
 * física` (ignorando a linha em edição). A permuta sai de dentro das alocações
 * — a mesma leitura do motor —, então o teto é o alocado, não o catálogo.
 */
export function saldoPermutaDisponivel(alocacoes: any[], custos: any[], tipologiaId: unknown, ignorarCustoId?: unknown): number {
  const alocado = (alocacoes ?? [])
    .filter((a: any) => Number(a.tipologia_id) === Number(tipologiaId))
    .reduce((sum: number, a: any) => sum + (Number(a.unidades) || 0), 0);
  // Só a linha que o motor de fato reserva (`reservarPermutasFisicas`): inteira
  // e >= 1, com o ruído de 0,01 que ele tolera. Linha incompleta ou não inteira
  // (só existe em dado legado — o PATCH barra quantidade não inteira) não
  // reserva nada, então não pode travar alocação nem consumir saldo.
  const reservada = (custos ?? [])
    .filter((c: any) => Number(c.id) !== Number(ignorarCustoId)
      && c.grupo === 'terreno' && c.categoria === 'Preço' && c.subcategoria === 'Permuta física'
      && Number(c.permuta_tipologia_id) === Number(tipologiaId))
    .reduce((sum: number, c: any) => {
      const bruta = Number(c.permuta_quantidade) || 0;
      const inteira = Math.abs(bruta - Math.round(bruta)) <= 0.01 && Math.round(bruta) >= 1;
      return sum + (inteira ? Math.round(bruta) : 0);
    }, 0);
  return alocado - reservada;
}

/**
 * Só as alocações de grupos de RECEITA lastreiam permuta física: é deles que o
 * motor reserva (`GET .../receitas` monta as linhas só com `tipo = 'receita'`).
 * Alocação pendurada numa fase de cronograma — dado legado, ou cliente de API —
 * não pode deixar passar uma permuta que o motor não tem de onde tirar.
 */
async function alocacoesDeReceita(req: Request, estudoId: number, alocacoes: any[]): Promise<any[]> {
  const fases = await req.dados!.varrerTudo('avancado_fases', { filtros: { estudo_id: estudoId, tipo: 'receita' } });
  const ids = new Set(fases.map((f: any) => Number(f.id)));
  return (alocacoes ?? []).filter((a: any) => ids.has(Number(a.fase_id)));
}

/**
 * A outra metade de "permutadas ≤ alocadas": reduzir ou apagar alocação não
 * pode deixar a permuta física de uma tipologia acima do que sobra alocado.
 * Na regra antiga (permuta somada ao alocado contra o catálogo) baixar a
 * alocação nunca quebrava a permuta; agora quebra, então as portas que
 * REDUZEM o alocado — PATCH (unidades ou troca de tipologia), DELETE de
 * alocação e DELETE de grupo, que leva as alocações em cascata — conferem
 * aqui. `ajustar` devolve as unidades que a alocação terá depois da escrita
 * (0 para a que sai). Responde o 422 e devolve `false` quando a escrita deve
 * ser recusada.
 *
 * Só recusa quando a escrita PIORA a folga até ficar negativa: um estudo já
 * gravado com permuta acima do alocado não fica travado em operação que não
 * reduz nada daquela tipologia (apagar um grupo cuja alocação tem 0 unidades);
 * quem acusa esse estado é a reconciliação (`PERMUTA_FISICA_EXCEDE_ALOCADO`).
 */
async function permutaCabeAposReducao(
  req: Request, res: Response, estudoId: number, tipologiaIds: number[], ajustar: (a: any) => number,
): Promise<boolean> {
  const ids = [...new Set(tipologiaIds.map(Number).filter(Number.isFinite))];
  if (ids.length === 0) return true;
  const custos = await req.dados!.varrerTudo('avancado_linhas_custo', { filtros: { estudo_id: estudoId } });
  for (const tid of ids) {
    const alocacoes = await alocacoesDeReceita(req, estudoId,
      await req.dados!.varrerTudo('avancado_alocacoes', { filtros: { tipologia_id: tid } }));
    const ajustadas = alocacoes.map((a: any) => ({ ...a, unidades: ajustar(a) }));
    const folga = saldoPermutaDisponivel(ajustadas, custos, tid);
    if (folga < 0 && folga < saldoPermutaDisponivel(alocacoes, custos, tid)) {
      const restante = saldoPermutaDisponivel(ajustadas, [], tid);
      erro(res, 422, 'PERMUTA_EXCEDE_ALOCADO',
        `A permuta física desta tipologia usa ${restante - folga} unidade(s) e só ${restante} ficariam alocadas em Receitas — `
        + 'a permuta sai das unidades alocadas; reduza a permuta em Custos antes');
      return false;
    }
  }
  return true;
}

async function alocacaoDaFase(req: Request, res: Response, faseId: number): Promise<any | null> {
  const aid = idDeRota(req.params.aid);
  if (isNaN(aid)) { erro(res, 400, 'ID_INVALIDO', 'ID da alocação inválido'); return null; }
  const aloc = await req.dados!.buscar('avancado_alocacoes', aid);
  if (!aloc || Number(aloc.fase_id) !== faseId) {
    erro(res, 404, 'ALOCACAO_NAO_ENCONTRADA', 'Alocação não encontrada nesta fase');
    return null;
  }
  return aloc;
}

/**
 * Regras que uma alocação deve à sua tipologia — as MESMAS no POST e no PATCH
 * que troca a tipologia: o id é numérico (400) e a tipologia pertence ao
 * estudo (404). Devolve a tipologia, ou `null` com a resposta já enviada.
 */
async function tipologiaParaAlocacao(req: Request, res: Response, estudoId: number, bruto: unknown): Promise<any | null> {
  const tipologiaId = parseInt(bruto as any);
  if (isNaN(tipologiaId)) { erro(res, 400, 'TIPOLOGIA_OBRIGATORIA', 'Informe a tipologia da alocação'); return null; }
  const tip = await req.dados!.buscar('avancado_tipologias', tipologiaId);
  if (!tip || Number(tip.estudo_id) !== estudoId) {
    erro(res, 404, 'TIPOLOGIA_NAO_ENCONTRADA', 'Tipologia não encontrada neste estudo'); return null;
  }
  return tip;
}

/**
 * Estoque da tipologia para `unidades`: saldo no estudo inteiro, sem a própria
 * alocação em edição. `exigirSaldo` é a regra de ENTRAR numa tipologia — POST e
 * PATCH que troca a tipologia —: sem saldo nenhum, recusa até 0 unidades. O
 * PATCH que só muda as unidades na mesma tipologia não a aplica, como antes.
 * Responde o 422 e devolve `false` quando a escrita deve ser recusada.
 */
async function unidadesCabemNaTipologia(
  req: Request, res: Response, tip: any, unidades: number, opts: { ignorarAlocId?: number; exigirSaldo: boolean },
): Promise<boolean> {
  const saldo = tip ? await saldoTipologiaNoEstudo(req, tip, opts.ignorarAlocId) : 0;
  if (opts.exigirSaldo && saldo <= 0) {
    erro(res, 422, 'SALDO_ESGOTADO', `A tipologia "${tip?.nome || 'sem nome'}" não tem unidades disponíveis (todas as fases)`); return false;
  }
  if (unidades > saldo) {
    erro(res, 422, 'SALDO_EXCEDIDO', `Só há ${saldo} unidade(s) disponível(is) desta tipologia (somando todas as fases)`); return false;
  }
  return true;
}

/** Unidades do corpo: inteiro ≥ 0 (a mesma coerção no POST e no PATCH). */
function unidadesDoCorpo(v: unknown): number {
  return Math.max(0, Math.round(Number(v) || 0));
}

/** Preço/m² informado no corpo, ou o da tipologia quando o corpo não o traz. */
function precoM2DaAlocacao(corpo: unknown, tip: any): number {
  return corpo !== undefined ? Number(corpo) || 0 : (Number(tip.preco_m2) || 0);
}

rotasAvancado.post('/estudos/:id/avancado/fases/:fid/alocacoes', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const fase = await faseDoEstudo(req, res, estudo.id);
    if (!fase) return;

    const tip = await tipologiaParaAlocacao(req, res, estudo.id, req.body.tipologia_id);
    if (!tip) return;
    const unidades = unidadesDoCorpo(req.body.unidades);
    if (!(await unidadesCabemNaTipologia(req, res, tip, unidades, { exigirSaldo: true }))) return;
    const existentes = await alocacoesDaFase(req, fase.id);
    const criada = await req.dados!.criar('avancado_alocacoes', {
      estudo_id: estudo.id,
      fase_id: fase.id,
      tipologia_id: tip.id,
      unidades,
      preco_m2: precoM2DaAlocacao(req.body.preco_m2, tip),
      ordem: proximaOrdem(existentes),
    });
    res.status(201).json(criada);
  } catch (e: any) {
    console.error('Erro em POST /avancado/alocacoes:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.patch('/estudos/:id/avancado/fases/:fid/alocacoes/:aid', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const fase = await faseDoEstudo(req, res, estudo.id);
    if (!fase) return;
    const aloc = await alocacaoDaFase(req, res, Number(fase.id));
    if (!aloc) return;

    const dados: Record<string, any> = {};
    // Trocar a tipologia é ENTRAR noutra tipologia, e as regras do POST valem
    // inteiras: pertença ao estudo, estoque do destino para as unidades que a
    // alocação terá (as do corpo, ou as que ela já tem) e o preço/m² do
    // destino, salvo preço informado. Antes o saldo só era conferido quando o
    // corpo trazia `unidades`, e trocar só a `tipologia_id` levava as unidades
    // e o preço/m² da origem para o destino sem conferir nada.
    let tipNova: any = null;
    if (req.body.tipologia_id !== undefined) {
      const t = await tipologiaParaAlocacao(req, res, estudo.id, req.body.tipologia_id);
      if (!t) return;
      dados.tipologia_id = Number(t.id);
      if (Number(t.id) !== Number(aloc.tipologia_id)) tipNova = t;
    }
    if (req.body.preco_m2 !== undefined || tipNova) dados.preco_m2 = precoM2DaAlocacao(req.body.preco_m2, tipNova ?? {});
    if (req.body.ordem !== undefined) dados.ordem = Number(req.body.ordem) || 0;
    if (req.body.unidades !== undefined) dados.unidades = unidadesDoCorpo(req.body.unidades);
    if (tipNova) {
      const unidades = dados.unidades ?? (Number(aloc.unidades) || 0);
      if (!(await unidadesCabemNaTipologia(req, res, tipNova, unidades, { ignorarAlocId: Number(aloc.id), exigirSaldo: true }))) return;
    } else if (dados.unidades !== undefined) {
      const tip = await req.dados!.buscar('avancado_tipologias', Number(aloc.tipologia_id));
      if (!(await unidadesCabemNaTipologia(req, res, tip, dados.unidades, { ignorarAlocId: Number(aloc.id), exigirSaldo: false }))) return;
    }
    if (Object.keys(dados).length === 0) { erro(res, 400, 'NENHUM_CAMPO', 'Nenhum campo para atualizar'); return; }
    // Reduzir as unidades, ou levar a alocação para outra tipologia, tira
    // unidades da tipologia de ORIGEM: a permuta dela não pode passar do resto.
    const tipOrigem = Number(aloc.tipologia_id);
    const tipDestino = Number(dados.tipologia_id ?? aloc.tipologia_id);
    const unidadesDepois = dados.unidades ?? (Number(aloc.unidades) || 0);
    if (tipDestino !== tipOrigem || unidadesDepois < (Number(aloc.unidades) || 0)) {
      if (!(await permutaCabeAposReducao(req, res, estudo.id, [tipOrigem],
        (a: any) => (Number(a.id) === Number(aloc.id) ? (tipDestino === tipOrigem ? unidadesDepois : 0) : Number(a.unidades) || 0)))) return;
    }
    const atualizada = await req.dados!.atualizar('avancado_alocacoes', aloc.id, dados);
    res.json(atualizada);
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/alocacoes/:aid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

async function removerAlocacao(req: Request, res: Response): Promise<void> {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const fase = await faseDoEstudo(req, res, estudo.id);
    if (!fase) return;
    const aloc = await alocacaoDaFase(req, res, Number(fase.id));
    if (!aloc) return;
    if (!(await permutaCabeAposReducao(req, res, estudo.id, [Number(aloc.tipologia_id)],
      (a: any) => (Number(a.id) === Number(aloc.id) ? 0 : Number(a.unidades) || 0)))) return;
    await req.dados!.deletar('avancado_alocacoes', aloc.id);
    res.json({ ok: true });
  } catch (e: any) {
    console.error('Erro ao remover (PATCH …/remover ou DELETE) /avancado/alocacoes/:aid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasAvancado.patch('/estudos/:id/avancado/fases/:fid/alocacoes/:aid/remover', removerAlocacao);
rotasAvancado.delete('/estudos/:id/avancado/fases/:fid/alocacoes/:aid', removerAlocacao);

// ── GET /receitas: fases no formato do motor do fluxo (compat) ──
//
// Cada fase vira uma "linha de receita"; suas alocações, joinadas ao catálogo,
// viram as "tipologias" que o motor usa para VGV (unidades × área × preço/m²).

/** Constrói as linhas de receita (formato do motor) a partir de fases+alocações+catálogo. */
export function montarLinhasReceita(fases: any[], alocacoes: any[], tipologias: any[]): any[] {
  const catalogo = new Map<number, any>(tipologias.map((t) => [Number(t.id), t]));
  const porFase = new Map<number, any[]>();
  for (const a of alocacoes) {
    const chave = Number(a.fase_id);
    if (!porFase.has(chave)) porFase.set(chave, []);
    porFase.get(chave)!.push(a);
  }
  return fases.map((f) => ({
    id: f.id,
    // #341: fallback de exibição — GET /receitas só lê fases tipo='receita'
    // (#222 renomeou o termo na tela); "Fase" continua correto só no
    // Cronograma, que não passa por aqui.
    nome: f.nome || 'Grupo',
    fase_label: f.nome || '',
    ordem: f.ordem,
    absorcao: f.absorcao,
    fluxo_pagamento: f.fluxo_pagamento,
    tipologias: (porFase.get(Number(f.id)) ?? []).map((a) => {
      const t = catalogo.get(Number(a.tipologia_id));
      return {
        id: a.id,
        tipologia_id: a.tipologia_id,
        nome: t?.nome || 'Tipologia',
        area_privativa_m2: t?.area_privativa_m2 ?? 0,
        quantidade: a.unidades,
        preco_m2: a.preco_m2,
      };
    }),
  }));
}

rotasAvancado.get('/estudos/:id/avancado/receitas', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    // Só fases de receita (#168) — as fases do Cronograma são marcadores do
    // gantt, sem alocação, e não devem virar "linhas de receita" vazias no motor.
    const [fases, alocacoes, tipologias] = await Promise.all([
      // Todos os grupos, não uma página: `alocacoesDeReceita` (saldo da permuta)
      // conta todos, e o motor tem que receber o mesmo recorte — senão uma
      // permuta lastreada por grupo além da página seria aceita no backend e
      // nunca reservada no motor.
      req.dados!.varrerTudo('avancado_fases', { filtros: { estudo_id: estudo.id, tipo: 'receita' } }).then(porOrdem),
      // Varre em `id asc` (default) e ordena em memória: `ordenar` numa varredura
      // paginada com a app no ar pode repetir ou pular linha (doc do SDK).
      req.dados!.varrerTudo('avancado_alocacoes', { filtros: { estudo_id: estudo.id } }).then(porOrdem),
      req.dados!.listar('avancado_tipologias', { filtros: { estudo_id: estudo.id }, por_pagina: 500 }),
    ]);
    const linhas = montarLinhasReceita(fases, alocacoes, tipologias.dados);
    res.json({ dados: linhas, total: fases.length });
  } catch (e: any) {
    console.error('Erro em GET /avancado/receitas:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// ─────────────────────────────────────────────────────────────────
// Linhas de custo
// ─────────────────────────────────────────────────────────────────

rotasAvancado.get('/estudos/:id/avancado/custos', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    const r = await req.dados!.listar('avancado_linhas_custo', {
      filtros: { estudo_id: estudo.id }, ordenar: 'ordem', ordem: 'asc', por_pagina: 500,
    });
    res.json(r);
  } catch (e: any) {
    console.error('Erro em GET /avancado/custos:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// #266: permuta_tipologia_id/permuta_quantidade — referência de tipologia +
// quantidade entregue na linha de Preço/Permuta física (modelo/UI). O valor
// declarado que valora a permuta continua em orcamento_valor/orcamento_unidade
// (ADR: nunca derivado — ver referencia/padrao-incorporacao.md §15.1).
// #459: `permuta_financeira_base` (enum bruta/liquida) deu lugar a dois
// booleanos independentes — `permuta_financeira_deduzir_imposto` e
// `permuta_financeira_deduzir_corretagem` — que escolhem, cada um por conta
// própria, se a base da permuta financeira em % VGV (§15.2) deduz o imposto
// e/ou a corretagem antes de aplicar o percentual. `(false,false)` é o
// comportamento histórico ("bruta"); `(true,true)` reproduz "liquida".
const CAMPOS_CUSTO = ['grupo', 'categoria', 'subcategoria', 'orcamento_valor', 'orcamento_valor_canonico', 'orcamento_unidade', 'curva_id', 'cronograma_evento', 'fase_ancora_id', 'inicio_mes', 'duracao_meses', 'ordem', 'distribuicao_modo', 'permuta_tipologia_id', 'permuta_quantidade', 'permuta_financeira_deduzir_imposto', 'permuta_financeira_deduzir_corretagem'];

// #257: as quatro subcategorias CANÔNICAS da linha `terreno`/`Preço`. Mesma
// lista que a UI oferece (`frontend/tela-fluxo-custos.ts:58`) — aqui ela vira
// contrato, porque `<select>` não é validação: qualquer cliente da API podia
// gravar subcategoria fora da lista.
export const SUBCATEGORIAS_PRECO_TERRENO = [
  'Valor à vista', 'Parcelado', 'Permuta física', 'Permuta financeira',
];

/**
 * #257: `subcategoria` só é enum na linha `terreno`/`Preço`. Em todo o resto
 * ela é TEXTO LIVRE — a categoria `Outro` (presente nos 5 grupos) usa esse
 * campo para o usuário descrever o custo (`tela-fluxo-custos.ts:625`). Validar
 * a coluna globalmente contra a lista canônica destruiria esse campo, então a
 * regra é obrigatoriamente CONTEXTUAL.
 *
 * Vazio/nulo sempre passa: é como se limpa a subcategoria.
 *
 * O `Outro` LEGADO de `Preço` (a lista antiga era `Valor à vista`/`Permuta`/
 * `Parcelado`/`Outro`) não é convertido — a migração `015` o preservou de
 * propósito, por não existir regra de remapeamento. Ele continua no banco e
 * segue legível; o que esta função barra é **escrita nova** com ele, que é
 * exatamente o critério de aceite da issue. Como a tela só envia os campos
 * ALTERADOS no PATCH, editar outro campo de uma linha legada não passa por
 * aqui — nada quebra.
 */
export function subcategoriaPrecoValida(
  grupo: any, categoria: any, subcategoria: any,
): boolean {
  if (String(grupo) !== 'terreno' || String(categoria) !== 'Preço') return true;
  if (subcategoria === null || subcategoria === undefined || String(subcategoria).trim() === '') return true;
  return SUBCATEGORIAS_PRECO_TERRENO.includes(String(subcategoria));
}

/**
 * `atual` é a linha já gravada, e só o PATCH a tem. Ela existe porque o PATCH
 * manda apenas os campos alterados: num `{ subcategoria: 'X' }` isolado, o
 * grupo e a categoria que definem o contexto vêm da linha, não do payload.
 */
function validarCamposCusto(
  res: Response, dados: Record<string, any>, atual?: Record<string, any> | null,
): boolean {
  if (dados.grupo !== undefined && !GRUPOS_CUSTO.includes(dados.grupo)) {
    erro(res, 400, 'GRUPO_INVALIDO', `grupo deve ser um de: ${GRUPOS_CUSTO.join(', ')}`);
    return false;
  }
  if (dados.orcamento_unidade !== undefined && !UNIDADES_ORCAMENTO.includes(dados.orcamento_unidade)) {
    erro(res, 400, 'UNIDADE_INVALIDA', `orcamento_unidade deve ser um de: ${UNIDADES_ORCAMENTO.join(', ')}`);
    return false;
  }
  if (dados.cronograma_evento !== undefined && !EVENTOS_ANCORA.includes(dados.cronograma_evento)) {
    erro(res, 400, 'EVENTO_INVALIDO', `cronograma_evento deve ser um de: ${EVENTOS_ANCORA.join(', ')}`);
    return false;
  }
  if (dados.distribuicao_modo !== undefined && !MODOS_DISTRIBUICAO.includes(dados.distribuicao_modo)) {
    erro(res, 400, 'MODO_DISTRIBUICAO_INVALIDO', `distribuicao_modo deve ser um de: ${MODOS_DISTRIBUICAO.join(', ')}`);
    return false;
  }
  if (dados.permuta_quantidade !== undefined && dados.permuta_quantidade !== null
    && (!Number.isInteger(Number(dados.permuta_quantidade)) || Number(dados.permuta_quantidade) < 0)) {
    erro(res, 400, 'PERMUTA_QUANTIDADE_INVALIDA', 'permuta_quantidade deve ser um inteiro ≥ 0');
    return false;
  }
  if (dados.permuta_financeira_deduzir_imposto !== undefined && typeof dados.permuta_financeira_deduzir_imposto !== 'boolean') {
    erro(res, 400, 'PERMUTA_FINANCEIRA_DEDUZIR_IMPOSTO_INVALIDO', 'permuta_financeira_deduzir_imposto deve ser booleano');
    return false;
  }
  if (dados.permuta_financeira_deduzir_corretagem !== undefined && typeof dados.permuta_financeira_deduzir_corretagem !== 'boolean') {
    erro(res, 400, 'PERMUTA_FINANCEIRA_DEDUZIR_CORRETAGEM_INVALIDO', 'permuta_financeira_deduzir_corretagem deve ser booleano');
    return false;
  }
  // #257: grupo/categoria efetivos = o que o payload manda, senão o que a linha
  // já tem — sem isso um PATCH de `subcategoria` sozinho não teria contexto.
  if (dados.subcategoria !== undefined) {
    const grupo = dados.grupo !== undefined ? dados.grupo : atual?.grupo;
    const categoria = dados.categoria !== undefined ? dados.categoria : atual?.categoria;
    if (!subcategoriaPrecoValida(grupo, categoria, dados.subcategoria)) {
      erro(res, 400, 'SUBCATEGORIA_INVALIDA',
        `subcategoria de Preço (terreno) deve ser uma de: ${SUBCATEGORIAS_PRECO_TERRENO.join(', ')}`);
      return false;
    }
  }
  return true;
}

/**
 * #266/#753: `permuta_tipologia_id` precisa referenciar uma tipologia do MESMO
 * estudo, e a quantidade não pode estourar as unidades ALOCADAS da tipologia
 * (`saldoPermutaDisponivel`: a permuta sai de dentro das alocações).
 *
 * Linha INCOMPLETA (sem tipologia, ou com quantidade < 1) é ACEITA. A tela
 * salva cada campo num PATCH próprio (`tela-fluxo-custos.ts`: subcategoria,
 * depois tipologia, depois quantidade), então entre trocar a subcategoria e
 * escolher os dois campos a linha passa obrigatoriamente por esse estado.
 * Exigir os dois aqui (`PERMUTA_TIPOLOGIA_OBRIGATORIA`/`_QUANTIDADE_OBRIGATORIA`)
 * tornava o estado "Permuta física" INALCANÇÁVEL pela tela: o PATCH da
 * subcategoria tomava 400, o modelo ficava na subcategoria anterior e a linha
 * seguia renderizando o ramo genérico de Preço (#753). A obrigatoriedade é
 * alerta de Reconciliação (`PERMUTA_FISICA_INCOMPLETA`, fluxo-invariantes.ts),
 * não 400 — o motor pula a linha incompleta por guarda explícita
 * (`reservarPermutasFisicas`: tipologia nula ou quantidade 0), então ela não
 * reserva unidade nenhuma enquanto não estiver completa.
 */
async function validarPermutaFisica(
  req: Request, res: Response, estudoId: number, dados: Record<string, any>, atual?: Record<string, any> | null,
): Promise<boolean> {
  const grupo = dados.grupo !== undefined ? dados.grupo : atual?.grupo;
  const categoria = dados.categoria !== undefined ? dados.categoria : atual?.categoria;
  const subcategoria = dados.subcategoria !== undefined ? dados.subcategoria : atual?.subcategoria;
  if (grupo !== 'terreno' || categoria !== 'Preço' || subcategoria !== 'Permuta física') return true;
  const tipologiaId = dados.permuta_tipologia_id !== undefined ? dados.permuta_tipologia_id : atual?.permuta_tipologia_id;
  const quantidade = dados.permuta_quantidade !== undefined ? dados.permuta_quantidade : atual?.permuta_quantidade;
  // Incompleta: nada a conferir contra o estoque ainda.
  if (tipologiaId === null || tipologiaId === undefined || tipologiaId === '') return true;
  if (!Number.isInteger(Number(quantidade)) || Number(quantidade) < 1) return true;
  const tip = await req.dados!.buscar('avancado_tipologias', tipologiaId);
  if (!tip || Number(tip.estudo_id) !== estudoId) {
    // #753: antes era `return false` SEM resposta — a requisição pendurava
    // quando a tipologia GRAVADA (vinda de `atual`) já não existia ou era de
    // outro estudo. Mesma resposta que `validarPermutaTipologia` dá ao campo
    // enviado no corpo.
    erro(res, 400, 'PERMUTA_TIPOLOGIA_INVALIDA', 'permuta_tipologia_id deve ser uma tipologia deste estudo');
    return false;
  }
  // "Todas as linhas" é `varrerTudo`, nunca um `por_pagina` grande: com mais
  // de uma página de alocações ou de linhas de custo, `listar` subcontava o
  // já reservado, `disponivel` inflava e a guarda 422 falhava ABERTA.
  const alocacoes = await alocacoesDeReceita(req, estudoId,
    await req.dados!.varrerTudo('avancado_alocacoes', { filtros: { tipologia_id: tipologiaId } }));
  const custos = await req.dados!.varrerTudo('avancado_linhas_custo', { filtros: { estudo_id: estudoId } });
  const disponivel = saldoPermutaDisponivel(alocacoes, custos, tipologiaId, atual?.id);
  if (Number(quantidade) > disponivel) {
    erro(res, 422, 'PERMUTA_SALDO_EXCEDIDO', `Só há ${Math.max(0, disponivel)} unidade(s) alocada(s) em Receitas disponível(is) para permuta desta tipologia — a permuta física sai das unidades alocadas`);
    return false;
  }
  return true;
}

async function validarPermutaTipologia(
  req: Request, res: Response, estudoId: number, permutaTipologiaId: any,
): Promise<boolean> {
  if (permutaTipologiaId === undefined || permutaTipologiaId === null) return true;
  const tip = await req.dados!.buscar('avancado_tipologias', permutaTipologiaId);
  if (!tip || Number(tip.estudo_id) !== estudoId) {
    erro(res, 400, 'PERMUTA_TIPOLOGIA_INVALIDA', 'permuta_tipologia_id deve ser uma tipologia deste estudo');
    return false;
  }
  return true;
}

// #802: a semeadura das linhas obrigatórias (Preço/terreno, Construção/obra,
// Corretagem de vendas/diretos — catálogo `LINHAS_OBRIGATORIAS`, o MESMO que a
// tela usa) é idempotente. Duas execuções concorrentes da semeadura (duas
// abas, remontagem do componente) criavam duas linhas — e o motor SOMA as
// duas: duas Corretagens a 5% viram 10% do VGV. Sem índice único de propósito:
// ele quebraria as duplicatas legadas e a 2ª "Preço" com subcategoria (#444),
// que segue aceita porque a chave só vale para linha SEM subcategoria.
//
// A guarda só vale para o pedido que se DECLARA semeadura (`semeadura: true`
// no corpo, que só a semeadura da tela manda). Um POST comum — um cliente da
// API criando uma 2ª Construção com orçamento, unidade e calendário — cria
// como sempre: devolver a linha existente ali descartaria os campos enviados
// em silêncio, o que é pior que a duplicata (que o alerta acusa).
//
// A conferência e a criação correm em série por chave
// `(estudo_id, grupo, categoria)` — sem isso as duas requisições conferem
// antes de qualquer uma criar, e as duas criam. A fila é deste processo: com
// mais de uma réplica do backend a janela volta a existir entre réplicas, e a
// tela continua a primeira defesa (single-flight por estudo).
const filaSemeadura = new Map<string, Promise<unknown>>();

async function emSerie<T>(chave: string, fn: () => Promise<T>): Promise<T> {
  const anterior = filaSemeadura.get(chave) ?? Promise.resolve();
  const atual = anterior.then(fn, fn);
  const cauda = atual.then(() => undefined, () => undefined);
  filaSemeadura.set(chave, cauda);
  try {
    return await atual;
  } finally {
    if (filaSemeadura.get(chave) === cauda) filaSemeadura.delete(chave);
  }
}

/** Primeira linha do estudo que já ocupa a chave de semeadura de `dados`, ou `null`. */
async function semeaduraExistente(req: Request, estudoId: number, dados: Record<string, any>): Promise<any | null> {
  const linhas = await req.dados!.varrerTudo('avancado_linhas_custo', {
    filtros: { estudo_id: estudoId, grupo: dados.grupo, categoria: dados.categoria },
  });
  const ocupantes = linhas
    .filter((l: any) => eSemeaduraObrigatoria(l))
    .sort((a: any, b: any) => Number(a.id) - Number(b.id));
  return ocupantes[0] ?? null;
}

rotasAvancado.post('/estudos/:id/avancado/custos', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const lote = estudo.tipo_empreendimento === 'loteamento';
    let dados: Record<string, any> = {
      estudo_id: estudo.id,
      grupo: 'indireto',
      orcamento_unidade: lote ? 'rs_m2_terreno' : 'rs',
      cronograma_evento: 'customizado',
      inicio_mes: 0,
      duracao_meses: 1,
      ordem: 0,
    };
    for (const campo of CAMPOS_CUSTO) {
      if (req.body[campo] !== undefined) dados[campo] = req.body[campo];
    }
    const coagidos = coagirOuRecusar(res, 'avancado_linhas_custo', dados);
    if (!coagidos) return;
    dados = coagidos;
    if (!validarCamposCusto(res, dados)) return;
    if (!(await validarPermutaTipologia(req, res, estudo.id, dados.permuta_tipologia_id))) return;
    if (!(await validarPermutaFisica(req, res, estudo.id, dados))) return;
    if (dados.grupo === 'terreno' && dados.categoria === 'Preço' && dados.subcategoria === 'Permuta física') {
      dados.orcamento_valor = null;
      dados.orcamento_valor_canonico = null;
      dados.orcamento_unidade = 'rs';
    }

    // Ancoragem: fase do Cronograma (#167) tem prioridade sobre evento fixo —
    // as duas são mutuamente exclusivas (o frontend nunca manda as duas).
    // #249: início E duração são sempre DERIVADOS da âncora — símetrico nos
    // dois campos; um `duracao_meses` enviado junto é ignorado (a linha nasce
    // ancorada, não há "override inicial" a preservar).
    if (dados.fase_ancora_id !== undefined && dados.fase_ancora_id !== null) {
      const ancoraFase = await ancorarLinhaCustoEmFase(req, estudo.id, Number(dados.fase_ancora_id));
      if (!ancoraFase) {
        erro(res, 400, 'FASE_ANCORA_INVALIDA', 'fase_ancora_id deve ser uma fase do Cronograma deste estudo');
        return;
      }
      dados.cronograma_evento = 'customizado';
      dados.inicio_mes = ancoraFase.inicio_mes;
      dados.duracao_meses = ancoraFase.duracao_meses;
    } else {
      // Ancoragem: evento ≠ customizado herda início/duração do cronograma.
      const ancora = ancorarLinhaCusto(String(dados.cronograma_evento), (await lerCronograma(req, estudo)).linhas);
      if (ancora) {
        dados.inicio_mes = ancora.inicio_mes;
        dados.duracao_meses = ancora.duracao_meses;
      }
    }

    if (req.body?.semeadura === true && eSemeaduraObrigatoria(dados)) {
      const r = await emSerie(`${estudo.id}::${dados.grupo}::${dados.categoria}`, async () => {
        const existente = await semeaduraExistente(req, estudo.id, dados);
        if (existente) return { linha: existente, criada: false };
        return { linha: await req.dados!.criar('avancado_linhas_custo', dados), criada: true };
      });
      res.status(r.criada ? 201 : 200).json(r.linha);
      return;
    }

    const criada = await req.dados!.criar('avancado_linhas_custo', dados);
    res.status(201).json(criada);
  } catch (e: any) {
    console.error('Erro em POST /avancado/custos:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.patch('/estudos/:id/avancado/custos/:cid', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const cid = idDeRota(req.params.cid);
    if (isNaN(cid)) { erro(res, 400, 'ID_INVALIDO', 'ID da linha de custo inválido'); return; }
    const custo = await req.dados!.buscar('avancado_linhas_custo', cid);
    if (!custo || Number(custo.estudo_id) !== estudo.id) {
      erro(res, 404, 'CUSTO_NAO_ENCONTRADO', 'Linha de custo não encontrada neste estudo');
      return;
    }
    let dados: Record<string, any> = {};
    for (const campo of CAMPOS_CUSTO) {
      if (req.body[campo] !== undefined) dados[campo] = req.body[campo];
    }
    if (Object.keys(dados).length === 0) { erro(res, 400, 'NENHUM_CAMPO', 'Nenhum campo para atualizar'); return; }
    const coagidos = coagirOuRecusar(res, 'avancado_linhas_custo', dados);
    if (!coagidos) return;
    dados = coagidos;
    // `custo` entra como contexto (#257): num PATCH de `subcategoria` sozinho,
    // o grupo e a categoria que decidem a regra vêm da linha já gravada.
    if (!validarCamposCusto(res, dados, custo)) return;
    if (!(await validarPermutaTipologia(req, res, estudo.id, dados.permuta_tipologia_id))) return;
    if (!(await validarPermutaFisica(req, res, estudo.id, dados, custo))) return;
    const grupoEfetivo = dados.grupo !== undefined ? dados.grupo : custo.grupo;
    const categoriaEfetiva = dados.categoria !== undefined ? dados.categoria : custo.categoria;
    const subcategoriaEfetiva = dados.subcategoria !== undefined ? dados.subcategoria : custo.subcategoria;
    if (grupoEfetivo === 'terreno' && categoriaEfetiva === 'Preço' && subcategoriaEfetiva === 'Permuta física') {
      dados.orcamento_valor = null;
      dados.orcamento_valor_canonico = null;
      dados.orcamento_unidade = 'rs';
    }

    // Âncora final (nova, se veio no PATCH; senão a que já estava salva) —
    // fase do Cronograma (#167) e evento fixo são mutuamente exclusivas.
    // #249: início E duração são simétricos — os dois são DERIVADOS quando
    // ancorada (resolverTravamentoCusto). Antes só início travava com 422;
    // duração podia ser sobrescrita em silêncio enquanto a linha continuava
    // ancorada — a assimetria que esta issue corrige.
    const enviouInicio = dados.inicio_mes !== undefined;
    const enviouDuracao = dados.duracao_meses !== undefined;
    const faseAncoraFinal = dados.fase_ancora_id !== undefined ? dados.fase_ancora_id : custo.fase_ancora_id;
    if (faseAncoraFinal !== undefined && faseAncoraFinal !== null) {
      const trocandoAncora = dados.fase_ancora_id !== undefined;
      // #938: a âncora é lida também quando ela NÃO muda — antes só se lia na
      // troca, e sem ela `resolverTravamentoCusto` não travava nada: início e
      // duração enviados eram gravados em silêncio numa linha presa à fase.
      const ancoraFase: { inicio_mes: number; duracao_meses: number } | null =
        await ancorarLinhaCustoEmFase(req, estudo.id, Number(faseAncoraFinal));
      if (trocandoAncora) {
        if (!ancoraFase) {
          erro(res, 400, 'FASE_ANCORA_INVALIDA', 'fase_ancora_id deve ser uma fase do Cronograma deste estudo');
          return;
        }
        dados.cronograma_evento = 'customizado';
      }
      const r = resolverTravamentoCusto(trocandoAncora, ancoraFase, enviouInicio, enviouDuracao,
        'início e duração são calculados pela fase-âncora; envie fase_ancora_id = null para editar');
      if (r.erroCampoTravado) { erro(res, 422, 'CAMPO_TRAVADO', r.erroCampoTravado); return; }
      Object.assign(dados, r.campos);
    } else {
      // Ao trocar a âncora para um evento do cronograma, herda início/duração dele.
      const eventoFinal = String(dados.cronograma_evento ?? custo.cronograma_evento);
      const trocandoAncora = dados.cronograma_evento !== undefined && dados.cronograma_evento !== 'customizado';
      const ancoraEvento = eventoFinal !== 'customizado'
        ? ancorarLinhaCusto(eventoFinal, (await lerCronograma(req, estudo)).linhas)
        : null;
      const r = resolverTravamentoCusto(trocandoAncora, ancoraEvento, enviouInicio, enviouDuracao,
        'início e duração são calculados pelo evento-âncora; use cronograma_evento = customizado para editar');
      if (r.erroCampoTravado) { erro(res, 422, 'CAMPO_TRAVADO', r.erroCampoTravado); return; }
      Object.assign(dados, r.campos);
    }

    const atualizada = await req.dados!.atualizar('avancado_linhas_custo', cid, dados);
    res.json(atualizada);
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/custos/:cid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// ─────────────────────────────────────────────────────────────────
// Duplicação: copia todos os dados do Avançado para um novo estudo
// (chamada por POST /estudos/:id/duplicar quando o estudo é avançado)
// ─────────────────────────────────────────────────────────────────

// #609 — os campos de `avancado_funding_operacoes` que a rota de Funding grava
// E que a duplicação copia. Mora AQUI (e não em `./funding.ts`, dono das
// rotas) porque `duplicarDadosAvancado`, logo abaixo, precisa dela e
// `funding.ts` já importa deste arquivo: declarar lá e importar aqui fecharia
// um ciclo de módulos. Lista única — as duas pontas não podem divergir quando
// uma coluna nova entrar.
export const CAMPOS_OPERACAO = [
  'tipo', 'nome', 'ordem', 'valor',
  'cronograma_evento', 'fase_ancora_id', 'inicio_mes',
  'distribuir_aporte', 'aporte_meses', 'taxa_anual',
  'periodo_amortizacao_meses', 'periodo_carencia_meses',
  'modo_retorno', 'pct_retorno',
  // ── financiamento_producao (§4.3, planilha `Incorp Individual`) ──
  'exposicao_minima', 'percentual_financiavel', 'amortizar_com_caixa_disponivel', 'custo_linha_ids',
  // #478: tarifas/estruturação/encargos — só `divida` (motor ignora nas
  // outras duas). Whitelisted igual às demais: sem isso a tela grava no vazio.
  'taxa_estruturacao_pct', 'taxa_administracao_mensal', 'outros_encargos_iniciais',
  // #851: o percentual cedido da antecipação de recebíveis. Sem esta entrada a
  // tela gravaria no vazio e a cópia de estudo perderia o campo.
  'pct_carteira_cedida',
  // #587: `ativo` — genérico na coluna, mas `validarCamposOperacao`
  // (`./funding.ts`) só aceita em `financiamento_producao`. Sem esta entrada
  // a duplicação de estudo (`copia`, abaixo) apagaria o estado ligado/
  // desligado do Financiamento à produção do estudo novo, voltando ao
  // default `true` do banco mesmo quando o original estava desligado.
  'ativo',
];

/**
 * #609 — reaponta uma lista de ids gravada em JSON (`custo_linha_ids` de uma
 * operação de funding) para os ids das linhas CORRESPONDENTES no estudo novo.
 * Parte PURA da duplicação, separada para ter teste.
 *
 * Id sem correspondência é DESCARTADO, não copiado: manter o id antigo faria a
 * operação da cópia somar linhas de custo de OUTRO estudo — que é o defeito
 * que este remapeamento existe para evitar, na sua forma mais silenciosa (o
 * motor leria a base de financiamento de um projeto alheio sem erro nenhum).
 * (Órfão aqui é sempre linha APAGADA do original: `mapaCusto` cobre toda linha
 * que existe, porque toda linha existente é copiada.)
 *
 * ⚠️ EXCETO quando TODOS os ids são órfãos: devolver `[]` mudaria o
 * comportamento da cópia, porque o motor trata lista VAZIA como "sem seleção,
 * use a base padrão" (`frontend/funding-motor.ts:927`, o ternário de
 * `custo_linha_ids`) — a cópia passaria a financiar a base padrão inteira
 * enquanto o original, com a lista não-vazia de ids mortos, não casa com linha
 * nenhuma e não financia nada. Nesse caso a lista volta como veio (normalizada
 * a número): ids de linhas apagadas continuam não casando com nada na cópia —
 * o MESMO comportamento observável do original — e nenhum deles alcança linha
 * de outro estudo, porque apontam para linhas que não existem mais.
 * (Achado do App de revisão na rodada 1 do PR da #609.)
 *
 * Valor que não é lista volta como veio (`null`/`undefined`): a coluna é
 * opcional e o motor cai na base padrão — comportamento igual nos dois lados.
 */
export function remapearCustoLinhaIds(valor: unknown, mapa: Map<number, number>): unknown {
  if (!Array.isArray(valor)) return valor;
  const novos: number[] = [];
  for (const id of valor) {
    const novo = mapa.get(Number(id));
    if (novo !== undefined) novos.push(novo);
  }
  if (novos.length === 0 && valor.length > 0) return valor.map(Number);
  return novos;
}

const CAMPOS_CRONOGRAMA = ['evento', 'inicio_mes', 'duracao_meses', 'travado_inicio', 'travado_duracao'];
const CAMPOS_FASE_COPIA = ['tipo', 'nome', 'ordem', 'inicio_mes', 'duracao_meses', 'absorcao', 'fluxo_pagamento'];
const CAMPOS_ALOCACAO_COPIA = ['unidades', 'preco_m2', 'ordem'];

// As linhas copiadas vêm do Postgres, então toda coluna `decimal` chega como
// STRING (`"4.00"`) e o shell a recusa por `typeof` — "Campo X deve ser um
// número". Por isso todo `req.dados!.criar(...)` desta função passa o payload
// por `coagirNumericosOuLancar` (`./coercao-numerica.ts`) na fronteira de
// escrita, sem mudar o contrato de `extrairCampos` nem dos remapeamentos de FK
// abaixo (`fase_ancora_id`, `permuta_tipologia_id`, `custo_linha_ids`).
//
// ⚠️ **A redação anterior deste comentário dizia que o shell "recusa `null` em
// coluna decimal/inteiro, mesmo sendo nullable", e isso é FALSO** — medido no
// shell 0.55.22, `null` em coluna opcional é aceito e pulado antes da checagem
// de tipo. `omitirValoresNulos` continua aqui pelo motivo revisado em
// `./duplicar-utils.ts`, não por causa daquele erro.
export async function duplicarDadosAvancado(dados: ExecutorDados, origId: number, novoId: number): Promise<void> {
  // Cronograma (5 eventos FIXOS por estudo — `avancado_cronograma` nunca tem
  // mais linhas que isso, então `por_pagina: 10` não é o defeito da #634:
  // não há "página 2" possível aqui).
  const crono = await dados.listar('avancado_cronograma', {
    filtros: { estudo_id: origId }, por_pagina: 10,
  });
  for (const linha of crono.dados) {
    await dados.criar('avancado_cronograma', coagirNumericosOuLancar('avancado_cronograma', omitirValoresNulos({
      estudo_id: novoId, ...extrairCampos(linha, CAMPOS_CRONOGRAMA),
    })));
  }

  // #634: as cinco leituras abaixo (tipologias, fases, alocações, linhas de
  // custo, operações de funding, cenários) usavam `listar(..., por_pagina: N)`
  // com N fixo — a mesma armadilha em cada uma: um estudo com MAIS linhas que
  // o `por_pagina` escrito perde, em silêncio, tudo que está além da página 1.
  // A resposta é varrer TODAS as páginas, não escolher um `por_pagina` grande o
  // bastante para caber "por enquanto" — o helper local `varrerTudo`
  // (`backend/rotas/varrer-tudo.ts`), que documenta por que a varredura é da
  // app e não do `dados` do shell.
  //
  // ⚠️ A redação anterior deste comentário citava `docs/shell/banco-de-dados.md`
  // "no monorepo", e essa citação FOI a causa do defeito: o `main` do monorepo
  // não é o contrato desta app — o SDK publicado é, e o que ela fixava então
  // (`0.50.3`) não declarava `dados.varrerTudo`. Escrever contra o `main` é o
  // vetor de contaminação que o CI acusou com seis `TS2339`.
  //
  // O SDK que o `package.json` fixa hoje declara o tipo — a lição sobre QUAL
  // referência manda continua valendo, mas o fato que a ilustrava mudou.
  //
  // Catálogo de tipologias (nível estudo) — mapeando id antigo → novo.
  const tipologias = await varrerTudo(dados, 'avancado_tipologias', {
    filtros: { estudo_id: origId }, ordenar: 'ordem', ordem: 'asc',
  });
  const mapaTipologia = new Map<number, number>();
  for (const tip of tipologias) {
    const nova = await dados.criar('avancado_tipologias', coagirNumericosOuLancar('avancado_tipologias', omitirValoresNulos({
      estudo_id: novoId, ...extrairCampos(tip, CAMPOS_COPIA_TIPOLOGIA),
    })));
    mapaTipologia.set(Number(tip.id), Number(nova.id));
  }

  // Fases + alocações (mapeando fase antiga → nova e tipologia antiga → nova).
  // Sequencial de propósito: `dados` pode ser o `trx`, e o SDK não documenta
  // consultas concorrentes dentro de uma transação.
  const fases = await varrerTudo(dados, 'avancado_fases', { filtros: { estudo_id: origId }, ordenar: 'ordem', ordem: 'asc' });
  const alocacoes = await varrerTudo(dados, 'avancado_alocacoes', { filtros: { estudo_id: origId }, ordenar: 'ordem', ordem: 'asc' });
  // Alocações indexadas por fase ANTES do laço — o mesmo padrão que o GET de
  // fases já usa neste arquivo. Sem o índice, o laço interno varre TODAS as
  // alocações uma vez por fase, e a duplicação é O(fases × alocações).
  //
  // ⚠️ Isso não era visível enquanto a leitura era paginada: o `por_pagina`
  // fixo limitava o tamanho de `alocacoes` e, portanto, o trabalho. Ao passar a
  // ler a tabela inteira — que é o conserto desta issue — o teto sumiu junto, e
  // um estudo grande e LEGÍTIMO passa a poder estourar CPU ou tempo. O custo
  // quadrático estava latente; a varredura o soltou.
  const alocacoesPorFase = new Map<number, Record<string, unknown>[]>();
  for (const aloc of alocacoes) {
    const fid = Number(aloc.fase_id);
    const lista = alocacoesPorFase.get(fid);
    if (lista) lista.push(aloc);
    else alocacoesPorFase.set(fid, [aloc]);
  }

  const mapaFase = new Map<number, number>();
  for (const fase of fases) {
    const nova = await dados.criar('avancado_fases', coagirNumericosOuLancar('avancado_fases', omitirValoresNulos({
      estudo_id: novoId, ...extrairCampos(fase, CAMPOS_FASE_COPIA),
    })));
    mapaFase.set(Number(fase.id), Number(nova.id));
    for (const aloc of alocacoesPorFase.get(Number(fase.id)) ?? []) {
      const novaTipologia = mapaTipologia.get(Number(aloc.tipologia_id));
      if (!novaTipologia) continue; // tipologia órfã (não deveria ocorrer)
      await dados.criar('avancado_alocacoes', coagirNumericosOuLancar('avancado_alocacoes', omitirValoresNulos({
        estudo_id: novoId, fase_id: nova.id, tipologia_id: novaTipologia,
        ...extrairCampos(aloc, CAMPOS_ALOCACAO_COPIA),
      })));
    }
  }

  // Linhas de custo (curva_id copia direto — curvas são globais da instância;
  // fase_ancora_id remapeia para a fase NOVA, #167 — copiar o id antigo
  // apontaria para uma fase de outro estudo).
  //
  // #634 — ERA `listar(..., por_pagina: 500)`: um estudo com mais de 500
  // linhas de custo perdia, em silêncio, tudo além da 500ª — e `mapaCusto`
  // (usado logo abaixo para remapear `custo_linha_ids` do funding) cobria só
  // as 500 lidas, então uma operação de funding cujo `custo_linha_ids`
  // incluísse uma linha além da página 1 tratava esse id como órfão e o
  // descartava, mesmo a linha existindo no original.
  const custos = await varrerTudo(dados, 'avancado_linhas_custo', {
    filtros: { estudo_id: origId }, ordenar: 'ordem', ordem: 'asc',
  });
  const mapaCusto = new Map<number, number>();
  for (const custo of custos) {
    const copia: Record<string, any> = { estudo_id: novoId, ...extrairCampos(custo, CAMPOS_CUSTO) };
    if (custo.fase_ancora_id !== null && custo.fase_ancora_id !== undefined) {
      copia.fase_ancora_id = mapaFase.get(Number(custo.fase_ancora_id)) ?? null;
    }
    // #609: `permuta_tipologia_id` estava em CAMPOS_CUSTO e viajava CRU — a
    // linha de permuta física da cópia apontava para uma tipologia do estudo
    // ORIGINAL. Mesma classe do `fase_ancora_id` logo acima (#167), e igual de
    // silenciosa: o motor lê a tipologia alheia sem erro nenhum
    // (`frontend/fluxo-caixa-motor.ts`, `permuta_tipologia_id`).
    if (custo.permuta_tipologia_id !== null && custo.permuta_tipologia_id !== undefined) {
      copia.permuta_tipologia_id = mapaTipologia.get(Number(custo.permuta_tipologia_id)) ?? null;
    }
    const nova = await dados.criar('avancado_linhas_custo', coagirNumericosOuLancar('avancado_linhas_custo', omitirValoresNulos(copia)));
    mapaCusto.set(Number(custo.id), Number(nova.id));
  }

  // #609 — Operações de funding (`avancado_funding_operacoes`, #355). NÃO eram
  // copiadas: um Avançado duplicado perdia a estrutura de capital inteira e o
  // fluxo alavancado da cópia nascia diferente do original, sem aviso.
  //
  // Dois remapeamentos, pelo mesmo motivo dos de cima: `fase_ancora_id` (a
  // fase que ancora o aporte) e `custo_linha_ids` (a base do financiamento à
  // produção, uma lista de ids em JSON).
  const operacoes = await varrerTudo(dados, 'avancado_funding_operacoes', {
    filtros: { estudo_id: origId }, ordenar: 'ordem', ordem: 'asc',
  });
  for (const op of operacoes) {
    const copia: Record<string, any> = { estudo_id: novoId, ...extrairCampos(op, CAMPOS_OPERACAO) };
    if (op.fase_ancora_id !== null && op.fase_ancora_id !== undefined) {
      copia.fase_ancora_id = mapaFase.get(Number(op.fase_ancora_id)) ?? null;
    }
    if (op.custo_linha_ids !== null && op.custo_linha_ids !== undefined) {
      copia.custo_linha_ids = remapearCustoLinhaIds(op.custo_linha_ids, mapaCusto);
    }
    await dados.criar('avancado_funding_operacoes', coagirNumericosOuLancar('avancado_funding_operacoes', omitirValoresNulos(copia)));
  }

  // Cenários salvos (Etapa 8 · #56) — deltas percentuais, sem dado derivado.
  const cenarios = await varrerTudo(dados, 'avancado_cenarios', {
    filtros: { estudo_id: origId }, ordenar: 'ordem', ordem: 'asc',
  });
  for (const cen of cenarios) {
    await dados.criar('avancado_cenarios', coagirNumericosOuLancar('avancado_cenarios', omitirValoresNulos({
      estudo_id: novoId, ...extrairCampos(cen, CAMPOS_CENARIO),
    })));
  }
}

async function removerCusto(req: Request, res: Response): Promise<void> {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const cid = idDeRota(req.params.cid);
    if (isNaN(cid)) { erro(res, 400, 'ID_INVALIDO', 'ID da linha de custo inválido'); return; }
    const custo = await req.dados!.buscar('avancado_linhas_custo', cid);
    if (!custo || Number(custo.estudo_id) !== estudo.id) {
      erro(res, 404, 'CUSTO_NAO_ENCONTRADO', 'Linha de custo não encontrada neste estudo');
      return;
    }
    await req.dados!.deletar('avancado_linhas_custo', cid);
    res.json({ ok: true });
  } catch (e: any) {
    console.error('Erro ao remover (PATCH …/remover ou DELETE) /avancado/custos/:cid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasAvancado.patch('/estudos/:id/avancado/custos/:cid/remover', removerCusto);
rotasAvancado.delete('/estudos/:id/avancado/custos/:cid', removerCusto);

// ─────────────────────────────────────────────────────────────────
// Cenários (Etapa 8 · #56)
//
// Cada cenário é um par de variações percentuais (deltas) sobre a base —
// preço de venda (R$/m²) e custo de obra (R$/m²). Persiste permanentemente
// no estudo; o frontend reaplica os deltas ao motor (aplicarCenario) para
// recalcular o fluxo. Nenhum indicador derivado é gravado.
// ─────────────────────────────────────────────────────────────────

const CAMPOS_CENARIO = ['nome', 'preco_venda_pct', 'custo_obra_pct', 'velocidade_vendas_pct', 'ordem'];

/**
 * #971: faixa aceita da velocidade de vendas de um cenário, em %. Abaixo de
 * −90% o prazo de vendas passaria de 10× o do estudo (−100% pararia as vendas);
 * acima de +500% ele cairia a menos de 1/6. É a MESMA faixa que o motor do
 * frontend aceita (`VELOCIDADE_VENDAS_MIN`/`_MAX` em `frontend/fluxo-shared.ts`).
 */
export const VELOCIDADE_VENDAS_MIN = -90;
export const VELOCIDADE_VENDAS_MAX = 500;

/** Mensagem de erro da velocidade de vendas, ou `null` se ela é aceita (ausente/nula vale). */
export function erroVelocidadeVendas(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < VELOCIDADE_VENDAS_MIN || v > VELOCIDADE_VENDAS_MAX) {
    return `A velocidade de vendas deve ficar entre ${VELOCIDADE_VENDAS_MIN}% e +${VELOCIDADE_VENDAS_MAX}%.`;
  }
  return null;
}

/** Responde 400 e devolve `true` quando a velocidade já coagida está fora da faixa. */
function recusarVelocidadeVendas(res: Response, coagidos: Record<string, any>): boolean {
  const msg = erroVelocidadeVendas(coagidos.velocidade_vendas_pct);
  if (!msg) return false;
  erro(res, 400, 'VELOCIDADE_VENDAS_INVALIDA', msg);
  return true;
}

rotasAvancado.get('/estudos/:id/avancado/cenarios', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirLeitura(req, res, estudo))) return;
    const r = await req.dados!.listar('avancado_cenarios', {
      filtros: { estudo_id: estudo.id }, ordenar: 'ordem', ordem: 'asc', por_pagina: 200,
    });
    res.json(r);
  } catch (e: any) {
    console.error('Erro em GET /avancado/cenarios:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.post('/estudos/:id/avancado/cenarios', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const dados: Record<string, any> = {
      estudo_id: estudo.id,
      nome: 'Cenário',
      preco_venda_pct: 0,
      custo_obra_pct: 0,
      velocidade_vendas_pct: 0,
      ordem: 0,
    };
    for (const campo of CAMPOS_CENARIO) {
      if (req.body[campo] !== undefined) dados[campo] = req.body[campo];
    }
    const coagidos = coagirOuRecusar(res, 'avancado_cenarios', dados);
    if (!coagidos) return;
    if (recusarVelocidadeVendas(res, coagidos)) return;
    const criado = await req.dados!.criar('avancado_cenarios', coagidos);
    res.status(201).json(criado);
  } catch (e: any) {
    console.error('Erro em POST /avancado/cenarios:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

rotasAvancado.patch('/estudos/:id/avancado/cenarios/:cid', async (req: Request, res: Response) => {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;

    const cid = idDeRota(req.params.cid);
    if (isNaN(cid)) { erro(res, 400, 'ID_INVALIDO', 'ID do cenário inválido'); return; }
    const cen = await req.dados!.buscar('avancado_cenarios', cid);
    if (!cen || Number(cen.estudo_id) !== estudo.id) {
      erro(res, 404, 'CENARIO_NAO_ENCONTRADO', 'Cenário não encontrado neste estudo');
      return;
    }

    const dados: Record<string, any> = {};
    for (const campo of CAMPOS_CENARIO) {
      if (req.body[campo] !== undefined) dados[campo] = req.body[campo];
    }
    if (Object.keys(dados).length === 0) { erro(res, 400, 'NENHUM_CAMPO', 'Nenhum campo para atualizar'); return; }
    const coagidos = coagirOuRecusar(res, 'avancado_cenarios', dados);
    if (!coagidos) return;
    if (recusarVelocidadeVendas(res, coagidos)) return;

    const atualizado = await req.dados!.atualizar('avancado_cenarios', cid, coagidos);
    res.json(atualizado);
  } catch (e: any) {
    console.error('Erro em PATCH /avancado/cenarios/:cid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

async function removerCenario(req: Request, res: Response): Promise<void> {
  try {
    const estudo = await estudoAvancado(req, res);
    if (!estudo) return;
    if (!(await exigirEscrita(req, res, estudo))) return;
    const cid = idDeRota(req.params.cid);
    if (isNaN(cid)) { erro(res, 400, 'ID_INVALIDO', 'ID do cenário inválido'); return; }
    const cen = await req.dados!.buscar('avancado_cenarios', cid);
    if (!cen || Number(cen.estudo_id) !== estudo.id) {
      erro(res, 404, 'CENARIO_NAO_ENCONTRADO', 'Cenário não encontrado neste estudo');
      return;
    }
    await req.dados!.deletar('avancado_cenarios', cid);
    res.json({ ok: true });
  } catch (e: any) {
    console.error('Erro ao remover (PATCH …/remover ou DELETE) /avancado/cenarios/:cid:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasAvancado.patch('/estudos/:id/avancado/cenarios/:cid/remover', removerCenario);
rotasAvancado.delete('/estudos/:id/avancado/cenarios/:cid', removerCenario);

/**
 * Coerção numérica da FRONTEIRA de escrita de uma rota `/avancado/*` — o mesmo
 * parser único de `/estudos` (`coagirNumericosDeclarados`). Sem ela o corpo cru
 * chegava ao shell, que recusa string em coluna numérica, e o `catch` genérico
 * devolvia a recusa do CLIENTE como `500 ERRO_INTERNO`. Devolve os dados
 * coagidos, ou `null` depois de responder `400 CAMPO_INVALIDO`.
 */
export function coagirOuRecusar(res: Response, tabela: string, dados: Record<string, any>): Record<string, any> | null {
  const r = coagirNumericosDeclarados(tabela, dados);
  if ('falha' in r) { erro(res, 400, 'CAMPO_INVALIDO', r.falha.mensagem); return null; }
  return r.dados;
}

/** Regrava o bloco `pos_obra` com o % derivado dos demais (modo distribuído); outros modos voltam intactos. */
export function absorcaoComPosChavesDerivado(a: any): any {
  if (!a || typeof a !== 'object' || a.modo !== 'distribuido') return a;
  // Distribuído sem `blocos` é o mesmo que nenhum período informado: o motor
  // deriva o Pós-chaves inteiro, e é esse o valor que fica gravado.
  const origem: any[] = Array.isArray(a.blocos) ? a.blocos : [];
  const pct = pctPosChavesDerivado(origem);
  const tem = origem.some((b: any) => b?.evento === 'pos_obra');
  const blocos = tem
    ? origem.map((b: any) => (b?.evento === 'pos_obra' ? { ...b, pct } : b))
    : [...origem, { evento: 'pos_obra', pct }];
  return { ...a, blocos };
}

/**
 * A resposta do PATCH da fase. Quando o plano gravado tem o espelho legado (`entrada`/`parcelas`) contando
 * outra história que os `componentes`, a resposta leva `espelho_divergente: true` — nada é recusado; o
 * aviso existe porque a tela trata esse plano como somente canônico. Sem plano no corpo, nada a avisar.
 */
export function respostaFaseComAviso(
  atualizada: any,
  fluxoPagamento: any,
  cronograma: { evento: string; inicio_mes: number; duracao_meses: number }[],
): any {
  if (fluxoPagamento === undefined || fluxoPagamento === null) return atualizada;
  return espelhoDescreveComponentes(fluxoPagamento, cronograma as any)
    ? atualizada
    : { ...atualizada, espelho_divergente: true };
}

/**
 * #834: alíquota do imposto padrão do estudo (`estudos.imposto_percentual`),
 * devolvida pelos parâmetros do Avançado porque, fora do RET, é ela que o
 * motor deduz da receita recebida (`impostoDoEstudoAvancado` em
 * `frontend/fluxo-shared.ts`). Ausente ou ilegível → `null`, nunca um padrão
 * inventado aqui: o padrão da coluna vive no `schema.json`, e quem decide o
 * que fazer com o `null` é o resolvedor do frontend.
 */
export function impostoPercentualDaRota(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const t = typeof v === 'string' ? numeroEstrito(v) : (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return t;
}

/**
 * #834: `imposto_percentual` no PATCH dos parâmetros do Avançado — a alíquota
 * do imposto padrão, que o motor deduz da receita recebida fora do RET. Parser
 * único (`numeroEstrito`, armadilha 14): número entre 0 e o teto, ou `null`
 * para o handler recusar. `null` no corpo também é recusado: o regime padrão
 * sem alíquota é "imposto zero", e quem quer zero manda `0`.
 */
export function aliquotaImpostoDoCorpo(v: unknown): number | null {
  const t = numeroEstrito(v);
  return t === null || t < 0 || t > TETO_ALIQUOTA_IMPOSTO ? null : t;
}

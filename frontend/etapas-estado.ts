// O que falta em cada etapa do estudo Avançado (Rodada 18, fase 2).
//
// Módulo PURO: sem lit, sem DOM, sem fetch e sem motor. Recebe o que as telas
// já carregam (o estudo, o cronograma, o catálogo, os custos, os grupos de
// receita, as operações de funding, o `FluxoCalc` pronto, as divergências que
// `fluxo-invariantes.ts` já calculou, o checklist do data room, a análise de
// mercado e os cenários salvos) e devolve, por etapa, um de três estados:
//
//   concluida — nada pendente, e tudo o que a etapa precisa foi lido;
//   pendente  — há pelo menos uma pendência (a lista vai junto);
//   a_fazer   — a etapa ainda não começou, OU algum dado dela não foi lido.
//
// Ele NÃO cria regra de negócio: cada pendência é um aviso que o app já
// calcula em outro lugar (as invariantes do fluxo, `unidadesNaoAlocadasPorTipologia`,
// `checklistDataRoom`, `ramoLegadoDeRecebiveis`, os banners do Cronograma) ou
// um estado que o próprio dado já guarda (`absorcao.aplicado`,
// `fluxo_pagamento.aplicado`). A regra de cada etapa é a tabela "A regra do
// que falta em cada etapa" da guarda-chuva da rodada.
//
// Duas invariantes do resultado, travadas por teste:
//   - `estado === 'pendente'` se e somente se `pendencias.length > 0`;
//   - etapa que lê dado não vira `concluida` sem o ter lido: zero pendência
//     por falta de leitura seria dado falso. Por isso toda entrada é opcional e
//     `undefined` quer dizer "não carregou" (diferente de `[]`, que é "carregou
//     e está vazio"). As duas exceções são de propósito: o Resumo é leitura e
//     não tem o que faltar, e o Funding sem operação está concluído sem
//     precisar das divergências (funding é opcional).

import type { FluxoCalc } from './fluxo-caixa-motor.js';
import type { CategoriaDataRoom, EstadoChecklist } from './data-room.js';
import { CATEGORIAS_DATA_ROOM, CHECKLIST_DATA_ROOM, type OrigemDataRoom } from './data-room.js';
import { type Divergencia, unidadesNaoAlocadasPorTipologia } from './fluxo-invariantes.js';
import {
  type EventoCrono, parseMesAno, problemaJanelaDuranteObra, ramoLegadoDeRecebiveis,
} from './fluxo-shared.js';
import { fmtNum, fmtM2 } from './viab-format.js';
import { validarObrigatorios } from './premissas-validacao.js';
import { estadoConsistenciaAlocacao } from './consistencia-alocacao.js';
import { produtosSemVgv, descreverProdutosSemVgv } from './produtos-submissao.js';
import { rotuloBaseProdutos } from './produtos-alv.js';
import type { Proforma } from './proforma.js';

// ── Etapas ────────────────────────────────────────────────────────────────

/** As oito etapas da decisão D1, na ordem da barra. */
export type EtapaId =
  | 'resumo' | 'empreendimento' | 'custos' | 'viabilidade'
  | 'funding' | 'resultados' | 'cenarios' | 'mercado';

/**
 * Ordem, rótulo e a página interna de cada etapa. `pagina` é o id que
 * `tela-avancado.ts` usa: Custos e Resultados têm id interno `obra` e `fluxo`
 * (preservados por rota e estado), e é por ele que a fiação da barra
 * encontra a página.
 */
export const ETAPAS: readonly { id: EtapaId; rotulo: string; pagina: string }[] = [
  { id: 'resumo',         rotulo: 'Resumo',             pagina: 'resumo' },
  { id: 'empreendimento', rotulo: 'Empreendimento',     pagina: 'empreendimento' },
  { id: 'custos',         rotulo: 'Custos',             pagina: 'obra' },
  { id: 'viabilidade',    rotulo: 'Viabilidade',        pagina: 'viabilidade' },
  { id: 'funding',        rotulo: 'Funding',            pagina: 'funding' },
  { id: 'resultados',     rotulo: 'Resultados',         pagina: 'fluxo' },
  { id: 'cenarios',       rotulo: 'Cenários',           pagina: 'cenarios' },
  { id: 'mercado',        rotulo: 'Análise de mercado', pagina: 'mercado' },
];

export type EstadoEtapa = 'concluida' | 'pendente' | 'a_fazer';

/**
 * Uma coisa que falta. `codigo` identifica o tipo (o da divergência, quando
 * vem de uma; senão um código deste módulo); `mensagem` é o texto para o
 * usuário, curto e sem código técnico; `subAba` é a sub-aba da página da
 * etapa para onde o clique leva (ids de `SUBABAS` em `tela-avancado.ts`).
 */
export interface Pendencia {
  etapa: EtapaId;
  codigo: string;
  mensagem: string;
  subAba?: string;
}

export interface SituacaoEtapa {
  estado: EstadoEtapa;
  pendencias: Pendencia[];
}

/** O checklist como `checklistDataRoom` devolve (só os campos lidos aqui). */
export type ChecklistDataRoom = Record<CategoriaDataRoom, { rotulo: string; estado: EstadoChecklist }[]>;

/**
 * O que as telas já carregam. Tudo opcional: `undefined` = não carregou.
 *
 * - `estudo`: a linha de `estudos` (lê `data_inicio_projeto` e `taxa_desconto_aa`).
 * - `cronograma`: os eventos do Cronograma.
 * - `tipologias`: o catálogo do Empreendimento.
 * - `custos`: as linhas de custo.
 * - `gruposReceita`: os grupos (linhas) de Receitas, com `absorcao`,
 *   `fluxo_pagamento` e as alocações em `tipologias`.
 * - `operacoesFunding`: as operações de funding gravadas.
 * - `fluxo`: o `FluxoCalc` que a tela já calculou (este módulo não roda o motor).
 * - `divergencias`: a lista que a Reconciliação do Fluxo de Caixa mostra.
 * - `checklistDataRoom`: a saída de `checklistDataRoom`.
 * - `analiseMercado`: a resposta de `GET /estudos/:id/analise-mercado`
 *   (`analise` é `null` quando nunca rodou; `regiao`, quando não há região).
 * - `cenariosSalvos`: os cenários gravados do estudo.
 */
export interface EntradaEtapas {
  estudo?: any;
  cronograma?: EventoCrono[];
  tipologias?: any[];
  custos?: any[];
  gruposReceita?: any[];
  operacoesFunding?: any[];
  fluxo?: FluxoCalc | null;
  divergencias?: Divergencia[];
  checklistDataRoom?: ChecklistDataRoom;
  analiseMercado?: { analise: any; regiao: any } | null;
  cenariosSalvos?: any[];
}

// ── Mapa de divergência → etapa ────────────────────────────────────────────

/**
 * Onde cada código de `fluxo-invariantes.ts` vira pendência, para onde o clique
 * leva e o texto curto que o usuário lê. Exaustivo: um teste lê o fonte
 * versionado de `fluxo-invariantes.ts` e falha se um código emitido lá não
 * estiver aqui, ou se uma entrada daqui não for mais emitida lá.
 *
 * O critério é "a pendência mora onde se conserta": estoque, produto,
 * contratação, absorção, safras, carteira e repasse são consertados nos grupos
 * de Receitas (Viabilidade); custo duplicado, imposto e permuta física
 * declarada em Custos são de Custos; dívida, equity, horizonte e caixa depois
 * do funding são de Funding; a reconciliação interna do motor (receita, fluxo
 * alavancado, camadas) é de Resultados. Cada código vai para uma etapa só.
 */
type Regra = { etapa: EtapaId; subAba?: string; texto: (d: Divergencia) => string };

const mes = (d: Divergencia) => (d.mes == null ? '' : ` no mês ${d.mes + 1}`);
const nomeOu = (d: Divergencia, padrao: string) => (d.linha ? String(d.linha) : padrao);
const pagamento = (d: Divergencia) => `Fluxo de pagamento de ${nomeOu(d, 'um grupo')}`;

export const MAPA_DIVERGENCIAS: Readonly<Record<string, Regra>> = {
  // Viabilidade — grupos de Receitas.
  ABSORCAO_NAO_FECHA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `A Absorção de vendas do grupo ${nomeOu(d, 'sem nome')} não fecha 100%` },
  PRODUTO_EXCEDE_ESTOQUE: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: os grupos alocam mais unidades do que o catálogo tem` },
  PERMUTA_FISICA_EXCEDE_ALOCADO: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: a permuta física passa das unidades alocadas nos grupos` },
  PRODUTO_SUBALOCADO: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => textoNaoAlocadas(nomeOu(d, 'Uma tipologia'), d.diferenca) },
  ESTOQUE_MENSAL_NEGATIVO: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: o estoque fica negativo${mes(d)}` },
  // A versão em m² é a MESMA violação (a própria invariante diz): mesmo texto,
  // e a deduplicação por texto conta uma pendência só.
  ESTOQUE_M2_MENSAL_NEGATIVO: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: o estoque fica negativo${mes(d)}` },
  ESTOQUE_FINAL_NAO_ZERA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: o estoque não zera ao fim das vendas` },
  ESTOQUE_M2_FINAL_NAO_ZERA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: o estoque não zera ao fim das vendas` },
  VENDA_BRUTA_NAO_RECONCILIA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: () => 'A venda contratada não bate com unidades, área, preço e absorção dos grupos' },
  CONTRATACAO_NAO_RECONCILIA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: () => 'A venda líquida não bate com a venda bruta menos os descontos' },
  SOMA_COMPONENTES_DIVERGE: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${pagamento(d)}: as parcelas não somam 100%` },
  COMPONENTE_INVALIDO: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${pagamento(d)}: uma parcela está configurada de forma inválida` },
  CARTEIRA_NAO_ZERA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${pagamento(d)}: a carteira não zera no último vencimento` },
  CARTEIRA_RESSURGE: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${pagamento(d)}: a carteira volta a crescer depois de começar a amortizar` },
  REPASSE_ANTES_DA_VENDA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `${pagamento(d)}: o repasse está marcado para antes da venda` },
  CARTEIRA_NEGATIVA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `A carteira de clientes fica negativa${mes(d)}` },
  CARTEIRA_FINAL_NAO_ZERA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: () => 'A carteira de clientes não zera no fim do fluxo' },
  REPASSE_EM_MULTIPLOS_MESES: { etapa: 'viabilidade', subAba: 'receitas',
    texto: () => 'O repasse acontece em mais de um mês' },
  REPASSE_SUPERA_RECEITA: { etapa: 'viabilidade', subAba: 'receitas',
    texto: (d) => `O repasse passa da receita recebida${mes(d)}` },

  // Custos.
  CATEGORIA_CUSTO_DUPLICADA: { etapa: 'custos',
    texto: (d) => `${nomeOu(d, 'Uma categoria')} aparece em mais de uma linha do mesmo grupo de custos` },
  IMPOSTO_ZERO: { etapa: 'custos', subAba: 'financeiro',
    texto: (d) => (d.linha === 'RET'
      ? 'O RET está com alíquota zero'
      : 'O estudo não tem alíquota de imposto') },
  PERMUTA_FISICA_INCOMPLETA: { etapa: 'custos', subAba: 'terreno',
    texto: (d) => (d.linha && d.linha !== 'Permuta física'
      ? `${d.linha}: a permuta física está sem quantidade`
      : 'Há uma permuta física sem tipologia') },
  PERMUTA_FISICA_EXCEDE_ESTOQUE: { etapa: 'custos', subAba: 'terreno',
    texto: (d) => `${nomeOu(d, 'Uma tipologia')}: a permuta física passa do estoque do catálogo` },

  // Funding — tudo se resolve na aba Operações, onde está a tabela.
  HORIZONTE_TRUNCA_FUNDING: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `${nomeOu(d, 'Uma operação')}: a operação termina depois do fim do fluxo` },
  RETORNO_EQUITY_NEGATIVO: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `${nomeOu(d, 'Um equity')}: o retorno fica negativo${mes(d)}` },
  EQUITY_SEM_APORTE: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `${nomeOu(d, 'Um equity')}: tem retorno, mas nenhum aporte` },
  DIVIDA_NEGATIVA: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `${nomeOu(d, 'Uma dívida')}: o saldo fica negativo${mes(d)}` },
  DIVIDA_FINAL_NAO_ZERA: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `${nomeOu(d, 'Uma dívida')}: o saldo não zera no fim do fluxo` },
  RETORNO_EQUITY_EXCEDE_RECEITA: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `O retorno do equity passa da receita${mes(d)}` },
  CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING: { etapa: 'funding', subAba: 'operacoes',
    texto: (d) => `O caixa acumulado fica negativo${mes(d)}, depois do funding` },

  // Resultados — reconciliação interna do motor.
  RECEITA_BRUTA_NAO_CONSERVA: { etapa: 'resultados', subAba: 'fluxo-caixa',
    texto: () => 'A receita bruta não bate com a venda líquida mais os juros' },
  RECEITA_TOTAL_NAO_RECONCILIA: { etapa: 'resultados', subAba: 'fluxo-caixa',
    texto: () => 'A receita bruta total não bate com a soma dos meses' },
  RECEITA_MENSAL_NAO_RECONCILIA: { etapa: 'resultados', subAba: 'fluxo-caixa',
    texto: (d) => `A receita bruta não bate com principal mais juros${mes(d)}` },
  FLUXO_FUNDING_NAO_RECONCILIA: { etapa: 'resultados', subAba: 'fluxo-caixa',
    texto: (d) => `O fluxo com funding não bate com o fluxo livre e as operações${mes(d)}` },
  CAMADAS_DIVERGEM_PERMUTA_FISICA: { etapa: 'resultados', subAba: 'fluxo-caixa',
    texto: (d) => `${nomeOu(d, 'Permuta física')}: o catálogo e as premissas divergem` },
};

/**
 * Corte por severidade: em Resultados só `erro` deixa a etapa pendente (o
 * `alerta` de reconciliação é aviso, não algo que falta). Nas outras etapas a
 * tabela da rodada lista alertas como pendência (categoria duplicada, imposto
 * zerado, permuta incompleta, equity sem aporte, caixa negativo depois do
 * funding), então ali alerta também conta. Decisão do dono, 2026-12-19. O corte
 * vale para os códigos que `MAPA_DIVERGENCIAS` conhece; código desconhecido cai
 * em Resultados em qualquer severidade (ver `deDivergencias`).
 */
export const SO_ERRO_DEIXA_PENDENTE: Readonly<Record<EtapaId, boolean>> = {
  resumo: false, empreendimento: false, custos: false, viabilidade: false,
  funding: false, resultados: true, cenarios: false, mercado: false,
};

// ── Textos das regras próprias ─────────────────────────────────────────────

function textoNaoAlocadas(nome: string, quantidade: number): string {
  const q = Number(quantidade) || 0;
  return `${nome}: ${fmtNum(q)} ${q === 1 ? 'unidade ainda sem grupo' : 'unidades ainda sem grupo'} de vendas`;
}

const nomeGrupo = (g: any) => String(g?.nome || '').trim() || 'sem nome';

// ── Cálculo ───────────────────────────────────────────────────────────────

/** Pendências que as divergências dão a uma etapa, já com o corte de severidade. */
function deDivergencias(etapa: EtapaId, divergencias: Divergencia[] | undefined): Pendencia[] {
  if (!divergencias) return [];
  const out: Pendencia[] = [];
  for (const d of divergencias) {
    const regra = MAPA_DIVERGENCIAS[d.codigo];
    // Código sem regra não some calado: cai em Resultados, onde a Reconciliação o
    // mostra inteiro, qualquer que seja a severidade (o corte de Resultados vale
    // para os códigos que o mapa conhece). O teste de inventário impede que isso
    // aconteça com um código de `fluxo-invariantes.ts`.
    const destino: EtapaId = regra?.etapa ?? 'resultados';
    if (destino !== etapa) continue;
    if (regra && SO_ERRO_DEIXA_PENDENTE[etapa] && d.severidade !== 'erro') continue;
    out.push({
      etapa,
      codigo: d.codigo,
      mensagem: regra ? regra.texto(d) : 'Há uma divergência na reconciliação do fluxo',
      ...(regra ? (regra.subAba ? { subAba: regra.subAba } : {}) : { subAba: 'fluxo-caixa' }),
    });
  }
  return out;
}

/**
 * Monta a situação. `aFazer` (a etapa nem começou) vence tudo; depois, havendo
 * pendência, `pendente`; sem pendência, `concluida` só se tudo o que a etapa
 * lê foi carregado — senão `a_fazer`. A mesma coisa vista por DUAS fontes
 * conta uma vez: mesmo texto vindo de códigos diferentes (a violação em
 * unidades e em m², ou o saldo de unidades visto pela invariante
 * `PRODUTO_SUBALOCADO` e pela conta do catálogo). Mesmo texto com o MESMO
 * código não é duplicata: são dois itens (dois grupos com o mesmo nome, dois
 * componentes do mesmo plano) e os dois ficam.
 */
function situacao(aFazer: boolean, pendencias: Pendencia[], tudoLido: boolean): SituacaoEtapa {
  if (aFazer) return { estado: 'a_fazer', pendencias: [] };
  const codigoDoTexto = new Map<string, string>();
  const unicas = pendencias.filter((p) => {
    const anterior = codigoDoTexto.get(p.mensagem);
    if (anterior !== undefined && anterior !== p.codigo) return false;
    if (anterior === undefined) codigoDoTexto.set(p.mensagem, p.codigo);
    return true;
  });
  if (unicas.length > 0) return { estado: 'pendente', pendencias: unicas };
  return { estado: tudoLido ? 'concluida' : 'a_fazer', pendencias: [] };
}

/**
 * Os itens do checklist do data room de uma origem. Decisão do dono
 * (2026-12-19): os itens do Empreendimento (Imagem principal, Documento de projeto)
 * contam em Empreendimento; os do Apelo (Anúncios, População, Mercado), em
 * Análise de mercado, onde ficam as fontes do apelo. A origem vem de
 * `CHECKLIST_DATA_ROOM`, pela posição: `checklistDataRoom` devolve, por
 * categoria, um item por entrada dele, na mesma ordem. Item `indisponivel` (a
 * fonte não carregou) não é pendência, mas não deixa concluir (`lido: false`).
 */
function itensDoChecklist(
  checklist: ChecklistDataRoom | undefined, origem: OrigemDataRoom,
): { pendentes: { rotulo: string }[]; lido: boolean } {
  if (!checklist) return { pendentes: [], lido: false };
  const pendentes: { rotulo: string }[] = [];
  let lido = true;
  for (const { id } of CATEGORIAS_DATA_ROOM) {
    const modelo = CHECKLIST_DATA_ROOM[id];
    (checklist[id] ?? []).forEach((item, i) => {
      if (modelo[i]?.origem !== origem) return;
      if (item.estado === 'indisponivel') lido = false;
      if (item.estado === 'pendente') pendentes.push(item);
    });
  }
  return { pendentes, lido };
}

function empreendimento(e: EntradaEtapas): SituacaoEtapa {
  const p: Pendencia[] = [];
  const etapa: EtapaId = 'empreendimento';
  // Data de início: os dois banners do Cronograma, com o mesmo predicado da
  // tela — vazia (falsy) é ausente; qualquer outro valor que `parseMesAno` não
  // lê é inválido (inclusive só espaços, que a tela mostra como inválida).
  if (e.estudo) {
    const data = e.estudo.data_inicio_projeto;
    if (!data) {
      p.push({ etapa, codigo: 'DATA_INICIO_AUSENTE', subAba: 'cronograma',
        mensagem: 'Falta a data de início do projeto' });
    } else if (!parseMesAno(String(data))) {
      p.push({ etapa, codigo: 'DATA_INICIO_INVALIDA', subAba: 'cronograma',
        mensagem: 'A data de início do projeto está num formato inválido' });
    }
  }
  // Janela de obra: o mesmo banner do Cronograma.
  if (e.cronograma && e.cronograma.length > 0 && problemaJanelaDuranteObra(e.cronograma)) {
    p.push({ etapa, codigo: 'JANELA_OBRA_VAZIA', subAba: 'cronograma',
      mensagem: 'O Lançamento termina no fim da Obra ou depois: não sobra janela "Durante a obra"' });
  }
  // Data room: os itens do checklist que vêm do próprio Empreendimento.
  const dr = itensDoChecklist(e.checklistDataRoom, 'empreendimento');
  for (const item of dr.pendentes) {
    p.push({ etapa, codigo: 'DATA_ROOM_PENDENTE', subAba: 'data-room',
      mensagem: `Falta anexar ao data room: ${item.rotulo}` });
  }
  const checklistLido = dr.lido;
  const aFazer = Array.isArray(e.tipologias) && e.tipologias.length === 0;
  const tudoLido = e.estudo != null && e.cronograma !== undefined
    && e.tipologias !== undefined && checklistLido;
  return situacao(aFazer, p, tudoLido);
}

/** Uma linha de custo tem valor quando o orçamento (canônico ou digitado) não é zero. */
function custoComValor(c: any): boolean {
  const bruto = c?.orcamento_valor_canonico ?? c?.orcamento_valor;
  const v = Number(bruto);
  return bruto != null && bruto !== '' && Number.isFinite(v) && v !== 0;
}

function custos(e: EntradaEtapas): SituacaoEtapa {
  const p = deDivergencias('custos', e.divergencias);
  const aFazer = Array.isArray(e.custos) && !e.custos.some(custoComValor);
  return situacao(aFazer, p, e.custos !== undefined && e.divergencias !== undefined);
}

/** Taxa de desconto vazia: o mesmo critério de `taxaDescontoOuPadrao`, que cai no padrão. */
function taxaDescontoVazia(v: unknown): boolean {
  if (typeof v === 'string') return v.trim() === '' || !Number.isFinite(Number(v));
  if (typeof v === 'number') return !Number.isFinite(v);
  return true;
}

function viabilidade(e: EntradaEtapas): SituacaoEtapa {
  const etapa: EtapaId = 'viabilidade';
  const p: Pendencia[] = [];
  for (const g of e.gruposReceita ?? []) {
    const nome = nomeGrupo(g);
    if (!g?.absorcao?.aplicado) {
      p.push({ etapa, codigo: 'ABSORCAO_NAO_APLICADA', subAba: 'receitas',
        mensagem: `Falta aplicar a Absorção de vendas do grupo ${nome}` });
    }
    // Plano no formato antigo: aplicar o Fluxo de pagamento migra E marca como
    // aplicado, então uma pendência só por grupo, a do formato.
    if (ramoLegadoDeRecebiveis(g?.fluxo_pagamento)) {
      p.push({ etapa, codigo: 'PLANO_NAO_MIGRADO', subAba: 'receitas',
        mensagem: `O Fluxo de pagamento do grupo ${nome} está no formato antigo: abra e aplique` });
    } else if (!g?.fluxo_pagamento?.aplicado) {
      p.push({ etapa, codigo: 'PAGAMENTO_NAO_APLICADO', subAba: 'receitas',
        mensagem: `Falta aplicar o Fluxo de pagamento do grupo ${nome}` });
    }
  }
  if (e.gruposReceita && e.tipologias) {
    for (const u of unidadesNaoAlocadasPorTipologia(e.gruposReceita, e.tipologias)) {
      p.push({ etapa, codigo: 'UNIDADES_NAO_ALOCADAS', subAba: 'receitas',
        mensagem: textoNaoAlocadas(u.nome, u.naoAlocado) });
    }
  }
  if (e.estudo && taxaDescontoVazia(e.estudo.taxa_desconto_aa)) {
    p.push({ etapa, codigo: 'TAXA_DESCONTO_VAZIA', subAba: 'financeiro',
      mensagem: 'Falta a taxa de desconto do estudo' });
  }
  p.push(...deDivergencias(etapa, e.divergencias));
  const aFazer = Array.isArray(e.gruposReceita) && e.gruposReceita.length === 0;
  const tudoLido = e.gruposReceita !== undefined && e.tipologias !== undefined
    && e.estudo != null && e.divergencias !== undefined;
  return situacao(aFazer, p, tudoLido);
}

function funding(e: EntradaEtapas): SituacaoEtapa {
  // Funding é opcional: sem operação, a etapa está concluída.
  if (Array.isArray(e.operacoesFunding) && e.operacoesFunding.length === 0) {
    return { estado: 'concluida', pendencias: [] };
  }
  const p = deDivergencias('funding', e.divergencias);
  return situacao(false, p, e.operacoesFunding !== undefined && e.divergencias !== undefined);
}

function resultados(e: EntradaEtapas): SituacaoEtapa {
  const p = deDivergencias('resultados', e.divergencias);
  return situacao(false, p, e.fluxo != null && e.divergencias !== undefined);
}

function cenarios(e: EntradaEtapas): SituacaoEtapa {
  const aFazer = !Array.isArray(e.cenariosSalvos) || e.cenariosSalvos.length === 0;
  return situacao(aFazer, [], true);
}

function mercado(e: EntradaEtapas): SituacaoEtapa {
  const am = e.analiseMercado;
  if (am === undefined) return { estado: 'a_fazer', pendencias: [] };
  const nuncaRodou = am === null || am.analise == null;
  const p: Pendencia[] = [];
  if (!nuncaRodou && am?.regiao == null) {
    p.push({ etapa: 'mercado', codigo: 'REGIAO_NAO_ESCOLHIDA',
      mensagem: 'Falta escolher a região monitorada do estudo' });
  }
  // As fontes do apelo que faltam no data room (decisão do dono, ver
  // `itensDoChecklist`).
  const apelo = itensDoChecklist(e.checklistDataRoom, 'apelo');
  for (const item of apelo.pendentes) {
    p.push({ etapa: 'mercado', codigo: 'FONTE_APELO_PENDENTE',
      mensagem: `Falta a fonte do apelo: ${item.rotulo}` });
  }
  return situacao(nuncaRodou, p, apelo.lido);
}

/** O estado de cada uma das oito etapas, com o que falta em cada uma. */
export function estadoDasEtapas(entrada: EntradaEtapas): Record<EtapaId, SituacaoEtapa> {
  const e = entrada ?? {};
  return {
    // O Resumo é leitura: não tem o que faltar.
    resumo: { estado: 'concluida', pendencias: [] },
    empreendimento: empreendimento(e),
    custos: custos(e),
    viabilidade: viabilidade(e),
    funding: funding(e),
    resultados: resultados(e),
    cenarios: cenarios(e),
    mercado: mercado(e),
  };
}


// ── Estudo PRELIMINAR (Rodada 18, fase 15) ────────────────────────────────
//
// O Preliminar ganha a mesma barra de etapas, com o mesmo contrato de estados.
// Os sinais existem só onde já há regra hoje: Premissas (campos obrigatórios,
// consistência da área alocada, produto que não forma VGV) e Análise de
// mercado (a análise nunca rodou). Resultado e Gráficos são leitura do cálculo
// e não têm o que faltar; não levam sinal.

/** As etapas do Preliminar. `pagina` é o id da aba na URL (o de Análise de mercado segue `apelo`). */
export type EtapaPreliminarId = 'premissas' | 'proforma' | 'graficos' | 'mercado';

export const ETAPAS_PRELIMINAR: readonly { id: EtapaPreliminarId; rotulo: string; pagina: string }[] = [
  { id: 'premissas', rotulo: 'Premissas',          pagina: 'premissas' },
  { id: 'proforma',  rotulo: 'Resultado',          pagina: 'proforma' },
  { id: 'graficos',  rotulo: 'Gráficos',           pagina: 'graficos' },
  { id: 'mercado',   rotulo: 'Análise de Mercado', pagina: 'apelo' },
];

export interface PendenciaPreliminar extends Omit<Pendencia, 'etapa'> { etapa: EtapaPreliminarId }
export interface SituacaoEtapaPreliminar { estado: EstadoEtapa; pendencias: PendenciaPreliminar[] }

/**
 * O que a barra do Preliminar lê. `undefined` = não carregou.
 *
 * - `estudo`: o estudo com as Premissas em edição (a mesma fonte do cálculo).
 * - `proforma`: `calcularProforma` sobre ele e o catálogo, calculado por quem chama.
 * - `produtos`: o catálogo de Produtos lido.
 * - `analiseMercado`: a resposta de `GET /estudos/:id/analise-mercado`.
 */
export interface EntradaEtapasPreliminar {
  estudo?: any;
  proforma?: Proforma | null;
  produtos?: any[];
  analiseMercado?: { analise: any; regiao: any } | null;
}

const pend = (codigo: string, mensagem: string, subAba?: string): PendenciaPreliminar => ({
  etapa: 'premissas', codigo, mensagem, ...(subAba ? { subAba } : {}),
});

function premissasPreliminar(e: EntradaEtapasPreliminar): SituacaoEtapaPreliminar {
  if (e.estudo == null) return { estado: 'a_fazer', pendencias: [] };
  const tipo = e.estudo.tipo_empreendimento;
  const p: PendenciaPreliminar[] = [];
  // Campos obrigatórios: a mesma regra que a gravação das Premissas aplica.
  for (const rotulo of validarObrigatorios(e.estudo, tipo).faltando) {
    p.push(pend('CAMPO_OBRIGATORIO', `Falta preencher: ${rotulo}`, 'terreno'));
  }
  const lido = Array.isArray(e.produtos) && e.proforma != null;
  if (lido && e.produtos!.length > 0) {
    const calc = e.proforma!;
    // Consistência: a MESMA checagem da faixa da aba Gráficos.
    const estado = estadoConsistenciaAlocacao(calc.pctAreaAlocada, calc.diferencaAreaAlocada);
    const base = rotuloBaseProdutos(tipo);
    if (estado === 'excesso') {
      p.push(pend('AREA_ACIMA_DA_BASE',
        `Áreas dos produtos (${fmtM2(calc.areaProdutosAlocada)}) acima da ${base} (${fmtM2(calc.areaVendavel)})`, 'produtos'));
    } else if (estado === 'falta') {
      p.push(pend('AREA_FALTA_ALOCAR', `Faltam ${fmtM2(Math.abs(calc.diferencaAreaAlocada))} para alocar nos produtos`, 'produtos'));
    }
    // Produto sem preço (ou sem unidades, sem área): o que o motor descarta em silêncio.
    const sem = produtosSemVgv(e.produtos!, calc.areaVendavel, base);
    for (const s of sem) {
      p.push(pend('PRODUTO_SEM_VGV', descreverProdutosSemVgv([s]).replace(/\.$/, ''), 'produtos'));
    }
  }
  if (p.length > 0) return { estado: 'pendente', pendencias: p };
  // Catálogo lido e vazio: a etapa ainda não começou.
  return { estado: lido && e.produtos!.length > 0 ? 'concluida' : 'a_fazer', pendencias: [] };
}

function mercadoPreliminar(e: EntradaEtapasPreliminar): SituacaoEtapaPreliminar {
  const am = e.analiseMercado;
  if (am === undefined) return { estado: 'a_fazer', pendencias: [] };
  const nuncaRodou = am === null || am.analise == null;
  if (nuncaRodou) return { estado: 'a_fazer', pendencias: [] };
  if (am!.regiao == null) {
    return { estado: 'pendente', pendencias: [{ etapa: 'mercado', codigo: 'REGIAO_NAO_ESCOLHIDA',
      mensagem: 'Falta escolher a região monitorada do estudo' }] };
  }
  return { estado: 'concluida', pendencias: [] };
}

/**
 * O estado das quatro etapas do Preliminar. Resultado e Gráficos são leitura
 * do cálculo: sempre `concluida`, sem sinal na barra (ver `abasDasEtapasPreliminar`).
 */
export function estadoDasEtapasPreliminar(entrada: EntradaEtapasPreliminar): Record<EtapaPreliminarId, SituacaoEtapaPreliminar> {
  const e = entrada ?? {};
  return {
    premissas: premissasPreliminar(e),
    proforma: { estado: 'concluida', pendencias: [] },
    graficos: { estado: 'concluida', pendencias: [] },
    mercado: mercadoPreliminar(e),
  };
}

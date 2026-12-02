// Helpers puros de calendário do Fluxo de Caixa (nível Avançado).
// Sem DOM, cobertos por testes unitários (fluxo-shared.test.ts).
//
// Convenção de tempo: o fluxo é indexado em meses RELATIVOS 0-based — o mês 0
// é o mês de `data_inicio_projeto` ("mmm/AAAA", ex.: "jan/2027"). O índice do
// array mensal coincide com o número do mês (índice i = mês i).

export const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export interface MesAno { mes: number; ano: number } // mes 0-based (0 = jan)

/** Interpreta "mmm/AAAA" (pt-BR, case-insensitive). Retorna null se inválido. */
export function parseMesAno(texto: string | null | undefined): MesAno | null {
  if (!texto) return null;
  const m = /^([a-zç]{3})\/(\d{4})$/i.exec(String(texto).trim().toLowerCase());
  if (!m) return null;
  const mes = MESES_ABREV.indexOf(m[1]);
  if (mes < 0) return null;
  return { mes, ano: Number(m[2]) };
}

/** Formata um MesAno como "mmm/AAAA". */
export function formatarMesAno(v: MesAno): string {
  return `${MESES_ABREV[v.mes]}/${v.ano}`;
}

// BUG7-19: conversão entre o formato persistido ("mmm/AAAA", contrato do
// motor — mês 0 relativo) e o ISO ("YYYY-MM-DD") que `urbi-input-data`
// exige. Dia é sempre 1º nos dois sentidos — o motor nunca leu dia, só
// mês/ano, então descartá-lo na conversão não perde nem inventa informação.

/** "mmm/AAAA" → ISO "YYYY-MM-01" para alimentar `urbi-input-data`. '' se vazio/inválido. */
export function mesAnoParaISO(texto: string | null | undefined): string {
  const p = parseMesAno(texto);
  if (!p) return '';
  return `${p.ano}-${String(p.mes + 1).padStart(2, '0')}-01`;
}

/** ISO "YYYY-MM-DD" (de `urbi-input-data`) → "mmm/AAAA", descartando o dia. '' se vazio/inválido. */
export function isoParaMesAno(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(iso ?? '').trim());
  if (!m) return '';
  const mes = Number(m[2]) - 1;
  if (mes < 0 || mes > 11) return '';
  return formatarMesAno({ mes, ano: Number(m[1]) });
}

/**
 * Rótulo curto do mês relativo `mesRel` (0-based) a partir de `dataInicio`
 * ("mmm/AAAA"). Ex.: dataInicio "jan/2027", mesRel 0 → "jan/27", mesRel 12 →
 * "jan/28". Sem data de início válida, degrada para "M12".
 */
export function rotuloMesRelativo(dataInicio: string | null | undefined, mesRel: number): string {
  const p = parseMesAno(dataInicio);
  if (!p) return `M${mesRel}`;
  const total = p.ano * 12 + p.mes + mesRel;
  const ano = Math.floor(total / 12);
  const mes = total % 12;
  return `${MESES_ABREV[mes]}/${String(ano).slice(2)}`;
}

/** Rótulo longo "mmm/AAAA" do mês relativo (0-based) (ou null sem data de início). */
export function mesRelativoCompleto(dataInicio: string | null | undefined, mesRel: number): string | null {
  const p = parseMesAno(dataInicio);
  if (!p) return null;
  const total = p.ano * 12 + p.mes + mesRel;
  return formatarMesAno({ mes: total % 12, ano: Math.floor(total / 12) });
}

/**
 * Um período agregado da view do fluxo: uma faixa CONTÍGUA de meses relativos
 * (inclusive nas duas pontas) e o rótulo da coluna correspondente.
 */
export interface PeriodoAgregado { rotulo: string; inicio: number; fim: number }

/**
 * Agrupa os meses relativos `0..prazo-1` em ANOS-CALENDÁRIO (#127), para a view
 * "Anual" do Fluxo de Caixa.
 *
 * O corte segue o calendário real: com `dataInicio` "abr/2027", o primeiro
 * período é 2027 e cobre só abr→dez (9 meses); os seguintes são anos cheios,
 * e o último é truncado no fim do horizonte. Os períodos são contíguos e
 * cobrem exatamente todos os meses — condição para que a soma anual bata com
 * a soma mensal em qualquer linha.
 *
 * Sem data de início válida não há calendário: agrupa em blocos de 12 meses
 * rotulados "Ano 1", "Ano 2"… (mesma degradação de `rotuloMesRelativo`).
 */
export function periodosAnuais(dataInicio: string | null | undefined, prazo: number): PeriodoAgregado[] {
  const total = Math.max(0, Math.round(Number(prazo) || 0));
  const out: PeriodoAgregado[] = [];
  const p = parseMesAno(dataInicio);
  if (!p) {
    for (let i = 0; i < total; i += 12) {
      out.push({ rotulo: `Ano ${i / 12 + 1}`, inicio: i, fim: Math.min(i + 11, total - 1) });
    }
    return out;
  }
  let i = 0;
  while (i < total) {
    const abs = p.ano * 12 + p.mes + i;      // mês absoluto do mês relativo i
    const fim = Math.min(total - 1, i + (11 - (abs % 12))); // até dezembro daquele ano
    out.push({ rotulo: String(Math.floor(abs / 12)), inicio: i, fim });
    i = fim + 1;
  }
  return out;
}

/** Período "jan/27 → dez/27 (12m)" de um evento com início e duração relativos. */
export function rotuloPeriodo(dataInicio: string | null | undefined, inicioMes: number, duracaoMeses: number): string {
  const ini = rotuloMesRelativo(dataInicio, inicioMes);
  if (duracaoMeses <= 1) return `${ini} (1m)`;
  const fim = rotuloMesRelativo(dataInicio, inicioMes + duracaoMeses - 1);
  return `${ini} → ${fim} (${duracaoMeses}m)`;
}

// Rótulos e cores (tokens do shell, com fallback) dos eventos do cronograma.
export const EVENTO_LABEL: Record<string, string> = {
  planejamento: 'Planejamento',
  pre_lancamento: 'Pré-lançamento',
  lancamento: 'Lançamento',
  obra: 'Obra',
  // BUG7-20: rótulo do evento do Cronograma (fase de custos) — id interno
  // pos_obra intacto. Não confundir com "Pós-chaves"/APOS_CHAVES_MESES logo
  // abaixo, a janela comercial da Absorção, de 12 meses fixos (#348) — nomes
  // parecidos, conceitos diferentes (fase de custo livre × janela de vendas
  // fixa de 12 meses).
  pos_obra: 'Pós-obras',
};

export const EVENTO_COR: Record<string, string> = {
  planejamento: 'var(--cor-info)',
  pre_lancamento: 'var(--cor-alerta)',
  lancamento: 'var(--cor-sucesso)',
  obra: 'var(--cor-primaria-solida)',
  pos_obra: 'var(--cor-erro)',
};

// Paleta de tokens para fases extras (índice cíclico).
const FASE_PALETA = [
  'var(--cor-info)',
  'var(--cor-alerta)',
  'var(--cor-sucesso)',
  'var(--cor-primaria-solida)',
  'var(--cor-erro)',
];
export function corFaseExtra(idx: number): string {
  return FASE_PALETA[idx % FASE_PALETA.length];
}

// ─────────────────────────────────────────────────────────────────
// #591 — natureza da linha-ponte de deduções sobre a receita
// ─────────────────────────────────────────────────────────────────

/**
 * A linha "(-) Impostos e deduções sobre a receita" (RET + permuta financeira)
 * é uma REDUÇÃO de receita, não uma receita. A Proforma do Avançado já a
 * classifica assim (`proformaAvancado`, `frontend/proforma-avancado.ts`, a
 * empurra com `tipo: 'custo'`); a tabela do Fluxo de Caixa a marcava como
 * receita e o CSS a pintava com o token de SUCESSO, na mesma faixa verde dos
 * grupos de VGV logo acima — que é o defeito relatado.
 *
 * A constante mora AQUI, e não em cada uma das duas pontas, porque tela
 * (`tabelaFluxo`, `frontend/fluxo-tabela.ts`) e exportação (`linhasFluxo`,
 * `frontend/exportar.ts`) têm de representar a linha da MESMA forma — o
 * contrato que a #449 fechou. Com um símbolo único a paridade é estrutural em
 * vez de uma asserção que envelhece. `fluxo-shared.ts` é UM dos módulos que as
 * duas já importam — não o único: elas compartilham cinco, e `viab-format.ts`
 * (dono de `celula` e `negativoContabil`) serviria igualmente bem. A escolha é
 * por assunto, não por exclusividade: a constante diz o que a linha É no fluxo,
 * e não como ela é formatada. O que importa para o grafo de imports é que
 * qualquer um dos compartilhados evita aresta nova; pôr a constante em UMA DAS
 * PONTAS é que criaria (o cabeçalho de `exportar.ts` explica por que a direção
 * dele importa).
 *
 * ⚠️ Isto NÃO muda a aritmética nem, na prática, o texto da célula. A série de
 * deduções é `líquida − bruta`, logo ≤ 0, e `negativoContabil`
 * (`frontend/viab-format.ts`) já põe valor negativo entre parênteses com ou sem
 * `custo` — o que muda é a CLASSE do `<tr>` na tela e o `custo` da linha
 * exportada. (Num mês em que a dedução saísse positiva, a notação de custo
 * passa a valer, e é a correta para uma linha de dedução.)
 */
export const DEDUCOES_RECEITA_EH_CUSTO = true;

// ─────────────────────────────────────────────────────────────────
// Absorção de vendas e VGV (puros — reutilizados pelo motor do fluxo)
// ─────────────────────────────────────────────────────────────────

export interface EventoCrono {
  evento: string;
  inicio_mes: number;
  duracao_meses: number;
}

/**
 * Mês de início de uma âncora de evento do Cronograma — o mesmo contrato de
 * `ancorarLinhaCusto` do servidor, restrito ao mês: `customizado`, evento
 * ausente do cronograma (ex.: `pre_lancamento` num estudo sem pré-lançamento)
 * ou cronograma ainda vazio devolvem `null`, e quem chama mantém o mês que já
 * tem. A paridade com o servidor é travada por
 * `backend/rotas/funding-ancora-paridade.test.ts`.
 */
export function mesDaAncora(evento: string, crono: EventoCrono[]): number | null {
  if (evento === 'customizado') return null;
  const ev = crono.find((e) => e.evento === evento);
  return ev ? ev.inicio_mes : null;
}

/**
 * A operação de funding como a prévia a simula: gravada + rascunho, e — quando
 * há rascunho, isto é, quando o Salvar vai mandar um PATCH — o `inicio_mes`
 * derivado do Cronograma, como o servidor faz em TODO PATCH (`resolverInicio`
 * resolve a âncora do corpo ou, sem ela, a gravada). Assim um rascunho que só
 * muda o valor de uma operação ancorada com mês defasado já mostra o mês que o
 * Salvar vai gravar. Operação sem rascunho fica com o mês gravado: as outras
 * telas simulam com ele, e derivar aqui faria esta aba contar outra história
 * quando o Cronograma mudou depois de a operação ser salva. Fase-âncora
 * (`fase_ancora_id`) não é recalculada: o servidor a resolve, e a tela não a
 * oferece. Os `??` repetem a precedência do servidor: campo nulo no rascunho
 * cai no gravado.
 */
export function operacaoComRascunho<T extends Record<string, any>>(
  gravada: T, rascunho: Record<string, any> | undefined, crono: EventoCrono[],
): T {
  const efetiva: Record<string, any> = { ...gravada, ...(rascunho ?? {}) };
  if (!rascunho || Object.keys(rascunho).length === 0) return efetiva as T;
  if (rascunho.fase_ancora_id ?? gravada.fase_ancora_id) return efetiva as T;
  const evento = String(rascunho.cronograma_evento ?? gravada.cronograma_evento ?? 'customizado');
  const mes = mesDaAncora(evento, crono);
  if (mes !== null) efetiva.inicio_mes = mes;
  return efetiva as T;
}

const n = (v: any): number => Number(v) || 0;

/**
 * Preço efetivo (R$/unidade) de uma tipologia: a área FECHADA e a área ABERTA
 * valem as duas o preço CHEIO — `fechada × preço + aberta × preço`.
 *
 * #584 (decisão do autor): o deflator de preço da área aberta, introduzido
 * pela #462 (`estudos.deflator_area_aberta_pct`), foi RETIRADO. Não ficou
 * parâmetro fantasma nesta cadeia — nenhuma função abaixo recebe mais um
 * deflator. A #642 fechou o ciclo: a coluna saiu do `schema.json` e a migração
 * `038` esvaziou o dado. (Este parágrafo dizia que ela "sobrevive apenas no
 * `schema.json`, sem leitor", que era o caminho A da #584 e deixou de valer.)
 * Área aberta ausente/0 continua reproduzindo exatamente
 * `area_privativa_m2 × preco_m2`.
 *
 * ⚠️ **A ASSOCIAÇÃO É DELIBERADA — não "simplifique" para `(fechada + aberta) × preço`.**
 * A forma antiga era `fechada × preço + aberta × preço × (1 − deflator)`, e com
 * `deflator = 0` (o padrão do schema, e a esmagadora maioria dos estudos) ela é
 * `fechada × preço + aberta × preço` — **bit a bit**, porque `1 − 0 === 1` e
 * `x * 1 === x` são exatos em IEEE-754. Fatorar o preço **reassocia** a soma e
 * muda o último bit: medido em 400.000 insumos plausíveis, 31% divergem em
 * float e **0,6% ainda divergem R$ 0,01 DEPOIS do `round2`** (ex.: fechada
 * 904,09 m², aberta 1.522,10 m², R$ 6.266,90/m², 485 un. → 7.374.274.703,83
 * pela forma preservada, 7.374.274.703,84 pela fatorada). Isso violaria o
 * critério 3 da #584 — "nenhum número muda em estudo com deflator 0". A trava
 * é `#584 critério 3` em `frontend/fluxo-shared.test.ts`, que compara contra a
 * fórmula ANTIGA literal ao longo de uma varredura, não contra uma fixture só.
 */
function vgvUnitarioTipologia(t: any): number {
  const preco = n(t?.preco_m2);
  return n(t?.area_privativa_m2) * preco + n(t?.area_privativa_aberta_m2) * preco;
}

/** VGV de uma tipologia: quantidade × preço efetivo (fechada + aberta, as
 * duas a preço cheio — #584 retirou o deflator da #462). */
export function vgvTipologia(t: any): number {
  return n(t?.quantidade) * vgvUnitarioTipologia(t);
}

/** VGV de uma linha de receita (soma das tipologias). */
export function vgvLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + vgvTipologia(t), 0);
}

/**
 * VGV atribuído às unidades permutadas (fisicamente) de uma tipologia — #188.
 * `unidades_permutadas` é um SUBCONJUNTO de `quantidade` (não soma além dela);
 * daí o `Math.min`. Valorada ao mesmo preço efetivo que `vgvTipologia` — é o
 * que a EVI faz (`F26 = F18 × PrecoMedioResidencial`).
 */
export function vgvPermutaFisicaTipologia(t: any, unidadesPermutadas?: number): number {
  const qtd = n(t?.quantidade);
  // A fonte nova é a reserva da linha de Custos (#266/#268). O campo legado
  // permanece como fallback apenas para consumidores antigos desta função.
  const solicitadas = unidadesPermutadas === undefined ? n(t?.unidades_permutadas) : n(unidadesPermutadas);
  const permutadas = Math.min(Math.max(0, solicitadas), qtd);
  return permutadas * vgvUnitarioTipologia(t);
}

/** VGV de permuta física de uma linha de receita (soma das tipologias). */
export function vgvPermutaFisicaLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + vgvPermutaFisicaTipologia(t), 0);
}

/**
 * VGV VENDÁVEL de uma tipologia — `vgvTipologia` menos a fatia de permuta
 * física (#195): a unidade permutada é entregue em troca do terreno/serviço,
 * não vendida por caixa, então não gera receita a distribuir no fluxo. Esta é
 * a base usada por `receitaMensalLinha` para a absorção de vendas — `vgvTotal`
 * (KPI informativo, #188) continua contando a tipologia inteira.
 */
export function vgvVendavelTipologia(t: any, unidadesPermutadas?: number): number {
  return vgvTipologia(t) - vgvPermutaFisicaTipologia(t, unidadesPermutadas);
}

/** VGV vendável de uma linha de receita (soma das tipologias). */
export function vgvVendavelLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + vgvVendavelTipologia(t), 0);
}

// #457: livro de estoque em m²/unidades — espelham EXATAMENTE o padrão dos
// helpers de VGV acima (total / permuta física / vendável), trocando
// `preco_m2` por 1 (unidades) ou por `area_privativa_m2` sozinho (m²). Sem
// oráculo de planilha para unidades (BRIEF-EVI.md T4: a EVI só trabalha em
// m² e não tem célula de VSO) — os testes de unidades/VSO verificam
// coerência interna com a série em m², não paridade externa.

/** Área privativa TOTAL de uma tipologia (quantidade × área) — é a SEMENTE
 * do livro de estoque em m² (#457): a EVI semeia com a privativa total, não
 * com a área já líquida de permuta (`Areas e Precos!F14`, não `F17`). */
export function areaTotalTipologia(t: any): number {
  return n(t?.quantidade) * n(t?.area_privativa_m2);
}

/** Área privativa total de uma linha de receita (soma das tipologias). */
export function areaTotalLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + areaTotalTipologia(t), 0);
}

/** Área (m²) atribuída às unidades permutadas fisicamente de uma tipologia —
 * mesma fonte/fallback de `vgvPermutaFisicaTipologia`, sem o preço/m². */
export function areaPermutaFisicaTipologia(t: any, unidadesPermutadas?: number): number {
  const qtd = n(t?.quantidade);
  const solicitadas = unidadesPermutadas === undefined ? n(t?.unidades_permutadas) : n(unidadesPermutadas);
  const permutadas = Math.min(Math.max(0, solicitadas), qtd);
  return permutadas * n(t?.area_privativa_m2);
}

/** Área (m²) de permuta física de uma linha de receita (soma das tipologias). */
export function areaPermutaFisicaLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + areaPermutaFisicaTipologia(t), 0);
}

/** Área VENDÁVEL (m²) de uma tipologia — total menos a fatia de permuta
 * física, mesmo modelo de `vgvVendavelTipologia`. */
export function areaVendavelTipologia(t: any, unidadesPermutadas?: number): number {
  return areaTotalTipologia(t) - areaPermutaFisicaTipologia(t, unidadesPermutadas);
}

/** Área vendável (m²) de uma linha de receita (soma das tipologias). */
export function areaVendavelLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + areaVendavelTipologia(t), 0);
}

/** Unidades VENDÁVEIS de uma tipologia — quantidade menos as permutadas
 * fisicamente (mesmo modelo de `vgvVendavelTipologia`, sem preço nem área). */
export function unidadesVendaveisTipologia(t: any, unidadesPermutadas?: number): number {
  const qtd = n(t?.quantidade);
  const solicitadas = unidadesPermutadas === undefined ? n(t?.unidades_permutadas) : n(unidadesPermutadas);
  const permutadas = Math.min(Math.max(0, solicitadas), qtd);
  return qtd - permutadas;
}

/** Unidades vendáveis de uma linha de receita (soma das tipologias). */
export function unidadesVendaveisLinha(tipologias: any[]): number {
  return (tipologias ?? []).reduce((s, t) => s + unidadesVendaveisTipologia(t), 0);
}

/**
 * Receita líquida de uma linha, para fins de BASE DE CUSTO (`pct_receita`) —
 * VGV menos o imposto sobre a receita do Avançado (RET ou imposto padrão,
 * #834; o regime da aba Financeiro, `regime_tributario`/`aliquota_*`,
 * é exclusivo do Preliminar e não é lido pelo motor do Avançado). Substitui
 * `vglLinha` (removida): a comissão NUNCA deduz aqui — ela já é a linha de
 * custo obrigatória "Corretagem de vendas" (#227); deduzi-la também da
 * receita duplicava o efeito quando o comissionamento era "Destacada", o
 * bug que a #228 corrige.
 *
 * #346: RET era controle POR GRUPO (`fluxo_pagamento.ret`, JSON por fase) —
 * agora é GLOBAL do estudo (`estudos.considerar_ret`/`ret_pct`), o mesmo
 * valor para toda linha de receita. O parâmetro passou a ser o RET já
 * resolvido, não mais o `fluxo_pagamento` de onde extraí-lo.
 */
export function receitaLiquidaLinha(vgv: number, ret: ImpostoReceita | null | undefined): number {
  if (!ret?.ativo) return vgv;
  return vgv * (1 - n(ret.pct) / 100);
}

// #226: janela comercial "Pós-chaves" (rótulo renomeado de "Após-chaves" pela
// #348 — o nome do identificador/constante não mudou) — CONSTANTE do motor,
// não campo editável, e vale 12 meses em todos os casos (#998: o campo por
// Grupo `pos_chaves_meses` foi removido; valor gravado em estudo antigo é
// ignorado). Antes a duração vinha de `pos_obra.duracao_meses`
// (evento do Cronograma) ou de um bloco de absorção com `duracao_meses` —
// acoplando a janela de VENDAS à duração de um evento que também serve de
// ÂNCORA de custo (ex.: manutenção pós-entrega). Editar essa duração no
// Cronograma não muda mais a absorção — só as âncoras de custo continuam
// livres, com a duração que já tinham. Não confundir com "Pós-obras" (#328),
// a fase de CUSTO do Cronograma — nomes parecidos, conceitos diferentes.
export const APOS_CHAVES_MESES = 12;

/**
 * As 4 faixas de tempo da absorção Distribuída (#108), em meses RELATIVOS do
 * projeto, derivadas do Cronograma:
 *  - `pre_lancamento` (período 1): duração do evento Pré-lançamento.
 *  - `lancamento`     (período 2): duração do evento Lançamento.
 *  - `obra`           (período 3, "Durante a obra"): do mês SEGUINTE ao fim do
 *    Lançamento até o fim físico da Obra (#225). Como a Obra física começa junto
 *    com o Pré-lançamento (#224), usar o evento Obra inteiro sobreporia
 *    Pré-lançamento e Lançamento; a janela comercial "Durante a obra" começa só
 *    depois do Lançamento. Fica vazia (fim < início) se o Lançamento terminar
 *    em ou depois do fim da Obra — ver `problemaJanelaDuranteObra`.
 *  - `pos_chaves`     (período 4, "Pós-chaves"): início no fim da Obra + 1
 *    (herdado do evento `pos_obra` do Cronograma — dele vem só o INÍCIO),
 *    duração fixa `APOS_CHAVES_MESES` (12 meses) — #226, ignora
 *    `pos_obra.duracao_meses`.
 *
 *    #430: a chave se chama `pos_chaves`, não `pos_obra`, porque é outro
 *    conceito. "Pós-obras" é a fase de CUSTO do Cronograma, com duração
 *    digitada pelo usuário e consumida pela ancoragem de custo; "Pós-chaves"
 *    é a janela COMERCIAL — em que ainda se vende e o cliente termina de
 *    pagar —, de 12 meses fixos. Compartilhar o nome fazia o usuário esticar
 *    o campo de custo achando que ganhava janela de venda, e vender MENOS.
 * Retorna null se faltar Lançamento, Obra ou Pós-obra no cronograma.
 * Quando não há Pré-lançamento, `pre_lancamento` tem fim < inicio (faixa vazia,
 * sem absorção nesse período).
 */
export function faixasAbsorcao(
  crono: EventoCrono[],
): {
  pre_lancamento: { inicio: number; fim: number };
  lancamento: { inicio: number; fim: number };
  obra: { inicio: number; fim: number };
  pos_chaves: { inicio: number; fim: number };
} | null {
  const pre = crono.find((e) => e.evento === 'pre_lancamento');
  const lanc = crono.find((e) => e.evento === 'lancamento');
  const obra = crono.find((e) => e.evento === 'obra');
  const pos = crono.find((e) => e.evento === 'pos_obra');
  if (!lanc || !obra || !pos) return null;
  // Pré-lançamento: faixa vazia (fim < inicio) quando o evento não existe no cronograma.
  const preInicio = pre ? n(pre.inicio_mes) : n(lanc.inicio_mes);
  const preFim = pre ? n(pre.inicio_mes) + Math.max(1, n(pre.duracao_meses)) - 1 : n(lanc.inicio_mes) - 1;
  return {
    pre_lancamento: { inicio: preInicio, fim: preFim },
    lancamento: { inicio: n(lanc.inicio_mes), fim: n(lanc.inicio_mes) + Math.max(1, n(lanc.duracao_meses)) - 1 },
    // #225: "Durante a obra" começa no mês seguinte ao fim do Lançamento, não no
    // início físico da Obra — evita sobrepor Pré-lançamento e Lançamento.
    obra: { inicio: n(lanc.inicio_mes) + Math.max(1, n(lanc.duracao_meses)), fim: n(obra.inicio_mes) + Math.max(1, n(obra.duracao_meses)) - 1 },
    // #226: início herdado do Cronograma (fim da Obra + 1, travado por
    // recalcularTravados); duração é a CONSTANTE, não `pos.duracao_meses`.
    pos_chaves: { inicio: n(pos.inicio_mes), fim: n(pos.inicio_mes) + APOS_CHAVES_MESES - 1 },
  };
}

/**
 * Problema estrutural do calendário comercial (#225): o Lançamento termina em ou
 * depois do fim da Obra, deixando "Durante a obra" vazia — e, como o Pós-chaves
 * é ancorado no fim da Obra + 1, ele passaria a sobrepor o Lançamento, reintroduzindo
 * a sobreposição que a derivação existe para eliminar. Retorna a explicação para a
 * UI, ou null quando o calendário é coerente.
 */
export function problemaJanelaDuranteObra(crono: EventoCrono[]): string | null {
  const lanc = crono.find((e) => e.evento === 'lancamento');
  const obra = crono.find((e) => e.evento === 'obra');
  if (!lanc || !obra) return null;
  const lancFim = n(lanc.inicio_mes) + Math.max(1, n(lanc.duracao_meses)) - 1;
  const obraFim = n(obra.inicio_mes) + Math.max(1, n(obra.duracao_meses)) - 1;
  if (lancFim >= obraFim) {
    return 'O Lançamento termina no fim da Obra ou depois, sem janela "Durante a obra". Encurte o Lançamento ou estenda a Obra.';
  }
  return null;
}

/**
 * Período total de absorção de uma linha/fase: do início do Pré-lançamento até
 * o fim do Pós-chaves (12 meses fixos). Retorna null se o cronograma
 * não tiver os eventos necessários.
 */
export function periodoAbsorcao(
  crono: EventoCrono[],
): { inicio: number; fim: number } | null {
  const f = faixasAbsorcao(crono);
  if (!f) return null;
  return { inicio: f.pre_lancamento.inicio, fim: f.pos_chaves.fim };
}

/** Lê o % de um bloco de absorção por chave de evento (0 se ausente). */
function pctBloco(blocos: any[], evento: string): number {
  const b = (blocos ?? []).find((x: any) => x?.evento === evento);
  return b ? n(b.pct) : 0;
}

/** % do Pós-chaves = 100 − Pré-lançamento − Lançamento − Obra (derivado, #108). */
export function pctPosChavesDerivado(blocos: any[]): number {
  return Math.max(0, 100 - pctBloco(blocos, 'pre_lancamento') - pctBloco(blocos, 'lancamento') - pctBloco(blocos, 'obra'));
}

/**
 * #458: esta linha ainda cai no ramo LEGADO de recebíveis
 * (`recebimentoBrutoMensal`, `fluxo-caixa-motor.ts`)? É o MESMO critério que o
 * motor usa para escolher o ramo — `fluxo_pagamento.componentes` não é um
 * array — extraído como função pura porque a tela é `LitElement` e nenhum
 * `.test.ts` deste repo importa componente (mesma razão da extração da #431).
 */
export function ramoLegadoDeRecebiveis(fluxoPagamento: any): boolean {
  return !Array.isArray(fluxoPagamento?.componentes);
}

/**
 * #347: valida a soma dos três períodos INFORMADOS do formulário de Absorção
 * (Pré-lançamento + Lançamento + Obra) — sem isso, um total acima de 100%
 * clampava silenciosamente no Pós-chaves (`pctPosChavesDerivado` usa
 * `Math.max(0, ...)`) e a soma real da absorção fechava abaixo de 100%,
 * perdendo % de vendas sem aviso nenhum. `pre_lancamento_pct` já chega aqui
 * zerado quando o Cronograma não tem a fase (a tela nem mostra o campo nesse
 * caso), então a soma não precisa saber disso por conta própria.
 */
export function erroFormularioAbsorcao(f: {
  pre_lancamento_pct: number; lancamento_pct: number; obra_pct: number;
}): string | null {
  const soma = n(f.pre_lancamento_pct) + n(f.lancamento_pct) + n(f.obra_pct);
  if (soma > 100.01) {
    return `Pré-lançamento + Lançamento + Obra somam ${soma.toFixed(2)}%; o total não pode superar 100%.`;
  }
  return null;
}

/**
 * #429: saída de `absorcaoMensal`. Além da série mensal, carrega a
 * CONSERVAÇÃO da curva: `pctTotal` é o quanto ela declara vender e
 * `pctDescartado` é a parte que não coube na janela derivada de absorção e,
 * portanto, **não** está em `pcts`. Antes esse resto sumia sem log nem erro —
 * o motor continua não o computando, mas agora quem valida consegue vê-lo.
 *
 * ⚠️ C7: `pctTotal`/`pctDescartado` são percentuais DERIVADOS, não monetários
 * — carregam precisão plena aqui e só arredondam para exibir.
 */
export interface AbsorcaoMensal {
  /** Mês relativo (0-based) do primeiro elemento de `pcts`. */
  inicio: number;
  /** % vendido no mês (`inicio` + i). Só o que caiu DENTRO da janela. */
  pcts: number[];
  /** Soma dos % que a curva declara vender — 100 numa curva íntegra. */
  pctTotal: number;
  /** Parte de `pctTotal` que caiu fora da janela e não entrou em `pcts`. */
  pctDescartado: number;
  /** Meses relativos com % descartado — alimenta a mensagem de diagnóstico. */
  mesesDescartados: number[];
}

/**
 * Distribui a absorção (% de vendas) mês a mês, em meses RELATIVOS do projeto.
 * Retorna { inicio, pcts } onde pcts[i] é o % vendido no mês (inicio + i),
 * ou null se o cronograma for insuficiente.
 *
 * Modelo vigente (#108): apenas **Distribuído** em 4 períodos —
 * Pré-lançamento (bloco `pre_lancamento`), Lançamento (bloco `lancamento`),
 * Durante a obra (bloco `obra`) e Pós-chaves (derivado = 100 − p1 − p2 − p3).
 * Cada bloco espalha seu % uniformemente pela faixa.
 *
 * #430: o bloco persistido do 4º período continua gravado com
 * `evento: 'pos_obra'` — é dado em coluna `json`, e o backend o reconhece por
 * esse nome ao excluí-lo da soma informada (`backend/rotas/avancado.ts:217`).
 * Renomeá-lo seria mudança de DADO, com migração; o que a #430 renomeia é o
 * identificador em memória. O `pct` desse bloco nunca é lido PELO MOTOR — o 4º
 * período é sempre derivado. (`scripts/conferir-estudo.ts` o lê de propósito,
 * justamente para comparar o gravado com o derivado; é conferência, não cálculo.)
 *
 * Compat: `personalizado` (dado legado) usa `absorcao.meses`; qualquer outro
 * modo cai em `linear` (uniforme por todo o período de absorção).
 *
 * #429: a saída carrega também a CONSERVAÇÃO da curva — ver `AbsorcaoMensal`.
 */
export function absorcaoMensal(
  absorcao: any,
  crono: EventoCrono[],
): AbsorcaoMensal | null {
  const modo = absorcao?.modo ?? 'linear';
  const blocos = Array.isArray(absorcao?.blocos) ? absorcao.blocos : [];
  // #226: a duração do Pós-chaves não é lida do evento pos_obra nem do
  // `duracao_meses` legado de um bloco — é a constante `APOS_CHAVES_MESES`.
  const periodo = janelaVendasDaCurva(absorcao, periodoAbsorcao(crono));
  if (!periodo) return null;
  const tamanho = periodo.fim - periodo.inicio + 1;
  const pcts = new Array<number>(tamanho).fill(0);
  let pctTotal = 0;
  let pctDescartado = 0;
  const mesesDescartados: number[] = [];

  if (modo === 'personalizado' && Array.isArray(absorcao?.meses)) {
    // #429: o ponto fora da janela derivada CONTINUA não sendo computado (a
    // camada denuncia, não corrige — item 4 do Comportamento esperado), mas
    // deixa de sumir sem rastro: entra em pctDescartado/mesesDescartados,
    // que é o dado BRUTO de que `validarProduto` precisa. Derivar a checagem
    // de `pcts` seria autoconsistente: `pcts` já é a saída truncada.
    for (const m of absorcao.meses) {
      const mes = n(m?.mes);
      const pct = n(m?.pct);
      pctTotal += pct;
      const idx = mes - periodo.inicio;
      if (idx >= 0 && idx < tamanho) { pcts[idx] += pct; continue; }
      if (pct === 0) continue; // ponto vazio fora da janela não perde venda nenhuma
      pctDescartado += pct;
      mesesDescartados.push(mes);
    }
    return { inicio: periodo.inicio, pcts, pctTotal, pctDescartado, mesesDescartados };
  }

  if (modo === 'distribuido') {
    const faixas = faixasAbsorcao(crono);
    if (!faixas) return null;
    const espalhar = (faixa: { inicio: number; fim: number }, pct: number) => {
      pctTotal += pct;
      if (faixa.fim < faixa.inicio) {
        // Faixa vazia (sem Pré-lançamento, ou "Durante a obra" espremida pelo
        // Lançamento — `problemaJanelaDuranteObra`). #429: o % do bloco não
        // tem onde cair; antes evaporava calado, agora é contabilizado.
        if (pct !== 0) pctDescartado += pct;
        return;
      }
      const dur = Math.max(1, faixa.fim - faixa.inicio + 1);
      const porMes = pct / dur;
      for (let m = faixa.inicio; m <= faixa.fim; m++) {
        const idx = m - periodo.inicio;
        if (idx >= 0 && idx < tamanho) { pcts[idx] += porMes; continue; }
        if (porMes === 0) continue;
        pctDescartado += porMes;
        mesesDescartados.push(m);
      }
    };
    espalhar(faixas.pre_lancamento, pctBloco(blocos, 'pre_lancamento'));
    espalhar(faixas.lancamento, pctBloco(blocos, 'lancamento'));
    espalhar(faixas.obra, pctBloco(blocos, 'obra'));
    espalhar(faixas.pos_chaves, pctPosChavesDerivado(blocos));
    return { inicio: periodo.inicio, pcts, pctTotal, pctDescartado, mesesDescartados };
  }

  // linear (fallback): por construção cobre a janela inteira, nada a descartar.
  const porMes = 100 / tamanho;
  pcts.fill(porMes);
  return { inicio: periodo.inicio, pcts, pctTotal: 100, pctDescartado: 0, mesesDescartados: [] };
}

/**
 * #429: quanto da curva o motor efetivamente computa — `pctTotal` menos o que
 * caiu fora da janela. Numa curva íntegra dá 100. É a primeira das duas
 * grandezas da invariante `ABSORCAO_NAO_FECHA`.
 *
 * ⚠️ No modo `personalizado` este número é aritmeticamente igual a `Σ pcts`
 * (todo ponto ou cai dentro, ou é descartado) — quem NÃO é derivável de
 * `pcts` é `pctDescartado`, e é por isso que a invariante olha os dois.
 */
export function pctAbsorcaoEfetivo(abs: AbsorcaoMensal): number {
  return abs.pctTotal - abs.pctDescartado;
}

/** #429: último mês (relativo, 0-based) da janela derivada de absorção. */
export function fimJanelaAbsorcao(abs: AbsorcaoMensal): number {
  return abs.inicio + abs.pcts.length - 1;
}

// ─────────────────────────────────────────────────────────────────
// Custos: resolução de unidade de orçamento (puro — motor reutiliza)
// ─────────────────────────────────────────────────────────────────

export interface ContextoCusto {
  areaPrivativaTotal: number; // soma de área × qtd de todas as tipologias
  areaTerreno: number;        // m² do terreno (Premissas)
  vgvTotal: number;           // VGV somado das linhas de receita (potencial, antes da permuta física)
  /** VGV VENDÁVEL: potencial menos a permuta física, em precisão plena — a
   * mesma grandeza que o motor publica como `vgvVendavel`. É a base de
   * `pct_vgv`. Obrigatório de propósito: quem monta o contexto e esquece vira
   * erro de compilação, não um % calculado sobre a base errada. */
  vgvVendavel: number;
  receitaTotal?: number;      // receita líquida (VGL) — para pct_receita
  totalObra?: number;         // total do grupo Obra (excl. linhas pct_obra) — para pct_obra
  /** Receita RECEBIDA: Σ do recebimento bruto, com juros de tabela — a mesma
   * grandeza que o motor publica como `receitaBruta`. Base de `pct_recebido`. */
  receitaRecebida?: number;
  /** Custo de construção: linhas das categorias de `CATEGORIAS_BASE_CONSTRUCAO`,
   * em qualquer grupo — ver `totalConstrucaoCustos`. Base de `pct_constr`. */
  totalConstrucao?: number;
}

/** Área privativa total ((área fechada + área aberta) × quantidade) de todas
 * as tipologias das linhas. #462, Decisão 1: a área aberta ENTRA na área
 * privativa total — é o que a EVI faz (`infoAreaPrivativaTotal` = fechada +
 * aberta) e o que faz o custo em `rs_m2_priv` (`resolverCustoTotal`) e o
 * `precoMedioM2Projeto` (`analise-mercado.ts`) coincidirem com `F6 = F20/F14`.
 * Área aberta ausente/0 reproduz exatamente o total anterior. */
export function areaPrivativaTotalLinhas(linhas: any[]): number {
  return (linhas ?? []).reduce((s, l) =>
    s + (l.tipologias ?? []).reduce((si: number, t: any) =>
      si + (n(t.area_privativa_m2) + n(t.area_privativa_aberta_m2)) * n(t.quantidade), 0), 0);
}

/** #677: área VENDÁVEL total do Avançado — só a parte FECHADA (`area_privativa_m2`),
 * sem a aberta. É irmã de `areaPrivativaTotalLinhas`, não substituta: aquela
 * inclui a aberta de propósito (Decisão 1 da #462, é a base do custo
 * `rs_m2_priv` e não muda). Esta existe porque a convenção C1
 * (`referencia/padrao-incorporacao.md:3095`, "só a fechada é vendável")
 * é a mesma que `proforma.ts` já aplica no Preliminar (`areaVendavel` da
 * Incorporação = `rFech + nrFech`) — sem este helper, a coluna "Área líquida
 * de venda" do Painel significaria "fechada" num nível e "fechada + aberta"
 * no outro.
 *
 * As unidades da permuta física (`unidades_permutadas`, já reservadas pelas
 * linhas de Custos — passe as linhas por `linhasReceitaComPermutaReservada`)
 * saem da área: são entregues ao permutante, não vendidas pelo incorporador.
 * Decisão do dono: só o VGV potencial conta o projeto inteiro. */
export function areaVendavelTotalLinhas(linhas: any[]): number {
  return (linhas ?? []).reduce((s, l) =>
    s + (l.tipologias ?? []).reduce((si: number, t: any) => {
      const qtd = n(t.quantidade);
      const permutadas = Math.min(Math.max(0, n(t.unidades_permutadas)), qtd);
      return si + n(t.area_privativa_m2) * (qtd - permutadas);
    }, 0), 0);
}

/** Converte o orçamento de uma linha de custo para R$ absolutos. */
export function resolverCustoTotal(custo: any, ctx: ContextoCusto): number {
  // #259: para linhas já convertidas, R$ canônico independe da unidade exibida.
  if (custo?.orcamento_valor_canonico !== null && custo?.orcamento_valor_canonico !== undefined
    && Number.isFinite(Number(custo.orcamento_valor_canonico))) return n(custo.orcamento_valor_canonico);
  const valor = n(custo?.orcamento_valor);
  switch (custo?.orcamento_unidade) {
    case 'rs_m2_priv': return valor * n(ctx.areaPrivativaTotal);
    case 'rs_m2_terreno': return valor * n(ctx.areaTerreno);
    case 'pct_vgv': return (valor / 100) * n(ctx.vgvVendavel);
    case 'pct_receita': return (valor / 100) * n(ctx.receitaTotal ?? ctx.vgvTotal);
    case 'pct_obra': return (valor / 100) * n(ctx.totalObra);
    case 'pct_recebido': return (valor / 100) * n(ctx.receitaRecebida);
    case 'pct_constr': return (valor / 100) * n(ctx.totalConstrucao);
    default: return valor; // 'rs'
  }
}

/**
 * Categorias que formam o CUSTO DE CONSTRUÇÃO — a base de `pct_constr`. É a
 * mesma composição do KPI "Custo obras" do Preliminar (construção + decoração
 * + gestão da obra) e deixa de fora o resto do grupo Obras (Outorga,
 * Contingência, Outro), que `pct_obra` inclui.
 */
export const CATEGORIAS_BASE_CONSTRUCAO: readonly string[] = ['Construção', 'Decoração', 'Gestão da obra'];

/**
 * Total do custo de construção (base de `pct_constr`), resolvido com `ctx` —
 * que precisa já trazer `totalObra`, porque a Gestão da obra costuma estar em
 * `pct_obra`. Casa só pela CATEGORIA, em qualquer grupo, como os buckets da
 * Proforma do Avançado: a migração `002` moveu Decoração e Gestão da obra de
 * `obra` para `diretos`, e um estudo dessa época as tem lá. Linhas em `pct_constr` ficam de fora (seriam base de si mesmas),
 * e `excluirId` tira a linha que está sendo convertida PARA `pct_constr`
 * enquanto ela ainda carrega a unidade antiga — o mesmo cuidado do `pct_obra`.
 * Única fonte da base: motor e tela de Custos chamam esta função.
 */
export function totalConstrucaoCustos(linhasCusto: any[], ctx: ContextoCusto, excluirId?: number): number {
  return (linhasCusto ?? [])
    .filter((c) => c && c.id !== excluirId
      && CATEGORIAS_BASE_CONSTRUCAO.includes(c.categoria)
      && (c.orcamento_unidade || 'rs') !== 'pct_constr')
    .reduce((s, c) => s + resolverCustoTotal(c, ctx), 0);
}

// ─────────────────────────────────────────────────────────────────
// Saldo de tipologias nas Fases da Receita (#170)
// ─────────────────────────────────────────────────────────────────

/**
 * Unidades da tipologia ainda DISPONÍVEIS quando se chega na alocação `alocId`
 * — a coluna "Total" da tabela de alocações. É o balanço cumulativo de cima
 * para baixo: quantidade do catálogo menos tudo que as alocações ANTERIORES da
 * mesma tipologia já venderam, em qualquer fase anterior (a linha `alocId` não
 * entra na conta). O "Saldo" da linha é este total menos as unidades dela.
 *
 * A ordem é a que o backend devolve — fases por `ordem`, alocações na ordem da
 * fase — e é parte do contrato: mudá-la muda o resultado de cada linha.
 *
 * Alocação não encontrada devolve 0 (a tela não tem o que exibir).
 */
export function totalAntesAlocacao(
  fases: any[],
  tipologias: any[],
  alocId: any,
  tipologiaId: any,
): number {
  const tip = (tipologias ?? []).find((t) => Number(t?.id) === Number(tipologiaId));
  if (!tip) return 0;
  let usado = 0;
  for (const fase of fases ?? []) {
    for (const a of (fase?.alocacoes ?? [])) {
      if (Number(a?.id) === Number(alocId)) {
        return Math.max(0, n(tip.quantidade) - usado);
      }
      if (Number(a?.tipologia_id) === Number(tipologiaId)) {
        usado += n(a?.unidades);
      }
    }
  }
  return 0;
}

/**
 * Tipologias que o seletor de uma alocação pode oferecer como destino. É a
 * regra do servidor para TROCAR a tipologia (a mesma de criar a alocação):
 * o destino precisa ter saldo no estudo inteiro (catálogo − Σ unidades
 * alocadas da tipologia em todas as fases, sem a própria alocação), saldo
 * maior que zero, e que comporte as unidades que a alocação já tem. A
 * tipologia atual sempre aparece. Oferecer destino que o servidor recusa só
 * produz erro depois da escolha.
 */
export function tipologiasDestinoAlocacao(fases: any[], tipologias: any[], aloc: any): any[] {
  const unidades = n(aloc?.unidades);
  return (tipologias ?? []).filter((t) => {
    if (Number(t?.id) === Number(aloc?.tipologia_id)) return true;
    let vendido = 0;
    for (const fase of fases ?? []) {
      for (const a of (fase?.alocacoes ?? [])) {
        if (Number(a?.id) === Number(aloc?.id)) continue;
        if (Number(a?.tipologia_id) === Number(t?.id)) vendido += n(a?.unidades);
      }
    }
    const saldo = n(t?.quantidade) - vendido;
    return saldo > 0 && saldo >= unidades;
  });
}

/**
 * O que a tela aplica da RESPOSTA de um PATCH de alocação. Só a troca de
 * tipologia traz um campo que o servidor decide — o `preco_m2` do destino —,
 * e ele é descartado quando o preço foi editado depois de o pedido sair:
 * a resposta atrasada da troca não desfaz o preço digitado em seguida.
 */
export function camposDoServidorNaAlocacao(
  dados: Record<string, any>, res: any, precoEditadoDepois: boolean,
): Record<string, any> {
  if (dados?.tipologia_id === undefined || res?.preco_m2 === undefined || precoEditadoDepois) return {};
  return { preco_m2: res.preco_m2 };
}

// ─────────────────────────────────────────────────────────────────
// Corretagem de vendas (#121) — custo direto pago no mês da venda
// ─────────────────────────────────────────────────────────────────

/** Categoria da linha obrigatória de Corretagem (1ª linha de Custos Diretos). */
export const CATEGORIA_CORRETAGEM = 'Corretagem de vendas';

/**
 * Identifica a linha de Corretagem de vendas. Ela não tem Distribuição,
 * Cronograma, Início nem Duração: o motor a paga integralmente no mês em que
 * cada unidade é vendida (#121).
 */
export function eCorretagem(custo: any): boolean {
  return custo?.grupo === 'diretos' && custo?.categoria === CATEGORIA_CORRETAGEM;
}

// ─────────────────────────────────────────────────────────────────
// Marketing (#465) — duas categorias, sem categoria única unificada
// ─────────────────────────────────────────────────────────────────

/** Categoria de Marketing dentro do grupo `diretos` (`tela-fluxo-custos.ts`). */
export const CATEGORIA_MARKETING_DIRETOS = 'Marketing & Publicidade';
/** Categoria de Marketing dentro do grupo `indireto` (`tela-fluxo-custos.ts`). */
export const CATEGORIA_MARKETING_INDIRETO = 'Marketing global';

/**
 * Identifica uma linha de Marketing, em QUALQUER um dos dois grupos onde o
 * catálogo de categorias (`tela-fluxo-custos.ts`) a oferece — não há
 * categoria única unificada como em Corretagem/Preço do Terreno. `#465`
 * (Receita líquida de proforma) soma TODAS as linhas que casarem, porque a
 * EVI tem uma única dedução "Marketing" e o app deixa o usuário escolher
 * onde classificar a dela.
 */
export function eMarketing(custo: any): boolean {
  return (custo?.grupo === 'diretos' && custo?.categoria === CATEGORIA_MARKETING_DIRETOS)
    || (custo?.grupo === 'indireto' && custo?.categoria === CATEGORIA_MARKETING_INDIRETO);
}

/** Categoria da linha obrigatória de Preço do Terreno (renomeada de "Compra" no #193). */
export const CATEGORIA_PRECO_TERRENO = 'Preço';

/**
 * Identifica a linha de Preço do Terreno — a única que aceita os modos de
 * distribuição `unit_delivery`/`sales_revenue` do `distribuicao_modo` (#194).
 */
export function ePrecoTerreno(custo: any): boolean {
  return custo?.grupo === 'terreno' && custo?.categoria === CATEGORIA_PRECO_TERRENO;
}

/** Subcategoria canônica de permuta financeira da linha de Preço do Terreno (#257). */
export const SUBCATEGORIA_PERMUTA_FINANCEIRA = 'Permuta financeira';

/**
 * Permuta financeira (#196/#238): a subcategoria "Permuta financeira" da
 * linha de Preço do Terreno — parte do preço paga em % da receita (ou valor
 * fixo), não em caixa; é DEDUÇÃO DA RECEITA, não custo. Movida para aqui
 * (#238) para ser a MESMA checagem usada pelo motor
 * (`frontend/fluxo-caixa-motor.ts`) e pela UI (`tela-fluxo-custos.ts`) — a
 * armadilha A10 (Anexo D) era exatamente a UI classificar por
 * `distribuicao_modo` enquanto o motor classifica por subcategoria.
 */
export function ePermutaFinanceira(custo: any): boolean {
  return ePrecoTerreno(custo) && String(custo?.subcategoria || '') === SUBCATEGORIA_PERMUTA_FINANCEIRA;
}

/** Subcategoria canônica de permuta física da linha de Preço do Terreno (#257). */
export const SUBCATEGORIA_PERMUTA_FISICA = 'Permuta física';

/**
 * #266 (modelo/UI): identifica a linha de Preço do Terreno configurada como
 * permuta física — referencia uma tipologia + quantidade entregue, em vez de
 * um valor em caixa. Cronograma/Início/Duração ficam vazios (a entrega não
 * tem calendário próprio) e a Distribuição é fixa ("Entrega de unidades").
 * O MOTOR que consome `permuta_tipologia_id`/`permuta_quantidade` para
 * valorar a permuta (a base declarada pelo ADR da #266) é o #268 — esta
 * função só identifica a linha para a UI, ainda não afeta `calcularFluxo`.
 */
export function ePermutaFisica(custo: any): boolean {
  return ePrecoTerreno(custo) && custo?.subcategoria === SUBCATEGORIA_PERMUTA_FISICA;
}

/** Categoria da linha obrigatória do grupo Obra (#115/#120). */
export const CATEGORIA_CONSTRUCAO = 'Construção';

/** Categoria canônica do grupo `diretos`: manutenção depois das chaves (bucket próprio na Proforma do Avançado). */
export const CATEGORIA_MANUTENCAO_POS_OBRA = 'Manutenção pós-obra';

/**
 * Linha "Construção" (obrigatória, 1ª do grupo Obra): além da categoria travada
 * (#115), o Cronograma fica fixo em "Obra" e Início/Duração são derivados do
 * cronograma do empreendimento e bloqueados (#120).
 */
export function eConstrucao(custo: any): boolean {
  return custo?.grupo === 'obra' && custo?.categoria === CATEGORIA_CONSTRUCAO;
}

// ─────────────────────────────────────────────────────────────────
// Base financiável do Financiamento à produção (§4.3 de
// referencia/funding-capital-stack.md)
// ─────────────────────────────────────────────────────────────────

/** Outorga onerosa — contrapartida do potencial construtivo, grupo Obra (#180). */
export const CATEGORIA_OUTORGA = 'Outorga';
/** Projetos (arquitetura, complementares) — grupo Custos Diretos. */
export const CATEGORIA_PROJETOS = 'Projetos';
/** Licenças e Aprovações — grupo Custos Diretos; junto com Projetos forma o "Projetos e aprovações" da planilha. */
export const CATEGORIA_LICENCAS = 'Licenças e Aprovações';

/**
 * Uma linha de custo pertence à base financiável PADRÃO do Financiamento à
 * produção? São os quatro grupos que a planilha de referência soma em
 * `Aux Despesas Financiáveis` (`Incorp Individual!BW`):
 *
 *   1. pagamento CASH do terreno — a linha de Preço, exceto as subcategorias
 *      de permuta (física não gera caixa; financeira é dedução de receita,
 *      não desembolso — nenhuma das duas é despesa que o banco financia);
 *   2. custo de construção;
 *   3. outorga;
 *   4. projetos e aprovações.
 *
 * Ficam DE FORA, deliberadamente: impostos, corretagem, marketing, permutas,
 * incorporação e registro, manutenção pós-obra, mobiliário, contingências,
 * gestão e demais indiretos. Todos continuam pesando no fluxo de caixa — só
 * não aumentam a base sobre a qual o banco libera.
 *
 * É só o PADRÃO: a camada pode selecionar outras linhas em
 * `config.custoLinhaIds`, e é essa seleção que prevalece quando existe.
 */
export function eFinanciavelPadrao(custo: any): boolean {
  if (ePrecoTerreno(custo)) return !ePermutaFisica(custo) && !ePermutaFinanceira(custo);
  if (eConstrucao(custo)) return true;
  if (custo?.grupo === 'obra' && custo?.categoria === CATEGORIA_OUTORGA) return true;
  if (custo?.grupo === 'diretos'
    && (custo?.categoria === CATEGORIA_PROJETOS || custo?.categoria === CATEGORIA_LICENCAS)) return true;
  return false;
}

/**
 * Marcos da Obra em meses relativos 0-based, derivados do Cronograma.
 *
 * `mesEntrega` é o ÚLTIMO mês de obra — a mesma definição que o motor de
 * recebíveis já usa (`ehVendaAposChaves`, `pagamentosAteMarco`,
 * `REPASSE_MESES_APOS_ENTREGA`), repetida hoje em seis pontos de
 * `fluxo-caixa-motor.ts`. Este helper é a fonte única para código novo; os
 * seis pontos existentes seguem como estão até uma issue de refatoração.
 *
 * ⚠️ A planilha de referência marca `Chaves` no mês SEGUINTE ao último mês de
 * obra (`Mês = PrazoObra`, com `Obra` valendo `0 ≤ Mês < PrazoObra`). O app
 * adota o último mês de obra, para não ter duas definições de entrega
 * convivendo. A diferença é de um mês e não altera o cenário de referência
 * (o mês das chaves não tem custo financiável nem liberação).
 *
 * Retorna `null` quando não há evento `obra` no cronograma.
 */
export function marcosObra(crono: EventoCrono[]): { inicioObra: number; fimObra: number; mesEntrega: number } | null {
  const obra = crono.find((e) => e.evento === 'obra');
  if (!obra) return null;
  const inicioObra = n(obra.inicio_mes);
  const fimObra = inicioObra + Math.max(1, n(obra.duracao_meses)) - 1;
  return { inicioObra, fimObra, mesEntrega: fimObra };
}

/**
 * Mês do repasse/entrega das chaves (0-based) — o mês SEGUINTE ao último mês
 * de obra (`marcosObra(crono).mesEntrega + 1`). É o marco que o Equity em
 * modo `resultado_final` usa para pagar de uma vez (`funding-motor.ts`), e o
 * mesmo que `REPASSE_MESES_APOS_ENTREGA` usa em `fluxo-caixa-motor.ts` para
 * os recebíveis do cliente — uma fonte só para "quando o repasse acontece".
 * `0` quando o cronograma não tem evento `obra`.
 *
 * ⚠️ **#467 — o `+1` existe para CANCELAR uma segunda divergência, não para
 * corrigi-la.** `!equity!C8 = C6+C7` (lançamento + duração da obra, 1-based)
 * é o mês do repasse NA PLANILHA — e ela define "fim da obra" como o mês
 * SEGUINTE ao último mês de obra (`marcosObra` acima já registra: o app usa
 * o ÚLTIMO mês de obra, um mês antes). As duas convenções erradas SE
 * CANCELAM: o `+1` aqui compensa exatamente a diferença de um mês da
 * definição de entrega, e o golden bate com a planilha porque as duas
 * convenções somam zero, não porque as duas estão certas isoladamente.
 * **Quem "corrigir" a definição de entrega em `marcosObra` (a lacuna nº 15
 * do dossiê, ainda aberta) TEM que mexer neste `+1` no mesmo diff** — do
 * contrário o equity em modo `resultado_final` passa a pagar um mês antes
 * (ou depois) do que deveria, e nenhum teste acusa sozinho, porque o golden
 * do equity usaria a `marcosObra` nova e se moveria junto. Nota completa em
 * `referencia/fluxo-investidor-formulas.md` §4.2.
 */
export function mesRepasse(crono: EventoCrono[]): number {
  const marcos = marcosObra(crono ?? []);
  return marcos ? marcos.mesEntrega + 1 : 0;
}

/**
 * #446 — a forma mínima de uma operação de funding, do ponto de vista de QUEM
 * SÓ PRECISA SABER ATÉ QUANDO ELA MOVIMENTA CAIXA.
 *
 * Declarada aqui, estruturalmente, e não importada de `funding-motor.ts`, por
 * um motivo mecânico: `funding-motor.ts` importa `vplFluxo` de
 * `fluxo-caixa-motor.ts`, e o motor de caixa é quem precisa deste tipo para
 * derivar o horizonte. Importar `OperacaoFunding` de volta fecharia um ciclo
 * de VALOR entre os dois módulos. `OperacaoFunding` satisfaz esta interface
 * estruturalmente — o TypeScript aceita a passagem sem nenhuma conversão.
 */
export interface OperacaoParaHorizonte {
  tipo?: string | null;
  inicio_mes?: number | string | null;
  aporte_meses?: number | string | null;
  distribuir_aporte?: boolean | null;
  periodo_amortizacao_meses?: number | string | null;
  /** #587 — `false` só é válido em `financiamento_producao` (validado no
   * backend). Uma FàP desligada não pode esticar o horizonte: quem filtra é
   * o CHAMADOR (`fluxo-caixa-motor.ts`), não esta função — ela só descreve a
   * forma mínima da operação. */
  ativo?: boolean | null;
}

/**
 * #446 — a janela de uma operação de `divida`, em meses 0-based.
 *
 * ⚠️ **Esta é a ÚNICA fonte da conta.** `simularDivida` (`funding-motor.ts`)
 * consome exatamente este resultado, e o horizonte do fluxo
 * (`calcularFluxo`, `fluxo-caixa-motor.ts`) também. Antes da #446 a conta
 * existia só dentro de `simularDivida`, e o horizonte não a conhecia — era
 * essa ausência que cortava a operação no meio.
 *
 * `fim` é **inclusivo**: a quitação é paga no próprio mês `fim`, então uma
 * série que cubra a operação inteira tem `fim + 1` posições.
 */
export function janelaDivida(op: OperacaoParaHorizonte): { m0: number; nTranches: number; ini: number; fim: number } {
  const distribuir = op.distribuir_aporte === true;
  const nTranches = distribuir ? Math.max(1, Math.floor(n(op.aporte_meses)) || 1) : 1;
  const amort = Math.floor(n(op.periodo_amortizacao_meses));
  const m0 = Math.max(0, Math.floor(n(op.inicio_mes)));
  const ini = m0 + nTranches;
  return { m0, nTranches, ini, fim: ini - 1 + amort };
}

/**
 * #446 — o último mês (0-based, **inclusivo**) em que a operação ainda
 * movimenta caixa. É o termo que faltava no `Math.max` do horizonte.
 *
 * Os tipos não se calculam do mesmo jeito (a `antecipacao_recebiveis` cai na
 * regra de `equity`: as parcelas que ela cede já estão no horizonte, que cobre
 * todo recebível):
 *
 * - **`divida`** — `janelaDivida(op).fim`, a quitação contratual. É o buraco
 *   principal que a #446 fecha: uma amortização de 120 meses dentro de um
 *   horizonte de 48 era simplesmente cortada.
 * - **`equity`** — `max(inicio_mes, mesRepasse)`. O aporte entra em
 *   `inicio_mes`; o retorno do modo `resultado_final` é pago no mês do
 *   repasse. O repasse já costuma estar coberto pelo cronograma, mas um
 *   aporte lançado depois dele não estava.
 * - **`financiamento_producao`** — `max(inicio_mes, mesRepasse)`, e **só
 *   isso**. A amortização dele é por *cash sweep*, que depende do caixa
 *   disponível, que depende do horizonte: estender o horizonte "até a
 *   quitação" seria circular. Decisão da #446: cobrir só o que é derivável
 *   (as chaves, do cronograma) e deixar saldo residual ser denunciado por
 *   `DIVIDA_FINAL_NAO_ZERA`, que aí passa a ser verdadeiro positivo em vez de
 *   artefato de truncamento. NÃO iterar o motor até convergir.
 */
export function ultimoMesFunding(op: OperacaoParaHorizonte, mesRepasseValor: number): number {
  const m0 = Math.max(0, Math.floor(n(op.inicio_mes)));
  if (op.tipo === 'divida') return Math.max(m0, janelaDivida(op).fim);
  return Math.max(m0, Math.max(0, Math.floor(n(mesRepasseValor))));
}

/**
 * Regime de cronograma de uma linha de custo (#255).
 *
 * Por que existe: esta classificação estava INLINE no render de
 * `tela-fluxo-custos.ts`, repetida IDÊNTICA nas três colunas (Cronograma,
 * Início e Duração). Essa repetição é o mecanismo exato das duas correções
 * parciais que a #255 cita — a #120 tratou só a linha Construção, a #167 tratou
 * só o Início. Quem corrige uma coluna e esquece as outras reproduz o histórico.
 *
 * É também a única parte da matriz de ancoragem SENSÍVEL AO GRUPO: as funções
 * do backend (`ancorarLinhaCusto`, `resolverTravamentoCusto`) não recebem
 * `grupo`, e por isso a matriz por aba é redundante lá — mas não aqui.
 *
 * A ordem das condições é a do código original, e é significativa: Corretagem
 * antes de Permuta, Permuta antes de Construção, Construção antes de
 * fase-âncora. Alterá-la muda comportamento.
 *
 *  · `sem_cronograma` — não tem calendário próprio. Corretagem segue as vendas
 *    (#121); permuta física/financeira e Preço do Terreno distribuído por
 *    `unit_delivery`/`sales_revenue` seguem a curva que os define (#194).
 *  · `fixo_obra`      — Construção: presa ao evento Obra, sem seletor (#120).
 *  · `fase_ancora`    — ancorada numa fase do Cronograma (#167).
 *  · `evento_fixo`    — ancorada num dos eventos fixos.
 *  · `customizado`    — início e duração livres.
 */
export type RegimeCronograma =
  | 'sem_cronograma' | 'fixo_obra' | 'fase_ancora' | 'evento_fixo' | 'customizado';

export function regimeCronogramaLinha(custo: any): RegimeCronograma {
  if (eCorretagem(custo)) return 'sem_cronograma';
  if (ePermutaFisica(custo) || ePermutaFinanceira(custo)
    || (ePrecoTerreno(custo) && custo?.distribuicao_modo && custo.distribuicao_modo !== 'fixo')) {
    return 'sem_cronograma';
  }
  if (eConstrucao(custo)) return 'fixo_obra';
  if (custo?.fase_ancora_id) return 'fase_ancora';
  // Legado sem o campo cai em `customizado`, que é o default histórico.
  if ((custo?.cronograma_evento || 'customizado') !== 'customizado') return 'evento_fixo';
  return 'customizado';
}

/**
 * #473: implementação comum de "VGV VENDIDO mês a mês" — o VGV de cada linha
 * (calculado por `vgvDaLinha`, que decide a base) é repartido pela própria
 * curva de absorção da linha. Meses RELATIVOS 0-based, `prazoTotal` posições;
 * vendas fora do horizonte são ignoradas, e linhas sem VGV ou com cronograma
 * insuficiente não contribuem. Privada — as duas bases exportadas abaixo são
 * a API pública, para que o nome da função já diga qual VGV está sendo usado
 * (#227 pedia essa distinção explícita; ficou pela metade até aqui).
 */
function vgvVendidoMensalPor(
  linhasReceita: any[],
  crono: EventoCrono[],
  prazoTotal: number,
  vgvDaLinha: (tipologias: any[]) => number,
): number[] {
  const saida = new Array<number>(Math.max(prazoTotal, 0)).fill(0);
  for (const l of linhasReceita ?? []) {
    const vgv = vgvDaLinha(l?.tipologias ?? []);
    if (vgv <= 0) continue;
    const abs = absorcaoMensal(l?.absorcao ?? { modo: 'linear' }, crono);
    if (!abs) continue;
    for (let i = 0; i < abs.pcts.length; i++) {
      const idx = abs.inicio + i; // mês 0-based coincide com o índice
      if (idx >= 0 && idx < saida.length) saida[idx] += (vgv * abs.pcts[i]) / 100;
    }
  }
  return saida;
}

/**
 * VGV BRUTO vendido mês a mês — inclui a fatia de permuta física (`vgvLinha`,
 * a tipologia inteira). Base do Preço do Terreno em `distribuicao_modo:
 * 'sales_revenue'`; a Corretagem e o `pct_vgv` usam a base vendável.
 */
export function vgvVendidoBrutoMensal(
  linhasReceita: any[],
  crono: EventoCrono[],
  prazoTotal: number,
): number[] {
  return vgvVendidoMensalPor(linhasReceita, crono, prazoTotal, vgvLinha);
}

/**
 * VGV VENDÁVEL vendido mês a mês — exclui a fatia de permuta física
 * (`vgvVendavelLinha`), a mesma base de `vendaBrutaContratadaMensal` (baixa de
 * estoque). Base única da Corretagem.
 */
export function vgvVendidoVendavelMensal(
  linhasReceita: any[],
  crono: EventoCrono[],
  prazoTotal: number,
): number[] {
  return vgvVendidoMensalPor(linhasReceita, crono, prazoTotal, vgvVendavelLinha);
}

/**
 * #442: o dinheiro de uma linha de custo para EXIBIR num seletor, quando quem
 * exibe não tem as grandezas de ligação para converter unidade.
 *
 * O seletor de base financiável do Funding lia `orcamento_valor` cru — a mesma
 * coluna que a #442 mostrou congelada — e rotulava "R$ 0,24" um custo de
 * quatrocentos mil reais — e a coluna pode estar em qualquer unidade, então lê-la
 * como R$ é errado por construção, não só quando ela está congelada.
 *
 * A fonte certa é o total que o MOTOR aplica. `calcLinhas` é `calc.linhasCusto`,
 * já resolvido; permuta física e financeira não entram lá (#268), e para elas o
 * canônico é a fonte — exceto na permuta FÍSICA, em que o backend zera os dois
 * campos de propósito (`backend/rotas/avancado.ts:1394-1397`), e aí não há
 * dinheiro nenhum a mostrar. Exceção: linha `pct_vgv` sem canônico, com
 * contexto — o R$ é o percentual nominal × a base vendável do contexto.
 * Sem canônico, a coluna crua só é R$ quando a
 * unidade é `rs`; nas demais devolve `null`, para o chamador não afirmar um
 * número que não sabe.
 */
export function dinheiroParaRotulo(
  custo: any,
  calcLinhas: Array<{ id: any; total: number }>,
  ctx: ContextoCusto | undefined,
): number | null {
  const doMotor = (calcLinhas ?? []).find((l) => l.id === custo?.id);
  if (doMotor) return doMotor.total;
  const canonico = custo?.orcamento_valor_canonico;
  if (canonico !== null && canonico !== undefined && canonico !== '' && Number.isFinite(Number(canonico))) {
    return Number(canonico);
  }
  const bruto = custo?.orcamento_valor;
  // Linha em % do VGV sem canônico (o que a migração deixa) e fora do motor:
  // com o contexto, o R$ é o valor NOMINAL (% × base de `pct_vgv`), o mesmo que
  // o canônico dava antes da migração. Para a permuta financeira o motor aplica
  // o % sobre o recebimento com deduções; o rótulo não afirma essa conta.
  // Sem contexto, não afirma número.
  if (ctx && custo?.orcamento_unidade === 'pct_vgv'
    && bruto !== null && bruto !== undefined && bruto !== '' && Number.isFinite(Number(bruto))) {
    return resolverCustoTotal(custo, ctx);
  }
  if ((custo?.orcamento_unidade || 'rs') !== 'rs') return null;
  if (bruto === null || bruto === undefined || bruto === '' || !Number.isFinite(Number(bruto))) return null;
  return Number(bruto);
}

// ─────────────────────────────────────────────────────────────────
// Linhas obrigatórias (semeadura) — catálogo ÚNICO, lido pela tela E pelo
// backend
// ─────────────────────────────────────────────────────────────────

export interface LinhaObrigatoria { categoria: string; posicao: number; unidade?: string }

/**
 * Linhas obrigatórias por grupo (na ordem declarada): sempre nas primeiras
 * posições ao abrir a aba Custos pela primeira vez — a linha inexistente é
 * criada automaticamente (`_garantirLinhasObrigatorias` em
 * `tela-fluxo-custos.ts`), com `unidade` fixando a unidade de orçamento na
 * criação. #335: não travam categoria/remoção depois de criadas — são só a
 * semeadura inicial.
 *
 * Mora aqui, e não na tela, porque o `POST /estudos/:id/avancado/custos` usa o
 * MESMO catálogo para ser idempotente na semeadura (#802): duas execuções
 * concorrentes da semeadura (duas abas, remontagem do componente) criavam duas
 * linhas "Preço". Um espelho no backend teria de ser mantido à mão; importando
 * daqui (módulo sem dependências), o CATÁLOGO é um só. O predicado não é
 * idêntico: a tela confere a existência só por grupo + categoria (qualquer
 * subcategoria), o servidor só conta como ocupante a linha sem subcategoria.
 * A tela é a mais exigente para CRIAR: só pede a linha quando não existe
 * nenhuma da categoria no grupo, e aí o servidor também não acha ocupante.
 *
 * A migração 002 moveu "Gestão da obra" de `obra` para `diretos` — este mapa
 * só declara o que hoje é exigido em cada grupo. Não redeclarar "Gestão da
 * obra" aqui: fazia a semeadura recriar, em `obra`, uma linha que a migração
 * já tinha movido para `diretos` — a origem da duplicação indeletável do #178
 * (a categoria existia, só que no grupo errado, então a checagem de
 * existência falhava sempre).
 */
export const LINHAS_OBRIGATORIAS: Readonly<Record<string, readonly LinhaObrigatoria[]>> = {
  // Preço: 1ª linha de Custos do Terreno — todo estudo tem aquisição do
  // terreno (#180; renomeada de "Compra" no #193).
  terreno: [
    { categoria: 'Preço', posicao: 0 },
  ],
  obra: [
    { categoria: CATEGORIA_CONSTRUCAO, posicao: 0 },
  ],
  // Corretagem de vendas: 1ª linha de Custos Diretos, sempre em % VGV (#121).
  diretos: [
    { categoria: CATEGORIA_CORRETAGEM, posicao: 0, unidade: 'pct_vgv' },
  ],
};

/**
 * Subcategoria ausente: `null`, `undefined` ou texto em branco — a mesma regra
 * de `subcategoriaPrecoValida` no backend, que aceita só-espaços como "sem
 * subcategoria". Sem o `trim`, dois POSTs com `subcategoria: '   '` passavam
 * pela guarda de idempotência e criavam duas linhas equivalentes à semeadura.
 */
function semSubcategoria(subcategoria: unknown): boolean {
  return subcategoria === null || subcategoria === undefined || String(subcategoria).trim() === '';
}

/**
 * A linha é a SEMEADURA de uma obrigatória: categoria do catálogo no grupo
 * dela, e sem subcategoria. Linha com subcategoria (a 2ª "Preço" de permuta
 * física/financeira, #444) não é semeadura e não entra na chave de
 * idempotência. A chave é PARECIDA com a `grupo::categoria::subcategoria` de
 * `validarCustosDuplicados`, mas não idêntica: aqui subcategoria só com espaços
 * conta como ausente (o `trim`), lá ela é uma chave própria. Uma linha legada
 * com `'   '` e outra sem subcategoria são a mesma semeadura para o servidor
 * (que devolve a mais antiga) e duas chaves distintas para o alerta.
 */
export function eSemeaduraObrigatoria(linha: any): boolean {
  const doGrupo = LINHAS_OBRIGATORIAS[linha?.grupo] ?? [];
  return semSubcategoria(linha?.subcategoria) && doGrupo.some((o) => o.categoria === linha?.categoria);
}

/**
 * Imposto sobre a receita do estudo Avançado, já resolvido para o motor.
 *
 * #834 (decisão do dono, 2026-11-22): o Avançado tem DOIS regimes, e nenhum
 * deles é "sem imposto":
 *  · `ret`    — RET (patrimônio de afetação), alíquota `estudos.ret_pct`
 *               (padrão 4 %);
 *  · `padrao` — o imposto padrão do estudo, alíquota `estudos.imposto_percentual`
 *               (a mesma coluna que o Preliminar usa fora do RET).
 * O regime é escolhido por `estudos.considerar_ret`. A base é a mesma nos
 * dois: a receita recebida, mês a mês (`impostoMensal` em
 * `fluxo-caixa-motor.ts`). O nome do campo do motor (`FluxoConfig.ret`) ficou
 * por compatibilidade — ele carrega o imposto de qualquer um dos regimes.
 *
 * `ativo` só é `false` em estado legado ou montado à mão; o resolvedor abaixo
 * devolve sempre `ativo: true`. `regime` ausente é lido como `ret`.
 */
export interface ImpostoReceita {
  ativo: boolean;
  pct: number;
  regime?: 'ret' | 'padrao';
}

/** Percentual lido da rota: número finito ≥ 0, senão o substituto. */
function pctOu(v: unknown, substituto: number): number {
  if (v === null || v === undefined || v === '') return substituto;
  const x = Number(v);
  return Number.isFinite(x) && x >= 0 ? x : substituto;
}

/**
 * #834: a ÚNICA tradução de `GET /estudos/:id/avancado/parametros` para o
 * imposto que o motor aplica. Toda tela que monta `FluxoConfig` chama esta
 * função — nenhuma remonta `{ ativo, pct }` à mão, senão uma delas volta a
 * zerar o imposto fora do RET (a trava é `imposto-avancado.test.ts`).
 *
 * Rota com erro (ou sem resposta) → `undefined`: o motor não deduz nada, o
 * mesmo comportamento de antes para a falha de carga. Fora do RET sem
 * alíquota gravada → alíquota 0 (não se inventa um padrão aqui: o padrão da
 * coluna vive no `schema.json`).
 */
export function impostoDoEstudoAvancado(params: any): ImpostoReceita | undefined {
  if (!params || params.erro || params._http) return undefined;
  if (params.considerar_ret === true) {
    return { regime: 'ret', ativo: true, pct: pctOu(params.ret_pct, 4) };
  }
  return { regime: 'padrao', ativo: true, pct: pctOu(params.imposto_percentual, 0) };
}

/** #834: teto de uma alíquota de imposto sobre a receita, em %. O piso é 0. */
export const TETO_ALIQUOTA_IMPOSTO = 100;

// ─────────────────────────────────────────────────────────────────
// Velocidade de vendas dos cenários do Avançado (#971)
// ─────────────────────────────────────────────────────────────────

/**
 * A janela de vendas de uma curva: a do cronograma (`periodo`) e, só para a
 * curva de CENÁRIO marcada com `janelaLivre` (modo `personalizado`), do mesmo
 * início até o último mês com venda. Uma velocidade negativa alonga as vendas além
 * da janela de sempre (fim da obra + pós-chaves), e sem a extensão o que
 * passasse do fim seria descartado — vendas sumindo do cenário.
 *
 * `janelaLivre` só existe em memória: é escrito por `curvaComVelocidade` e
 * nunca gravado. Curva sem a marca tem exatamente a janela de antes.
 */
export function janelaVendasDaCurva(
  absorcao: any,
  periodo: { inicio: number; fim: number } | null,
): { inicio: number; fim: number } | null {
  if (!periodo) return null;
  if (absorcao?.modo !== 'personalizado' || absorcao?.janelaLivre !== true || !Array.isArray(absorcao?.meses)) {
    return periodo;
  }
  // Termina na ÚLTIMA venda, para os dois lados: estende além da janela do
  // cronograma (velocidade negativa) e também encurta, para a janela de 12 meses
  // de pós-chaves do modo `personalizado` não esticar o horizonte com meses vazios.
  let fim = -Infinity;
  for (const m of absorcao.meses) if (n(m?.pct) !== 0 && n(m?.mes) > fim) fim = n(m?.mes);
  return { inicio: periodo.inicio, fim: Number.isFinite(fim) && fim >= periodo.inicio ? fim : periodo.fim };
}

/**
 * Faixa aceita da velocidade de vendas, em %: de −90% (prazo de vendas 10× o do
 * estudo; −100% pararia as vendas) a +500% (prazo 1/6). É a MESMA faixa que a
 * API grava (`erroVelocidadeVendas` em `backend/rotas/avancado.ts`); a tela
 * limita os controles a ela.
 */
export const VELOCIDADE_VENDAS_MIN = -90;
export const VELOCIDADE_VENDAS_MAX = 500;

/** A velocidade é um número finito dentro de [`VELOCIDADE_VENDAS_MIN`, `VELOCIDADE_VENDAS_MAX`]. */
export function velocidadeVendasValida(velocidadePct: unknown): boolean {
  return typeof velocidadePct === 'number' && Number.isFinite(velocidadePct)
    && velocidadePct >= VELOCIDADE_VENDAS_MIN && velocidadePct <= VELOCIDADE_VENDAS_MAX;
}

/**
 * A curva de vendas de uma linha de receita sob uma velocidade de vendas de
 * `velocidadePct` % (#971, opção B do dono): vende-se `(1 + v)` vezes mais por
 * mês, e o prazo de vendas vira `prazo ÷ (1 + v)`. A FORMA da curva se mantém:
 * é a mesma curva com o relógio acelerado ou desacelerado.
 *
 * Conta: sobre o trecho ativo `p` (da primeira à última venda — o início das
 * vendas não se move), com `F(x)` o % acumulado até `x` meses (linear dentro do
 * mês) e `k = 1 + v`, o mês `j` novo vende `F((j+1)·k) − F(j·k)`. A soma
 * continua a da curva base — a que `absorcaoMensal` devolve, já limitada à
 * janela do cronograma; prazo novo fracionário deixa o último mês parcial.
 *
 * Devolve uma curva `personalizado` com `janelaLivre` (ver
 * `janelaVendasDaCurva`), ou a `absorcao` recebida, intacta, quando a
 * velocidade é 0, inválida (fora da faixa — a API e a tela não a deixam
 * chegar aqui), ou a curva não tem venda.
 */
export function curvaComVelocidade(absorcao: any, crono: EventoCrono[], velocidadePct: number): any {
  if (velocidadePct === 0 || !velocidadeVendasValida(velocidadePct)) return absorcao;
  const abs = absorcaoMensal(absorcao ?? { modo: 'linear' }, crono);
  if (!abs) return absorcao;
  const primeiro = abs.pcts.findIndex((x) => x !== 0);
  if (primeiro < 0) return absorcao;
  let ultimo = abs.pcts.length - 1;
  while (ultimo > primeiro && abs.pcts[ultimo] === 0) ultimo--;
  const p = abs.pcts.slice(primeiro, ultimo + 1);
  const acumulado = (x: number): number => {
    const t = Math.max(0, Math.min(p.length, x));
    const i = Math.floor(t);
    let s = 0;
    for (let q = 0; q < i; q++) s += p[q];
    return i < p.length ? s + p[i] * (t - i) : s;
  };
  const k = 1 + velocidadePct / 100;
  // Tolerância contra o erro de ponto flutuante que faria nascer um mês extra com ~0%.
  const meses = Math.max(1, Math.ceil(p.length / k - 1e-9));
  const novos: { mes: number; pct: number }[] = [];
  for (let j = 0; j < meses; j++) {
    novos.push({ mes: abs.inicio + primeiro + j, pct: acumulado((j + 1) * k) - acumulado(j * k) });
  }
  // O último mês fecha com o resto: a soma é a da curva base, sem resíduo de arredondamento.
  const soma = p.reduce((s, x) => s + x, 0);
  novos[novos.length - 1].pct = soma - novos.slice(0, -1).reduce((s, x) => s + x.pct, 0);
  return { modo: 'personalizado', janelaLivre: true, meses: novos };
}

/**
 * O pedaço de linha de receita que `aplicarCenario` troca pela velocidade de
 * vendas: `{ absorcao }` com a curva do cenário, ou `{}` com velocidade 0 — a
 * linha segue exatamente a mesma, sem nem trocar a referência da curva.
 */
export function absorcaoComVelocidade(linha: any, crono: EventoCrono[], velocidadePct: number): { absorcao?: any } {
  if (velocidadePct === 0) return {};
  return { absorcao: curvaComVelocidade(linha?.absorcao, crono, velocidadePct) };
}

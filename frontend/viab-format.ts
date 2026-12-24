// Formatadores compartilhados (pt-BR).
//
// Números usam sempre "." como separador de milhar (Intl pt-BR) — inclusive
// dentro de R$ e m² (bug #1). Porcentagens (bug #5):
//   - fmtPct       → valor CALCULADO: uma casa decimal ("xx,x%").
//   - fmtPctEntrada→ valor de ENTRADA/config: duas casas decimais ("xx,xx%").
//
// #281: todo valor monetário tem 2 casas decimais — contrato C7. A mesma
// função atende tela/PDF (com símbolo) e CSV (sem símbolo, pois o cabeçalho
// já informa R$), evitando uma segunda regra de arredondamento na exportação.
export const CASAS_DECIMAIS_MONETARIAS = 2;

export function fmtR$(v: number, comSimbolo = true): string {
  const opcoes: Intl.NumberFormatOptions = {
    minimumFractionDigits: CASAS_DECIMAIS_MONETARIAS,
    maximumFractionDigits: CASAS_DECIMAIS_MONETARIAS,
  };
  if (comSimbolo) {
    opcoes.style = 'currency';
    opcoes.currency = 'BRL';
  }
  return new Intl.NumberFormat('pt-BR', opcoes).format(v || 0);
}
/**
 * #581 — a PRIMEIRA exceção declarada ao contrato C7 (hoje são cinco: esta,
 * `fmtR$Milhoes`, `celulaInteira`, `fmtR$Mi` e `celulaFluxo` — ver `CLAUDE.md`
 * § Contratos inegociáveis).
 *
 * Decisão do autor em 2026-08-26 (leva Avançado, item 4): "ajustar valores em
 * R$ nos urbi-kpis para não terem casas decimais". Ela vale **só para o valor
 * exibido no card de KPI** — a figura grande que o card publica. Persistência,
 * entrada, motor e as demais tabelas continuam em 2 casas (a Proforma e o Fluxo
 * de Caixa têm as SUAS exceções, `celulaInteira` e `celulaFluxo`).
 *
 * ⚠️ É uma função PRÓPRIA, e não um segundo parâmetro de `fmtR$`, de propósito.
 * Parâmetro opcional espalharia a exceção por um argumento que qualquer
 * chamador pode passar por engano — a classe de defeito que a #449 apagou.
 * Símbolo próprio torna a exceção GREPPÁVEL: `grep -rn 'fmtR\$Kpi'` devolve
 * exatamente onde ela vale, e `frontend/kpi-casas-decimais.test.ts` trava esse
 * inventário por contagem exata, nos dois sentidos.
 *
 * Fora do escopo, de propósito e por decisão registrada no PR da #581:
 *   · o `title` do card "VGV Vendável" (`frontend/fluxo-tabela.ts`), que é uma
 *     LISTA de 6 grandezas de detalhe — leitura precisa, não figura de card;
 *   · os cards de comparação de `frontend/tela-analise-mercado.ts`, que
 *     publicam R$/m² (derivada não monetária, fora do C7) e não estão no
 *     inventário da issue;
 *   · a linha de detalhe `_unidadesTipo` de `frontend/tela-premissas.ts`
 *     ("37 un · R$ 8.513,29/un"), texto corrido SEM caixa dentro do card
 *     Resumo — fica em 2 casas ao lado do card sem centavos, e mudar isso
 *     é decisão do autor (registrada no PR da #581).
 */
export function fmtR$Kpi(v: number): string {
  // Sinal normalizado APÓS o arredondamento: entre -R$ 0,50 (exclusivo) e
  // R$ 0 o Intl arredonda a fração fora mas preserva o sinal, e o card
  // publicaria "-R$ 0" — zero negativo não é um valor de KPI. O critério de
  // "arredonda a zero" é o DO PRÓPRIO Intl (half away from zero): |v| < 0,5.
  // `Math.round` não serve de proxy — `Math.round(-0.5)` é -0 (half toward
  // +∞) e engoliria o "-R$ 1" legítimo da fronteira exata -0,50.
  // (Achados do App de revisão no PR da #581, rodadas 1 e 2.)
  const valor = v || 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(valor) < 0.5 ? 0 : valor);
}

/**
 * Rótulo de barra da **cascata do resultado** (aba Gráficos do Preliminar):
 * R$ em MILHÕES, com UMA casa decimal — `26.540.000` vira `"R$ 26,5"`.
 *
 * ⚠️ É a SEGUNDA exceção declarada ao contrato C7 ("todo valor monetário
 * resultado de fórmula tem 2 casas"), depois de `fmtR$Kpi` (#581). Ela vale
 * **só** para o rótulo que a barra publica: persistência, entrada, motor
 * e as demais tabelas continuam em 2 casas (a Proforma e o Fluxo de Caixa têm as
 * SUAS exceções, `celulaInteira` e `celulaFluxo`) — e o valor exato, com as 2 casas,
 * continua acessível no `title` de
 * cada coluna. Ver `CLAUDE.md` § Contratos inegociáveis.
 *
 * Símbolo próprio, e não um parâmetro de `fmtR$`, pelo mesmo motivo de
 * `fmtR$Kpi`: a exceção precisa ser **greppável**. O inventário de call sites
 * é travado por contagem exata em `frontend/cascata-milhoes.test.ts`.
 *
 * O sinal é normalizado APÓS o arredondamento, como em `fmtR$Kpi`: entre
 * -R$ 50.000 (exclusivo) e R$ 0 o Intl arredonda a fração fora mas preserva o
 * sinal, e a barra publicaria "-R$ 0,0" — zero negativo não é um valor. O
 * critério é o DO PRÓPRIO Intl (half away from zero), aplicado à escala de
 * milhões: |v/1e6| < 0,05.
 */
export function fmtR$Milhoes(v: number): string {
  // `Number.isFinite`, e nao `v || 0`: o `||` engole `NaN` e `undefined` mas
  // deixa `Infinity` passar, e o Intl publica "R$ ∞" na barra. Achado da lente
  // T4 (Kimi) na rodada 1 do PR — o teste dizia cobrir "entrada nao finita" e
  // exercitava so `NaN`.
  const milhoes = (Number.isFinite(v) ? v : 0) / 1e6;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.abs(milhoes) < 0.05 ? 0 : milhoes);
}

/**
 * Valor em **R$ milhões, com uma casa e o sufixo "mi"**: `20_100_000` sai
 * `R$ 20,1 mi`; `1_234_500_000` sai `R$ 1.234,5 mi`.
 *
 * ⚠️ É a QUARTA exceção declarada ao contrato C7 ("todo valor monetário
 * resultado de fórmula tem 2 casas"). Decisão do dono para o Funding (as
 * linhas de operação, os totais e a torre da Estrutura de capital) e para a tela
 * de Estudos (o VGV do cartão e o total do filtro). Vale **só** ali: o detalhe
 * aberto da linha e as demais tabelas seguem em reais cheios, com 2 casas. É
 * arredondamento de EXIBIÇÃO; persistência, entrada e motor não mudam.
 *
 * Símbolo próprio pelo mesmo motivo das outras três exceções: a exceção precisa
 * ser **greppável**. O inventário de call sites é travado por contagem exata em
 * `frontend/funding-milhoes.test.ts`.
 *
 * Diferente do formatador da cascata, valor NÃO finito sai `—`: num KPI sem
 * base, publicar zero seria dado falso. O sinal é normalizado APÓS o
 * arredondamento, pelo critério do próprio Intl (half away from zero) na escala
 * de milhões: |v| < 50.000 sai `R$ 0,0 mi`, nunca `-R$ 0,0 mi`. O espaço antes
 * de "mi" é não separável, como o que o Intl põe depois de "R$".
 */
export function fmtR$Mi(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const milhoes = v / 1e6;
  const texto = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.abs(milhoes) < 0.05 ? 0 : milhoes);
  return `${texto} mi`;
}

/**
 * Célula da coluna **R$ da Proforma** — Preliminar e Avançado, tela, tabela de
 * sensibilidade, CSV e PDF —, em **inteiros**: `283.411.826,35` sai
 * `283.411.826`; `(11.336.473,05)` sai `(11.336.473)`.
 *
 * ⚠️ É a TERCEIRA exceção declarada ao contrato C7 ("todo valor monetário
 * resultado de fórmula tem 2 casas"), depois de `fmtR$Kpi` (#581) e
 * `fmtR$Milhoes` (cascata). Pedido do autor em 2026-09-18 (#754): "todos
 * [os valores em R$ do proforma] devem mostrar números inteiros sempre. Isso
 * em qualquer proforma, preliminar ou avançado." Diferente das duas
 * anteriores, esta ALCANÇA a exportação da Proforma (CSV/PDF): elas
 * compartilham `celulaProforma` com a tela, e a paridade tela×arquivo é
 * contrato (`frontend/proforma-ordem-linhas.test.ts`). O que NÃO muda:
 * persistência, entrada, motor, as demais tabelas e os textos de detalhe dentro
 * do card — tudo em 2 casas; o Fluxo de Caixa tem a SUA exceção (`celulaFluxo`).
 *
 * Símbolo próprio, e não um parâmetro de `fmtR$`, pelo mesmo motivo
 * das duas anteriores: a exceção precisa ser **greppável**. O inventário de call sites é travado por
 * contagem exata em `frontend/proforma-inteiros.test.ts`. Não delega para
 * `fmtR$Kpi` de propósito: `kpi-casas-decimais.test.ts` exige exatamente UMA
 * ocorrência dele neste arquivo.
 *
 * A regra de sinal é a de `negativoContabil`, aplicada ao valor
 * JÁ arredondado — como em `fmtR$Kpi`/`fmtR$Milhoes`: uma receita a −0,3
 * arredonda para 0 e sai `0`, nunca `(0)`; custo sai entre parênteses em
 * qualquer sinal, porque a app grava custo como valor positivo, menos quando
 * também publica 0 (`negativoNaProforma`). Sem `sempreExibir`, o que
 * publica 0 (< 0,5) sai vazio.
 */
/**
 * #754: o valor que a coluna R$ da Proforma PUBLICA — o inteiro já arredondado e
 * com o sinal normalizado (−0,3 vira 0, nunca −0). É a fonte única para
 * `celulaInteira` E para as classes de sinal (`pos`/`neg`) das linhas da
 * Proforma: a classe tem de acompanhar o texto exibido, não o valor cru —
 * senão uma receita a −R$ 0,30 publica "0" pintado de vermelho (achado P2 do
 * App do Codex no PR 758). Half away from zero, como o Intl (e `fmtR$Kpi`);
 * `Math.round(-0.5)` daria -0.
 */
export function inteiroExibido(v: number): number {
  const valor = Number.isFinite(v) ? v : 0;
  if (Math.abs(valor) < 0.5) return 0;
  return (Math.sign(valor) * Math.round(Math.abs(valor))) || 0;
}

/**
 * #754 — as colunas DERIVADAS da linha da Proforma (R$/m², % VGV) herdam o
 * sinal do R$ publicado. Quando a coluna R$ publica "0" (|v| < 0,5), o valor
 * cru que alimenta as outras duas perde o SINAL (vira o módulo) — senão a
 * mesma linha mostraria "0" em R$ e "(0)" / "-0,0%" em R$/m² e % VGV, com a
 * classe de sinal da linha (que segue o R$) pintando de positivo um texto com
 * marca de negativo (achado P2 do App do Codex no PR 758, rodada 4). Só o
 * SINAL é normalizado, nunca a magnitude: com um denominador minúsculo
 * (área 0,01 m², VGV de R$ 0,49) a R$/m² e a % VGV de um valor na faixa do
 * zero continuam sendo o número certo ("30", "61,2%"), e um valor POSITIVO
 * na faixa passa intacto — zerar a magnitude publicaria "0,0%" onde a conta é
 * 100% (achado P2 do App na rodada 7). Fora da faixa devolve o valor CRU. Uma
 * função para as três superfícies (Preliminar, Avançado, CSV/PDF), para a
 * regra não divergir por cópia.
 */
export function semZeroNegativo(v: number): number {
  if (!Number.isFinite(v)) return 0;   // mesma guarda de `inteiroExibido`: NaN/Infinity publicam 0
  return inteiroExibido(v) === 0 ? Math.abs(v) : v;
}

/**
 * O parêntese das células da Proforma (R$ e R$/m²): a regra de `negativoContabil`,
 * decidida depois de arredondar. Onde a coluna R$ publica "0" não há despesa a
 * marcar, então nenhuma linha, nem a de custo, sai "(0)".
 */
export function negativoNaProforma(v: number, ehCusto: boolean): boolean {
  return inteiroExibido(v) !== 0 && negativoContabil(v, ehCusto);
}

export function celulaInteira(v: number, opcoes: OpcoesCelula = { comParenteses: true }): string {
  return textoInteiro(v, opcoes);
}

/** O corpo comum das duas células em inteiros: o sinal e o vazio saem do valor já arredondado. */
function textoInteiro(v: number, opcoes: OpcoesCelula, simbolo = ''): string {
  const arredondado = inteiroExibido(v);
  if (!opcoes.sempreExibir && arredondado === 0) return '';
  const abs = simbolo + new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
    .format(Math.abs(arredondado));
  if (!opcoes.comParenteses) return arredondado < 0 ? `-${abs}` : abs;
  return negativoNaProforma(v, !!opcoes.custo) ? `(${abs})` : abs;
}

/**
 * Valor em R$ do **Fluxo de Caixa**, em **inteiros**: `1.234,56` sai `1.235`.
 * Fonte ÚNICA da tabela (tela de Resultados e o fluxo de Cenários), do CSV e do
 * PDF, dos números do cabeçalho dos dois arquivos e do saldo devedor em aberto
 * que acompanha a tabela.
 *
 * ⚠️ É a QUINTA exceção declarada ao contrato C7 ("todo valor monetário resultado
 * de fórmula tem 2 casas"), decisão do dono. É arredondamento de EXIBIÇÃO:
 * persistência, entrada e motor não mudam. O total publicado é o total certo
 * arredondado, nunca a soma dos meses já arredondados, então pode diferir em
 * R$ 1 dela. As porcentagens seguem com uma casa.
 *
 * Símbolo próprio pelo mesmo motivo das outras: a exceção precisa ser
 * **greppável**. O inventário de chamadas é travado por contagem exata em
 * `frontend/fluxo-inteiros.test.ts`.
 *
 * Mês sem movimento sai vazio, e o que arredonda a zero também: −0,30 nunca sai
 * `(0)`. Valor ausente ou não finito sai vazio. `comParenteses: false` é o sinal
 * de menos do CSV, que uma planilha lê como número; `comSimbolo` põe o `R$`.
 */
export function celulaFluxo(v: number, opcoes: OpcoesCelula & { comSimbolo?: boolean } = { comParenteses: true }): string {
  if (opcoes.formato === 'percentual') return v ? fmtPct(v * 100) : '';
  if (opcoes.formato === 'sinal') return v ? 'sim' : '';
  return textoInteiro(v, opcoes, opcoes.comSimbolo ? 'R$\u00a0' : '');
}

export const fmtNum = (v: number, d = 0) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d }).format(v || 0);

// Área em m². Existia montado à mão em cada chamador (`${fmtNum(x)} m²`), o que
// deixava a casa decimal a critério de quem escrevia a linha — e o contrato do
// repo é `decimal(12,2)` para m². Duas casas, como o R$, e o mesmo separador de
// milhar do Intl pt-BR. `null`/`undefined` viram "—", nunca "0,00 m²": zero é um
// terreno de área zero, ausência é ausência, e a tabela precisa distinguir.
export const fmtM2 = (v: number | null | undefined): string =>
  v == null || !Number.isFinite(Number(v))
    ? '—'
    : `${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v))} m²`;

// Porcentagem calculada (resultado de conta): 1 casa decimal, vírgula.
export const fmtPct = (v: number) =>
  `${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v || 0)}%`;

// #571: indicador cujo DENOMINADOR pode ser inválido (ex.: VGV ≤ 0) — o motor
// devolve `null` nesse caso (nunca 0), e aqui vira "—", nunca "0,0%". Mesmo
// padrão de `fmtM2`/`pctAproveitamentoCoef` (#569): ausência de base é
// diferente de "mediu zero". `fmtPct` continua exigindo `number` — quem
// chamá-lo direto com um campo agora `number | null` (`custoObrasVgvPct`,
// `margemLiquidaPct`, `receitaLiquidaSobreVgvPct`) quebra o typecheck, e é
// essa quebra que impede a regressão silenciosa de voltar a exibir "0,0%".
export const fmtPctOuIndef = (v: number | null) => (v === null ? '—' : fmtPct(v));

// Porcentagem digitada pelo usuário / benchmark: 2 casas decimais, vírgula.
export const fmtPctEntrada = (v: number) =>
  `${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0)}%`;

/** `formato` de uma célula não-monetária do Fluxo de Caixa — `percentual`
 * (fração de tempo/base) ou `sinal` (booleano exibido como "sim"/vazio). */
export type FormatoCelula = 'percentual' | 'sinal';

export interface OpcoesCelula {
  /** Notação contábil (parênteses) vs. sinal de menos para negativo. */
  comParenteses: boolean;
  /** Linha de CUSTO: com `comParenteses`, aparece entre parênteses mesmo
   * quando positiva (o app grava custo como valor positivo). */
  custo?: boolean;
  formato?: FormatoCelula;
  /** #567: quando true, o que publica zero sai "0", e não célula vazia. O Fluxo
   * de Caixa usa célula vazia de propósito (mês sem movimento); a Proforma
   * (`celulaProforma`, `frontend/exportar.ts` — a tela a reexporta) controla
   * visibilidade por LINHA (`ocultarSeZero`), não por célula, e uma linha-total
   * que fecha em zero precisa continuar na tabela. */
  sempreExibir?: boolean;
}

/**
 * #567: núcleo da notação contábil — decide só se o valor entra entre
 * parênteses (sem formatar número). Quem a usa é `negativoNaProforma`, que não
 * marca o que publica zero, nas Proformas e no Fluxo de Caixa: linha de
 * CUSTO sempre entre parênteses (a app grava custo como valor positivo, e a
 * notação contábil marca despesa independente do sinal); linha de
 * receita/resultado só entre parênteses quando o valor é REALMENTE negativo
 * — nunca em módulo.
 */
export function negativoContabil(v: number, ehCusto: boolean): boolean {
  return ehCusto || v < 0;
}

// Interpreta um número no formato pt-BR digitado pelo usuário: "." é separador
// de milhar (descartado) e "," é o separador decimal. Vazio/inválido → null.
export function parseNumeroBR(bruto: string | null | undefined): number | null {
  if (bruto == null) return null;
  const s = String(bruto).trim();
  if (s === '') return null;
  const limpo = s.replace(/\./g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
  if (limpo === '' || limpo === '-' || limpo === '.' || limpo === '-.') return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

/**
 * Escapa texto vindo de dado (nome do estudo, tipologia, linha de custo, mensagem, rótulo de mês…)
 * antes de entrar no HTML do PDF, que é escrito por `document.write` numa janela da mesma origem.
 * Única função de escape do documento: todo ponto de interpolação de dado passa por ela.
 */
export function escaparHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}


/**
 * Teto de casas decimais que um CAMPO DE FORMULÁRIO (`viab-num`) mostra, em
 * qualquer unidade (R$, R$/m², % VGV, m², % ALV…). Decisão do autor: o campo
 * nunca exibe mais de 2 casas — nem em repouso, nem ao ganhar foco.
 *
 * É regra de EXIBIÇÃO. O valor que o campo carrega continua exato: um % VGV
 * derivado de um R$ ou de um R$/m² (23,888…) aparece como "23,89", mas o motor
 * segue com a dízima inteira. Só o que a pessoa DIGITA substitui o valor —
 * focar e sair do campo sem digitar não grava nada.
 */
export const CASAS_MAX_CAMPO = 2;

function casasDoCampo(casasDecimais: number, casasMinimas: number): { max: number; min: number } {
  const max = Math.max(0, Math.min(Math.trunc(casasDecimais) || 0, CASAS_MAX_CAMPO));
  const min = Math.max(0, Math.min(Math.trunc(casasMinimas) || 0, max));
  return { max, min };
}

/**
 * O número que o campo vai exibir. O `valor` de um `viab-num` chega como o
 * consumidor o repassa, e o Lit não converte o tipo quando a PROPRIEDADE é
 * atribuída (o `type: Number` só vale para atributo): decimal persistido pode
 * vir do banco como texto (`"1500000.00"`, ponto decimal). Texto numérico
 * válido vira número; vazio, `null` e o resto ficam sem número.
 */
function numeroDoCampo(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// Zero negativo pós-arredondamento (-0,001 → "-0") não é um valor: sai "0".
function semZeroNegativoTexto(s: string): string {
  return /^-[0,.]*$/.test(s) ? s.slice(1) : s;
}

/** Texto do campo em REPOUSO: agrupado (1.234,57), no máximo 2 casas. */
export function textoCampoRepouso(valor: unknown, casasDecimais: number, casasMinimas = 0): string {
  const v = numeroDoCampo(valor);
  if (v == null) return '';
  const { max, min } = casasDoCampo(casasDecimais, casasMinimas);
  return semZeroNegativoTexto(new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: min, maximumFractionDigits: max,
  }).format(v));
}

/**
 * Texto do campo ao GANHAR FOCO: sem separador de milhar (o `parseNumeroBR`
 * trata "." como milhar e o descartaria), vírgula decimal, no máximo 2 casas.
 * Antes, nos campos sem `casas-minimas`, o foco mostrava `String(v)` — a
 * dízima inteira de um valor derivado.
 */
export function textoCampoEdicao(valor: unknown, casasDecimais: number, casasMinimas = 0): string {
  const v = numeroDoCampo(valor);
  if (v == null) return '';
  const { max, min } = casasDoCampo(casasDecimais, casasMinimas);
  return semZeroNegativoTexto(new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: false,
  }).format(v));
}

import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import {
  periodosAnuais, areaPrivativaTotalLinhas, mesRepasse, rotuloMesRelativo,
  impostoDoEstudoAvancado, type EventoCrono, type PeriodoAgregado, type ImpostoReceita,
} from './fluxo-shared.js';
import { visaoInvestidor } from './visao-investidor.js';
import { retornoPorParte, type LinhaParte } from './retorno-por-parte-dados.js';
import { fmtR$, fmtNum, fmtPct, fmtPctOuIndef } from './viab-format.js';
import { proformaAvancado } from './proforma-avancado.js';
import { estiloTabelaProforma, sinalLinhaProformaAv } from './proforma-avancada-tabela.js';
import { calcularFluxo, agregarFluxoPorPeriodos, receitasDoFiltroComPermuta, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { iniciarCartoes } from './cartao-recolhivel.js';
import { graficoFluxoMensal, graficoFluxoAcumulado, seriesEconomicasFluxo } from './fluxo-graficos.js';
import {
  estiloFluxoTabela, fluxoCalcAposFunding, paybackPorPeriodo, kpisFluxo, tabelaFluxo,
  chavesColapso, alternarColapso, controlesFluxo, relatorioReconciliacao,
  tabelaPermutaFisica,
} from './fluxo-tabela.js';
import { AVISO_FUNDING_ILEGIVEL, DEPOIS_DO_FUNDING, saldoDevedorEmAberto } from './fluxo-real.js';
import { exportarFluxoCSV, exportarFluxoPDF } from './exportar.js';
import { exportarDossiePDF } from './dossie.js';
import { podeExportar } from './exportacao-pergunta.js';
import { dossieAvancado } from './dossie-montar.js';
import { carregarComplementosAvancado } from './dossie-carga.js';
import {
  fundingDoEstudo, receitaLiquidaComCorretagemMensal, agregarFundingPorPeriodos,
  type FundingCalc, type FundingNoFluxo, type OperacaoFunding,
} from './funding-motor.js';
import {
  permutaFisicaPorTipologia,
  type Divergencia, type PermutaFisicaTipologia,
} from './fluxo-invariantes.js';
import { divergenciasDoFluxo } from './divergencias-estudo.js';
import {
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  listarFundingOperacoes, listarTipologiasCatalogo,
} from './viabilidade-api.js';

/**
 * #594 · P1 — o ROI GERAL do projeto exibido na aba Análise Financeira.
 *
 * ⚠️ Ela é um ALIAS de propósito, e o alias é a defesa. O corpo é uma linha só
 * (`proformaAvancado(c, area).roiPct`) porque a issue proíbe um segundo ROI:
 * a coluna ROI do Painel de estudos publica esse MESMO `roiPct`
 * (`frontend/tela-dashboard.ts`, `_calcularUmAvancado`), e dois ROIs
 * divergentes para o mesmo estudo é a classe de defeito que a #443 registrou
 * em VGV e Margem.
 *
 * Existir como símbolo exportado dá ao critério de aceite 1 um lugar onde
 * comparar os DOIS caminhos sem montar componente Lit
 * (`frontend/retorno-por-parte.test.ts`). Se alguém trocar o corpo por uma
 * conta própria, a comparação fica vermelha aqui — é o ponto de a função
 * existir, e não de ela ser esperta.
 */
export function roiProjetoAnalise(c: FluxoCalc, areaPrivativa: number): number | null {
  return proformaAvancado(c, areaPrivativa).roiPct;
}

// Sub-tela "Ver Fluxo" (nível Avançado): KPIs, tabela mensal com colunas fixas
// (sticky) + scroll horizontal, e gráficos SVG de fluxo mensal e acumulado.
// Todo o cálculo vem do motor puro (fluxo-caixa-motor). A tabela e os KPIs são
// funções puras compartilhadas (fluxo-tabela), reusadas pela aba Cenários (#56).
// Nada toca o Preliminar.

@customElement('viab-fluxo-ver')
export class ViabFluxoVer extends LitElement {
  @property({ type: Object }) estudo: any = null;

  @state() private carregando = true;
  @state() private calc: FluxoCalc | null = null;
  @state() private colapso: Record<string, boolean> = {};
  @state() private faseFiltro = '';
  /** A leitura das operações de funding falhou: os números são do Livre, e a tela avisa. */
  @state() private fundingIlegivel = false;
  /** View das colunas da tabela e dos gráficos (#127) — sempre uma das duas. */
  @state() private visao: 'mensal' | 'anual' = 'mensal';
  /**
   * #351: qual das sub-abas de Resultados renderizar. Elas compartilham
   * um único carregamento e um único `calcularFluxo` — por isso são uma prop
   * deste componente, e não telas independentes. A Proforma mora no Resumo.
   */
  @property({ type: String }) vista: 'fluxo-caixa' | 'analise' = 'fluxo-caixa';
  // item 2 (referencia/funding-capital-stack.md §10): resultado do
  // Capital Stack, calculado sobre o fluxo mensal.
  // #349: a restrição "só na view Mensal" acabou — o funding entrou na tabela
  // principal e `agregarFundingPorPeriodos` o reagrupa junto com ela na view
  // Anual. Os KPIs seguem lendo só o cálculo mensal, como sempre.
  @state() private operacoes: OperacaoFunding[] = [];
  @state() private fundingCalc: FundingCalc | null = null;
  // #349: o funding projetado nas categorias da tabela principal — substitui a
  // tabela separada "Programa Financeiro (Capital Stack)", removida.
  @state() private funding: FundingNoFluxo | null = null;
  /**
   * #594 — o MESMO par (fluxo, funding), porém SEMPRE sobre o projeto inteiro:
   * sem o filtro de fase que `_recalcular` aplica a `calc`/`fundingCalc`.
   *
   * ⚠️ Ele existe por um achado P1 do App de revisão, e o defeito é sutil: o
   * filtro de fase recorta as linhas de RECEITA e mantém TODOS os custos
   * (`_recalcular`, abaixo). Isso é o certo para a tabela e os gráficos, que
   * mostram a fase escolhida — e é ruína para um indicador que se anuncia como
   * "do projeto": com uma fase selecionada, o ROI da Análise Financeira
   * deixaria de bater com a coluna ROI do Painel de estudos (critério de
   * aceite 1 da issue), e as tranches e o resíduo do incorporador mudariam de
   * valor só porque alguém mexeu num filtro de exibição.
   *
   * Sem filtro os dois pares são o MESMO objeto — nenhum cálculo a mais no
   * caminho comum. Com filtro, roda-se `calcularFluxo` uma segunda vez.
   */
  @state() private calcProjeto: FluxoCalc | null = null;
  @state() private fundingCalcProjeto: FundingCalc | null = null;
  @state() private divergencias: Divergencia[] = [];
  @state() private permutaFisica: PermutaFisicaTipologia[] = [];
  private dados: {
    receitas: any[]; custos: any[]; curvas: any[];
    tipologias: any[]; crono: EventoCrono[]; dataInicio: string | null; taxa: number;
    ret: ImpostoReceita | undefined;
  } | null = null;
  private carregado = false;

  static styles = [estiloPrimitivo, estiloConteudo, estiloFluxoTabela, estiloTabelaProforma, css`
    .graficos { display: flex; flex-direction: column; gap: 16px; margin-top: 16px; }
    .graf svg { display: block; width: 100%; height: auto; min-width: 560px; }
    /* #1036: o desenho tem viewBox de 900 e texto de 9; espremido em 560px no
       celular, os rótulos dos eixos saíam com 6px. Abaixo de 600px o gráfico
       ganha 1000px dentro do próprio scroller e os rótulos voltam a ~10px. */
    @media (max-width: 599px) { .graf svg { min-width: 1000px; } }
    .graf-wrap { overflow-x: auto; }
    /* #632 — mesmo diagnóstico da #595 (frontend/tela-cenarios.ts): a cor de
       cada série do gráfico "Contratação, Receita Bruta, Carteira e Repasse"
       sai DAQUI, e não de uma chave "cor" dentro do dado (ver o comentário de
       seriesEconomicasFluxo, frontend/fluxo-graficos.ts). As quatro custom
       properties abaixo são as que o espelho declara no :host de
       UrbiGraficoBase, na mesma ORDEM em que seriesEconomicasFluxo devolve as
       séries — --urbi-grafico-cor-1 é a 1ª ("Venda líquida contratada"), e
       assim por diante.
       --cor-primaria é um GRADIENTE nas 4 variantes de tema do espelho —
       inválido em contexto de cor de série (IACVT / atributo descartado), a
       mesma falha silenciosa que esta issue diagnostica.
       ⚠️ achado do Codex (rodada 1, PR 651): a variante SÓLIDA
       (--cor-primaria-solida) resolve para o MESMO hex que --cor-info nas 3
       primeiras variantes de tema (#2AA9E0/#0D75A9/#14688F) — a 1ª e a 3ª
       série ficariam com a mesma cor em 3 dos 4 temas. --cor-categoria-1 é um
       dos 8 tokens que o espelho já expõe para series de gráfico (é o próprio
       DEFAULT de --urbi-grafico-cor-1 no :host de UrbiGraficoBase), e não
       colide com --cor-sucesso/--cor-info/--cor-alerta em NENHUMA variante —
       ver o teste de distinção em frontend/fluxo-economico-series.test.ts. */
    .graf urbi-grafico-linha {
      --urbi-grafico-cor-1: var(--cor-categoria-1);
      --urbi-grafico-cor-2: var(--cor-sucesso);
      --urbi-grafico-cor-3: var(--cor-info);
      --urbi-grafico-cor-4: var(--cor-alerta);
    }

    /* #594 — a abertura por parte tem 8 colunas, contra as 2 das tabelas
       acima. A classe .tabela-wrap é o MESMO padrão declarado do Cronograma
       (frontend/tela-fluxo-cronograma.ts): scroller com overflow-x auto, que a
       sonda de render reconhece como intenção do autor e não acusa como
       transbordo. Sem ele, a tabela empurraria a rolagem horizontal do
       DOCUMENTO inteiro numa largura estreita — que é o único transbordo que
       aquela sonda trata como defeito.
       As regras ficam DEPOIS de todo o bloco da #593 de propósito: nenhuma
       delas casa os seletores que frontend/proforma-cores.test.ts confronta
       com o Preliminar, e vir por último garante que também não os sombreia.
       ⚠️ Sem crase nesta prosa: o bloco inteiro mora dentro do template
       literal da tag css, e uma crase aqui FECHA o template — o arquivo
       deixa de parsear. */
    .tabela-wrap table.partes { min-width: 720px; }
    table.proforma tr.parte-incorporador td { font-weight: 700; }
    table.proforma td.vazio { color: var(--cor-texto-sec); }
    table.proforma td.pos { color: var(--cor-sucesso); }
    table.proforma td.neg { color: var(--cor-erro); }
  `];

  updated() {
    if (this.estudo?.id && !this.carregado) {
      this.carregado = true;
      this._carregar();
    }
    // Cartão recolhível (Reconciliação): o primitivo não
    // tem prop para nascer aberto, então o estado inicial é ligado aqui, uma vez por cartão.
    iniciarCartoes(this.renderRoot, this._cartoesIniciados);
  }

  private _cartoesIniciados = new WeakMap<object, string>();

  private async _carregar() {
    this.carregando = true;
    try {
      const [receitas, custos, curvas, crono, params, operacoes, tipologias] = await Promise.all([
        listarReceitasAvancado(this.estudo.id),
        listarCustosAvancado(this.estudo.id),
        listarCurvas(),
        buscarCronogramaAvancado(this.estudo.id),
        buscarParametrosAvancado(this.estudo.id),
        listarFundingOperacoes(this.estudo.id),
        listarTipologiasCatalogo(this.estudo.id),
      ]);
      // Falha de leitura não é "sem funding": a sub-aba avisa (`fundingIlegivel`).
      this.fundingIlegivel = !!operacoes?.erro;
      this.operacoes = operacoes?.erro ? [] : (operacoes.dados || []);
      this.dados = {
        receitas: receitas?.erro ? [] : (receitas.dados || []),
        custos: custos?.erro ? [] : (custos.dados || []),
        curvas: curvas?.erro ? [] : (curvas.dados || []),
        tipologias: tipologias?.erro ? [] : (tipologias.dados || []),
        crono: crono?.erro ? [] : (crono.dados || []),
        dataInicio: params?.erro ? null : (params.data_inicio_projeto ?? null),
        taxa: params?.erro ? 12 : Number(params.taxa_desconto_aa ?? 12),
        // #834: imposto sobre a receita (RET ou imposto padrão do estudo).
        ret: impostoDoEstudoAvancado(params),
      };
      this._recalcular();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao carregar o fluxo', 'erro');
    }
    this.carregando = false;
  }

  /**
   * #594 — o `FluxoConfig` do estudo para um conjunto de linhas de receita.
   * Extraído de `_recalcular` porque a aba Análise Financeira precisa rodar o
   * MESMO cálculo com as receitas do projeto INTEIRO quando há filtro de fase
   * (ver `calcProjeto`). Duplicar o config em vez de extraí-lo faria os dois
   * caminhos divergirem no primeiro campo novo que alguém acrescentasse a um
   * e esquecesse no outro.
   */
  private _configFluxo(receitas: any[]): FluxoConfig {
    const d = this.dados!;
    return {
      dataInicio: d.dataInicio,
      taxaDescontoAa: d.taxa,
      cronograma: d.crono,
      linhasReceita: receitas,
      linhasCusto: d.custos,
      curvas: d.curvas,
      areaTerreno: Number(this.estudo?.terreno_manual_area) || Number(this.estudo?.area_terreno_nucleo) || 0,
      ret: d.ret,
      // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
      // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
      // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
      jurosTabelaAaEstudo: Number(this.estudo?.juros_tabela_aa_padrao) || 0,
      // #446: o horizonte precisa cobrir a quitação das operações, senão a
      // série é cortada e `saldoFinal` exibe um saldo truncado.
      operacoesFunding: this.operacoes,
    };
  }

  /**
   * #594 — a montagem `resultadoFinal → fundingDoEstudo` para UM `FluxoCalc`.
   * Extraída pelo mesmo motivo de `_configFluxo`: ela roda duas vezes quando
   * há filtro de fase, e duas cópias divergiriam. Continua sendo a montagem
   * LOCAL de que fala a nota #474 abaixo — extrair para um método privado
   * deste arquivo não a torna a fonte única que o autor recusou.
   */
  private _fundingDe(calc: FluxoCalc, receitaLiquida: number[]): FundingCalc | null {
    const d = this.dados!;
    const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
    // D8: receita líquida, resultado final e mês do repasse vêm do ESTUDO,
    // não de campos redigitados na aba de Funding — é o que impede a aba de
    // contar uma história diferente da tabela de Resultados.
    return fundingDoEstudo(
      this.operacoes, calc.fluxoMensal, receitaLiquida, resultadoFinal, mesRepasse(d.crono), d.taxa,
      {
        custosRaw: d.custos, linhasCusto: calc.linhasCusto, cronograma: d.crono,
        recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal,
      },
    );
  }

  private _recalcular() {
    if (!this.dados) return;
    const d = this.dados;
    // A permuta física é reservada sobre o estudo INTEIRO antes do filtro de
    // Grupo; senão o motor a descontaria inteira de novo nos Grupos filtrados.
    const filtro = receitasDoFiltroComPermuta(d.receitas, d.custos, this.faseFiltro);
    const receitas = filtro.linhasReceita;
    this.calc = calcularFluxo({ ...this._configFluxo(receitas), permutaJaReservada: filtro.permutaJaReservada });
    // Com o filtro, as linhas JÁ trazem a reserva do estudo inteiro em
    // `unidades_permutadas`. As invariantes de receita recebem então custos
    // vazios, para não reservarem de novo só sobre os Grupos filtrados — o que
    // as faria discordar do motor e acusar um VENDA_BRUTA_NAO_RECONCILIA falso.
    const custosDaReserva = filtro.permutaJaReservada ? [] : d.custos;
    this.fundingCalc = null;
    this.funding = null;
    // #474 (Passos 23–25, D-Q03 2026-08-22): esta montagem
    // (resultadoFinal → fundingDoEstudo) é LOCAL. O app não tem uma função
    // única para essa sequência (`referencia/inteligencia-evi-incorporacao.md:1584-1594`)
    // — cada consumidor remonta à mão, e pode divergir (R-A36). Fonte única
    // foi CONSIDERADA E RECUSADA pelo autor; ver
    // `referencia/fluxo-investidor-formulas.md` §9. Os outros cinco
    // consumidores: frontend/tela-funding.ts · frontend/tela-cenarios.ts
    // · frontend/tela-resumo.ts · scripts/conferir-estudo.ts
    // · frontend/indicadores-ao-vivo.ts.
    //
    // Sem operações de Funding, `fundingDoEstudo` devolve `null` e a tabela
    // não ganha nenhuma linha nova (blast radius zero em estudo sem captação).
    //
    // #445: `receitaLiquida` içada para fora do `if` — a checagem (b) de
    // `validarFunding` (equity em modo permuta_financeira × receita líquida
    // do mês) precisa dela mesmo quando `this.fundingCalc` é `null`. Sem
    // operações a variável fica `undefined` e a checagem simplesmente não
    // roda (não há equity para checar).
    let receitaLiquida: number[] | undefined;
    if (this.operacoes.length > 0) {
      receitaLiquida = receitaLiquidaComCorretagemMensal(this.calc.receitaMensal, this.calc.linhasCusto, d.custos);
      this.fundingCalc = this._fundingDe(this.calc, receitaLiquida);
      this.funding = this.fundingCalc?.noFluxo ?? null;
    }
    // #594 — o par do PROJETO INTEIRO, que a Análise Financeira consome. Sem
    // filtro de fase ele É o par de exibição (mesmo objeto, zero cálculo a
    // mais); com filtro, roda de novo sobre `d.receitas` inteiras. Ver o
    // comentário de `calcProjeto` para o defeito que isto impede.
    if (this.faseFiltro) {
      const cProjeto = calcularFluxo(this._configFluxo(d.receitas));
      this.calcProjeto = cProjeto;
      this.fundingCalcProjeto = this.operacoes.length > 0
        ? this._fundingDe(
            cProjeto,
            receitaLiquidaComCorretagemMensal(cProjeto.receitaMensal, cProjeto.linhasCusto, d.custos),
          )
        : null;
    } else {
      this.calcProjeto = this.calc;
      this.fundingCalcProjeto = this.fundingCalc;
    }
    // Rodada 18, fase 4: a lista mora em `divergencias-estudo.ts`, que a barra
    // de etapas também chama — as duas dizem o mesmo da mesma conta.
    this.divergencias = divergenciasDoFluxo({
      estudo: this.estudo, receitas: d.receitas, receitasDoCalculo: receitas, custos: d.custos,
      custosDaReserva, tipologias: d.tipologias, cronograma: d.crono, imposto: d.ret,
      calc: this.calc, fundingCalc: this.fundingCalc, receitaLiquida,
    });
    // #269: mesma fonte para tela e exportação — computado uma vez aqui.
    this.permutaFisica = permutaFisicaPorTipologia(d.custos, d.tipologias);
  }

  /**
   * Faixas de meses da view Anual (#127) — `null` na view Mensal, em que cada
   * coluna já é um mês. Derivadas da data de início e do prazo do cálculo.
   */
  private _periodos(): PeriodoAgregado[] | null {
    if (this.visao !== 'anual' || !this.calc) return null;
    return periodosAnuais(this.dados?.dataInicio ?? null, this.calc.prazo);
  }

  render() {
    if (this.carregando) return html`<urbi-loading mensagem="Calculando fluxo de caixa..."></urbi-loading>`;
    const c = this.calc;
    if (!c || (c.linhasReceita.length === 0 && c.linhasCusto.length === 0)) {
      return html`
        <urbi-estado-vazio icone="fa-solid fa-money-bill-transfer"
          mensagem="Defina o cronograma, receitas e custos para ver o fluxo de caixa."></urbi-estado-vazio>`;
    }
    // A view (#127) só troca as COLUNAS: `exib` é o mesmo cálculo mensal com as
    // colunas reagrupadas por ano. Os KPIs seguem lendo o cálculo mensal — TIR,
    // VPL, payback e exposição são grandezas do fluxo mês a mês.
    const periodos = this._periodos();
    const exib = periodos ? agregarFluxoPorPeriodos(c, periodos) : c;
    // #349: o funding agora vive DENTRO da tabela principal, então precisa
    // acompanhar a view Anual — a tabela separada só existia na Mensal e
    // sumia ao trocar de view, escondendo o funding sem avisar.
    const fundingExib = this.funding && periodos ? agregarFundingPorPeriodos(this.funding, periodos) : this.funding;
    // #351: as sub-abas de Resultados são leituras do MESMO cálculo — o
    // componente carrega e roda `calcularFluxo` uma vez e a `vista` escolhe o
    // que renderizar, em vez de telas repetindo fetch e motor.
    if (this.vista === 'analise') return this._renderAnaliseFinanceira(c, exib, periodos);
    return html`
      ${this._kpis(c)}
      ${this._renderControles()}
      ${tabelaFluxo(exib, this.dados?.dataInicio ?? null, this.colapso, (ch) => this._t(ch), fundingExib)}
      ${relatorioReconciliacao(this.divergencias)}
      ${tabelaPermutaFisica(this.permutaFisica)}
    `;
  }

  /**
   * Os cards de indicadores da sub-aba Fluxo de Caixa leem a ÚLTIMA linha da
   * tabela — o Fluxo de Caixa depois das despesas financeiras e do funding —,
   * e não o Fluxo de Caixa Livre (pedido do dono). A sub-aba Análise
   * Financeira continua com os indicadores desalavancados: é ela que compara
   * Livre × Fluxo de Caixa. Sem funding as duas linhas são a mesma e
   * `fluxoCalcAposFunding` devolve `c` intacto. Usa o funding MENSAL
   * (`this.funding`), nunca o agregado por ano da view Anual: TIR, VPL,
   * payback e exposição são grandezas do fluxo mês a mês.
   */
  private _kpis(c: FluxoCalc): TemplateResult {
    const final = fluxoCalcAposFunding(c, this.funding, this.dados?.dataInicio ?? null);
    return html`
      ${this.fundingIlegivel ? html`<urbi-banner class="aviso-funding" variante="alerta">${AVISO_FUNDING_ILEGIVEL}</urbi-banner>` : nothing}
      ${kpisFluxo(final, null, this.funding !== null, saldoDevedorEmAberto(this.fundingCalc))}`;
  }

  /** Os argumentos dos dois gráficos de fluxo: a mesma série, o mesmo início e o mesmo agrupamento. */
  private _argsGraficos(exib: FluxoCalc, periodos: PeriodoAgregado[] | null):
    [FluxoCalc, string | null, EventoCrono[], PeriodoAgregado[] | undefined] {
    return [exib, this.dados?.dataInicio ?? null, this.dados?.crono ?? [], periodos ?? undefined];
  }

  /** "Saldo devedor em aberto: R$ …", ao lado de um número depois do funding; nada quando as operações quitam. */
  private _fraseSaldoEmAberto(f: FundingCalc | null): TemplateResult | typeof nothing {
    const saldo = saldoDevedorEmAberto(f);
    return saldo >= 0.01 ? html`<strong>Saldo devedor em aberto: ${fmtR$(saldo)}.</strong>` : nothing;
  }

  /**
   * #351 · aba Análise Financeira — indicadores principais, a diferença
   * explícita entre Fluxo de Caixa Livre (desalavancado, base de TIR/VPL por
   * §8.1) e o Fluxo de Caixa (pós-funding), e os gráficos que antes
   * ficavam empilhados embaixo da tabela.
   */
  private _renderAnaliseFinanceira(
    c: FluxoCalc, exib: FluxoCalc, periodos: PeriodoAgregado[] | null,
  ): TemplateResult {
    const titulo = this.visao === 'anual' ? 'Anual' : 'Mensal';
    const livre = c.fluxoMensal.reduce((s, v) => s + v, 0);
    const real = this.funding ? this.funding.fluxoMensal.reduce((s, v) => s + v, 0) : livre;
    const custoFunding = this.funding
      ? this.funding.linhasSaida.reduce((s, l) => s + l.total, 0) - this.funding.entradas.reduce((s, v) => s + v, 0)
      : 0;
    // #593 — esta tabela é a SEGUNDA `<table class="proforma">` do arquivo, e o
    // seletor das regras de cor é `table.proforma …`: as regras alcançam as duas
    // desde o primeiro commit desta issue, mas o sinal só estava fiado em
    // `_renderProforma`. Sem estas três chamadas, um estudo com Fluxo de Caixa
    // Livre NEGATIVO era pintado de VERDE aqui — `tr.receita td` casa e o
    // override `td.neg` nunca aparecia. Mesma função, mesma decisão do
    // Preliminar (#567): a linha de custo fica sem sinal de propósito, porque
    // ali o negativo é o estado normal.
    // #754: `'centavos'`, porque estas três células publicam `fmtR$` (2 casas),
    // não `celulaInteira` — a classe segue o texto desta tabela, não o da Proforma.
    const sinalLivre = sinalLinhaProformaAv({ tipo: 'receita', valor: livre }, 'centavos');
    const sinalFunding = sinalLinhaProformaAv({ tipo: 'custo', valor: -custoFunding }, 'centavos');
    const sinalReal = sinalLinhaProformaAv({ tipo: 'resultado', valor: real }, 'centavos');
    return html`
      ${kpisFluxo(c)}
      ${this._renderRoiProjeto(this.calcProjeto ?? c)}
      <urbi-card titulo="Fluxo de Caixa Livre × Fluxo de Caixa">
        <div class="tabela-wrap">
        <table class="proforma">
          <tbody>
            <tr class="n0 receita">
              <td>Fluxo de Caixa Livre (sem despesas financeiras)</td>
              <td class="num ${sinalLivre}">${fmtR$(livre)}</td>
            </tr>
            <tr class="n1 custo">
              <td>(-) Efeito líquido do funding (saídas − entradas)</td>
              <td class="num ${sinalFunding}">${fmtR$(-custoFunding)}</td>
            </tr>
            <tr class="n0 resultado">
              <td>= Fluxo de Caixa${this.funding ? ` ${DEPOIS_DO_FUNDING}` : ''}</td>
              <td class="num ${sinalReal}">${fmtR$(real)}</td>
            </tr>
          </tbody>
        </table>
        </div>
        <p class="sec">${this.funding
          ? html`TIR, VPL e Payback continuam <strong>desalavancados</strong> — leem o Fluxo de Caixa Livre,
              para manter comparabilidade entre estruturas de capital.
              ${this._fraseSaldoEmAberto(this.fundingCalc)}`
          : html`Este estudo não tem operações de Funding: sem funding, o Fluxo de Caixa é
              igual ao Livre.`}</p>
      </urbi-card>
      ${this._renderRetornoPorParte()}
      ${this._renderVisaoInvestidor()}
      ${this._renderControles()}
      <div class="graficos">
        <urbi-card titulo="Contratação, Receita Bruta, Carteira e Repasse — ${titulo}">
          <div class="graf-wrap"><div class="graf">
            <urbi-grafico-linha
              formato="moeda"
              legenda="sempre"
              .categorias=${exib.meses}
              .series=${seriesEconomicasFluxo(exib)}
            ></urbi-grafico-linha>
          </div></div>
        </urbi-card>
        <urbi-card titulo="Fluxo de Caixa ${titulo}">
          <div class="graf-wrap"><div class="graf">${graficoFluxoMensal(...this._argsGraficos(exib, periodos))}</div></div>
        </urbi-card>
        <urbi-card titulo="Fluxo de Caixa Acumulado">
          <div class="graf-wrap"><div class="graf">${graficoFluxoAcumulado(...this._argsGraficos(exib, periodos))}</div></div>
        </urbi-card>
      </div>
    `;
  }

  /**
   * #594 · P1 — ROI GERAL do projeto na Análise Financeira.
   *
   * ⚠️ Nenhuma fórmula nasce aqui: o número é `roiProjetoAnalise`, que devolve
   * o `roiPct` de `proformaAvancado` — LITERALMENTE o mesmo valor que a coluna
   * ROI do Painel de estudos publica para este estudo (o caminho de lá está em
   * `frontend/tela-dashboard.ts`, `_calcularUmAvancado`, que também lê
   * `p.roiPct`). Um segundo ROI, calculado aqui com denominador próprio, seria
   * exatamente a divergência entre listagem e tela que a #443 documentou para
   * VGV e Margem — e é o que o critério de aceite 1 da issue existe para
   * impedir. `frontend/retorno-por-parte.test.ts` compara os dois caminhos.
   *
   * As duas linhas de cima existem para o ROI ser AUDITÁVEL na tela: quem lê
   * "18,4%" vê de que resultado e de que investimento ele saiu, sem precisar
   * abrir a Proforma.
   */
  private _renderRoiProjeto(cProjeto: FluxoCalc): TemplateResult {
    // ⚠️ `cProjeto` é `calcProjeto` — o fluxo SEM filtro de fase —, e a área
    // privativa também sai de `dados.receitas` INTEIRAS. As duas pontas têm de
    // ser do mesmo recorte: um ROI de projeto calculado sobre a receita de uma
    // fase e o custo de todas não é o ROI de nada. Ver `calcProjeto`.
    const area = areaPrivativaTotalLinhas(this.dados?.receitas ?? []);
    const p = proformaAvancado(cProjeto, area);
    const roi = roiProjetoAnalise(cProjeto, area);
    // `investimentoTotal <= 0` é estudo sem custo direto nem indireto
    // modelado. Desde a #611, `proformaAvancado`/`roiProjetoAnalise` já
    // devolvem `null` nesse caso (nunca 0 inventado, nunca NaN, nunca
    // Infinity) — `medido` continua o MESMO predicado da divisão
    // (`investimentoTotal > 0`), e por isso é sempre `roi !== null` quando
    // `medido` é verdadeiro; os `!` abaixo dizem exatamente isso ao
    // typechecker, não abrem uma exceção nova.
    const medido = p.investimentoTotal > 0;
    return html`
      <urbi-card titulo="ROI do projeto">
        <div class="tabela-wrap">
        <table class="proforma">
          <tbody>
            <tr class="n1"><td>Resultado</td><td class="num">${fmtR$(p.resultado)}</td></tr>
            <tr class="n1"><td>Investimento (custo direto + indireto)</td><td class="num">${fmtR$(p.investimentoTotal)}</td></tr>
            <tr class="n0 resultado">
              <td>= ROI</td>
              <td class="num roi-projeto ${medido ? (roi! >= 0 ? 'pos' : 'neg') : 'vazio'}">${medido ? fmtPct(roi!) : '—'}</td>
            </tr>
          </tbody>
        </table>
        </div>
        <p class="sec">${medido
          ? html`Mesma fórmula da coluna <strong>ROI</strong> do Painel de estudos — resultado sobre
              custo direto + indireto. Os dois são antes do funding e dão o mesmo número para este estudo.`
          : html`Sem custo direto ou indireto modelado não há denominador: o ROI não é exibido em vez
              de sair como 0,0%.`}
          ${this.faseFiltro
            ? html` O filtro de fase <strong>${this.faseFiltro}</strong> não afeta este card: ele é
                sempre do projeto inteiro.`
            : nothing}</p>
      </urbi-card>
    `;
  }

  /**
   * Visão do investidor: Equity Multiple, Yield e LTV. Sempre do PROJETO
   * INTEIRO (`calcProjeto`/`fundingCalcProjeto`), como os dois cards vizinhos:
   * com filtro de fase `calc` descreve só a fase (receita recortada, custo
   * inteiro) e os indicadores mudariam por causa de um controle de exibição.
   * Nenhuma fórmula nasce aqui — vem toda de `visaoInvestidor`.
   */
  private _renderVisaoInvestidor(): TemplateResult {
    const cProjeto = this.calcProjeto ?? this.calc;
    const v = visaoInvestidor({
      funding: this.fundingCalcProjeto,
      fluxoLivreMensal: cProjeto?.fluxoMensal ?? [],
      exposicaoMaxima: cProjeto?.exposicaoMaxima ?? 0,
      vgvTotal: cProjeto?.vgvTotal ?? 0,
    });
    const cel = (txt: string | null) => txt === null
      ? html`<td class="num vazio">—</td>`
      : html`<td class="num">${txt}</td>`;
    return html`
      <urbi-card titulo="Visão do investidor">
        <div class="tabela-wrap">
        <table class="proforma visao-investidor">
          <tbody>
            <tr class="n0 vi-equity-multiple">
              <td>Equity Multiple</td>
              ${cel(v.equityMultiple === null ? null : `${fmtNum(v.equityMultiple, 2)}×`)}
            </tr>
            <tr class="n0 vi-yield">
              <td>Yield a.a. (sobre a exposição máxima)</td>
              ${cel(v.yieldPct === null ? null : fmtPct(v.yieldPct))}
            </tr>
            ${v.ltvs.length === 0
              ? html`<tr class="n0 vi-ltv"><td>LTV</td>${cel(null)}</tr>`
              : v.ltvs.map((l) => html`
                  <tr class="n0 vi-ltv">
                    <td>LTV — ${l.nome} (${l.tipo === 'divida' ? 'Dívida' : 'Financiamento à produção'})</td>
                    ${cel(l.ltvPct === null ? null : fmtPct(l.ltvPct))}
                  </tr>`)}
          </tbody>
        </table>
        </div>
        <p class="sec">
          <strong>Equity Multiple</strong> = retorno total pago ao equity ÷ aportes de equity
          (1,00× é empatar; "—" sem equity). <strong>Yield</strong> = Fluxo de Caixa Livre médio por
          ano, do início do estudo ao último mês com fluxo livre, ÷ exposição máxima — o app não modela o capital próprio do incorporador, então o
          denominador é o caixa que o projeto de fato precisou ("—" quando o acumulado nunca fica
          negativo). <strong>LTV</strong> = principal liberado de cada dívida ÷ VGV potencial
          ("—" sem dívida ou com VGV potencial zero).
          ${this.faseFiltro
            ? html`O filtro de fase <strong>${this.faseFiltro}</strong> está ligado e <strong>não afeta
                este card</strong>: ele é sempre do projeto inteiro.`
            : nothing}
        </p>
      </urbi-card>
    `;
  }

  /**
   * #594 · P2 e P3 — a ABERTURA POR PARTE: o incorporador e cada tranche de
   * investimento (`divida` e `equity`) criada no Funding.
   *
   * ⚠️ Três decisões que valem mais que o código:
   *
   * 1. **Nenhum indicador de tranche é calculado aqui.** Todos vêm de
   *    `retornoPorParte` (`frontend/retorno-por-parte-dados.ts`), a mesma
   *    função da aba Estrutura de capital do Funding, que lê
   *    `indicadoresOperacao` — é a fonte única e testada, e recalcular aqui criaria a segunda fonte de verdade
   *    (critério de aceite 4).
   * 2. **`financiamento_producao` NÃO é uma parte.** Quem filtra é
   *    `tranchesDeInvestimento`; o porquê está no comentário dela. O custo
   *    dele já está dentro do resíduo do incorporador, que é o parágrafo
   *    seguinte.
   * 3. **O incorporador sai SEM ROI, e a tela diz por quê.** Ele é o resíduo:
   *    o total do Fluxo de Caixa alavancado DO PROJETO INTEIRO — o mesmo
   *    número da linha "= Fluxo de Caixa" do card acima quando não há filtro
   *    de fase (com filtro, aquele card mostra a fase e este continua
   *    mostrando o projeto; a nota do card avisa). Para virar ROI
   *    faltaria o denominador, e o app **não modela** capital próprio do
   *    incorporador; inventar um (a exposição máxima, por exemplo) seria
   *    escolha, não dedução. Publicar "0,0%" ali seria pior que a ausência.
   *    A issue registra isso como saída (a), e as saídas (b)/(c) dependem de
   *    decisão do autor.
   */
  private _renderRetornoPorParte(): TemplateResult {
    // ⚠️ `calcProjeto`/`fundingCalcProjeto`, NUNCA `calc`/`fundingCalc`: com
    // filtro de fase os segundos descrevem a fase escolhida (receita recortada,
    // custo inteiro), e publicar isso como "retorno por parte" faria o resíduo
    // do incorporador e os indicadores de cada tranche mudarem porque alguém
    // mexeu num controle de exibição. Achado P1 do App de revisão; ver o
    // comentário de `calcProjeto`.
    const fundingProjeto = this.fundingCalcProjeto;
    // As linhas saem de `retornoPorParte`, a mesma função que a aba Estrutura de
    // capital do Funding usa: aqui só se formata.
    const [incorporador, ...tranches] = retornoPorParte({
      funding: fundingProjeto,
      fluxoLivreMensal: (this.calcProjeto ?? this.calc)?.fluxoMensal ?? [],
      taxaDescontoAa: this.dados?.taxa ?? 0,
    });
    const dataInicio = this.dados?.dataInicio ?? null;
    const vazio = html`<td class="num vazio">—</td>`;
    return html`
      <urbi-card titulo="Retorno por parte">
        <div class="tabela-wrap">
          <table class="proforma partes">
            <thead>
              <tr>
                <th>Parte</th>
                <th class="num">Investimento</th>
                <th class="num">Retorno total</th>
                <th class="num">Lucro</th>
                <th class="num">MOIC</th>
                <th class="num">TIR a.a.</th>
                <th class="num">VPL</th>
                <th class="num">Payback</th>
              </tr>
            </thead>
            <tbody>
              <tr class="n0 parte-incorporador">
                <td>${incorporador.nome}</td>
                ${vazio}
                <td class="num ${incorporador.retornoTotal >= 0 ? 'pos' : 'neg'}">${fmtR$(incorporador.retornoTotal)}</td>
                ${vazio}${vazio}${vazio}${vazio}${vazio}
              </tr>
              ${tranches.map((p) => this._linhaTranche(p, dataInicio))}
            </tbody>
          </table>
        </div>
        <p class="sec">
          O <strong>incorporador</strong> fica com o resíduo: é o total do Fluxo de Caixa
          alavancado (a linha "= Fluxo de Caixa" acima), depois de servir todo o funding.
          ${this._fraseSaldoEmAberto(fundingProjeto)}
          Ele sai <strong>sem ROI</strong> de propósito — o app não modela o capital próprio
          aportado por ele, então não existe denominador; "0,0%" ali seria um número inventado.
          <strong>MOIC</strong> é múltiplo sobre o capital investido (retorno ÷ investimento:
          1,00× é empatar), e não ROI — a diferença entre os dois é exatamente 1.
          ${this.faseFiltro
            ? html`O filtro de fase <strong>${this.faseFiltro}</strong> está ligado e <strong>não afeta
                este card</strong>: ele é sempre do projeto inteiro. A tabela, os gráficos e o card
                "Fluxo de Caixa Livre × Fluxo de Caixa" acima seguem o filtro.`
            : nothing}
          ${fundingProjeto && tranches.length === 0
            ? html`As operações de <strong>Financiamento à produção</strong> deste estudo não
                aparecem aqui: são crédito bancário atrelado à obra, não uma parte que divide o
                resultado — o custo delas já está dentro do resíduo do incorporador.`
            : nothing}
          ${tranches.length === 0
            ? html`Este estudo não tem tranche de investimento (dívida ou equity):
                o resultado é <strong>100% do incorporador</strong>.`
            : nothing}
        </p>
      </urbi-card>
    `;
  }

  /** Uma tranche da abertura por parte. Só formata: os números e os "—" (`null`) são de `retornoPorParte`. */
  private _linhaTranche(p: LinhaParte, dataInicio: string | null): TemplateResult {
    const cel = (v: number | null, texto: (n: number) => string, cor = false) => html`
      <td class="num ${v === null ? 'vazio' : cor ? (v >= 0 ? 'pos' : 'neg') : ''}">${v === null ? '—' : texto(v)}</td>`;
    return html`
      <tr class="n1 parte-tranche">
        <td>${p.nome} <span class="nota-base">(${p.rotuloTipo})</span></td>
        ${cel(p.investimento, fmtR$)}
        ${cel(p.retornoTotal, fmtR$)}
        ${cel(p.lucro, fmtR$, true)}
        ${cel(p.moic, (v) => `${fmtNum(v, 2)}×`)}
        ${cel(p.tirPct, fmtPct)}
        ${cel(p.vpl, fmtR$, true)}
        ${cel(p.paybackMes, (v) => rotuloMesRelativo(dataInicio, v))}
      </tr>
    `;
  }

  private _renderControles(): TemplateResult {
    const fases = [...new Set((this.dados?.receitas ?? []).map((l) => String(l.fase_label || '')).filter(Boolean))];
    const tudoRecolhido = Object.values(this.colapso).some(Boolean);
    return controlesFluxo({
      tudoRecolhido,
      onToggleTudo: () => this._toggleTudo(!tudoRecolhido),
      visao: this.visao,
      onVisao: (v) => { this.visao = v; },
      fases,
      faseFiltro: this.faseFiltro,
      onFase: (v) => { this.faseFiltro = v; this._recalcular(); },
      extra: html`
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-download" @click=${this._csv}>CSV</urbi-botao>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-file-pdf" @click=${this._pdf}>PDF</urbi-botao>
        <urbi-botao data-acao="dossie" variante="secundario" pequeno icone="fa-solid fa-file-lines" @click=${this._dossie}>Dossiê do projeto</urbi-botao>
      `,
    });
  }

  private _toggleTudo(recolher: boolean) {
    const chaves = this.calc ? chavesColapso(this.calc, this.funding) : [];
    const novo: Record<string, boolean> = {};
    for (const k of chaves) novo[k] = recolher;
    this.colapso = novo;
  }

  private _t(chave: string) {
    this.colapso = alternarColapso(this.colapso, chave);
  }

  // ── Exportação ──

  // CSV e PDF seguem a view selecionada (#127): exportam as mesmas colunas que
  // estão na tela. As colunas Início/Duração e os KPIs continuam em meses.
  private _exportavel(): FluxoCalc | null {
    if (!this.calc) return null;
    const periodos = this._periodos();
    // Na visão Anual o PDF desenha a curva por PERÍODO, e o marco do payback
    // usa `paybackMes` como índice de coluna — `agregarFluxoPorPeriodos` o
    // mantém em meses, de propósito ("quem desenha converte"). Sem a
    // conversão, o marco caía fora do gráfico ou no ano errado.
    return periodos ? paybackPorPeriodo(agregarFluxoPorPeriodos(this.calc, periodos), periodos) : this.calc;
  }

  // #349: o funding exportado segue a MESMA view da tela. Antes ele só saía na
  // view Mensal (não havia agregação anual do resultado do motor); com
  // `agregarFundingPorPeriodos` a restrição deixou de existir, e tela e arquivo
  // voltam a mostrar exatamente as mesmas linhas em qualquer view.
  private _fundingExportavel(): FundingNoFluxo | null {
    if (!this.funding) return null;
    const periodos = this._periodos();
    return periodos ? agregarFundingPorPeriodos(this.funding, periodos) : this.funding;
  }

  /**
   * Os KPIs que o CSV/PDF da sub-aba Fluxo de Caixa publicam: os MESMOS dos
   * cards da tela — lidos na última linha, depois do funding —, sobre o
   * cálculo e o funding MENSAIS (a visão Anual só reagrupa as colunas).
   * `null` sem funding: a exportação usa o próprio cálculo, como antes.
   */
  private _kpisExportaveis(): FluxoCalc | null {
    if (!this.calc || !this.funding) return null;
    const k = fluxoCalcAposFunding(this.calc, this.funding, this.dados?.dataInicio ?? null);
    // Na visão Anual o PDF desenha a curva por PERÍODO, e o marco do payback
    // usa `paybackMes` como índice de coluna: converte o mês para o período
    // que o contém. A data (`paybackData`) continua a do mês.
    return paybackPorPeriodo(k, this._periodos());
  }

  /**
   * Com as operações de funding ilegíveis, nenhuma exportação sai: o arquivo
   * publicaria o Fluxo de Caixa Livre como resultado, sem o aviso da tela.
   * Achado P1 do App do Codex no PR 1053.
   */
  private _recusarSemFunding(): boolean {
    if (!this.fundingIlegivel) return false;
    urbiVerso.notificar('Não foi possível ler as operações de Funding. Recarregue a página antes de exportar.', 'alerta');
    return true;
  }

  private _csv = async () => {
    if (this._recusarSemFunding()) return;
    if (!(await podeExportar(this))) return;
    const c = this._exportavel();
    if (!c) return;
    exportarFluxoCSV(this.estudo, c, this.dados?.dataInicio ?? null, this._fundingExportavel(), this.divergencias, this.permutaFisica,
      this._kpisExportaveis(), saldoDevedorEmAberto(this.fundingCalc));
    urbiVerso.notificar('CSV do fluxo exportado.', 'sucesso');
  };

  private _pdf = async () => {
    if (this._recusarSemFunding()) return;
    if (!(await podeExportar(this))) return;
    const c = this._exportavel();
    if (!c) return;
    const ok = exportarFluxoPDF(this.estudo, c, this.dados?.dataInicio ?? null,
      this.visao === 'anual' ? 'Anos' : 'Meses', this._fundingExportavel(), this.divergencias, this.permutaFisica,
      this._kpisExportaveis(), saldoDevedorEmAberto(this.fundingCalc));
    if (!ok) urbiVerso.notificar('Permita pop-ups para exportar o PDF.', 'alerta');
  };

  // Dossiê do projeto (PDF para investidor). Sempre do PROJETO INTEIRO — `calcProjeto` e
  // `fundingCalcProjeto`, como os cards ROI do projeto, Retorno por parte e Visão do investidor —,
  // e não da fase filtrada nem da view mensal/anual da tabela. A janela abre antes de as rotas dos
  // complementos (cenários salvos, mercado) responderem, para o pop-up não ser bloqueado.
  private _dossie = async () => {
    if (this._recusarSemFunding()) return;
    if (!(await podeExportar(this))) return;
    if (!this.dados || !(this.calcProjeto ?? this.calc)) return;
    await this._abrirDossie(async () => {});
  };

  /**
   * Abre a janela do Dossiê e a preenche. `preparar` roda DEPOIS de a janela
   * abrir (no clique, para o pop-up não ser bloqueado) e antes da montagem: no
   * botão desta tela não faz nada; no "Exportar" do cabeçalho, carrega.
   */
  private async _abrirDossie(preparar: () => Promise<void>): Promise<void> {
    try {
      const ok = await exportarDossiePDF(async () => dossieAvancado({
        ...(await this._entradaDossie(preparar)),
        ...(await carregarComplementosAvancado(this.estudo.id)),
      }), `${this.estudo.id}:avancado`);
      if (!ok) urbiVerso.notificar('Permita pop-ups para gerar o dossiê em PDF.', 'alerta');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao gerar o dossiê do projeto', 'erro');
    }
  }

  /** O que o Dossiê lê desta tela: sempre o PROJETO INTEIRO. */
  private async _entradaDossie(
    preparar: () => Promise<void>,
  ): Promise<Omit<Parameters<typeof dossieAvancado>[0], keyof Awaited<ReturnType<typeof carregarComplementosAvancado>>>> {
    await preparar();
    const d = this.dados;
    const calc = this.calcProjeto ?? this.calc;
    if (!d || !calc) throw new Error('Não foi possível carregar o fluxo do estudo.');
    return {
      estudo: this.estudo, dados: d, calc, config: this._configFluxo(d.receitas),
      operacoes: this.operacoes, fundingCalc: this.fundingCalcProjeto,
    };
  }

  /**
   * Rodada 18, fase 4 (D16): o "Exportar" do cabeçalho do estudo abre o MESMO
   * Dossiê que o botão desta tela, sem a página Resultados estar aberta. Uma
   * instância desta tela, fora do documento, faz a carga e a montagem de
   * sempre — o Dossiê não ganha uma segunda montagem do funding, e a lista de
   * consumidores (`referencia/fluxo-investidor-formulas.md` §9) não muda.
   */
  static async exportarDossie(estudo: any): Promise<void> {
    const v = document.createElement('viab-fluxo-ver') as ViabFluxoVer;
    v.estudo = estudo;
    await v._abrirDossie(async () => {
      await v._carregar();
      if (v.fundingIlegivel) {
        throw new Error('Não foi possível ler as operações de Funding. Recarregue a página antes de exportar.');
      }
    });
  }
}

import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js'; import { mensagemDaFalha } from './erro-api.js';
import {
  periodosAnuais, mesRepasse, impostoDoEstudoAvancado, type EventoCrono, type PeriodoAgregado, type ImpostoReceita,
} from './fluxo-shared.js';
import { calcularFluxo, agregarFluxoPorPeriodos, receitasDoFiltroComPermuta, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { iniciarCartoes } from './cartao-recolhivel.js';
import {
  estiloFluxoTabela, avisoSaldoEmAberto, fluxoCalcAposFunding, paybackPorPeriodo, kpisFluxo, tabelaFluxo,
  chavesColapso, alternarColapso, controlesFluxo, relatorioReconciliacao,
  tabelaPermutaFisica,
} from './fluxo-tabela.js';
import { AVISO_FUNDING_ILEGIVEL, saldoDevedorEmAberto } from './fluxo-real.js';
import { avisoLeitura, botaoTentarDeNovo, falhaDasLeituras, LEITURA_ANTERIOR, semLancar, textoDaFalha, type FalhaLeitura } from './leitura.js';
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
import { areaDoTerreno } from './terreno-estudo.js';

// Página Resultados (nível Avançado): o Fluxo de Caixa — KPIs, tabela mensal com
// colunas fixas (sticky) + scroll horizontal, a reconciliação e a permuta física.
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
  /** O que não foi lido. Com um fluxo já montado, ele fica na tela, com o aviso em cima. */
  @state() private falha: FalhaLeitura | null = null;
  /** As leituras vieram, mas a conta quebrou com elas. */
  @state() private semCalculo = false;
  /** View das colunas da tabela (#127) — sempre uma das duas. */
  @state() private visao: 'mensal' | 'anual' = 'mensal';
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
   * Quem o lê é o Dossiê. O filtro de fase recorta as linhas de RECEITA e
   * mantém TODOS os custos (`_recalcular`, abaixo): é o certo para a tabela,
   * que mostra a fase escolhida, e errado para um documento do projeto, cujo ROI
   * e retorno por parte mudariam porque alguém mexeu num filtro de exibição.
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
  private _idCarregado: number | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, estiloFluxoTabela];

  updated() {
    if (this.estudo?.id && this.estudo.id !== this._idCarregado) {
      this._idCarregado = this.estudo.id;
      // O fluxo do estudo anterior não fica na tela deste.
      this.dados = null; this.calc = null; this.falha = null; this.semCalculo = false; this.faseFiltro = '';
      this._carregar();
    }
    // Cartão recolhível (Reconciliação): o primitivo não
    // tem prop para nascer aberto, então o estado inicial é ligado aqui, uma vez por cartão.
    iniciarCartoes(this.renderRoot, this._cartoesIniciados);
  }

  private _cartoesIniciados = new WeakMap<object, string>();

  /** Só a leitura mais recente desenha: a que ficou para trás chegaria com o valor de antes de salvar. */
  private _seq = 0;

  private async _carregar() {
    const seq = ++this._seq;
    this.carregando = true;
    try {
      const [receitas, custos, curvas, crono, params, operacoes, tipologias] = await Promise.all([
        semLancar(listarReceitasAvancado(this.estudo.id)),
        semLancar(listarCustosAvancado(this.estudo.id)),
        semLancar(listarCurvas()),
        semLancar(buscarCronogramaAvancado(this.estudo.id)),
        semLancar(buscarParametrosAvancado(this.estudo.id)),
        semLancar(listarFundingOperacoes(this.estudo.id)),
        semLancar(listarTipologiasCatalogo(this.estudo.id)),
      ]);
      if (seq !== this._seq) return;
      this.falha = falhaDasLeituras('os dados do fluxo de caixa', [
        ['as receitas', receitas], ['os custos', custos], ['as curvas de distribuição', curvas],
        ['o cronograma', crono], ['os parâmetros do estudo', params], ['as tipologias', tipologias],
      ]);
      // Sem uma delas o fluxo sairia errado: nada é recalculado, e o que já estava lido fica.
      if (this.falha) { this.semCalculo = false; this.carregando = false; return; }
      // Falha de leitura não é "sem funding": a sub-aba avisa (`fundingIlegivel`).
      this.fundingIlegivel = !!operacoes?.erro;
      this.operacoes = operacoes?.erro ? [] : (operacoes.dados || []);
      this.dados = {
        receitas: receitas.dados || [],
        custos: custos.dados || [],
        curvas: curvas.dados || [],
        tipologias: tipologias.dados || [],
        crono: crono.dados || [],
        dataInicio: params.data_inicio_projeto ?? null,
        taxa: Number(params.taxa_desconto_aa ?? 12),
        // #834: imposto sobre a receita (RET ou imposto padrão do estudo).
        ret: impostoDoEstudoAvancado(params),
      };
      this.semCalculo = false;
      this._recalcular();
    } catch (e) {
      if (seq !== this._seq) return;
      console.error('Erro ao montar o fluxo de caixa:', e);
      this.semCalculo = true;
    }
    this.carregando = false;
  }

  /**
   * #594 — o `FluxoConfig` do estudo para um conjunto de linhas de receita.
   * Extraído de `_recalcular` porque o Dossiê precisa do MESMO cálculo com as
   * receitas do projeto INTEIRO quando há filtro de fase (ver `calcProjeto`). Duplicar o config em vez de extraí-lo faria os dois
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
      areaTerreno: areaDoTerreno(this.estudo),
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
    // #594 — o par do PROJETO INTEIRO, que o Dossiê consome. Sem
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
    if (this.semCalculo) {
      return html`<urbi-banner class="falha-calculo" variante="alerta">Não foi possível calcular o fluxo de caixa com os
        dados deste estudo.${botaoTentarDeNovo(() => this._carregar())}</urbi-banner>`;
    }
    if (this.falha && !c) return avisoLeitura(this.falha, () => this._carregar());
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
    return html`
      <urbi-grid class="blocos" sem-expandir min="100%" gap="16px">
        ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
        ${this._kpis(c)}
        <div>
          ${this._renderControles()}
          ${tabelaFluxo(exib, this.dados?.dataInicio ?? null, this.colapso, (ch) => this._t(ch), fundingExib)}
          ${relatorioReconciliacao(this.divergencias)}
          ${tabelaPermutaFisica(this.permutaFisica)}
        </div>
      </urbi-grid>
    `;
  }

  /**
   * Os KPIs do topo leem a ÚLTIMA linha da tabela — o Fluxo de Caixa depois das
   * despesas financeiras e do funding —, e não o Fluxo de Caixa Livre (pedido do
   * dono): os de antes do funding estão na faixa do estudo. Sem funding as duas linhas são a mesma e
   * `fluxoCalcAposFunding` devolve `c` intacto. Usa o funding MENSAL
   * (`this.funding`), nunca o agregado por ano da view Anual: TIR, VPL,
   * payback e exposição são grandezas do fluxo mês a mês.
   */
  private _kpis(c: FluxoCalc): TemplateResult {
    const final = fluxoCalcAposFunding(c, this.funding, this.dados?.dataInicio ?? null);
    return html`
      ${this.fundingIlegivel ? html`<urbi-banner class="aviso-funding" variante="alerta">${AVISO_FUNDING_ILEGIVEL}${botaoTentarDeNovo(() => this._carregar())}</urbi-banner>` : nothing}
      ${kpisFluxo(final, this.funding !== null, this.faseFiltro !== '')}
      ${avisoSaldoEmAberto(saldoDevedorEmAberto(this.fundingCalc), 'o estudo', 'Resultado, VPL e Payback')}`;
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
   * Os KPIs que o CSV/PDF do Fluxo de Caixa publicam, na mesma base dos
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

  /** Por que nada pode ser exportado agora, ou '' quando tudo foi lido. */
  private get _semLeitura(): string {
    if (this.falha) return textoDaFalha(this.falha);
    return this.fundingIlegivel ? 'Não foi possível ler as operações de Funding.' : '';
  }

  /**
   * Com uma leitura que falhou, nenhuma exportação sai: o arquivo não leva o
   * aviso da tela, e sem as operações de funding publicaria o Fluxo de Caixa
   * Livre como resultado. Achado P1 do App do Codex no PR 1053.
   */
  private _recusarSemLeitura(): boolean {
    if (!this._semLeitura) return false;
    urbiVerso.notificar(`${this._semLeitura} Use “Tentar de novo” antes de exportar.`, 'alerta');
    return true;
  }

  private _csv = async () => {
    if (this._recusarSemLeitura()) return;
    if (!(await podeExportar(this))) return;
    const c = this._exportavel();
    if (!c) return;
    exportarFluxoCSV(this.estudo, c, this.dados?.dataInicio ?? null, this._fundingExportavel(), this.divergencias, this.permutaFisica,
      this._kpisExportaveis(), saldoDevedorEmAberto(this.fundingCalc));
    urbiVerso.notificar('CSV do fluxo exportado.', 'sucesso');
  };

  private _pdf = async () => {
    if (this._recusarSemLeitura()) return;
    if (!(await podeExportar(this))) return;
    const c = this._exportavel();
    if (!c) return;
    const ok = exportarFluxoPDF(this.estudo, c, this.dados?.dataInicio ?? null,
      this.visao === 'anual' ? 'Anos' : 'Meses', this._fundingExportavel(), this.divergencias, this.permutaFisica,
      this._kpisExportaveis(), saldoDevedorEmAberto(this.fundingCalc));
    if (!ok) urbiVerso.notificar('Permita pop-ups para exportar o PDF.', 'alerta');
  };

  // Dossiê do projeto (PDF para investidor). Sempre do PROJETO INTEIRO — `calcProjeto` e
  // `fundingCalcProjeto` —, e não da fase filtrada nem da view mensal/anual da tabela. A janela abre antes de as rotas dos
  // complementos (cenários salvos, mercado) responderem, para o pop-up não ser bloqueado.
  private _dossie = async () => {
    if (this._recusarSemLeitura()) return;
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
      urbiVerso.notificar(mensagemDaFalha(e, 'Erro ao gerar o dossiê do projeto'), 'erro');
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
      if (v._semLeitura) throw new Error(`${v._semLeitura} O dossiê não foi gerado: exporte de novo em instantes.`);
    });
  }
}

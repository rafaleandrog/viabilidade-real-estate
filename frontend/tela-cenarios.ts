import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { avisoLeitura, botaoTentarDeNovo, falhaDasLeituras, falhaDe, falhaNaConta, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo, estiloControlesAoLado } from './estilos.js';
import './viab-num.js';
import {
  type EventoCrono, type PeriodoAgregado, periodosAnuais, rotuloMesRelativo, mesRepasse,
  impostoDoEstudoAvancado,
} from './fluxo-shared.js';
import {
  calcularFluxo, aplicarCenario, agregarFluxoPorPeriodos, receitasDoFiltroComPermuta,
  type FluxoCalc, type FluxoConfig, type CenarioParams,
} from './fluxo-caixa-motor.js';
import { marcos, comparacaoCenario, emMilhoes, dominioYEstatico, ESCALA_MILHOES } from './fluxo-graficos.js';
import {
  estiloFluxoTabela, avisoSaldoEmAberto, tabelaFluxo, chavesColapso, alternarColapso, controlesFluxo,
} from './fluxo-tabela.js';
import { AVISO_FUNDING_ILEGIVEL_ANTES, saldoDevedorEmAberto } from './fluxo-real.js';
import {
  indicadoresDaLinha, diferencasDaSimulacao, COLUNAS_INDICADOR,
  type ChaveIndicador, type CelulaIndicador, type DiferencaIndicador,
} from './cenarios-kpis.js';
import { faixaDoBenchmark, faixaDaVelocidade, cenariosPadrao, ordemDaTentativa, gravarCenariosPadrao, FAIXA_PADRAO_PCT, type Faixa, type CenarioPadrao } from './cenarios-padrao.js';
import {
  fundingDoEstudo, receitaLiquidaComCorretagemMensal, agregarFundingPorPeriodos,
  type FundingCalc, type OperacaoFunding,
} from './funding-motor.js';
import {
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  listarBenchmarks, listarCenarios, criarCenario, removerCenario,
  listarFundingOperacoes,
} from './viabilidade-api.js';
import { areaDoTerreno } from './terreno-estudo.js';

// ─────────────────────────────────────────────────────────────────────────
// Aba CENÁRIOS do Avançado (Etapa 8 · #56) — exclusiva do nível Avançado.
//
// Simula variações de três parâmetros sobre o estudo inteiro — preço de venda
// (R$/m²), custo de obra (R$/m²) e velocidade de vendas — via `urbi-slider`,
// cujos limites vêm dos benchmarks de sensibilidade (`preco` / `custo_obras` /
// `velocidade`). Mover um controle reaplica os deltas ao motor (aplicarCenario)
// e recalcula o fluxo em tempo real:
//  · lado a lado: o cartão dos controles (com salvar/nomear cenário) e o do
//    gráfico do fluxo acumulado (cenário real × simulado), da mesma altura;
//  · a tabela de cenários: "Cenário real", "Simulação atual" (com a diferença
//    contra o real) e os cenários salvos, com Carregar e Excluir. É o único lugar
//    da aba com indicadores: nenhum aparece duas vezes;
//  · no fim, o fluxo de caixa completo do cenário, num cartão recolhido de início,
//    só com a tabela — a única parte da aba com números DEPOIS do funding.
//
// Reuso: a tabela vem de fluxo-tabela (idêntica à aba Fluxo de Caixa) e o
// gráfico de fluxo-graficos. O Preliminar NÃO usa esta tela (segue em
// viab-tela-graficos, sua aba Gráficos estática).
// ─────────────────────────────────────────────────────────────────────────

const n = (v: any): number => Number(v) || 0;

/**
 * Uma linha da tabela de cenários. `id` nulo é a linha que não é de um cenário
 * salvo: o cenário real ou a simulação atual.
 */
interface LinhaCenarioSalvo {
  id: number | null; chave: string; nome: string; preco: string; custo: string; velocidade: string;
  ind: Record<ChaveIndicador, CelulaIndicador>;
  dif?: Partial<Record<ChaveIndicador, DiferencaIndicador>>;
}

const ROTULO_INDICADOR: Record<ChaveIndicador, string> = {
  resultado: 'Resultado', margem: 'Margem', tir: 'TIR', vpl: 'VPL', exposicao: 'Exposição', payback: 'Payback',
};

/** A dica da diferença: a variação é relativa também em Margem e TIR, que já são percentuais. */
const DICA_VARIACAO = 'Variação relativa ao cenário real, em % do valor dele (não em pontos percentuais)';
const DICA_MESES = 'Diferença em meses contra o cenário real';

@customElement('viab-tela-cenarios')
export class ViabTelaCenarios extends LitElement {
  @property({ type: Object }) estudo: any = null;
  /**
   * Salvar e Remover cenário gravam (`POST`/`PATCH …/remover` de
   * `/avancado/cenarios`, guardados por `exigirEscrita`): editor em status
   * aberto, só aprovador com o estudo travado; leitor nunca. A tela-mãe passa
   * `_podeEscrever`, a mesma régua. Sem permissão, a simulação continua — só
   * não há o que salvar nem remover.
   */
  @property({ type: Boolean }) editavel = false;

  /** A leitura das operações de funding falhou: o prazo do fluxo pode sair mais curto, e a tela avisa. */
  @state() private fundingIlegivel = false;
  /** O que não foi lido para simular. Com uma simulação já montada, ela fica, com o aviso em cima. */
  @state() private falha: FalhaLeitura | null = null;
  /** A lista de cenários salvos não foi lida: a simulação segue, e o aviso fica no cartão da lista. */
  @state() private falhaCenarios: FalhaLeitura | null = null;
  /** A lista já foi lida neste estudo: sem ela, a posição de um cenário novo é desconhecida. */
  @state() private cenariosLidos = false;
  @state() private carregando = true;
  /** O cartão do fluxo do cenário nasce fechado. */
  @state() private fluxoAberto = false;
  @state() private precoPct = 0;
  @state() private custoPct = 0;
  @state() private nomeNovo = '';
  @state() private salvando = false;
  @state() private cenarios: any[] = [];
  @state() private colapso: Record<string, boolean> = {};
  @state() private removerId: number | null = null;
  // #186: mesmos controles do Fluxo de Caixa (Recolher tudo, Mensal/Anual,
  // filtro Global/por fase), aplicados ao FluxoCalc do cenário SIMULADO.
  @state() private faseFiltro = '';
  @state() private visao: 'mensal' | 'anual' = 'mensal';
  // Item 5 (Cenários × Funding, decisão do autor 2026-08-02): operações de
  // Funding reagem ao cenário simulado — mesmo `fundingDoEstudo` já usado em
  // tela-fluxo-ver.ts, sobre o `FluxoCalc` do cenário em vez do real.
  // #349: o funding passou a ser lido dentro da tabela principal (a separada
  // foi apagada) e acompanha as duas views — a antiga restrição "só na
  // Mensal" caiu com `agregarFundingPorPeriodos`.
  //
  // ⚠️ #596: aqui havia a nota de que a coluna "Resultado após custo financ."
  // da tabela de cenários salvos nunca dependeu da view. Essa coluna SAIU — a
  // nota foi junto, senão descreveria UI que não existe mais.
  @state() private operacoes: OperacaoFunding[] = [];

  private baseConfig: FluxoConfig | null = null;
  // Último FluxoCalc do cenário em exibição (mensal, não-agregado) — guardado
  // fora do render() para `_toggleTudo` (chavesColapso) poder lê-lo.
  private ultimoCalc: FluxoCalc | null = null;
  private crono: EventoCrono[] = [];
  private dataInicio: string | null = null;
  private faixaPreco: Faixa = { min: -15, max: 15 };
  private faixaCusto: Faixa = { min: -15, max: 15 };
  private _idCarregado: number | null = null;
  // Memória dos fluxos já calculados, por par de deltas (#131). Arrastar um
  // slider dispara um render por pixel e cada render precisa do fluxo da base,
  // do cenário vivo E de cada cenário salvo — sem cache seriam N+2 execuções do
  // motor por quadro. Com ele só o par novo é calculado; base, salvos e valores
  // já visitados (arrastar de volta) saem do mapa.
  private cacheCalc = new Map<string, FluxoCalc>();

  static styles = [estiloPrimitivo, estiloConteudo, estiloFluxoTabela, estiloControlesAoLado, css`
    .graf-wrap { overflow-x: auto; }
    /* #595: a cor de cada serie sai DAQUI, e nao de uma chave "cor" no dado —
       nao porque o primitivo IGNORE "cor" (o dist/index.d.ts do SDK confirma
       que series[i].cor e honrada, ver o paragrafo do #185 mais abaixo), mas
       porque o CANAL certo pra entregar uma referencia a variavel CSS e uma
       PROPRIEDADE CSS, nao uma string dentro do dado. var(--x, #hex) so
       resolve em valor de propriedade CSS: entregue como STRING dentro do
       dado, so funciona se o primitivo a injetar tambem num valor de
       propriedade CSS, e e INVALIDO se ele a injetar num atributo de
       apresentacao SVG (stroke="var(...)") — caso em que o traco cai para o
       inicial (none: some a linha) e o marcador para o fill inicial (preto).
       Definir as duas custom properties, que scripts/guard-tokens-css.mjs
       reconhece como ponto de customizacao legitimo no :host de
       UrbiGraficoBase, vale nos dois casos — e e o que garante o criterio 1
       da #595: series em cores DISTINTAS entre si.
       (Este bloco nao usa crase de proposito: o CSS mora dentro de um template
       literal marcado, e uma crase encerraria o template ali mesmo — erro que
       o typecheck acusa longe daqui, na linha do "static styles".) */
    .graf urbi-grafico-linha {
      --urbi-grafico-cor-1: var(--cor-texto-forte);
      /* --cor-primaria e um GRADIENTE nas 4 variantes de tema do espelho —
         gradiente e invalido em contexto de cor de serie (IACVT / atributo
         descartado), a mesma falha silenciosa que esta issue diagnostica.
         A variante solida existe exatamente para contexto de cor. */
      --urbi-grafico-cor-2: var(--cor-primaria-solida);
    }
    /* #185: marcos do cronograma em texto — a migracao para
       urbi-grafico-linha abriu mao da linha tracejada e dos marcadores verticais
       que o SVG customizado desenhava.

       ⚠️ #595 CORRIGIU ESTE PARAGRAFO UMA SEGUNDA VEZ, NA DIRECAO OPOSTA. A
       redacao anterior dizia que "SerieGrafico so declara { rotulo, valores,
       cor }, sem dasharray/anotacao" nao tinha fonte, porque o unico lugar que
       responderia — o dist/index.d.ts do SDK — nao existia neste ambiente
       (GitHub Packages privado, 401). O 401 acabou (CLAUDE.md, secao
       Validacao): node_modules/@urbiverso/sdk/dist/index.d.ts esta no disco, e
       ele CONFIRMA a afirmacao original, nao a desmente. "interface
       SerieGrafico { rotulo: string; valores: (number | null)[]; cor?: string
       }" — sem dasharray nem anotacao, exatamente como o paragrafo original
       dizia. E o doc da familia, no mesmo arquivo, sobre UrbiGraficoLinha:
       "Cores via paleta CSS (--urbi-grafico-cor-1..6), sobrescritas por
       series[i].cor" — "cor" SEMPRE foi honrada; a tentativa por dado nunca
       teve como funcionar por falta de fonte NENHUMA, so por outro motivo (a
       colisao de contexto SVG que a custom property acima resolve). O que
       continua VERDADE, e basta para a decisao da #185, e que o primitivo nao
       declara prop de dasharray nem de anotacao. Quem for mexer aqui le o
       dist/index.d.ts do SDK, nao este paragrafo. */
    .marcos-lista { display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 10px; font-size: 0.78rem; color: var(--cor-texto-sec); }
    .marcos-lista strong { color: var(--cor-texto); font-weight: 600; }

    .salvar { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; }
    .salvar urbi-input { flex: 1; min-width: 140px; }

    /* #889: o diálogo de gerar otimista, base e pessimista. */
    .gerar-ajuda { margin: 0 0 10px; font-size: 0.82rem; color: var(--cor-texto-sec); }
    table.gerar-padrao-tab { width: 100%; border-collapse: collapse; }
    table.gerar-padrao-tab th, table.gerar-padrao-tab td { padding: 4px 6px; text-align: left; font-size: 0.82rem; }
    table.gerar-padrao-tab th { color: var(--cor-texto-sec); font-weight: 600; }
    .gerar-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; }
  `];

  updated() {
    if (this.estudo?.id && this.estudo.id !== this._idCarregado) {
      this._idCarregado = this.estudo.id;
      // A simulação e a lista do estudo anterior não ficam na tela deste.
      this.baseConfig = null; this.falha = null; this.falhaCenarios = null; this.cenariosLidos = false;
      this.cenarios = []; this.precoPct = 0; this.custoPct = 0; this.velPct = 0; this.faseFiltro = '';
      this._carregar();
    }
  }

  /** Só a leitura mais recente desenha: a que ficou para trás chegaria com o valor de antes de salvar. */
  private _seq = 0;
  /** O mesmo para a lista de cenários, que também é relida sozinha. */
  private _seqLista = 0;

  /** Aplica a lista de cenários salvos; a que falhou não apaga a que está na tela. */
  private _receberCenarios(resposta: any) {
    if (!resposta || resposta.erro) { this.falhaCenarios = falhaDe('os cenários salvos', resposta); return; }
    this.falhaCenarios = null;
    this.cenariosLidos = true;
    this.cenarios = resposta.dados || [];
  }

  /** Relê só a lista: depois de gravar um cenário, e no "Tentar de novo" do cartão dela. */
  private async _relerCenarios() {
    const id = this.estudo?.id;
    const seq = ++this._seqLista;
    const resposta = await semLancar(listarCenarios(id));
    if (seq === this._seqLista && this.estudo?.id === id) this._receberCenarios(resposta);
  }

  private async _carregar() {
    const seq = ++this._seq;
    const seqLista = ++this._seqLista;
    this.carregando = true;
    try {
      const [receitas, custos, curvas, crono, params, bm, cens, operacoes] = await Promise.all([
        semLancar(listarReceitasAvancado(this.estudo.id)),
        semLancar(listarCustosAvancado(this.estudo.id)),
        semLancar(listarCurvas()),
        semLancar(buscarCronogramaAvancado(this.estudo.id)),
        semLancar(buscarParametrosAvancado(this.estudo.id)),
        semLancar(listarBenchmarks(this.estudo.tipo_empreendimento)),
        semLancar(listarCenarios(this.estudo.id)),
        semLancar(listarFundingOperacoes(this.estudo.id)),
      ]);
      if (seq !== this._seq) return;
      if (seqLista === this._seqLista) this._receberCenarios(cens);
      this.falha = falhaDasLeituras('os dados do estudo para os cenários', [
        ['as receitas', receitas], ['os custos', custos], ['as curvas de distribuição', curvas],
        ['o cronograma', crono], ['os parâmetros do estudo', params], ['os benchmarks', bm],
      ]);
      // Sem uma delas a simulação sairia errada: fica a anterior, se havia uma.
      if (this.falha) { this.carregando = false; return; }
      // Falha de leitura não é "sem funding": a aba avisa (`fundingIlegivel`).
      this.fundingIlegivel = !!operacoes?.erro;
      this.operacoes = operacoes?.erro ? [] : (operacoes.dados || []);
      this.crono = crono.dados || [];
      this.dataInicio = params.data_inicio_projeto ?? null;
      this.baseConfig = {
        dataInicio: this.dataInicio,
        taxaDescontoAa: Number(params.taxa_desconto_aa ?? 12),
        cronograma: this.crono,
        linhasReceita: receitas.dados || [],
        linhasCusto: custos.dados || [],
        curvas: curvas.dados || [],
        areaTerreno: areaDoTerreno(this.estudo),
        // #346: RET global (era por Grupo, avancado_fases.fluxo_pagamento.ret).
        ret: impostoDoEstudoAvancado(params),
        // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
        // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
        // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
        jurosTabelaAaEstudo: Number(this.estudo?.juros_tabela_aa_padrao) || 0,
        // #446: o horizonte precisa cobrir a quitação das operações, senão a
        // série é cortada e `saldoFinal` exibe um saldo truncado.
        operacoesFunding: this.operacoes,
      };
      this.faixaPreco = faixaDoBenchmark(bm?.dados || [], 'preco');
      this.faixaCusto = faixaDoBenchmark(bm?.dados || [], 'custo_obras'); this.faixaVelocidade = faixaDaVelocidade(bm?.dados || []);
      this.cacheCalc.clear();  // baseConfig novo invalida tudo que estava memorizado
    } catch (e: any) {
      if (seq !== this._seq) return;
      // As leituras não lançam: aqui só chega a conta que quebrou.
      console.error('Erro ao montar os cenários:', e);
      this.falha = falhaNaConta('os cenários com os dados do estudo');
    }
    this.carregando = false;
  }

  /** Teto do cache: arrastar os dois sliders de ponta a ponta gera no máximo
   *  algumas centenas de pares; passando disso, esvazia (recalcular é barato). */
  private static readonly LIMITE_CACHE = 240;

  // #186: filtro por fase incide sobre as linhas de RECEITA do config-base —
  // mesmo campo (`fase_label`, cru da API) e mesmo critério de tela-fluxo-ver.ts.
  // Ele mora no cartão do fluxo e vale só para o fluxo: os indicadores e o
  // gráfico são sempre do estudo inteiro, como a faixa do topo.
  private _configFiltrado(fase: string): FluxoConfig {
    const cfg = this.baseConfig!;
    if (!fase) return cfg;
    // A permuta física é reservada sobre o estudo inteiro antes do filtro.
    const filtro = receitasDoFiltroComPermuta(cfg.linhasReceita, cfg.linhasCusto, fase);
    return { ...cfg, linhasReceita: filtro.linhasReceita, permutaJaReservada: filtro.permutaJaReservada };
  }

  private _calc(params: CenarioParams, fase = ''): FluxoCalc {
    // A chave inclui o filtro de fase (#186) — sem isso, trocar o filtro
    // reaproveitaria do cache um cálculo da fase anterior.
    const chave = `${fase}|${n(params.precoVendaPct)}|${n(params.custoObraPct)}|${n(params.velocidadeVendasPct)}`;
    const memo = this.cacheCalc.get(chave);
    if (memo) return memo;
    const calc = calcularFluxo(aplicarCenario(this._configFiltrado(fase), params));
    if (this.cacheCalc.size >= ViabTelaCenarios.LIMITE_CACHE) this.cacheCalc.clear();
    this.cacheCalc.set(chave, calc);
    return calc;
  }

  /** Faixas de meses da view Anual (#186/#127) — `null` na view Mensal. */
  private _periodos(prazo: number): PeriodoAgregado[] | null {
    if (this.visao !== 'anual') return null;
    return periodosAnuais(this.dataInicio, prazo);
  }

  // #474 (Passos 23–25, D-Q03 2026-08-22): esta montagem
  // (resultadoFinal → fundingDoEstudo) é LOCAL. O app não tem uma função
  // única para essa sequência (`referencia/inteligencia-evi-incorporacao.md:1584-1594`)
  // — cada consumidor remonta à mão, e pode divergir (R-A36). Fonte única
  // foi CONSIDERADA E RECUSADA pelo autor; ver
  // `referencia/fluxo-investidor-formulas.md` §9. Os outros cinco
  // consumidores: frontend/tela-fluxo-ver.ts · frontend/tela-funding.ts
  // · frontend/tela-resumo.ts · scripts/conferir-estudo.ts
  // · frontend/indicadores-ao-vivo.ts.
  /** §13.3/item 5: simula o Funding sobre o `FluxoCalc` de UM cenário (base ou simulado). `null` sem operações. */
  private _fundingCalcDe(calc: FluxoCalc): FundingCalc | null {
    if (this.operacoes.length === 0) return null;
    const receitaLiquida = receitaLiquidaComCorretagemMensal(calc.receitaMensal, calc.linhasCusto, this.baseConfig!.linhasCusto);
    const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
    return fundingDoEstudo(
      this.operacoes, calc.fluxoMensal, receitaLiquida, resultadoFinal,
      mesRepasse(this.crono), this.baseConfig?.taxaDescontoAa ?? 12,
      {
        custosRaw: this.baseConfig!.linhasCusto, linhasCusto: calc.linhasCusto, cronograma: this.crono,
        recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal,
      },
    );
  }

  /**
   * #349: o funding do cenário projetado nas categorias da tabela principal —
   * as mesmas funções puras da aba Fluxo de Caixa, que é o que faz a correção
   * valer para as duas telas de uma vez (o autor reportou o mesmo defeito
   * aqui). Já reagrupado pela view Anual quando ela está ativa: a tabela
   * separada só existia na Mensal e o funding sumia ao trocar de view.
   */
  private _fundingDe(calc: FluxoCalc, periodos: PeriodoAgregado[] | null) {
    const f = this._fundingCalcDe(calc)?.noFluxo ?? null;
    if (!f) return null;
    return periodos ? agregarFundingPorPeriodos(f, periodos) : f;
  }

  // ─────────────────────────────────────────────────────────────────────
  // #596: o KPI e a coluna "Resultado após custo financeiro" SAÍRAM — decisão
  // do autor, e junto saiu `_resultadoAposCustoFinanceiro`, que era o único
  // produtor da grandeza.
  //
  // O motivo não é que o número estivesse errado — ele estava certo, e era uma
  // leitura legítima. É que depois da #592 esta MESMA tela passou a exibir três
  // grandezas próximas e diferentes, e a terceira competia com o vocabulário
  // novo sem que o rótulo dissesse em quê:
  //
  //   Fluxo de Caixa Livre (acum.) = c.fluxoAcumulado[último]
  //   Fluxo de Caixa (acum.)       = Livre + entradas − saídas   (saídas = principal + juros)
  //   Resultado após custo financ. = Livre − (juros + retorno de equity)   ← saiu
  //
  // A que saiu não descontava o PRINCIPAL — era por isso que ela não era
  // redundante, e é por isso que a distinção era invisível para quem lesse os
  // três rótulos lado a lado.
  //
  // ⚠️ Quem for reintroduzi-la: o problema não era a conta, era exibi-la sem
  // dizer que ela ignora o principal. A tabela de leituras de
  // `frontend/proforma-avancado.ts` registra as que sobraram.
  // ─────────────────────────────────────────────────────────────────────

  /**
   * #747: as séries (em R$ milhões) que delimitam o eixo Y do card — a base e
   * os OITO cantos das faixas dos sliders (`faixaPreco` × `faixaCusto` × `faixaVelocidade`, #971).
   * Passa por `_calc`, então os cantos ficam no mesmo memo dos sliders.
   */
  private _envelopeCenarios(base: FluxoCalc): number[][] {
    // #971: com a velocidade de vendas são TRÊS alavancas, e os cantos, oito.
    const vMin = this.faixaVelocidade.min;
    const vMax = this.faixaVelocidade.max;
    const cantos: CenarioParams[] = [
      { precoVendaPct: this.faixaPreco.min, custoObraPct: this.faixaCusto.min, velocidadeVendasPct: vMin },
      { precoVendaPct: this.faixaPreco.min, custoObraPct: this.faixaCusto.min, velocidadeVendasPct: vMax },
      { precoVendaPct: this.faixaPreco.min, custoObraPct: this.faixaCusto.max, velocidadeVendasPct: vMin },
      { precoVendaPct: this.faixaPreco.min, custoObraPct: this.faixaCusto.max, velocidadeVendasPct: vMax },
      { precoVendaPct: this.faixaPreco.max, custoObraPct: this.faixaCusto.min, velocidadeVendasPct: vMin },
      { precoVendaPct: this.faixaPreco.max, custoObraPct: this.faixaCusto.min, velocidadeVendasPct: vMax },
      { precoVendaPct: this.faixaPreco.max, custoObraPct: this.faixaCusto.max, velocidadeVendasPct: vMin },
      { precoVendaPct: this.faixaPreco.max, custoObraPct: this.faixaCusto.max, velocidadeVendasPct: vMax },
    ];
    return [base, ...cantos.map((c) => this._calc(c))]
      .map((c) => c.fluxoAcumulado.map((v) => v / ESCALA_MILHOES));
  }

  /** #971: velocidade de vendas do cenário simulado, em % (o terceiro controle). */
  @state() private velPct = 0;
  /** #971: faixa do controle de velocidade, do benchmark `velocidade` (`faixaDaVelocidade`). */
  private faixaVelocidade: Faixa = { min: -15, max: 15 };

  /** Sliders fora do zero — há um cenário alternativo a comparar com a base. */
  private get _alterado(): boolean {
    return this.precoPct !== 0 || this.custoPct !== 0 || this.velPct !== 0;
  }

  private _rotuloCenario(): string {
    const p = (v: number) => `${v > 0 ? '+' : ''}${v}%`;
    return `Cenário · preço ${p(this.precoPct)} · obra ${p(this.custoPct)} · vendas ${p(this.velPct)}`;
  }

  // Marcos do cronograma em texto, fora do gráfico. Payback e Exposição máxima
  // são indicadores e vivem só na tabela de cenários.
  private _renderMarcos(): TemplateResult {
    return html`
      <div class="marcos-lista">
        ${marcos(this.crono).map((m) => html`<span><strong>${m.rotulo}:</strong> ${rotuloMesRelativo(this.dataInicio, m.mes)}</span>`)}
      </div>
    `;
  }

  render() {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando cenários..."></urbi-loading>`;
    const cfg = this.baseConfig;
    if (this.falha && !cfg) return avisoLeitura(this.falha, () => this._carregar());
    if (!cfg || (cfg.linhasReceita.length === 0 && cfg.linhasCusto.length === 0)) {
      return html`
        <urbi-estado-vazio icone="fa-solid fa-sliders"
          mensagem="Defina o cronograma, as receitas e os custos nas outras abas para simular cenários."></urbi-estado-vazio>`;
    }
    // Base = cenário real (deltas zerados). Enquanto os sliders estiverem nele
    // o cenário É a base — nada de diferença na linha da simulação, mas
    // o GRÁFICO continua mostrando as duas séries mesmo coincidindo (#354): o
    // autor quer as duas linhas sempre visíveis, para não sumir a série
    // simulada quando o slider volta a 0%.
    const base = this._calc({ precoVendaPct: 0, custoObraPct: 0, velocidadeVendasPct: 0 });
    const alterado = this._alterado;
    const simular = (fase = '') =>
      this._calc({ precoVendaPct: this.precoPct, custoObraPct: this.custoPct, velocidadeVendasPct: this.velPct }, fase);
    const cenario = alterado ? simular() : base;
    // #186: Mensal/Anual só reagrupa as COLUNAS do gráfico e da tabela de fluxo —
    // os indicadores dos cenários seguem lendo o cálculo mensal.
    const periodos = this._periodos(Math.max(base.prazo, cenario.prazo));
    // #595: eixo e séries do card de comparação saem de uma função PURA
    // (`comparacaoCenario`), e não montados no template. Duas razões: o
    // alinhamento das duas séries ao eixo vira coisa testável (era ele que
    // podia quebrar o `path` e deixar só os pontos), e a cor deixa de viajar
    // como dado — ver a nota da função e o bloco CSS de `.graf urbi-grafico-linha`.
    // Ela recebe os cálculos MENSAIS (não as séries já agregadas): na view
    // Anual o alinhamento tem que acontecer ANTES da amostragem de período,
    // porque `agregarFluxoPorPeriodos` preenche a cauda da série mais curta
    // com zeros (`serie[p.fim] ?? 0`) e a curva desabaria em vez de ficar
    // plana — ver a nota da função.
    // #747: as séries vão ao gráfico em R$ MILHÕES (divisão pura, e o título
    // do card publica a unidade) — com `formato="moeda"` o tick de nove
    // dígitos não cabe na margem fixa do primitivo e sai clipado.
    // O gráfico e a tabela de cenários são ANTES do
    // funding: um cenário que dá prejuízo mostra prejuízo, e não o zero que um
    // financiamento em aberto fabrica.
    const comparacao = emMilhoes(comparacaoCenario(
      base, cenario, alterado ? this._rotuloCenario() : 'Cenário simulado', periodos,
    ));
    // #747: o eixo Y é ESTÁTICO — o envelope da base e dos oito cantos das
    // faixas dos sliders (assimétricas, dos benchmarks), arredondado para fora.
    // Sem `min-y`/`max-y` o primitivo refaz o domínio a cada pixel do slider,
    // e o que anda na tela é o eixo, não o dado.
    const dominio = dominioYEstatico(this._envelopeCenarios(base));
    // Uma coluna só, com o vão de 16px dos dois cartões do alto (o do `urbi-stack` é fixo em 8px).
    return html`
      <urbi-grid class="blocos" sem-expandir min="100%" gap="16px">
      ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
      ${this.fundingIlegivel ? html`<urbi-banner class="aviso-funding" variante="alerta">${AVISO_FUNDING_ILEGIVEL_ANTES}${botaoTentarDeNovo(() => this._carregar())}</urbi-banner>` : nothing}
      <div class="topo">
        ${this._renderControles()}
        <urbi-card expandir class="graf-card" titulo="Fluxo acumulado — cenário real × cenário simulado (R$ milhões)">
          <div class="graf-wrap"><div class="graf">
            <urbi-grafico-linha
              formato="numero"
              legenda="sempre"
              marcadores
              min-y=${dominio.minY}
              max-y=${dominio.maxY}
              .categorias=${comparacao.categorias}
              .series=${comparacao.series}
            ></urbi-grafico-linha>
          </div></div>
          ${this._renderMarcos()}
        </urbi-card>
      </div>

      ${this._renderCenariosSalvos(base, cenario)}

      <urbi-card titulo=${alterado ? 'Fluxo de caixa do cenário' : 'Fluxo de caixa do cenário real'}>
        <urbi-grid class="fluxo-blocos" sem-expandir min="100%" gap="16px">
          <div>
            <urbi-botao class="fluxo-alternar" variante="fantasma" pequeno
              icone=${this.fluxoAberto ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'}
              @click=${() => { this.fluxoAberto = !this.fluxoAberto; }}>
              ${this.fluxoAberto ? 'Recolher o fluxo' : 'Mostrar o fluxo do cenário'}
            </urbi-botao>
          </div>
          ${this.fluxoAberto ? this._renderFluxo(simular(this.faseFiltro)) : nothing}
        </urbi-grid>
      </urbi-card>
      </urbi-grid>
    `;
  }

  /** O que o cartão do fluxo mostra aberto. Fechado, nada disto é calculado. */
  private _renderFluxo(doFluxo: FluxoCalc): TemplateResult {
    this.ultimoCalc = doFluxo;
    const periodosFluxo = this._periodos(doFluxo.prazo); // #971: a tabela agrega pelo PRÓPRIO prazo (velocidade + encurta o cenário)
    const exibFluxo = periodosFluxo ? agregarFluxoPorPeriodos(doFluxo, periodosFluxo) : doFluxo;
    return html`
      ${avisoSaldoEmAberto(saldoDevedorEmAberto(this._fundingCalcDe(doFluxo)), 'este cenário', 'As últimas linhas da tabela')}
      <div>
        ${this._renderControlesFluxo()}
        ${tabelaFluxo(exibFluxo, this.dataInicio, this.colapso, (ch) => this._t(ch), this._fundingDe(doFluxo, periodosFluxo))}
      </div>`;
  }

  private _renderControlesFluxo(): TemplateResult {
    const fases = [...new Set((this.baseConfig?.linhasReceita ?? [])
      .map((l: any) => String(l.fase_label || '')).filter(Boolean))];
    const tudoRecolhido = Object.values(this.colapso).some(Boolean);
    return controlesFluxo({
      tudoRecolhido,
      onToggleTudo: () => this._toggleTudo(!tudoRecolhido),
      visao: this.visao,
      onVisao: (v) => { this.visao = v; },
      fases,
      faseFiltro: this.faseFiltro,
      onFase: (v) => { this.faseFiltro = v; },
    });
  }

  private _toggleTudo(recolher: boolean) {
    const chaves = this.ultimoCalc ? chavesColapso(this.ultimoCalc, this._fundingDe(this.ultimoCalc, null)) : [];
    const novo: Record<string, boolean> = {};
    for (const k of chaves) novo[k] = recolher;
    this.colapso = novo;
  }

  private _renderControles(): TemplateResult {
    const alterado = this._alterado;
    return html`
      <urbi-card expandir titulo="Parâmetros do cenário">
        <urbi-grid class="parametros" sem-expandir min="100%" gap="32px">
        ${this._slider('Preço de venda (R$/m²)', this.precoPct, this.faixaPreco, (v) => this.precoPct = v)}
        ${this._slider('Custo de obra (R$/m²)', this.custoPct, this.faixaCusto, (v) => this.custoPct = v)}
        ${this._slider('Velocidade de vendas', this.velPct, this.faixaVelocidade, (v) => this.velPct = v)}
        <urbi-linha>
          <urbi-botao class="zerar" variante="fantasma" pequeno icone="fa-solid fa-rotate-left"
            ?desabilitado=${!alterado} @click=${() => { this.precoPct = 0; this.custoPct = 0; this.velPct = 0; }}>
            Zerar
          </urbi-botao>
        </urbi-linha>
        ${this.editavel ? html`
          <div class="salvar">
            <urbi-input
              label="Nome do cenário"
              .valor=${this.nomeNovo}
              @urbi:input-change=${(e: CustomEvent) => this.nomeNovo = e.detail.valor}
            ></urbi-input>
            <urbi-botao variante="primario" icone="fa-solid fa-floppy-disk"
              ?desabilitado=${this.salvando || this.gerando || this._listaDesconhecida} @click=${this._salvar}>Salvar cenário</urbi-botao>
          </div>` : nothing}
        </urbi-grid>
      </urbi-card>
    `;
  }

  /** `urbi-slider`: mesmos limites (da faixa do benchmark), passo 1 e valor inicial 0 de sempre. */
  private _slider(rotulo: string, valor: number, faixa: Faixa, set: (v: number) => void): TemplateResult {
    const ler = (e: CustomEvent) => set(Number(e.detail.valor));
    return html`
      <urbi-slider label=${rotulo} sufixo="%" step="1" .min=${faixa.min} .max=${faixa.max} .valor=${valor}
        @urbi:slider-input=${ler} @urbi:slider-change=${ler}></urbi-slider>
    `;
  }

  private _t(chave: string) {
    this.colapso = alternarColapso(this.colapso, chave);
  }

  /** Nunca se leu a lista: gravar agora daria ao cenário uma posição que pode já ser de outro. */
  private get _listaDesconhecida(): boolean { return this.falhaCenarios !== null && !this.cenariosLidos; }

  private _salvar = async () => {
    if (!this.editavel || this.salvando || this.gerando || this._listaDesconhecida || !this.estudo?.id) return;
    this.salvando = true;
    try {
      const nome = this.nomeNovo.trim() || `Preço ${this.precoPct >= 0 ? '+' : ''}${this.precoPct}% · Obra ${this.custoPct >= 0 ? '+' : ''}${this.custoPct}% · Vendas ${this.velPct >= 0 ? '+' : ''}${this.velPct}%`;
      const res = await criarCenario(this.estudo.id, {
        nome, preco_venda_pct: this.precoPct, custo_obra_pct: this.custoPct, velocidade_vendas_pct: this.velPct,
        ordem: this._reservarOrdens(1),
      });
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao salvar o cenário', 'erro'); return; }
      this.nomeNovo = '';
      urbiVerso.notificar('Cenário salvo.', 'sucesso');
      await this._relerCenarios();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar o cenário', 'erro');
    } finally {
      // #889: no `finally`, e não depois do `try`: o `return` do erro da API saía sem liberar a trava.
      this.salvando = false;
    }
  };

  private _confirmarRemover = async () => {
    const id = this.removerId;
    this.removerId = null;
    if (!this.editavel || id == null || !this.estudo?.id) return;
    try {
      const res = await removerCenario(this.estudo.id, id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover', 'erro'); return; }
      this.cenarios = this.cenarios.filter((c) => Number(c.id) !== Number(id));
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao remover', 'erro');
    }
  };

  /**
   * As linhas da tabela: o cenário real, a simulação atual (os controles) e uma
   * por cenário salvo. As duas primeiras não têm ações.
   */
  private _linhasSalvos(base: FluxoCalc, cenario: FluxoCalc): LinhaCenarioSalvo[] {
    const pctTxt = (v: number) => `${v > 0 ? '+' : ''}${v}%`;
    const ind = (calc: FluxoCalc) => indicadoresDaLinha(calc, this.fundingIlegivel);
    const salva = (chave: string, id: number | null, nome: string, p: number, o: number, v: number, calc: FluxoCalc) =>
      ({ id, chave, nome, preco: pctTxt(p), custo: pctTxt(o), velocidade: pctTxt(v), ind: ind(calc) });
    return [
      { id: null, chave: 'real', nome: 'Cenário real', preco: '—', custo: '—', velocidade: '—', ind: ind(base) },
      {
        ...salva('simulacao', null, 'Simulação atual', this.precoPct, this.custoPct, this.velPct, cenario),
        dif: this._alterado ? diferencasDaSimulacao(cenario, base, this.fundingIlegivel) : {},
      },
      ...this.cenarios.map((c) => {
        const calc = this._calc({
          precoVendaPct: n(c.preco_venda_pct), custoObraPct: n(c.custo_obra_pct), velocidadeVendasPct: n(c.velocidade_vendas_pct),
        });
        return salva(String(c.id), Number(c.id), c.nome || 'Cenário',
          n(c.preco_venda_pct), n(c.custo_obra_pct), n(c.velocidade_vendas_pct), calc);
      }),
    ];
  }

  /** Carregar: leva os três ajustes do cenário salvo para os controles. Não grava nada. */
  private _carregarCenario(id: number) {
    const c = this.cenarios.find((x) => Number(x.id) === id);
    if (!c) return;
    this.precoPct = n(c.preco_venda_pct);
    this.custoPct = n(c.custo_obra_pct);
    this.velPct = n(c.velocidade_vendas_pct);
  }

  /**
   * Uma célula de indicador: o valor, com o motivo na dica quando é "—", e a
   * diferença da simulação embaixo. O template é desenhado dentro do
   * `urbi-tabela`: a cor vem do `urbi-badge`, e não do CSS desta tela.
   */
  private _celulaIndicador(l: LinhaCenarioSalvo, chave: ChaveIndicador): TemplateResult {
    const c = l.ind[chave];
    const d = l.dif?.[chave];
    // Só no desenho: o sinal de menos não se separa do número, nem o "a.a." da taxa.
    const texto = c.valor.replace(/^-/, '-\u2060').replace(' a.a.', '\u00a0a.a.');
    return html`<span data-linha=${l.chave} data-col=${chave} title=${c.motivo || nothing}>${texto}</span>
      ${d ? html`<br><urbi-badge data-dif=${chave} cor=${d.melhor === null ? 'padrao' : d.melhor ? 'sucesso' : 'erro'}
        title=${d.motivo || (chave === 'payback' ? DICA_MESES : DICA_VARIACAO)} aria-label=${d.motivo || nothing}>${d.texto}</urbi-badge>` : nothing}`;
  }

  private _colunasSalvos() {
    return [
      { id: 'nome', label: 'Cenário', render: (l: LinhaCenarioSalvo) => html`<strong>${l.nome}</strong>` },
      { id: 'preco', label: 'Preço', alinhamento: 'direita', render: (l: LinhaCenarioSalvo) => html`<span>${l.preco}</span>` },
      { id: 'custo', label: 'Obra', alinhamento: 'direita', render: (l: LinhaCenarioSalvo) => html`<span>${l.custo}</span>` },
      { id: 'velocidade', label: 'Vendas', alinhamento: 'direita', render: (l: LinhaCenarioSalvo) => html`<span>${l.velocidade}</span>` },
      ...COLUNAS_INDICADOR.map((chave) => ({
        id: chave, label: ROTULO_INDICADOR[chave], alinhamento: 'direita',
        render: (l: LinhaCenarioSalvo) => this._celulaIndicador(l, chave),
      })),
      {
        id: 'acoes', label: 'Ações', alinhamento: 'direita', semRotuloMobile: true,
        render: (l: LinhaCenarioSalvo) => l.id === null ? html`<span></span>` : html`
          <urbi-linha class="cen-acoes" justificar="fim" quebrar>
            <urbi-botao class="carregar" variante="secundario" pequeno
              .ariaLabel=${`Carregar ${l.nome} nos controles`} title=${`Usar os ajustes de ${l.nome} nos controles`}
              @click=${() => this._carregarCenario(l.id!)}>Carregar</urbi-botao>
            ${this.editavel ? html`
              <urbi-botao class="excluir" variante="perigo" pequeno icone="fa-solid fa-trash"
                .ariaLabel=${`Excluir ${l.nome}`} title=${`Excluir ${l.nome}`} @click=${() => { this.removerId = l.id; }}></urbi-botao>` : nothing}
          </urbi-linha>`,
      },
    ];
  }

  private _renderCenariosSalvos(base: FluxoCalc, cenario: FluxoCalc): TemplateResult {
    return html`
      <urbi-card class="secao-cenarios" titulo="Cenários salvos">
        <urbi-grid sem-expandir min="100%" gap="12px">
        <urbi-tabela class="cen" responsivo="multiline" .colunas=${this._colunasSalvos()} .linhas=${this._linhasSalvos(base, cenario)}></urbi-tabela>
        ${this.falhaCenarios
          ? avisoLeitura(this.falhaCenarios, () => this._relerCenarios(),
            this.cenariosLidos ? 'A lista acima pode estar desatualizada.' : 'Salvar um cenário fica disponível depois da leitura.')
          : nothing}
        ${this.cenarios.length === 0 && !this.falhaCenarios
          ? html`<urbi-estado-vazio icone="fa-solid fa-layer-group"
              mensagem=${this.editavel
                ? 'Nenhum cenário salvo. Ajuste os parâmetros acima e clique em “Salvar cenário”, ou use “Gerar otimista, base e pessimista”.'
                : 'Nenhum cenário salvo.'}></urbi-estado-vazio>`
          : nothing}
        ${this.editavel ? html`
          <urbi-linha justificar="fim">
            <urbi-botao class="gerar-padrao" variante="secundario" pequeno icone="fa-solid fa-wand-magic-sparkles"
              ?desabilitado=${this.gerando || this.salvando || this._listaDesconhecida} @click=${this._abrirGerarPadrao}>
              Gerar otimista, base e pessimista
            </urbi-botao>
          </urbi-linha>` : nothing}
        </urbi-grid>
      </urbi-card>
      ${this.removerId != null ? this._renderConfirmRemover() : nothing}
      ${this.rascunhoPadrao ? this._renderGerarPadrao() : nothing}
    `;
  }

  /**
   * #889: rascunho do diálogo "Gerar otimista, base e pessimista" — os três
   * cenários pré-preenchidos por `cenariosPadrao`, editáveis antes de salvar.
   * `null` = diálogo fechado.
   */
  @state() private rascunhoPadrao: CenarioPadrao[] | null = null;
  @state() private gerando = false;

  /** #889: abre o diálogo com os três cenários pré-preenchidos pelas faixas dos benchmarks. */
  private _abrirGerarPadrao = () => {
    if (!this.editavel) return;
    this.rascunhoPadrao = cenariosPadrao(this.faixaPreco, this.faixaCusto, this.faixaVelocidade);
  };

  /**
   * #889: a maior `ordem` já reservada por esta tela, mais um. Só cresce: a
   * lista em memória pode estar velha (releitura que falhou), e a `ordem` de
   * uma gravação nova nunca pode repetir uma que a tela já mandou gravar.
   */
  private ordemReservada = 0;

  /**
   * #889: a régua ÚNICA de `ordem` das duas gravações (Salvar cenário e Gerar
   * os três): a próxima depois da lista e de tudo que a tela já reservou.
   * Reserva `n` posições e devolve a primeira. Falha no meio deixa lacuna, que
   * a ordenação por `ordem` tolera; repetição, não.
   */
  private _reservarOrdens(n: number): number {
    const inicio = ordemDaTentativa(this.cenarios, this.ordemReservada);
    this.ordemReservada = inicio + n;
    return inicio;
  }

  private _editarPadrao(i: number, campo: 'precoVendaPct' | 'custoObraPct' | 'velocidadeVendasPct', valor: number | null) {
    if (!this.rascunhoPadrao) return;
    this.rascunhoPadrao = this.rascunhoPadrao.map((c, j) => j === i ? { ...c, [campo]: valor ?? 0 } : c);
  }

  /**
   * #889: grava os três como cenários comuns, pelo mesmo `POST` do Salvar, em
   * sequência e com `ordem` pela régua única (`_reservarOrdens`). Um erro no meio para
   * a sequência e avisa; o diálogo fica só com os que faltam (tentar de novo não
   * duplica os já gravados), e a lista é relida. A trava `gerando` é liberada em
   * toda saída, inclusive se a releitura falhar.
   */
  private _salvarPadrao = async () => {
    const rascunho = this.rascunhoPadrao;
    if (!this.editavel || this.gerando || this.salvando || !rascunho || !this.estudo?.id) return;
    const estudoId = this.estudo.id;
    this.gerando = true;
    try {
      const todos = rascunho.length === 3;
      const r = await gravarCenariosPadrao(rascunho, this._reservarOrdens(rascunho.length),
        (dados) => criarCenario(estudoId, dados));
      if (r.erro) {
        this.rascunhoPadrao = r.pendentes;
        urbiVerso.notificar(r.erro, 'erro');
      } else {
        this.rascunhoPadrao = null;
        urbiVerso.notificar(todos ? 'Cenários otimista, base e pessimista salvos.' : 'Cenários salvos.', 'sucesso');
      }
      if (r.gravados > 0) await this._relerCenarios();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar os cenários', 'erro');
    } finally {
      this.gerando = false;
    }
  };

  private _renderGerarPadrao(): TemplateResult {
    const rascunho = this.rascunhoPadrao ?? [];
    return html`
      <urbi-modal title="Gerar otimista, base e pessimista" maxWidth="520px"
        @urbi-modal:close=${() => { if (!this.gerando) this.rascunhoPadrao = null; }}>
        <p class="gerar-ajuda">As variações vêm das faixas de sensibilidade dos benchmarks
          (±${FAIXA_PADRAO_PCT}% quando não configuradas). Ajuste antes de salvar.</p>
        <table class="gerar-padrao-tab">
          <thead><tr><th>Cenário</th><th>Preço de venda (%)</th><th>Custo de obra (%)</th><th>Velocidade de vendas (%)</th></tr></thead>
          <tbody>
            ${rascunho.map((c, i) => html`
              <tr data-cenario=${c.nome}>
                <td>${c.nome}</td>
                <td><viab-num label="" casas-decimais="2" .valor=${c.precoVendaPct}
                  ?desabilitado=${this.gerando}
                  @urbi:input-numero-change=${(e: CustomEvent) => this._editarPadrao(i, 'precoVendaPct', e.detail.valor)}></viab-num></td>
                <td><viab-num label="" casas-decimais="2" .valor=${c.custoObraPct}
                  ?desabilitado=${this.gerando}
                  @urbi:input-numero-change=${(e: CustomEvent) => this._editarPadrao(i, 'custoObraPct', e.detail.valor)}></viab-num></td>
                <td><viab-num label="" casas-decimais="2" .valor=${c.velocidadeVendasPct}
                  ?desabilitado=${this.gerando}
                  @urbi:input-numero-change=${(e: CustomEvent) => this._editarPadrao(i, 'velocidadeVendasPct', e.detail.valor)}></viab-num></td>
              </tr>`)}
          </tbody>
        </table>
        <div class="gerar-acoes">
          <urbi-botao variante="fantasma" ?desabilitado=${this.gerando}
            @click=${() => this.rascunhoPadrao = null}>Cancelar</urbi-botao>
          <urbi-botao class="gerar-salvar" variante="primario" icone="fa-solid fa-floppy-disk"
            ?desabilitado=${this.gerando || this.salvando} @click=${this._salvarPadrao}>${rascunho.length === 3 ? 'Salvar os três' : 'Salvar os que faltam'}</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _renderConfirmRemover(): TemplateResult {
    return html`
      <urbi-modal title="Remover cenário" maxWidth="380px" @urbi-modal:close=${() => this.removerId = null}>
        <p>Remover este cenário salvo?</p>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
          <urbi-botao variante="fantasma" @click=${() => this.removerId = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemover}>Remover</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }
}

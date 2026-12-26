import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtR$Kpi, fmtNum, fmtPct, fmtPctOuIndef } from './viab-format.js';
import { areaPrivativaTotalLinhas, impostoDoEstudoAvancado, mesRepasse, textoPayback, type EventoCrono } from './fluxo-shared.js';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, receitaLiquidaComCorretagemMensal } from './funding-motor.js';
import { proformaAvancado } from './proforma-avancado.js';
import { estiloTabelaProforma, tabelaProformaAvancada, type DadosDaProforma } from './proforma-avancada-tabela.js';
import { AVISO_FUNDING_ILEGIVEL_ANTES } from './fluxo-real.js';
import { avisoLeitura, botaoTentarDeNovo, falhaDe, type FalhaLeitura } from './leitura.js';
import { falhaDoEstudo, MOTIVO_SEM_CALCULO } from './indicadores-ao-vivo.js';
import {
  graficoFluxoMensal, graficoFluxoAcumulado, tamanhoCheio, LARGURA_MINIMA_GRAFICO_CHEIO,
} from './fluxo-graficos.js';
import { GRUPOS_CUSTO, GRUPO_CUSTO_LABEL } from './fluxo-tabela.js';
import { linhaBenchmark } from './benchmark-linha.js';
import { resolverIndicadoresBenchmark } from './benchmarks-indicadores.js';
import { fileiraKpis, type KpiFileira } from './fileira-kpis.js';
import { urbiVerso } from './viabilidade-api.js';
import type { EstudoAvancadoContexto, EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import type { DadosEstudoAvancado } from './indicadores-ao-vivo.js';
import type { EtapaId, SituacaoEtapa } from './etapas-estado.js';
import {
  cartoesDeLeitura, linhasOQueFalta, BADGE_ESTADO, DESTINO_CARTAO,
  type CartoesLeitura, type DestinoResumo, type LinhaOQueFalta,
} from './resumo-leitura.js';
import { abasDoResumo, abaResumoValida, type AbaResumo } from './resumo-abas.js';
import { minDaFileira } from './grade-fileira.js';
import { areaDoTerreno } from './terreno-estudo.js';

// ─────────────────────────────────────────────────────────────────────────
// Página RESUMO do Avançado, em três abas (`resumo-abas.ts`):
//  1. Proforma, a que abre: só a tabela (`proforma-avancada-tabela.ts`).
//  2. Indicadores: os KPIs que a faixa fixa NÃO mostra, os dois gráficos do fluxo
//     em largura inteira, o benchmark numa linha, a composição de custos e os
//     cartões de leitura. Nenhum número da faixa fixa se repete aqui: a margem
//     aparece no benchmark só como posição e situação.
//  3. Pendências: o que falta em cada etapa, com a quantidade no nome da aba.
//
// Todos os números são ANTES do funding; o depois do funding mora no Fluxo de
// Caixa e no Funding.
//
// O Resumo não busca nada: inscreve-se no contexto do estudo
// (`estudo-avancado-contexto.ts`), que relê tudo a cada gravação avisada pelas
// outras páginas. Mostra, portanto, o que está SALVO. As situações das etapas são
// as MESMAS que a barra desenha, recebidas de `viab-tela-avancado`.
//
// #182/#183/#184: esta tela NÃO consome `proforma.ts`; tudo deriva do
// `FluxoCalc` (as colunas estáticas de Premissas não existem no Avançado).
// ─────────────────────────────────────────────────────────────────────────

const SEM_VALOR = '—';
/** O vão entre blocos e entre cartões, o respiro do `urbi-hospedeiro`. */
const VAO = '16px';
/** Os quatro indicadores com benchmark no Avançado, na ordem da linha. */
const ROTULO_BENCHMARK = {
  resultado_final: 'Resultado final',
  margem_liquida: 'Margem líquida',
  roi: 'ROI',
  custo_obras_vgv: 'Obras / VGV do incorporador',
} as const;
type CampoBenchmark = keyof typeof ROTULO_BENCHMARK;
/** Os dois são a margem, que está na faixa fixa: aqui sai a situação, sem repetir o número. */
const NA_FAIXA_FIXA: ReadonlySet<CampoBenchmark> = new Set(['resultado_final', 'margem_liquida']);
/** Ao lado do anel, um cartão por linha, na altura dele; com a página inteira, dois. */
const MIN_LEITURA = 'clamp(100% / 3, (760px - 100%) * 999, 100%)';
/** Quatro numa linha quando cabem com 200px cada; senão, um por linha. */
const MIN_BENCHMARK = 'clamp(100% / 5, (800px - 100%) * 999, 100%)';

const n = (v: any): number => Number(v) || 0;
/** A lista `dados` de uma leitura; leitura que falhou vira lista vazia, como sempre foi no Resumo. */
const listaOuVazia = (r: any): any[] => (r?.erro ? [] : (r?.dados || []));

@customElement('viab-tela-resumo')
export class ViabTelaResumo extends LitElement {
  @property({ type: Object }) estudo: any = null;
  /** O contexto do estudo, criado por `viab-tela-avancado`. */
  @property({ attribute: false }) contexto: EstudoAvancadoContexto | null = null;
  /** As situações das etapas que a barra desenha; `null` antes da primeira carga. */
  @property({ attribute: false }) situacoes: Record<EtapaId, SituacaoEtapa> | null = null;
  /** A aba aberta; quem a troca é a URL, pelo evento `viab:resumo-aba`. */
  @property({ type: String }) aba: AbaResumo = 'proforma';

  @state() private carregando = true;
  @state() private calc: FluxoCalc | null = null;
  /** A leitura das operações de funding falhou: o prazo do fluxo pode sair mais curto, e a tela avisa. */
  @state() private fundingIlegivel = false;
  @state() private benchmarks: any[] = [];
  /** A leitura dos benchmarks falhou: sem ela não se sabe se há referência. */
  @state() private falhaBenchmarks: FalhaLeitura | null = null;
  @state() private falhaTipologias: FalhaLeitura | null = null;
  /** Leitura essencial que falhou, com o motivo: nenhum número é publicado. */
  @state() private falha: FalhaLeitura | null = null;
  /** As leituras vieram, mas a conta quebrou com elas: também sem número nenhum. */
  @state() private semCalculo = false;
  /** Largura, na tela, do espaço dos gráficos; 0 até a aba Indicadores aparecer. */
  @state() private larguraGrafico = 0;
  @state() private proforma: DadosDaProforma | null = null;
  /** Os quatro cartões de leitura; `null` até a primeira montagem. */
  @state() private leitura: CartoesLeitura | null = null;
  // #184: visão da pizza de custos — '' = macro (uma fatia por grupo); um id de
  // grupo abre em uma fatia por linha daquele grupo.
  @state() private grupoPizza = '';
  private dados: {
    crono: EventoCrono[]; dataInicio: string | null; areaPrivativa: number;
  } | null = null;
  /** De que estudo é o que está montado. */
  private _montadoDe: number | null = null;
  private _observador: ResizeObserver | null = null;
  private _observado: Element | null = null;
  private _cancelar: (() => void) | null = null;
  private _contextoInscrito: EstudoAvancadoContexto | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, estiloTabelaProforma, css`
    /* O desenho sai na largura medida; abaixo da mínima, rola por dentro do cartão. */
    .graf { min-width: ${LARGURA_MINIMA_GRAFICO_CHEIO}px; }
    .graf svg { display: block; width: 100%; height: auto; }
    .graf-wrap { overflow-x: auto; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this._inscrever();
  }

  disconnectedCallback() {
    this._desinscrever();
    this._observador?.disconnect();
    this._observado = null;
    super.disconnectedCallback();
  }

  willUpdate(changed: Map<string, unknown>) {
    // Trocou o estudo: o que está montado é do anterior e não pode ficar na tela.
    if (changed.has('estudo') && this._montadoDe !== null && this.estudo?.id !== this._montadoDe) {
      this._montadoDe = null;
      this.calc = null; this.leitura = null; this.proforma = null; this.dados = null;
      this.falha = null; this.semCalculo = false; this.benchmarks = []; this.grupoPizza = '';
      this.carregando = true;
    }
    if (changed.has('contexto') && this.isConnected) this._inscrever();
  }

  /** Mede o espaço dos gráficos: os dois ocupam a mesma coluna, então um basta. */
  updated() {
    const alvo = this.renderRoot.querySelector('.graf-wrap');
    if (alvo === this._observado || typeof ResizeObserver === 'undefined') return;
    this._observador ??= new ResizeObserver(([e]) => {
      const largura = Math.round(e.contentRect.width);
      // Aba escondida mede 0: fica a última largura, em vez de encolher o desenho.
      if (largura > 0 && largura !== this.larguraGrafico) this.larguraGrafico = largura;
    });
    this._observador.disconnect();
    if (alvo) this._observador.observe(alvo);
    this._observado = alvo;
  }

  /** Inscreve no contexto atual; o estado chega na hora (se houver) e a cada recarga. */
  private _inscrever() {
    if (this.contexto === this._contextoInscrito && this._cancelar) return;
    this._desinscrever();
    if (!this.contexto) return;
    this._contextoInscrito = this.contexto;
    this._cancelar = this.contexto.inscrever((e) => this._aoEstado(e));
  }

  private _desinscrever() {
    this._cancelar?.();
    this._cancelar = null;
    this._contextoInscrito = null;
  }

  private _aoEstado(e: EstadoEstudoAvancado) {
    // Estado de outro estudo (a troca ainda não chegou ao contexto): ignora.
    if (this.estudo?.id != null && e.estudoId !== this.estudo.id) return;
    this._montadoDe = e.estudoId;
    // Sem uma leitura essencial os indicadores saem todos vazios, inclusive o VGV;
    // sem as operações de funding o VGV fica, e a página só avisa.
    const semNumeros = e.indicadores.vgv === null;
    this.falha = semNumeros ? falhaDoEstudo(e.dados) : null;
    this.semCalculo = semNumeros && !this.falha;
    try {
      this._aplicar(e.dados);
    } catch (err) {
      console.error('Erro ao montar o Resumo:', err);
      this.semCalculo = !this.falha;
    }
    this.carregando = false;
  }

  /**
   * A montagem do Resumo sobre as leituras do contexto. É a de sempre: leitura
   * que falhou vira lista vazia (ou o padrão da taxa e da data), e o funding
   * ilegível vira "sem funding" com aviso.
   */
  private _aplicar(d: DadosEstudoAvancado) {
    const { estudo, receitas, custos, curvas, cronograma: crono, parametros: params,
      benchmarks: bm, operacoesFunding: operacoes, tipologias } = d;
    // Falha de leitura não é "sem funding": a tela avisa (`fundingIlegivel`).
    this.fundingIlegivel = !!operacoes?.erro;
    const ops = listaOuVazia(operacoes);
    const cronoDados: EventoCrono[] = listaOuVazia(crono);
    const dataInicio = params?.erro ? null : (params?.data_inicio_projeto ?? null);
    const config: FluxoConfig = {
      dataInicio,
      taxaDescontoAa: params?.erro ? 12 : Number(params?.taxa_desconto_aa ?? 12),
      cronograma: cronoDados,
      linhasReceita: listaOuVazia(receitas),
      linhasCusto: listaOuVazia(custos),
      curvas: listaOuVazia(curvas),
      areaTerreno: areaDoTerreno(estudo),
      // #346: RET global (era por Grupo, avancado_fases.fluxo_pagamento.ret).
      ret: impostoDoEstudoAvancado(params),
      // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
      // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
      // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
      jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
      // #446: o horizonte cobre a quitação das operações de funding.
      operacoesFunding: ops,
    };
    this.dados = { crono: cronoDados, dataInicio, areaPrivativa: areaPrivativaTotalLinhas(config.linhasReceita) };
    const livre = calcularFluxo(config);
    // Decisão do dono: os indicadores do Resumo são ANTES do funding. O funding
    // é montado (como em `viab-fluxo-ver._fundingDe`) só para o cartão de
    // leitura "Funding" e a linha informativa da Proforma. Sem operação efetiva, `fundingDoEstudo` devolve `null`.
    const receitaLiquida = receitaLiquidaComCorretagemMensal(livre.receitaMensal, livre.linhasCusto, config.linhasCusto);
    const funding = ops.length > 0
      ? fundingDoEstudo(
        ops, livre.fluxoMensal, receitaLiquida, livre.fluxoAcumulado[livre.fluxoAcumulado.length - 1] ?? 0,
        mesRepasse(cronoDados), config.taxaDescontoAa,
        { custosRaw: config.linhasCusto, linhasCusto: livre.linhasCusto, cronograma: cronoDados, recebimentoPorSafraMensal: livre.recebimentoPorSafraMensal },
      )
      : null;
    this.calc = livre;
    this.benchmarks = listaOuVazia(bm);
    this.falhaBenchmarks = bm?.erro ? falhaDe('os benchmarks', bm) : null;
    this.falhaTipologias = tipologias?.erro ? falhaDe('as tipologias', tipologias) : null;
    this.proforma = {
      receitas: config.linhasReceita, custos: config.linhasCusto, tipologias: listaOuVazia(tipologias),
      funding: funding?.noFluxo ?? null,
    };
    this.leitura = cartoesDeLeitura({
      livre, funding, fundingIlegivel: this.fundingIlegivel,
      receitas: config.linhasReceita, crono: cronoDados,
    });
  }

  /** Leva a uma etapa (pelo slug público, que é o id da etapa) e, se houver, à sub-aba. */
  private _ir(d: DestinoResumo) {
    const evento = d.subAba
      ? new CustomEvent('viab:subaba-topo', { detail: { aba: d.etapa, sub: d.subAba }, bubbles: true, composed: true })
      : new CustomEvent('viab:aba-topo', { detail: { id: d.etapa }, bubbles: true, composed: true });
    this.dispatchEvent(evento);
  }

  render() {
    const pendencias = this.situacoes ? linhasOQueFalta(this.situacoes) : null;
    const abas = abasDoResumo(pendencias?.total ?? null);
    return html`
      <urbi-abas class="abas-resumo" .abas=${abas} .ativa=${abaResumoValida(this.aba)}
        @urbi:aba-selecionar=${(e: CustomEvent) => this.dispatchEvent(new CustomEvent('viab:resumo-aba', { detail: { id: abaResumoValida(e.detail?.id) } }))}>
        <urbi-hospedeiro slot="proforma">${this._comNumeros((c) => this._renderProforma(c))}</urbi-hospedeiro>
        <urbi-hospedeiro slot="indicadores">${this._comNumeros((c) => this._renderIndicadores(c))}</urbi-hospedeiro>
        <urbi-hospedeiro slot="pendencias">${this._renderPendencias(pendencias)}</urbi-hospedeiro>
      </urbi-abas>
    `;
  }

  /** O contexto relê o estudo inteiro, inclusive o que tinha falhado; as três abas se refazem com ele. */
  private _tentar = () => this.contexto?.recarregar(['receitas']);

  private _renderFalha(): TemplateResult {
    return this.falha
      ? avisoLeitura(this.falha, this._tentar, 'Os números do estudo não estão disponíveis.')
      : html`<urbi-banner class="falha-calculo" variante="alerta">${MOTIVO_SEM_CALCULO}${botaoTentarDeNovo(this._tentar)}</urbi-banner>`;
  }

  /** O conteúdo de uma aba de números, ou o motivo de ainda não haver nenhum. */
  private _comNumeros(conteudo: (c: FluxoCalc) => TemplateResult): TemplateResult {
    if (this.carregando) return html`<urbi-loading mensagem="Consolidando o resumo..."></urbi-loading>`;
    if (this.falha || this.semCalculo) return this._renderFalha();
    const c = this.calc;
    if (!c || (c.linhasReceita.length === 0 && c.linhasCusto.length === 0)) {
      return html`<urbi-estado-vazio icone="fa-solid fa-gauge-high"
        mensagem="Defina o cronograma, as receitas e os custos nas outras etapas para ver os números do estudo."></urbi-estado-vazio>`;
    }
    return html`
      <urbi-grid class="blocos" min="100%" gap=${VAO}>
        ${this.fundingIlegivel ? html`<urbi-banner class="aviso-funding" variante="alerta">${AVISO_FUNDING_ILEGIVEL_ANTES}${botaoTentarDeNovo(this._tentar)}</urbi-banner>` : nothing}
        ${conteudo(c)}
      </urbi-grid>`;
  }

  private _renderProforma(c: FluxoCalc): TemplateResult {
    return html`${this.falhaTipologias ? avisoLeitura(this.falhaTipologias, this._tentar, 'O que depende delas na Proforma não aparece.') : nothing}
      <urbi-card class="proforma">${this.proforma ? tabelaProformaAvancada(c, this.proforma) : nothing}</urbi-card>`;
  }

  private _renderIndicadores(c: FluxoCalc): TemplateResult {
    const k = this._kpisAvancado(c);
    const dataInicio = this.dados?.dataInicio ?? null;
    const crono = this.dados?.crono ?? [];
    const tamanho = tamanhoCheio(this.larguraGrafico);
    return html`
      ${fileiraKpis(this._kpis(c, k), VAO)}
      <urbi-card class="grafico" titulo="Fluxo de caixa acumulado">
        <div class="graf-wrap"><div class="graf">${graficoFluxoAcumulado(c, dataInicio, crono, undefined, tamanho)}</div></div>
      </urbi-card>
      <urbi-card class="grafico" titulo="Fluxo de caixa mensal">
        <div class="graf-wrap"><div class="graf">${graficoFluxoMensal(c, dataInicio, crono, undefined, tamanho)}</div></div>
      </urbi-card>
      ${this._renderBenchmark(k)}
      <urbi-grid class="custos-e-leitura" min=${minDaFileira('440px', 2)} gap=${VAO}>
        <urbi-card class="composicao" titulo="Composição dos custos">${this._renderPizza(c)}</urbi-card>
        ${this._renderLeitura()}
      </urbi-grid>
    `;
  }

  // #182/#183: os KPIs "de negócio" (VGV, Resultado, Margem líquida, ROI,
  // Custo obras/VGV) vinham do Proforma (`calcularProforma`), que só lê
  // colunas estáticas de `estudos` (Premissas) — removidas do Avançado no
  // #88. Num estudo criado direto como Avançado essas colunas são NULL e os
  // KPIs saíam zerados, mesmo com receitas/custos preenchidos nas outras
  // abas. Os dados certos já estão no `FluxoCalc` carregado (mesma fonte dos
  // KPIs de fluxo, que sempre estiveram corretos) — calculados uma vez aqui e
  // reusados pelos KPIs (#182) e pelo quadro de benchmark (#183).
  //
  // #474 (Passos 23–25, D-Q03 2026-08-22): `_aplicar`, acima, remonta à mão a
  // sequência `resultadoFinal → fundingDoEstudo` descrita em
  // `referencia/inteligencia-evi-incorporacao.md:1584-1594`, como cada um dos
  // outros consumidores (R-A36). Fonte única foi CONSIDERADA E RECUSADA pelo
  // autor — ver `referencia/fluxo-investidor-formulas.md` §9. Os outros cinco:
  // frontend/tela-fluxo-ver.ts · frontend/tela-funding.ts ·
  // frontend/tela-cenarios.ts · scripts/conferir-estudo.ts ·
  // frontend/indicadores-ao-vivo.ts.
  private _kpisAvancado(c: FluxoCalc) {
    // Decisão do dono: Resultado, Margem e ROI são os da Proforma, a mesma base
    // em toda tela — antes do funding, com a Margem sobre a receita bruta. O VGV
    // POTENCIAL (o card) conta o projeto inteiro, e o custo de obras divide pelo
    // VGV do incorporador, o potencial menos a permuta física (`vgvVendavel`).
    const p = proformaAvancado(c, this.dados?.areaPrivativa ?? 0);
    const vgv = c.vgvTotal;
    const vgvIncorporador = c.vgvVendavel;
    const custoObras = c.linhasCusto.filter((l) => l.grupo === 'obra').reduce((s, l) => s + l.total, 0);
    return {
      vgv, resultado: p.resultado,
      // Os dois saem `null`, não 0, sem base: receita bruta zero não é "margem
      // zero", e estudo sem custo não tem ROI de 0,0%.
      margemLiquidaPct: p.margemPct,
      roiPct: p.roiPct,
      custoObrasVgvPct: vgvIncorporador > 0 ? (custoObras / vgvIncorporador) * 100 : null,
    };
  }

  /**
   * Os KPIs que a faixa fixa não mostra. Número que não existe sai "—" com o
   * motivo na dica, nunca zero.
   */
  private _kpis(c: FluxoCalc, k: ReturnType<ViabTelaResumo['_kpisAvancado']>): KpiFileira[] {
    const area = this.dados?.areaPrivativa ?? 0;
    const precoM2 = this.leitura?.vendas.precoM2 ?? null;
    const semReceita = 'O estudo ainda não tem receita com área e preço.';
    const cor = (v: number): KpiFileira['variante'] => (Math.abs(v) < 0.5 ? '' : v > 0 ? 'sucesso' : 'erro');
    return [
      k.vgv > 0
        ? { chave: 'vgv', rotulo: 'VGV potencial', valor: fmtR$Kpi(k.vgv), title: 'Todas as unidades a preço de tabela, inclusive as permutadas.' }
        : { chave: 'vgv', rotulo: 'VGV potencial', valor: SEM_VALOR, title: semReceita },
      { chave: 'vpl', rotulo: 'VPL', valor: fmtR$Kpi(c.vpl), variante: cor(c.vpl) },
      c.paybackMes === null
        ? { chave: 'payback', rotulo: 'Payback', valor: SEM_VALOR, title: c.mesExposicaoMaxima === null ? 'O fluxo acumulado nunca fica negativo.' : 'O fluxo acumulado não volta a zero.' }
        : { chave: 'payback', rotulo: 'Payback', valor: textoPayback(c), title: `Mês ${c.paybackMes} a partir do início do projeto.` },
      k.roiPct === null
        ? { chave: 'roi', rotulo: 'ROI', valor: SEM_VALOR, title: 'O estudo ainda não tem custo lançado.' }
        : { chave: 'roi', rotulo: 'ROI', valor: fmtPct(k.roiPct), variante: cor(k.roiPct * 10), title: 'Resultado sobre o custo total.' },
      precoM2 === null
        ? { chave: 'preco-m2', rotulo: 'Preço médio/m²', valor: SEM_VALOR, title: semReceita }
        : { chave: 'preco-m2', rotulo: 'Preço médio/m²', valor: fmtR$Kpi(precoM2), title: 'VGV potencial dividido pela área privativa.' },
      area > 0
        ? { chave: 'area', rotulo: 'Área privativa', valor: `${fmtNum(area)} m²` }
        : { chave: 'area', rotulo: 'Área privativa', valor: SEM_VALOR, title: semReceita },
    ];
  }

  /**
   * Os quatro cartões de leitura. Cada um é um `urbi-card` clicável que leva à
   * etapa onde aquele número se edita. Os valores em reais são figura de card
   * (`fmtR$Kpi`); os números vêm de `cartoesDeLeitura`.
   */
  private _renderLeitura(): TemplateResult | typeof nothing {
    const l = this.leitura;
    if (!l) return nothing;
    const obraDetalhe = [
      l.obra.duracaoMeses === null ? null : `${fmtNum(l.obra.duracaoMeses)} ${l.obra.duracaoMeses === 1 ? 'mês' : 'meses'}`,
      l.obra.termino ? `término ${l.obra.termino}` : null,
    ].filter(Boolean).join(' · ') || 'Sem evento Obra no cronograma';
    const fundingValor = l.funding === null ? '—' : fmtR$Kpi(l.funding.captado);
    const fundingDetalhe = l.funding === null
      ? 'Não foi possível ler as operações'
      : (l.funding.fontes === 0 ? 'Sem operação de funding'
        : `${fmtNum(l.funding.fontes)} ${l.funding.fontes === 1 ? 'fonte' : 'fontes'}`);
    const cartao = (id: keyof CartoesLeitura, titulo: string, valor: string, detalhe: string) => html`
      <urbi-card class="leitura" data-cartao=${id} titulo=${titulo} clicavel expandir
        @urbi:card-click=${() => this._ir(DESTINO_CARTAO[id])}>
        <urbi-prosa papel="titulo">${valor}</urbi-prosa>
        <urbi-prosa papel="dica">${detalhe}</urbi-prosa>
      </urbi-card>`;
    return html`
      <urbi-grid class="cartoes-leitura" min=${MIN_LEITURA} gap=${VAO}>
        ${cartao('terreno', 'Terreno', fmtR$Kpi(l.terreno.custo),
          l.terreno.pctDoCusto === null ? 'Sem custo lançado' : `${fmtPct(l.terreno.pctDoCusto)} do custo`)}
        ${cartao('obra', 'Obra', fmtR$Kpi(l.obra.custo), obraDetalhe)}
        ${cartao('vendas', 'Vendas', `${fmtNum(l.vendas.unidades)} ${l.vendas.unidades === 1 ? 'unidade' : 'unidades'}`,
          l.vendas.precoM2 === null ? 'Sem preço por m²' : `${fmtR$(l.vendas.precoM2)}/m²`)}
        ${cartao('funding', 'Funding', fundingValor, fundingDetalhe)}
      </urbi-grid>
    `;
  }

  /**
   * "O que falta em cada etapa": as oito etapas, com o estado que a barra de
   * etapas mostra e a primeira pendência por extenso. O total, no nome da aba, é
   * o da barra. Clicar leva à etapa e, quando a pendência tem sub-aba, à sub-aba.
   */
  private _renderPendencias(p: ReturnType<typeof linhasOQueFalta> | null): TemplateResult {
    if (!p) {
      return html`<urbi-card class="o-que-falta" titulo="O que falta em cada etapa">
        <urbi-lista carregando></urbi-lista>
      </urbi-card>`;
    }
    return html`
      <urbi-grid class="blocos" min="100%" gap=${VAO}>
        ${this.falha || this.semCalculo ? this._renderFalha() : nothing}
        ${p.total > 0 ? nothing : p.linhas.some((l) => l.estado === 'a_fazer')
          // Etapa não iniciada (ou que não pôde ser lida) não conta como pendência, mas também não está pronta.
          ? html`<urbi-banner class="sem-pendencia" variante="info">Nenhuma pendência nas etapas iniciadas. As etapas "A fazer" ainda precisam ser preenchidas.</urbi-banner>`
          : html`<urbi-banner class="sem-pendencia" variante="sucesso">Nenhuma pendência no estudo.</urbi-banner>`}
        <urbi-card class="o-que-falta" titulo="O que falta em cada etapa">
          <urbi-lista separador clicavel
            .itens=${p.linhas}
            .render_item=${(item: unknown) => {
              const l = item as LinhaOQueFalta;
              const b = BADGE_ESTADO[l.estado];
              return html`
                <urbi-hospedeiro class="linha-etapa">
                  <urbi-linha alinhar="centro" justificar="entre">
                    <urbi-stack expandir>
                      <urbi-prosa>${l.rotulo}</urbi-prosa>
                      <urbi-prosa papel="dica">${l.texto}</urbi-prosa>
                    </urbi-stack>
                    <urbi-badge cor=${b.cor}>${b.texto}</urbi-badge>
                  </urbi-linha>
                </urbi-hospedeiro>`;
            }}
            @urbi:lista-click=${(e: CustomEvent) => {
              const l = e.detail?.item as LinhaOQueFalta | undefined;
              if (l) this._ir(l.subAba ? { etapa: l.etapa, subAba: l.subAba } : { etapa: l.etapa });
            }}
          ></urbi-lista>
        </urbi-card>
      </urbi-grid>
    `;
  }

  /**
   * Composição de custos (#184). Antes montava 12 fatias a partir do Proforma
   * (`calcularProforma`), que só lê colunas estáticas de `estudos` (as
   * Premissas, removidas do Avançado no #88) — num estudo criado direto como
   * Avançado todas as 12 eram zero e a pizza saía SEMPRE vazia. Mesma causa
   * raiz do #182/#183; agora a fonte é `c.linhasCusto`, o mesmo array que
   * alimenta o Custo Total da tabela do Fluxo de Caixa (`custoMensal` é a soma
   * dessas linhas), então a pizza fecha com aquele total por construção.
   *
   * `grupoPizza` vazio = visão MACRO (uma fatia por grupo de custo); com um
   * grupo selecionado, abre em uma fatia por linha daquele grupo (agregando
   * linhas de mesmo nome).
   */
  private _renderPizza(c: FluxoCalc): TemplateResult {
    const doGrupo = (g: string) => c.linhasCusto.filter((l) => l.grupo === g);
    const comCusto = GRUPOS_CUSTO.filter((g) => doGrupo(g).reduce((s, l) => s + l.total, 0) > 0.005);
    if (comCusto.length === 0) {
      return html`<urbi-estado-vazio icone="fa-solid fa-chart-pie" mensagem="Sem custos para exibir."></urbi-estado-vazio>`;
    }
    // Grupo selecionado que ficou sem custo (mudança nas outras abas) volta ao macro.
    const sel = comCusto.includes(this.grupoPizza as any) ? this.grupoPizza : '';
    let itens: { l: string; v: number }[];
    if (sel) {
      const porNome = new Map<string, number>();
      for (const l of doGrupo(sel)) porNome.set(l.nome, (porNome.get(l.nome) ?? 0) + l.total);
      itens = [...porNome].map(([l, v]) => ({ l, v }));
    } else {
      itens = comCusto.map((g) => ({
        l: GRUPO_CUSTO_LABEL[g],
        v: doGrupo(g).reduce((s, l) => s + l.total, 0),
      }));
    }
    itens = itens.filter((i) => i.v > 0.005);
    return html`
      <urbi-stack>
        <urbi-select label="Ver por"
          .valor=${sel}
          .opcoes=${[{ valor: '', rotulo: 'Custo macro (todos os grupos)' },
            ...comCusto.map((g) => ({ valor: g, rotulo: GRUPO_CUSTO_LABEL[g] }))]}
          @urbi:select-change=${(e: CustomEvent) => { this.grupoPizza = e.detail.valor; }}
        ></urbi-select>
      ${itens.length === 0
        ? html`<urbi-estado-vazio icone="fa-solid fa-chart-pie" mensagem="Sem custos para exibir."></urbi-estado-vazio>`
        : html`
          <urbi-grafico-pizza rosca
            formato="moeda"
            .categorias=${itens.map((i) => i.l)}
            .series=${[{ rotulo: 'Custos', valores: itens.map((i) => i.v) }]}
          ></urbi-grafico-pizza>`}
      </urbi-stack>
    `;
  }

  /**
   * Os quatro indicadores com benchmark, numa linha só quando cabem. O cruzamento
   * campo → indicador é o de `benchmarks-indicadores.ts`; os rótulos são os
   * daqui, porque as fórmulas do Avançado não são as do Preliminar. Indicador sem
   * benchmark cadastrado diz isso, sem barra.
   */
  private _renderBenchmark(k: ReturnType<ViabTelaResumo['_kpisAvancado']>): TemplateResult {
    const valores: Record<CampoBenchmark, number | null> = {
      resultado_final: k.margemLiquidaPct,
      margem_liquida: k.margemLiquidaPct,
      roi: k.roiPct,
      custo_obras_vgv: k.custoObrasVgvPct,
    };
    const { exibiveis } = resolverIndicadoresBenchmark(this.benchmarks, valores);
    const campos = Object.keys(ROTULO_BENCHMARK) as CampoBenchmark[];
    return html`
      <urbi-card class="benchmark" titulo="Indicadores e benchmark">
        ${this.falhaBenchmarks
          ? avisoLeitura(this.falhaBenchmarks, this._tentar, 'A comparação não está disponível.')
          : html`<urbi-grid class="linha-benchmark" min=${MIN_BENCHMARK} gap=${VAO}>
            ${campos.map((campo) => {
              const rotulo = ROTULO_BENCHMARK[campo];
              const l = linhaBenchmark(exibiveis.find((e) => e.campo === campo)?.benchmark ?? null, valores[campo]);
              const numero = NA_FAIXA_FIXA.has(campo) ? '' : ` · ${fmtPctOuIndef(valores[campo])}`;
              return html`<urbi-stack class="item-benchmark" data-campo=${campo}>
                <urbi-prosa>${rotulo}${numero}</urbi-prosa>
                ${l.fracao === null ? nothing : html`<urbi-barra-progresso rotulo=${`${rotulo}: ${l.situacao}`}
                  .valor=${l.fracao} .limiar=${l.limiar} cor=${l.cor}></urbi-barra-progresso>`}
                <urbi-prosa papel="dica">${l.situacao}${l.referencia ? html`<br>${l.referencia}` : nothing}</urbi-prosa>
              </urbi-stack>`;
            })}
          </urbi-grid>`}
      </urbi-card>
    `;
  }
}

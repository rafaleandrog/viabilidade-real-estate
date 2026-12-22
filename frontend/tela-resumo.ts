import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { algumaFalhou, avisoLeitura } from './leitura.js';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtR$Kpi, fmtNum, fmtPct, fmtPctOuIndef } from './viab-format.js';
import { impostoDoEstudoAvancado, mesRepasse, type EventoCrono } from './fluxo-shared.js';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { fundingDoEstudo, receitaLiquidaComCorretagemMensal } from './funding-motor.js';
import { fluxoCalcAposFunding, AVISO_FUNDING_ILEGIVEL } from './fluxo-real.js';
import { graficoFluxoMensal, graficoFluxoAcumulado } from './fluxo-graficos.js';
import { GRUPOS_CUSTO, GRUPO_CUSTO_LABEL } from './fluxo-tabela.js';
import { montarMedidor } from './medidor-faixas.js';
import { resolverIndicadoresBenchmark } from './benchmarks-indicadores.js';
import { urbiVerso } from './viabilidade-api.js';
import type { EstudoAvancadoContexto, EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import type { DadosEstudoAvancado } from './indicadores-ao-vivo.js';
import type { EtapaId, SituacaoEtapa } from './etapas-estado.js';
import type { ExtrasEtapas } from './etapas-barra.js';
import {
  cartoesDeLeitura, linhasOQueFalta, rotuloTotalPendencias, temImagemPrincipal,
  BADGE_ESTADO, DESTINO_CARTAO,
  type CartoesLeitura, type DestinoResumo, type LinhaOQueFalta,
} from './resumo-leitura.js';
import './viab-imagem-principal.js';

// ─────────────────────────────────────────────────────────────────────────
// Página RESUMO do Avançado (Lote 8 · #23; desenho da Rodada 18, fase 6).
//
// Leitura do estudo num relance E o que falta em cada etapa (decisão D5).
// Blocos, nesta ordem:
//  1. A nota "após funding" e o aviso de funding ilegível.
//  2. Quatro selos (VGV potencial · Resultado, com a margem no rótulo · TIR ·
//     Exposição máxima) e, numa segunda fileira, os outros três KPIs de
//     sempre (VPL, Margem de caixa, ROI sobre custo total). #325 removeu daqui
//     Payback, VGV vendável e VGV em permuta física; #443 renomeou os rótulos
//     "de negócio" (ver `frontend/rotulos-indicador.ts`).
//  3. Quatro cartões de leitura (Terreno, Obra, Vendas, Funding), cada um
//     levando à etapa dele (`resumo-leitura.ts`).
//  4. Fluxo de Caixa Acumulado ao lado de "O que falta em cada etapa", a lista
//     das oito etapas com o estado de cada uma — as MESMAS situações que a
//     barra de etapas desenha, recebidas de `viab-tela-avancado`.
//  5. Fluxo de Caixa Mensal ao lado da Composição dos custos e dos
//     Indicadores vs. benchmark.
//  6. A imagem principal do estudo, quando existe.
//
// Rodada 18, fase 6: o Resumo deixou de buscar os dados por conta própria. Ele
// se inscreve no contexto do estudo (`estudo-avancado-contexto.ts`), que relê
// tudo a cada gravação avisada pelas outras páginas: voltar ao Resumo depois
// de editar mostra o número novo. A MONTAGEM continua aqui (`_aplicar`), igual
// à de antes, só que sobre as leituras do contexto.
//
// Reuso: os gráficos de fluxo vêm de `fluxo-graficos.ts` (mesmas funções puras
// que a aba Fluxo de Caixa) e os medidores de `medidor-faixas.ts` — nada é
// recalculado aqui de forma divergente das outras abas.
//
// #182/#183/#184: esta tela NÃO consome `proforma.ts`; tudo deriva do
// `FluxoCalc` (as colunas estáticas de Premissas não existem no Avançado).
// ─────────────────────────────────────────────────────────────────────────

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
  /** As leituras de fora do contexto (o checklist do data room diz se há imagem principal). */
  @property({ attribute: false }) extras: ExtrasEtapas | null = null;

  @state() private carregando = true;
  @state() private calc: FluxoCalc | null = null;
  /** O `calc` é o fluxo real, depois de um funding efetivo (há nota acima dos KPIs). */
  @state() private aposFunding = false;
  /** A leitura das operações de funding falhou: os números são do Livre, e a tela avisa. */
  @state() private fundingIlegivel = false;
  @state() private ilegivel = false;
  @state() private benchmarks: any[] = [];
  /** Os quatro cartões de leitura; `null` até a primeira montagem. */
  @state() private leitura: CartoesLeitura | null = null;
  // #184: visão da pizza de custos — '' = macro (uma fatia por grupo); um id de
  // grupo abre em uma fatia por linha daquele grupo.
  @state() private grupoPizza = '';
  private dados: {
    crono: EventoCrono[]; dataInicio: string | null;
  } | null = null;
  private _cancelar: (() => void) | null = null;
  private _contextoInscrito: EstudoAvancadoContexto | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .graf svg { display: block; width: 100%; height: auto; min-width: 560px; }
    /* #1036: o desenho tem viewBox de 900 e texto de 9; espremido em 560px no
       celular, os rótulos dos eixos saíam com 6px. Abaixo de 600px o gráfico
       ganha 1000px dentro do próprio scroller e os rótulos voltam a ~10px. */
    @media (max-width: 599px) { .graf svg { min-width: 1000px; } }
    .graf-wrap { overflow-x: auto; }
    .medidor-item { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    /* #184: seletor macro/por grupo acima da pizza de composição de custos. */
    .pizza-ctrl { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
    .pizza-ctrl urbi-select { flex: 1; min-width: 180px; }
    .pizza-rot {
      font-size: var(--texto-rotulo, 0.75rem); text-transform: uppercase; letter-spacing: 0.04em;
      color: var(--cor-texto-sec); font-weight: 700;
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    this._inscrever();
  }

  disconnectedCallback() {
    this._desinscrever();
    super.disconnectedCallback();
  }

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('contexto') && this.isConnected) this._inscrever();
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
    try {
      this._aplicar(e.dados);
    } catch (err: any) {
      urbiVerso.notificar(err?.message || 'Erro ao montar o resumo', 'erro');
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
      benchmarks: bm, operacoesFunding: operacoes } = d;
    // Falha de leitura não é "sem funding": a tela avisa (`fundingIlegivel`).
    this.fundingIlegivel = !!operacoes?.erro;
    this.ilegivel = algumaFalhou(receitas, custos, curvas, crono, params);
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
      areaTerreno: n(estudo?.terreno_manual_area) || n(estudo?.area_terreno_nucleo),
      // #346: RET global (era por Grupo, avancado_fases.fluxo_pagamento.ret).
      ret: impostoDoEstudoAvancado(params),
      // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
      // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
      // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
      jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
      // #446: o horizonte cobre a quitação das operações de funding.
      operacoesFunding: ops,
    };
    this.dados = { crono: cronoDados, dataInicio };
    const livre = calcularFluxo(config);
    // Decisão do dono: o Resumo mostra o resultado DEPOIS do funding — o
    // fluxo de caixa real, a última linha da tabela do Fluxo de Caixa. A
    // montagem do funding é a mesma de `viab-fluxo-ver._fundingDe`. Sem
    // operação efetiva, `fundingDoEstudo` devolve `null` e o fluxo é o Livre.
    const receitaLiquida = receitaLiquidaComCorretagemMensal(livre.receitaMensal, livre.linhasCusto, config.linhasCusto);
    const funding = ops.length > 0
      ? fundingDoEstudo(
        ops, livre.fluxoMensal, receitaLiquida, livre.fluxoAcumulado[livre.fluxoAcumulado.length - 1] ?? 0,
        mesRepasse(cronoDados), config.taxaDescontoAa,
        { custosRaw: config.linhasCusto, linhasCusto: livre.linhasCusto, cronograma: cronoDados, recebimentoPorSafraMensal: livre.recebimentoPorSafraMensal },
      )
      : null;
    this.aposFunding = funding !== null;
    this.calc = fluxoCalcAposFunding(livre, funding?.noFluxo ?? null, dataInicio);
    this.benchmarks = bm?.dados || [];
    this.leitura = cartoesDeLeitura({
      calc: this.calc, livre, funding, fundingIlegivel: this.fundingIlegivel,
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
    if (this.carregando) return html`<urbi-loading mensagem="Consolidando o resumo..."></urbi-loading>`;
    if (this.ilegivel) return avisoLeitura('os dados deste estudo para o resumo');
    const c = this.calc;
    if (!c || (c.linhasReceita.length === 0 && c.linhasCusto.length === 0)) {
      return html`
        <urbi-stack>
          <urbi-estado-vazio icone="fa-solid fa-gauge-high"
            mensagem="Defina o cronograma, as receitas e os custos nas outras abas para ver o resumo consolidado."></urbi-estado-vazio>
          ${this._renderOQueFalta()}
        </urbi-stack>`;
    }
    const k = this._kpisAvancado(c);
    const dataInicio = this.dados?.dataInicio ?? null;
    const crono = this.dados?.crono ?? [];
    return html`
      <urbi-stack>
        ${this._renderKpis(c, k)}
        ${this._renderLeitura()}
        <urbi-grid min="440px">
          <urbi-card titulo="Fluxo de Caixa Acumulado">
            <div class="graf-wrap"><div class="graf">${graficoFluxoAcumulado(c, dataInicio, crono)}</div></div>
          </urbi-card>
          ${this._renderOQueFalta()}
        </urbi-grid>
        <urbi-grid min="440px">
          <urbi-card titulo="Fluxo de Caixa Mensal">
            <div class="graf-wrap"><div class="graf">${graficoFluxoMensal(c, dataInicio, crono)}</div></div>
          </urbi-card>
          <urbi-stack>
            <urbi-card titulo="Composição dos custos">${this._renderPizza(c)}</urbi-card>
            ${this._renderMedidores(k)}
          </urbi-stack>
        </urbi-grid>
        ${this._renderImagem()}
      </urbi-stack>
    `;
  }

  // #182/#183: os KPIs "de negócio" (VGV, Resultado, Margem líquida, ROI,
  // Custo obras/VGV) vinham do Proforma (`calcularProforma`), que só lê
  // colunas estáticas de `estudos` (Premissas) — removidas do Avançado no
  // #88. Num estudo criado direto como Avançado essas colunas são NULL e os
  // KPIs saíam zerados, mesmo com receitas/custos preenchidos nas outras
  // abas. Os dados certos já estão no `FluxoCalc` carregado (mesma fonte dos
  // KPIs de fluxo, que sempre estiveram corretos) — calculados uma vez aqui e
  // reusados pelos KPIs (#182) e pelos medidores vs. benchmark (#183).
  // #474 (Passos 23–25, D-Q03 2026-08-22): `resultado` abaixo remonta
  // `resultadoFinal` = `fluxoAcumulado[último]` — a MESMA remontagem que os
  // outros quatro consumidores fazem, cada um do seu jeito (R-A36). O `c` que
  // chega aqui já é o fluxo REAL (depois do funding, montado em `_carregar`,
  // que chama `fundingDoEstudo` — decisão do dono), e esta função remonta o
  // `resultadoFinal` da sequência descrita em
  // `referencia/inteligencia-evi-incorporacao.md:1584-1594`. Fonte
  // única foi CONSIDERADA E RECUSADA pelo autor — ver
  // `referencia/fluxo-investidor-formulas.md` §9. Os outros seis:
  // frontend/tela-fluxo-ver.ts:435 · frontend/tela-funding.ts:366 ·
  // frontend/tela-cenarios.ts:311 · frontend/tela-dashboard.ts ·
  // scripts/conferir-estudo.ts:172 · frontend/indicadores-ao-vivo.ts.
  private _kpisAvancado(c: FluxoCalc) {
    // Decisão do dono: o VGV POTENCIAL (o card) conta o projeto inteiro, e as
    // métricas de resultado dividem pelo VGV do incorporador — o potencial
    // menos a permuta física (`vgvVendavel`). Sem permuta, os dois são iguais.
    const vgv = c.vgvTotal;
    const vgvIncorporador = c.vgvVendavel;
    const resultado = c.fluxoAcumulado[c.fluxoAcumulado.length - 1] || 0;
    const custoTotal = c.linhasCusto.reduce((s, l) => s + l.total, 0);
    const custoObras = c.linhasCusto.filter((l) => l.grupo === 'obra').reduce((s, l) => s + l.total, 0);
    return {
      vgv, resultado,
      // #571: `null`, não 0 — mesmo padrão do Preliminar (`proforma.ts`):
      // vgv ≤ 0 é "sem base", não "margem zero".
      margemLiquidaPct: vgvIncorporador > 0 ? (resultado / vgvIncorporador) * 100 : null,
      roiPct: custoTotal > 0 ? (resultado / custoTotal) * 100 : 0,
      custoObrasVgvPct: vgvIncorporador > 0 ? (custoObras / vgvIncorporador) * 100 : null,
    };
  }

  // Largura mínima das colunas: o `urbi-grid` real distribui
  // `repeat(auto-fill, minmax(min, 1fr))`, então `min` decide QUANTAS colunas
  // cabem, e as que sobram ficam vazias. 290px dá quatro colunas a 1360px e
  // duas a 900px (com 260px eram três, e um selo ficava sozinho na linha), e é
  // a folga que o valor de 9 dígitos de um KPI precisa
  // (#579: a 180px ele saltava da caixa; com o `min` de 140px da tabela da
  // Rodada 18, o valor quebrava no meio, medido no smoke). Os blocos lado a
  // lado usam 440px: duas colunas a 1360px, uma a 900px.
  private _renderKpis(c: FluxoCalc, k: ReturnType<ViabTelaResumo['_kpisAvancado']>): TemplateResult {
    const tirTxt = c.tir === null ? '—' : `${fmtPct(c.tir)} a.a.`;
    const tirVar = c.tir === null ? '' : (c.tir > 0 ? 'sucesso' : 'erro');
    // O selo do Resultado leva a Margem de caixa no rótulo (D5); o card
    // "Margem de caixa" continua na segunda fileira, com o mesmo número.
    const rotuloResultado = k.margemLiquidaPct === null
      ? 'Resultado' : `Resultado · margem de caixa ${fmtPct(k.margemLiquidaPct)}`;
    return html`
      ${this.fundingIlegivel ? html`<urbi-banner class="aviso-funding" variante="alerta">${AVISO_FUNDING_ILEGIVEL}</urbi-banner>` : nothing}
      ${this.aposFunding ? html`<urbi-prosa class="kpis-nota" papel="dica">Indicadores e gráficos do <strong>Fluxo de Caixa após funding</strong> — o resultado do estudo depois das despesas financeiras e do funding.</urbi-prosa>` : nothing}
      <urbi-grid class="selos" min="290px">
        <urbi-kpi rotulo="VGV potencial" .valor=${fmtR$Kpi(k.vgv)}></urbi-kpi>
        <urbi-kpi rotulo=${rotuloResultado} .valor=${fmtR$Kpi(k.resultado)} variante=${k.resultado >= 0 ? 'sucesso' : 'erro'}></urbi-kpi>
        <urbi-kpi rotulo="TIR" .valor=${tirTxt} variante=${tirVar}></urbi-kpi>
        <!-- #353: exibida como magnitude (módulo) — sem cenário base para
             comparar aqui, a variante é "erro" quando há exposição; com o piso em
             zero do motor, R$ 0 (projeto sempre positivo) sai neutro. -->
        <urbi-kpi rotulo="Exposição máxima" .valor=${fmtR$Kpi(Math.abs(c.exposicaoMaxima))} variante=${c.exposicaoMaxima < 0 ? "erro" : ""}></urbi-kpi>
      </urbi-grid>
      <urbi-grid class="selos-mais" min="290px">
        <urbi-kpi rotulo="VPL" .valor=${fmtR$Kpi(c.vpl)} variante=${c.vpl >= 0 ? 'sucesso' : 'erro'}></urbi-kpi>
        <urbi-kpi rotulo="Margem de caixa" .valor=${fmtPctOuIndef(k.margemLiquidaPct)}
          variante=${k.margemLiquidaPct === null ? '' : (k.margemLiquidaPct >= 0 ? 'sucesso' : 'erro')}></urbi-kpi>
        <urbi-kpi rotulo="ROI sobre custo total" .valor=${fmtPct(k.roiPct)} variante=${k.roiPct >= 0 ? 'sucesso' : 'erro'}></urbi-kpi>
      </urbi-grid>
    `;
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
      <urbi-grid class="cartoes-leitura" min="290px">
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
   * etapas mostra e a primeira pendência por extenso. O total do título é a
   * soma das pendências, o mesmo número da barra. Clicar leva à etapa e,
   * quando a pendência tem sub-aba, à sub-aba.
   */
  private _renderOQueFalta(): TemplateResult {
    const s = this.situacoes;
    if (!s) {
      return html`<urbi-card class="o-que-falta" titulo="O que falta em cada etapa">
        <urbi-lista carregando></urbi-lista>
      </urbi-card>`;
    }
    const { linhas, total } = linhasOQueFalta(s);
    return html`
      <urbi-card class="o-que-falta" titulo=${`O que falta em cada etapa · ${rotuloTotalPendencias(total)}`}>
        <urbi-lista separador clicavel
          .itens=${linhas}
          .render_item=${(item: unknown) => {
            const l = item as LinhaOQueFalta;
            const b = BADGE_ESTADO[l.estado];
            return html`
              <urbi-linha alinhar="inicio">
                <urbi-badge cor=${b.cor}>${b.texto}</urbi-badge>
                <urbi-stack expandir>
                  <urbi-prosa>${l.rotulo}</urbi-prosa>
                  <urbi-prosa papel="dica">${l.texto}</urbi-prosa>
                </urbi-stack>
              </urbi-linha>`;
          }}
          @urbi:lista-click=${(e: CustomEvent) => {
            const l = e.detail?.item as LinhaOQueFalta | undefined;
            if (l) this._ir(l.subAba ? { etapa: l.etapa, subAba: l.subAba } : { etapa: l.etapa });
          }}
        ></urbi-lista>
      </urbi-card>
    `;
  }

  /** A imagem principal do estudo, só leitura, quando o data room tem uma. */
  private _renderImagem(): TemplateResult | typeof nothing {
    if (!this.estudo || !temImagemPrincipal(this.extras?.checklistDataRoom)) return nothing;
    return html`
      <urbi-card class="imagem-principal" titulo="Imagem principal">
        <viab-imagem-principal .estudo=${this.estudo}></viab-imagem-principal>
      </urbi-card>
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
      <div class="pizza-ctrl">
        <span class="pizza-rot">Ver por</span>
        <urbi-select
          .valor=${sel}
          .opcoes=${[{ valor: '', rotulo: 'Custo macro (todos os grupos)' },
            ...comCusto.map((g) => ({ valor: g, rotulo: GRUPO_CUSTO_LABEL[g] }))]}
          @urbi:select-change=${(e: CustomEvent) => { this.grupoPizza = e.detail.valor; }}
        ></urbi-select>
      </div>
      ${itens.length === 0
        ? html`<urbi-estado-vazio icone="fa-solid fa-chart-pie" mensagem="Sem custos para exibir."></urbi-estado-vazio>`
        : html`
          <urbi-grafico-pizza
            formato="moeda"
            .categorias=${itens.map((i) => i.l)}
            .series=${[{ rotulo: 'Custos', valores: itens.map((i) => i.v) }]}
          ></urbi-grafico-pizza>`}
    `;
  }

  // Indicadores vs. benchmark — mesmos medidores da aba Cenários (montarMedidor).
  // #183: vinham do Proforma (zerados no Avançado, mesma causa do #182) — agora
  // usam os KPIs derivados do FluxoCalc (`_kpisAvancado`).
  //
  // #451 (etapa 1, metade que faltava do PR 533): o mapa campo→indicador e o
  // descarte-com-motivo (`custo_obras`/`preco`/`permuta_*` = sensibilidade,
  // `margem_bruta` = sem fonte até a #453 ligar de verdade) vêm da tabela
  // ÚNICA `benchmarks-indicadores.ts`, compartilhada com `tela-graficos.ts`
  // (o Preliminar) — mesmo padrão dos 4 campos. Cada tela continua resolvendo
  // o VALOR na sua própria fonte (aqui, `_kpisAvancado`/`FluxoCalc`); não
  // unifica valores — isso é a alternativa (a) recusada pela D-Q03 (#443).
  //
  // ⚠️ `margem_liquida` e `roi` NÃO usam o rótulo devolvido pela tabela
  // compartilhada. Os dois já têm rótulo próprio, registrado em
  // `rotulos-indicador.ts`, para a MESMA fórmula usada aqui ("Margem de
  // caixa" = fluxoAcumulado/vgvVendavel; "ROI sobre custo total" =
  // resultado/custoTotal — os dois em `_kpisAvancado`, `_renderKpis` acima).
  // O rótulo compartilhado representa uma fórmula DIFERENTE no Preliminar
  // ("Margem sobre VGV" = resultado/vgv; "ROI" bare = resultado/investimentoTotal,
  // só direto+indireto) — reusá-lo aqui reabriria a MESMA colisão rótulo↔fórmula
  // que a #443 fechou para os dois, dentro do MESMO arquivo. `resultado_final`
  // não tem rótulo próprio pré-existente no Avançado, então segue o
  // compartilhado ("Resultado final"), igual ao Preliminar.
  private static readonly ROTULO_OVERRIDE: Partial<Record<string, string>> = {
    margem_liquida: 'Margem de caixa',
    roi: 'ROI sobre custo total',
  };

  private _renderMedidores(k: ReturnType<ViabTelaResumo['_kpisAvancado']>): TemplateResult {
    // #571: vgv ≤ 0 → `k.custoObrasVgvPct`/`k.margemLiquidaPct` chegam `null`;
    // `montarMedidor` é null-seguro e não desenha o medidor sem valor definido.
    const { exibiveis } = resolverIndicadoresBenchmark(this.benchmarks, {
      custo_obras_vgv: k.custoObrasVgvPct,
      margem_liquida: k.margemLiquidaPct,
      resultado_final: k.margemLiquidaPct,
      roi: k.roiPct,
    });
    const medidores = exibiveis
      .map(({ benchmark, campo, rotulo, valor }) => {
        const cfg = montarMedidor(benchmark, valor);
        if (!cfg) return null;
        return html`<div class="medidor-item">
          <urbi-grafico-medidor
            rotulo=${ViabTelaResumo.ROTULO_OVERRIDE[campo] ?? rotulo}
            .min=${cfg.min} .max=${cfg.max} .valor=${valor}
            .faixas=${cfg.faixas}
            formato="porcentagem"
          ></urbi-grafico-medidor>
          ${cfg.foraEscala
            ? html`<urbi-badge cor="alerta" class="fora-escala">Fora da escala</urbi-badge>`
            : nothing}
        </div>`;
      })
      .filter((m) => m !== null);
    if (medidores.length === 0) return html`${nothing}`;
    return html`
      <urbi-card titulo="Indicadores vs. benchmark">
        <urbi-grid min="220px">${medidores}</urbi-grid>
      </urbi-card>
    `;
  }
}

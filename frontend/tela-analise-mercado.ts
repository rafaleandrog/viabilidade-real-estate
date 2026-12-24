import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import type { RascunhoEstudo } from './premissas-rascunho.js';
import { catalogoAposEvento, produtosComRascunho } from './produtos-rascunho.js';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtPct } from './viab-format.js';
import './apelo-blocos.js';
import {
  fraseDeLeitura, linhasDeColetas, medidorDePreco, numeroOuNulo, resultadoDaColeta, ultimaColeta, type LinhaColeta,
} from './mercado-leitura.js';
import { regiaoAtiva } from './regioes-resumo.js';
import { calcularProforma, vgvBrutoDeProforma, type ProformaInput } from './proforma.js';
import { impostoDoEstudoAvancado, type EventoCrono } from './fluxo-shared.js';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import {
  precoMedioM2Projeto, custoObraM2Projeto, vsoProjetoPct, compararProjetoMercado,
  lerIndicador, ROTULO_ABRANGENCIA, ROTULO_CONFIANCA,
  type Comparacao, type ProcedenciaIndicador,
} from './analise-mercado.js';
import {
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  buscarConfig, listarProdutosPreliminar,
  buscarApelo, buscarAnaliseMercado, rodarAnaliseMercado, coletarMercadoAgora, listarRegioesMercado, definirRegiaoMercado,
} from './viabilidade-api.js';
import { minDaFileira } from './grade-fileira.js';
import { areaDoTerreno } from './terreno-estudo.js';

// ─────────────────────────────────────────────────────────────────────────
// Aba ANÁLISE DE MERCADO do Avançado (#199) — projeto × mercado.
//
// Até o #199 esta aba renderizava o Apelo Comercial, que é outra coisa: o
// Apelo é um score qualitativo do ATIVO (localização, infraestrutura, vetor de
// crescimento…), não a comparação do projeto com o mercado. Com esta issue a
// aba passa a ser a análise de mercado de verdade e o Apelo ganhou aba própria
// (decisão registrada no §4 da issue e em docs/analise-mercado.md). Depois, a #1049
// tirou a página do Apelo do Avançado; ele segue só no Preliminar.
//
// Dois lados, origens diferentes:
//  · PROJETO — derivado do próprio estudo (`analise-mercado.ts`), nunca
//    digitado. Existe sempre que o estudo tiver tipologias/custos/cronograma.
//  · MERCADO — snapshot persistido em `analise_mercado`, preenchido pela rota
//    de IA (#200). Enquanto ela não existe, o lado mercado vem vazio — e isso
//    é ESTADO DE PRIMEIRA CLASSE, não erro: a tela mostra o lado projeto
//    normalmente e explica o que falta.
// ─────────────────────────────────────────────────────────────────────────

const n = (v: any): number => Number(v) || 0;

// Eixos de risco — espelham os 6 fatores do Apelo Comercial (`backend/apelo-comercial.ts`),
// que é o framework já definido no app para avaliar uma região. Duplicado aqui
// só como RÓTULO de exibição; a lista canônica é a do backend (`EIXOS_RELEVANCIA`),
// que também restringe o enum do schema da IA.
const ROTULO_EIXO: Record<string, string> = {
  localizacao: 'Localização',
  infraestrutura: 'Infraestrutura',
  vetor_crescimento: 'Vetor de crescimento',
  concorrencia: 'Concorrência',
  demanda: 'Demanda',
  seguranca_juridica: 'Segurança jurídica',
};

@customElement('viab-tela-analise-mercado')
export class ViabTelaAnaliseMercado extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  /** Só o Preliminar o entrega: o lado "projeto" dele segue o que está digitado. */
  @property({ attribute: false }) rascunho: RascunhoEstudo | null = null;

  @state() private carregando = true;
  @state() private calc: FluxoCalc | null = null;
  @state() private analise: any = null;
  // #200: região monitorada do estudo, coletas da rotina diária e estado do botão.
  @state() private regiao: any = null;
  /** Onde fica o estudo, pelo servidor: a região; sem ela, a cidade do terreno; sem isso, a UF. */
  @state() private localidade = '';
  @state() private coletas: any[] = [];
  /** Menor e maior preço por m² coletados na região em 12 meses, do servidor. */
  /** `null` = estudo sem região; `undefined` = a leitura falhou. */
  @state() private faixaPreco: any = undefined;
  @state() private regioes: any[] = [];
  @state() private analisando = false;
  @state() private coletando = false;
  // Apelo Comercial (Rodada 18, fase 12): a nota e as fontes moram nesta página.
  @state() private apelo: any = null;
  @state() private documentosApelo: any[] = [];
  /** O Apelo não foi lido e não há leitura anterior na tela. */
  @state() private apeloIlegivel = false;
  /**
   * Estudo Preliminar (Rodada 18, fase 15): as rotas do Avançado respondem 422
   * `NIVEL_INVALIDO` e o Preliminar não tem cronograma nem fluxo. O lado
   * "projeto" vem do cálculo estático (`calcularProforma`): preço = VGV de
   * tabela ÷ área vendável, custo de obra = custo de obras ÷ a mesma área;
   * sem velocidade de vendas. Nenhuma rota do Avançado é chamada.
   */
  private _preliminar: { preco: number | null; custo: number | null } | null = null;
  private get _ehPreliminar(): boolean { return this.estudo?.nivel_analise === 'preliminar'; }
  private receitas: any[] = [];
  private crono: EventoCrono[] = [];
  private areaPrivativaTotal = 0;
  private unidades = 0;
  private carregado = false;

  // Sem CSS próprio (Rodada 18, fase 12): a página é composta só de primitivos
  // `urbi-*` (grid, linha, prosa, card, kpi, medidor, tabela, banner).
  static styles = [estiloPrimitivo, estiloConteudo, css`
    /* O seletor cresce com a maior opção: região de nome longo passava da borda no celular. */
    urbi-select { max-width: 100%; }
  `];

  updated() {
    if (this.estudo?.id && !this.carregado) {
      this.carregado = true;
      this._carregar();
    }
  }

  /** O lado "projeto" do Preliminar, só do estudo e do catálogo de Produtos. */
  private async _carregarPreliminar(vale: () => boolean) {
    const desde = this.rascunho?.versao ?? 0;
    const [mercado, regioes, apelo, prod, cfg] = await Promise.all([
      buscarAnaliseMercado(this.estudo.id),
      listarRegioesMercado(),
      this._lerApelo(),
      listarProdutosPreliminar(this.estudo.id),
      buscarConfig(),
    ]);
    if (!vale()) return;
    this._aplicarApelo(apelo);
    this.regioes = regioes?.erro ? [] : (regioes.dados || []);
    this.receitas = [];
    this.crono = [];
    this.calc = null;
    this._preliminar = null;
    if (!prod?.erro) {
      const p = calcularProforma({
        ...this.estudo, aliquota_ret_pct: Number(cfg?.parametros?.aliquota_ret_pct) || 4,
        produtos: produtosComRascunho(
          (this.rascunho?.gravadosDesde(desde) ?? []).reduce(catalogoAposEvento, prod?.dados || []), this.rascunho, this.estudo),
      } as ProformaInput);
      if (!p.semProdutos && p.areaVendavel > 0) {
        const preco = vgvBrutoDeProforma(p) / p.areaVendavel;
        const custo = p.custoObras / p.areaVendavel;
        this._preliminar = { preco: preco > 0 ? preco : null, custo: custo > 0 ? custo : null };
        this.areaPrivativaTotal = p.areaVendavel;
        this.unidades = p.numUnidades;
      }
    }
    this._aplicarMercado(mercado);
  }

  /** Só a leitura mais recente desenha: a que ficou para trás chegaria com o valor de antes de salvar. */
  private _seq = 0;

  private async _carregar() {
    const seq = ++this._seq;
    const vale = () => seq === this._seq;
    this.carregando = true;
    try {
      if (this._ehPreliminar) {
        await this._carregarPreliminar(vale);
        if (vale()) this.carregando = false;
        return;
      }
      const [receitas, custos, curvas, crono, params, mercado, regioes, apelo] = await Promise.all([
        listarReceitasAvancado(this.estudo.id),
        listarCustosAvancado(this.estudo.id),
        listarCurvas(),
        buscarCronogramaAvancado(this.estudo.id),
        buscarParametrosAvancado(this.estudo.id),
        buscarAnaliseMercado(this.estudo.id),
        listarRegioesMercado(),
        // O Apelo não derruba a página: sem ele, os blocos dizem que a leitura falhou.
        this._lerApelo(),
      ]);
      if (!vale()) return;
      this._aplicarApelo(apelo);
      this.regioes = regioes?.erro ? [] : (regioes.dados || []);
      this.receitas = receitas?.erro ? [] : (receitas.dados || []);
      this.crono = crono?.erro ? [] : (crono.dados || []);
      const config: FluxoConfig = {
        dataInicio: params?.erro ? null : (params.data_inicio_projeto ?? null),
        taxaDescontoAa: params?.erro ? 12 : Number(params.taxa_desconto_aa ?? 12),
        cronograma: this.crono,
        linhasReceita: this.receitas,
        linhasCusto: custos?.erro ? [] : (custos.dados || []),
        curvas: curvas?.erro ? [] : (curvas.dados || []),
        areaTerreno: areaDoTerreno(this.estudo),
        // #346: RET global (era por Grupo, avancado_fases.fluxo_pagamento.ret).
        ret: impostoDoEstudoAvancado(params),
        // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
        // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
        // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
        jurosTabelaAaEstudo: Number(this.estudo?.juros_tabela_aa_padrao) || 0,
      };
      // Custo de obra por m² sai das linhas JÁ RESOLVIDAS pelo motor, para não
      // reimplementar a resolução de unidade e divergir do Fluxo de Caixa.
      this.calc = calcularFluxo(config);
      this.areaPrivativaTotal = this.receitas.reduce(
        (s: number, l: any) => s + (l.tipologias ?? []).reduce(
          (si: number, t: any) => si + n(t.area_privativa_m2) * n(t.quantidade), 0), 0);
      this.unidades = this.receitas.reduce(
        (s: number, l: any) => s + (l.tipologias ?? []).reduce(
          (si: number, t: any) => si + n(t.quantidade), 0), 0);
      this._aplicarMercado(mercado);
    } catch (e: any) {
      if (!vale()) return;
      urbiVerso.notificar(e?.message || 'Erro ao carregar a análise de mercado', 'erro');
    }
    this.carregando = false;
  }

  private _aplicarMercado(mercado: any) {
    this.analise = mercado?.erro ? null : (mercado?.analise ?? null);
    this.regiao = mercado?.erro ? null : (mercado?.regiao ?? null);
    this.localidade = mercado?.erro ? '' : String(mercado?.localidade ?? '');
    this.coletas = mercado?.erro ? [] : (mercado?.coletas ?? []);
    this.faixaPreco = mercado?.erro ? undefined : (mercado?.faixa_preco ?? null);
  }

  /** A falha vira resposta: o Apelo não derruba a página, e quem aplica sabe que não leu. */
  private async _lerApelo(): Promise<any> {
    const seq = ++this._seqApelo;
    const res = await buscarApelo(this.estudo.id).catch((e: any) => ({ erro: true, mensagem: e?.message }));
    return { ...res, seq };
  }

  /** O Apelo é lido com a página e também sozinho: só a leitura pedida por último é aplicada. */
  private _seqApelo = 0;

  private _aplicarApelo(res: any) {
    if (res.seq !== this._seqApelo) return;
    // Falha de leitura não zera o que já estava na tela: avisa e mantém. Sem nada na tela,
    // os blocos dizem que não leram, em vez de "Nenhuma fonte anexada".
    if (res.erro) {
      this.apeloIlegivel = this.apelo === null && this.documentosApelo.length === 0;
      urbiVerso.notificar(res.mensagem || 'Não foi possível ler o apelo', 'erro');
      return;
    }
    this.apeloIlegivel = false;
    this.apelo = res.apelo ?? null;
    this.documentosApelo = res.documentos ?? [];
  }

  /** Relê só o Apelo depois que um dos blocos gravou. */
  private async _recarregarApelo() {
    this._aplicarApelo(await this._lerApelo());
  }

  render(): TemplateResult {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando análise de mercado..."></urbi-loading>`;

    const m = this.analise;
    const precoProjeto = this._ehPreliminar ? (this._preliminar?.preco ?? null) : precoMedioM2Projeto(this.receitas);
    const custoProjeto = this._ehPreliminar
      ? (this._preliminar?.custo ?? null)
      : custoObraM2Projeto(this.calc?.linhasCusto ?? [], this.areaPrivativaTotal);
    const vsoProjeto = this._ehPreliminar ? null : vsoProjetoPct(this.receitas, this.crono);

    // Sem NENHUM lado: o estudo ainda não tem dados para comparar nada.
    // O Apelo não depende dos dados do projeto: com Apelo gravado, ou para quem pode anexar
    // a primeira fonte, a página aparece mesmo sem tipologia, custo ou retrato.
    const temApelo = this.apelo !== null || this.documentosApelo.length > 0 || this.apeloIlegivel || this.editavel;
    if (precoProjeto === null && custoProjeto === null && vsoProjeto === null && !m && !temApelo) {
      return html`
        <urbi-estado-vazio icone="fa-solid fa-chart-simple"
          mensagem="Defina as tipologias, os custos e o cronograma nas outras abas para comparar o projeto com o mercado."></urbi-estado-vazio>`;
    }

    // Ordem da proposta (Rodada 18, fase 12): aviso, frase de leitura, projeto ×
    // mercado ao lado dos sinais de risco, apelo ao lado das fontes, macro e coletas.
    const frase = fraseDeLeitura(
      precoProjeto, lerIndicador(m, 'preco_medio_m2').valor, numeroOuNulo(this.apelo?.score_geral));
    return html`
      <urbi-stack>
      ${this._renderCabecalho()}
      ${this._renderAcoes(precoProjeto, custoProjeto, vsoProjeto)}
      ${this._renderLimitacao()}
      ${frase ? html`
        <urbi-prosa>${frase.map((t) => t.negrito ? html`<b>${t.texto}</b>` : t.texto)}</urbi-prosa>` : nothing}

      <urbi-grid min=${minDaFileira('420px', 2)}>
        <urbi-card titulo="Projeto × mercado">
          ${this._comparacao('Preço de venda (R$/m²)', precoProjeto, lerIndicador(m, 'preco_medio_m2'), fmtR$)}
          ${this._medidorPreco(precoProjeto)}
          ${this._comparacao('Custo de obra (R$/m²)', custoProjeto, lerIndicador(m, 'custo_obra_m2'), fmtR$)}
          ${this._comparacao('Velocidade de vendas (%/mês)', vsoProjeto, lerIndicador(m, 'vso_pct'), fmtPct)}
          <urbi-prosa papel="dica">
            ${this._ehPreliminar
              ? 'Os números do projeto são derivados deste estudo: preço é o VGV de tabela sobre a área vendável e o custo de obra é o custo de obras sobre a mesma área. O estudo Preliminar não tem velocidade de vendas. Não há nada a digitar aqui.'
              : 'Os números do projeto são derivados deste estudo: preço é o VGV sobre a área privativa, custo de obra é o total do grupo Obra sobre a mesma área, e a velocidade é a premissa de absorção lida como VSO. Não há nada a digitar aqui.'}
          </urbi-prosa>
        </urbi-card>
        ${this._renderRiscos()}
      </urbi-grid>

      <urbi-grid min=${minDaFileira('420px', 2)} @viab:apelo-alterado=${() => this._recarregarApelo()}>
        <viab-apelo-nota .estudo=${this.estudo} .apelo=${this.apelo} .documentos=${this.documentosApelo}
          .editavel=${this.editavel} .ilegivel=${this.apeloIlegivel}></viab-apelo-nota>
        <viab-apelo-fontes .estudo=${this.estudo} .documentos=${this.documentosApelo}
          .editavel=${this.editavel} .ilegivel=${this.apeloIlegivel}></viab-apelo-fontes>
      </urbi-grid>

      ${this._renderMacro()}
      ${this._renderColetas()}
      </urbi-stack>
    `;
  }

  /**
   * #200 — região monitorada + botão de análise. A análise roda SOB DEMANDA,
   * nunca por carga de tela: ela custa IA e o usuário decide quando gastar.
   */
  private _renderAcoes(preco: number | null, custo: number | null, vso: number | null): TemplateResult {
    if (!this.editavel) return html`${nothing}`;
    return html`
      <urbi-linha alinhar="centro" quebrar>
        <urbi-prosa papel="secundario" inline>Região monitorada</urbi-prosa>
        <urbi-select
          .valor=${this.regiao ? String(this.regiao.id) : ''}
          .opcoes=${[{ valor: '', rotulo: 'Não vinculada' },
            ...this.regioes.map((r: any) => ({ valor: String(r.id), rotulo: `${r.nome}${r.uf ? `/${r.uf}` : ''}` }))]}
          @urbi:select-change=${(e: CustomEvent) => this._trocarRegiao(e.detail.valor)}
        ></urbi-select>
        <urbi-botao variante="primario" icone="fa-solid fa-wand-magic-sparkles"
          ?carregando=${this.analisando}
          @click=${() => this._analisar(preco, custo, vso)}>
          ${this.analise ? 'Refazer análise' : 'Analisar mercado'}
        </urbi-botao>
      </urbi-linha>
      ${this.regioes.length === 0 ? html`
        <urbi-prosa papel="dica">
          Nenhuma região monitorada cadastrada. Um administrador pode cadastrá-las na aba
          Regiões monitoradas do Painel (ou em Admin → Apps → viabilidade → Regiões monitoradas);
          a coleta diária passa a varrer notícias e anúncios dessas regiões automaticamente.
        </urbi-prosa>` : nothing}
    `;
  }

  private async _trocarRegiao(valor: string) {
    const id = valor ? Number(valor) : null;
    try {
      const r = await definirRegiaoMercado(this.estudo.id, id);
      if (r?.erro) { urbiVerso.notificar(r.mensagem || 'Erro ao vincular a região', 'erro'); return; }
      this.regiao = this.regioes.find((x: any) => Number(x.id) === id) ?? null;
      // Recarrega para trazer as coletas da região nova.
      this.carregado = false;
      this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao vincular a região', 'erro');
    }
  }

  private async _analisar(preco: number | null, custo: number | null, vso: number | null) {
    if (this.analisando) return;
    this.analisando = true;
    try {
      const r = await rodarAnaliseMercado(this.estudo.id, {
        preco_medio_m2: preco, custo_obra_m2: custo, vso_pct: vso,
        area_privativa_total: this.areaPrivativaTotal, unidades: this.unidades,
      });
      if (r?.erro) {
        // 422 IA_INDISPONIVEL é o caso previsto no aceite: mensagem clara, sem quebrar.
        urbiVerso.notificar(r.mensagem || 'Não foi possível rodar a análise', 'erro');
        return;
      }
      this.analise = r?.analise ?? null;
      this.coletas = r?.coletas ?? this.coletas;
      urbiVerso.notificar('Análise de mercado atualizada.', 'sucesso');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Não foi possível rodar a análise', 'erro');
    } finally {
      this.analisando = false;
    }
  }

  /** Sinais de risco devolvidos pela IA (#200/#201), como avisos. */
  private _renderRiscos(): TemplateResult {
    const riscos = Array.isArray(this.analise?.riscos) ? this.analise.riscos : [];
    return html`
      <urbi-card titulo="Sinais de risco">
        ${riscos.length === 0 ? html`
          <urbi-prosa papel="dica">${this.analise
            ? 'A análise não apontou sinais de risco.'
            : 'Os sinais de risco aparecem quando a análise de mercado for gerada.'}</urbi-prosa>` : nothing}
        ${riscos.map((r: any) => html`
          <urbi-banner variante=${r.severidade === 'alta' ? 'erro' : r.severidade === 'media' ? 'alerta' : 'info'}>
            <b>${ROTULO_EIXO[r.eixo] ?? r.eixo}</b> · ${r.titulo}. ${r.descricao}
            ${r.origem ? html` (Fonte: ${r.origem})` : nothing}
          </urbi-banner>`)}
      </urbi-card>
    `;
  }

  /**
   * "Coletar agora" (#1120): roda a coleta da rotina só para a região do estudo e relê a
   * página, porque a lista, a data e a faixa de preço dependem do que entrou. Relê também
   * quando a coleta é recusada ou falha: a que estava em curso pode ter terminado.
   */
  private async _coletar() {
    if (this.coletando) return;
    this.coletando = true;
    try {
      const r = await coletarMercadoAgora(this.estudo.id);
      if (r?.erro) {
        urbiVerso.notificar(r.mensagem || 'Não foi possível coletar', 'erro');
      } else {
        const { texto, ok } = resultadoDaColeta(r?.status, r?.itens, r?.msg);
        urbiVerso.notificar(texto, ok ? 'sucesso' : 'erro');
      }
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Não foi possível coletar', 'erro');
    }
    try {
      const mercado = await buscarAnaliseMercado(this.estudo.id);
      // Falha ao reler não apaga o que já estava na tela.
      if (mercado?.erro) urbiVerso.notificar(mercado.mensagem || 'Não foi possível reler as coletas', 'erro');
      else this._aplicarMercado(mercado);
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Não foi possível reler as coletas', 'erro');
    } finally {
      this.coletando = false;
    }
  }

  /** Data e resultado da última coleta da região e, para quem edita, "Coletar agora". */
  private _renderUltimaColeta(): TemplateResult {
    if (!this.regiao) return html`${nothing}`;
    const u = ultimaColeta(this.regiao);
    return html`
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-prosa papel="dica" inline>${u
          ? `Última coleta: ${u.quando} · ${u.resultado}`
          : 'Esta região ainda não foi coletada.'}</urbi-prosa>
        ${this.editavel && regiaoAtiva(this.regiao) ? html`
          <urbi-botao variante="secundario" pequeno icone="fa-solid fa-rotate"
            ?carregando=${this.coletando} @click=${() => this._coletar()}>Coletar agora</urbi-botao>` : nothing}
      </urbi-linha>
      ${regiaoAtiva(this.regiao) ? nothing : html`
        <urbi-prosa papel="dica">A coleta desta região está desligada pelo administrador.</urbi-prosa>`}
    `;
  }

  /** Material coletado para a região do estudo, pela rotina diária ou por "Coletar agora". */
  private _renderColetas(): TemplateResult {
    const linhas = linhasDeColetas(this.coletas);
    const colunas: any[] = [
      { id: 'item', label: 'Item', valor: (l: LinhaColeta) => l.item,
        render: (l: LinhaColeta) => l.url
          ? html`<urbi-botao variante="texto" compacto @click=${() => window.open(l.url, '_blank', 'noopener,noreferrer')}>${l.item}</urbi-botao>`
          : html`<urbi-prosa>${l.item}</urbi-prosa>` },
      { id: 'tipo', label: 'Tipo', valor: (l: LinhaColeta) => l.tipo,
        render: (l: LinhaColeta) => html`<urbi-badge cor=${l.tipo === 'Anúncio' ? 'sucesso' : 'info'}>${l.tipo}</urbi-badge>` },
      { id: 'preco', label: 'Preço/m²', alinhamento: 'direita',
        valor: (l: LinhaColeta) => l.precoM2 === null ? '—' : fmtR$(l.precoM2) },
      { id: 'coleta', label: 'Coleta', valor: (l: LinhaColeta) => l.coleta || '—' },
    ];
    return html`
      <urbi-card titulo="Coletado sobre a região">
        ${this._renderUltimaColeta()}
        <urbi-tabela .colunas=${colunas} .linhas=${linhas} responsivo="multiline"
          mensagem-vazio=${this.regiao
            ? 'Nada coletado ainda para esta região.'
            : 'Vincule o estudo a uma região monitorada para ver o que foi coletado.'}></urbi-tabela>
      </urbi-card>
    `;
  }

  /**
   * #201 — cabeçalho da análise: a localidade a que os números se referem e o
   * aviso de isenção, que é obrigatório e não decorativo.
   */
  private _renderCabecalho(): TemplateResult {
    const m = this.analise;
    const local = String(m?.localidade || '').trim()
      || (this.regiao ? `${this.regiao.nome}${this.regiao.uf ? `/${this.regiao.uf}` : ''}` : '')
      || this.localidade || String(this.estudo?.uf || '').trim();
    const quando = String(m?.gerado_em || '').slice(0, 10);
    return html`
      <urbi-linha alinhar="centro" quebrar>
        <urbi-icone classe="fa-solid fa-location-dot"></urbi-icone>
        <urbi-prosa papel="secao" inline>${local || 'Localidade não definida'}</urbi-prosa>
        ${m?.data_referencia ? html`<urbi-prosa papel="dica" inline>referência ${m.data_referencia}</urbi-prosa>` : nothing}
        ${quando ? html`<urbi-prosa papel="dica" inline>· análise de ${quando}</urbi-prosa>` : nothing}
      </urbi-linha>
      <urbi-banner variante="info" icone="fa-solid fa-circle-info">
        Dados de mercado externos, apenas para referência — não é recomendação de investimento.
      </urbi-banner>
    `;
  }

  /**
   * #201 — limitação como cidadã de primeira classe: quando falta dado, a tela
   * DIZ o que falta e por quê, em vez de simplesmente não mostrar a seção.
   */
  private _renderLimitacao(): TemplateResult {
    const m = this.analise;
    if (!m) {
      return html`
        <urbi-banner variante="alerta" icone="fa-solid fa-triangle-exclamation">
          Ainda não há dados de mercado para este estudo. Os números do projeto abaixo já estão
          calculados; a comparação aparece quando a análise de mercado for gerada.
        </urbi-banner>`;
    }
    const abr = String(m.abrangencia || 'municipio');
    const limitacoes = String(m?.resultado?.limitacoes || '').trim();
    if (abr === 'municipio' && !limitacoes) return html`${nothing}`;
    return html`
      <urbi-banner variante="alerta" icone="fa-solid fa-circle-exclamation">
        ${abr !== 'municipio' ? html`
          Sem dado no nível da cidade — análise limitada a ${ROTULO_ABRANGENCIA[abr] ?? abr}.
        ` : nothing}
        ${limitacoes ? html`<br />${limitacoes}` : nothing}
      </urbi-banner>
    `;
  }

  /**
   * #201 — comparação com PROCEDÊNCIA. Todo número de mercado exibido carrega
   * origem e confiança visíveis; sem origem, `lerIndicador` já devolve
   * `valor: null` e a linha mostra "—" em vez do número. O insight da IA sobre
   * o indicador aparece junto do que ele explica.
   */
  private _comparacao(
    rotulo: string,
    projeto: number | null,
    mercado: ProcedenciaIndicador,
    fmt: (v: number) => string,
  ): TemplateResult {
    const cmp: Comparacao | null = compararProjetoMercado(projeto, mercado.valor);
    return html`
      <urbi-prosa papel="secao">${rotulo}</urbi-prosa>
      ${this._termo('Projeto', projeto === null ? '—' : fmt(projeto))}
      ${this._termo('Mercado', mercado.valor === null ? '—' : fmt(mercado.valor))}
      ${mercado.valor === null
        ? html`<urbi-prosa papel="dica">Sem dado de mercado para este indicador.</urbi-prosa>`
        : html`
          <urbi-linha alinhar="centro" quebrar>
            <urbi-badge cor=${mercado.confianca === 'alta' ? 'sucesso' : mercado.confianca === 'media' ? 'info' : 'alerta'}>
              ${ROTULO_CONFIANCA[mercado.confianca] ?? mercado.confianca}
            </urbi-badge>
            <urbi-prosa papel="dica" inline>${mercado.origem}</urbi-prosa>
          </urbi-linha>`}
      ${cmp ? html`
        <urbi-prosa papel="secundario">
          ${cmp.posicao === 'alinhado'
            ? 'Alinhado com o mercado'
            : `${fmtPct(Math.abs(cmp.deltaPct))} ${cmp.posicao} do mercado (${fmt(Math.abs(cmp.delta))})`}
        </urbi-prosa>` : nothing}
      ${mercado.observacao ? html`<urbi-prosa papel="dica">${mercado.observacao}</urbi-prosa>` : nothing}
    `;
  }

  /** O preço do projeto dentro da faixa de preços coletada na região (12 meses). */
  private _medidorPreco(precoProjeto: number | null): TemplateResult {
    const m = medidorDePreco(precoProjeto, this.faixaPreco);
    return html`
      ${m.valor === null ? nothing : html`
        <urbi-grid min="260px">
          <urbi-grafico-medidor rotulo=${m.faixa ? 'Preço do projeto na faixa da região (R$/m²)' : 'Preço do projeto (R$/m²)'}
            .min=${m.min} .max=${m.max} .valor=${m.valor} .faixas=${m.faixas} formato="numero"></urbi-grafico-medidor>
        </urbi-grid>`}
      ${m.faixa === null
        ? html`<urbi-prosa papel="dica">${this.faixaPreco
          ? 'Faixa de preço da região: amostra insuficiente.'
          : this.faixaPreco === null
            ? 'Vincule o estudo a uma região monitorada para ver a faixa de preço.'
            : 'Não foi possível ler a faixa de preço da região.'}</urbi-prosa>`
        : html`
          ${m.fora ? html`<urbi-badge cor="info">Preço ${m.fora} da faixa coletada</urbi-badge>` : nothing}
          ${this._termo('Menor preço coletado', fmtR$(m.faixa.menor))}
          ${this._termo('Maior preço coletado', fmtR$(m.faixa.maior))}
          <urbi-prosa papel="dica">Faixa de ${m.faixa.itens} itens com preço coletados na região nos últimos 12 meses.</urbi-prosa>`}
    `;
  }

  private _termo(rotulo: string, valor: string): TemplateResult {
    return html`
      <urbi-linha justificar="entre">
        <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
        <urbi-prosa inline>${valor}</urbi-prosa>
      </urbi-linha>`;
  }

  /** Indicadores macro: sempre os cinco, com "—" onde falta valor com fonte — nunca zero. */
  private _renderMacro(): TemplateResult {
    const m = this.analise;
    const macros = [
      { rotulo: 'IPCA (12m)', campo: 'ipca_pct' },
      { rotulo: 'Selic', campo: 'selic_pct' },
      { rotulo: 'INCC (12m)', campo: 'incc_pct' },
      { rotulo: 'Focus · IPCA', campo: 'focus_ipca_pct' },
      { rotulo: 'Focus · Selic', campo: 'focus_selic_pct' },
    ].map((x) => ({ ...x, ind: lerIndicador(m, x.campo) }));
    const comDado = macros.filter((x) => x.ind.valor !== null);
    return html`
      <urbi-card titulo="Indicadores macro">
        <urbi-grid min=${minDaFileira('140px', macros.length)}>
          ${macros.map((x) => html`
            <urbi-kpi rotulo=${x.rotulo} formato="texto"
              .valor=${x.ind.valor === null ? '—' : fmtPct(x.ind.valor)}></urbi-kpi>`)}
        </urbi-grid>
        ${comDado.length === 0
          ? html`<urbi-prosa papel="dica">${m
              ? 'A análise não trouxe indicadores macro com fonte identificada.'
              : 'Os indicadores aparecem quando a análise de mercado for gerada.'}</urbi-prosa>`
          : comDado.map((x) => html`
              <urbi-prosa papel="dica">
                ${x.rotulo}: ${x.ind.origem} (${ROTULO_CONFIANCA[x.ind.confianca] ?? x.ind.confianca})${x.ind.observacao ? ` — ${x.ind.observacao}` : ''}
              </urbi-prosa>`)}
      </urbi-card>
    `;
  }
}

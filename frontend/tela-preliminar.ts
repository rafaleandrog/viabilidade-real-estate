import { RascunhoEstudo } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import { catalogoAposEvento, produtosComRascunho } from './produtos-rascunho.js';
import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import './tela-premissas.js';
import './tela-proforma.js';
import './tela-graficos.js';
import './tela-analise-mercado.js';
import { podeEditarEstudo, funcaoDaPermissao, premissasSoLeitura } from './estudo-status.js';
import { buscarConfig, buscarAnaliseMercado, listarProdutosPreliminar } from './viabilidade-api.js';
import { avisoLeitura, EVENTO_TENTAR_DE_NOVO, falhaDasLeituras, semLancar } from './leitura.js';
import { calcularProforma, type Proforma, type ProformaInput } from './proforma.js';
import { respostaAindaVale } from './viab-imagem-principal.js';
import { abasDasEtapasPreliminar, situacoesDasEtapasPreliminar } from './etapas-barra.js';
import type { EtapaPreliminarId, SituacaoEtapaPreliminar } from './etapas-estado.js';
import { kpisFaixaPreliminar, renderFaixa, MOTIVO_CONFIG, MOTIVO_PRODUTOS } from './faixa-indicadores.js';

// ─────────────────────────────────────────────────────────────────────────
// Tela do estudo PRELIMINAR — reestruturação de navegação (2026-08-03), a
// pedido do autor: mesmo chassi de 2 níveis já usado no Avançado
// (tela-avancado.ts) — nível 1 (páginas) em `urbi-nav` lateral, nível 2
// (sub-abas) em `urbi-abas` no topo da página, só nas páginas com mais de
// uma seção. Extraído de tela-estudo.ts, que antes montava um único
// `urbi-abas` de nível único inline.
//
// Diferença deliberada do padrão do Avançado: lá, cada sub-aba de uma página
// com abas (ex. Custos: Terreno/Obra/Diretos/Indireto/Financeiro) instancia
// um componente PRÓPRIO por sub-aba, todos montados ao mesmo tempo (custo
// aceito, documentado em PROGRESSO.md) — funciona porque cada instância lê
// uma fatia DISJUNTA do dado (`.grupo` filtra linhas de custo diferentes).
// Aqui não: "Terreno & Áreas"/"Produtos & Custos"/"Permutas" são recortes
// visuais do MESMO formulário (`viab-tela-premissas`, um só `form`) — instanciar 3 cópias faria 3 fetches redundantes e 3 cópias de
// `form` fora de sincronia entre si. Por isso aqui existe só UMA instância
// por página; o `slot` dela é reatribuído dinamicamente conforme a sub-aba
// ativa (o componente ganha uma prop `secao`/`secao` — ver tela-premissas.ts/
// tela-proforma.ts — que gate qual parte do seu próprio render() mostrar).
// ─────────────────────────────────────────────────────────────────────────

type AbaTopo = 'premissas' | 'proforma' | 'graficos' | 'apelo';

// Páginas (nível 1). Id 'proforma' preservado como slug de rota — só o
// rótulo virou "Resultado", mesmo padrão do #250 (Custos/'obra') no Avançado.
const PAGINAS: { id: AbaTopo; label: string }[] = [
  { id: 'premissas', label: 'Premissas' },
  { id: 'proforma',  label: 'Resultado' },
  { id: 'graficos',  label: 'Gráficos' },
  { id: 'apelo',     label: 'Análise de Mercado' },
];
const IDS_TOPO = PAGINAS.map((a) => a.id) as AbaTopo[];

// Sub-abas (nível 2) — só Premissas e Resultado têm mais de uma seção.
type SubAba = { id: string; label: string; icone: string };
const SUBABAS: Partial<Record<AbaTopo, SubAba[]>> = {
  // #309: "Produtos & Custos" virou duas abas — Custos (à direita de Terreno &
  // Áreas) e Produtos por último, depois de Permutas (#483, decisão D14: a
  // cláusula "Produtos é a última da lista" é literal — última de todas).
  premissas: [
    { id: 'terreno',  label: 'Terreno & Áreas', icone: 'fa-solid fa-mountain-sun' },
    { id: 'custos',   label: 'Custos',          icone: 'fa-solid fa-sack-dollar' },
    { id: 'permutas', label: 'Permutas',        icone: 'fa-solid fa-right-left' },
    { id: 'produtos', label: 'Produtos',        icone: 'fa-solid fa-boxes-stacked' },
  ],
  proforma: [
    { id: 'proforma', label: 'Proforma', icone: 'fa-solid fa-table-cells' },
    { id: 'cenarios', label: 'Cenários', icone: 'fa-solid fa-chart-line' },
  ],
};

@customElement('viab-tela-preliminar')
export class ViabTelaPreliminar extends LitElement {
  @property({ type: Object }) estudo: any = null;
  // Retrato do servidor (ver `estudoSalvo` em tela-premissas.ts): a
  // faixa de indicadores calcula sobre ele, e não sobre o rascunho.
  @property({ attribute: false }) estudoSalvo: Record<string, any> | null = null;
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  /** O catálogo guardado aqui é o SALVO: cada produto gravado entra nele. */
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho, (e) => {
    if (this._produtos) this._produtos = catalogoAposEvento(this._produtos, e);
  });
  @property({ type: Boolean }) podeEditar = false;
  @property({ type: Boolean }) podeAprovar = false;
  @property({ type: String }) status = '';

  // Página ativa — vem da URL via tela-estudo. Setter normaliza para uma das
  // 4 (URLs desconhecidas caem em 'premissas').
  @property({ type: String })
  set aba(v: string) {
    const val = IDS_TOPO.includes(v as AbaTopo) ? (v as AbaTopo) : 'premissas';
    const antigo = this._aba;
    this._aba = val;
    this.requestUpdate('aba', antigo);
  }
  get aba(): AbaTopo { return this._aba; }
  private _aba: AbaTopo = 'premissas';

  // Sub-aba (2º nível) vinda da URL — mesmo padrão do #251 no Avançado.
  @property({ type: String }) subAba = '';

  @state() private subAtiva: Record<string, string> = { premissas: 'terreno', proforma: 'proforma' };

  updated(changed: Map<string, unknown>) {
    if ((changed.has('aba') || changed.has('subAba')) && this.subAba) {
      const subs = SUBABAS[this._aba];
      if (subs?.some((s) => s.id === this.subAba) && this.subAtiva[this._aba] !== this.subAba) {
        this.subAtiva = { ...this.subAtiva, [this._aba]: this.subAba };
      }
    }
  }

  // Rodada 18, fase 15: sem CSS de tela. A lista lateral (`.nav-col`) e a troca
  // por largura (`.layout`, `.paginas-celular`) saíram: a barra de etapas é a
  // mesma do Avançado, em toda largura (D13).
  static styles = [estiloPrimitivo, estiloConteudo];

  /** O catálogo de Produtos (`undefined` até a primeira leitura). */
  @state() private _produtos: any[] | undefined;
  @state() private _aliquotaRet = 4;
  /** A análise de mercado (`undefined` = não leu; `null` = nunca rodou). */
  @state() private _mercado: { analise: any; regiao: any } | null | undefined;
  /** A última resposta de cada leitura, quando ela falhou; `null` = deu certo (ou ainda não veio). */
  @state() private _falhaProdutos: any = null;
  @state() private _falhaAliquota: any = null;
  @state() private _falhaMercado: any = null;
  private _idCarregado: number | null = null;

  connectedCallback() {
    super.connectedCallback();
    if (this.estudo && this.estudo.id !== this._idCarregado) void this._carregarLeituras();
  }

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('estudo') && this.estudo?.id != null && this.estudo.id !== this._idCarregado && this.isConnected) {
      void this._carregarLeituras();
    }
    // Saiu de uma página que grava fora do canal da casca: relê o que a barra lê.
    const anterior = changed.get('aba') as string | undefined;
    if (changed.has('aba') && anterior && anterior !== this._aba && this.isConnected) {
      if (anterior === 'apelo') void this._lerMercado();
      if (anterior === 'premissas' || this._falhaProdutos) void this._lerProdutos();
      if (this._falhaAliquota) void this._lerAliquota();
    }
  }

  /** As leituras de que a barra e a faixa precisam além do estudo. */
  private async _carregarLeituras() {
    const id = this.estudo.id;
    this._idCarregado = id;
    this._produtos = undefined;
    this._mercado = undefined;
    this._falhaProdutos = null;
    this._falhaAliquota = null;
    this._falhaMercado = null;
    await Promise.all([this._lerProdutos(), this._lerMercado(), this._lerAliquota()]);
  }

  private async _lerProdutos() {
    const id = this.estudo?.id;
    if (id == null) return;
    const rascunho = this.rascunho;
    const desde = rascunho.versao;
    const r = await semLancar(listarProdutosPreliminar(id));
    if (!respostaAindaVale(id, this.estudo?.id)) return;
    // Leitura que falhou não vira "catálogo vazio": o sinal de Premissas fica
    // "a fazer", a faixa diz o motivo e o aviso embaixo dela oferece reler.
    this._falhaProdutos = !r || r.erro ? (r ?? { erro: true }) : null;
    if (!this._falhaProdutos) this._produtos = rascunho.gravadosDesde(desde).reduce(catalogoAposEvento, r.dados || []);
  }

  private async _lerMercado() {
    const id = this.estudo?.id;
    if (id == null) return;
    const r = await semLancar(buscarAnaliseMercado(id));
    if (!respostaAindaVale(id, this.estudo?.id)) return;
    this._falhaMercado = !r || r.erro ? (r ?? { erro: true }) : null;
    if (!this._falhaMercado) this._mercado = { analise: r.analise ?? null, regiao: r.regiao ?? null };
  }

  private async _lerAliquota() {
    const id = this.estudo?.id;
    const cfg = await semLancar(buscarConfig());
    if (!respostaAindaVale(id, this.estudo?.id)) return;
    this._falhaAliquota = cfg?.erro ? cfg : cfg?.parametros?.aliquota_ret_pct == null ? { erro: true } : null;
    this._aliquotaRet = Number(cfg?.parametros?.aliquota_ret_pct) || 4;
  }

  /** Relê só o que falhou aqui: pelo aviso da casca, ou por um "Tentar de novo" da página aberta. */
  private _relerFalhas = (): void => {
    if (this._falhaProdutos) void this._lerProdutos();
    if (this._falhaAliquota) void this._lerAliquota();
    if (this._falhaMercado) void this._lerMercado();
  };

  /** O que faltou ler para a faixa e para os sinais das etapas. */
  private _renderFalha(): TemplateResult | typeof nothing {
    const falha = falhaDasLeituras('os dados do resumo do topo', [
      ['os produtos do estudo', this._falhaProdutos], ['a alíquota do RET', this._falhaAliquota],
      ['a análise de mercado', this._falhaMercado],
    ]);
    if (!falha) return nothing;
    return html`<urbi-hospedeiro class="falha-da-casca">${avisoLeitura(falha, this._relerFalhas,
      this._falhaProdutos || this._falhaAliquota
        ? 'Os indicadores do topo não estão disponíveis.' : 'O sinal da etapa Análise de Mercado pode estar desatualizado.')}</urbi-hospedeiro>`;
  }

  /** O cálculo estático de uma linha do estudo, refeito só quando ela, o catálogo ou a alíquota mudam. */
  private _memoProforma = new Map<'edicao' | 'salvo', { chave: unknown[]; valor: Proforma }>();
  private _calcular(qual: 'edicao' | 'salvo', estudo: any): Proforma | null {
    if (!estudo || this._produtos === undefined) return null;
    const versao = qual === 'edicao' ? this.rascunho.versao : 0;
    const chave = [estudo, this._produtos, this._aliquotaRet, versao];
    const m = this._memoProforma.get(qual);
    if (m && m.chave.every((v, i) => v === chave[i])) return m.valor;
    const valor = calcularProforma({
      ...estudo, aliquota_ret_pct: this._aliquotaRet,
      produtos: qual === 'edicao' ? produtosComRascunho(this._produtos, this.rascunho, estudo) : this._produtos,
    } as ProformaInput);
    this._memoProforma.set(qual, { chave, valor });
    return valor;
  }

  /** Com o rascunho das Premissas: o que a barra lê, e o MESMO cálculo de Gráficos. */
  private get _proforma(): Proforma | null { return this._calcular('edicao', this.estudo); }

  /** Só com o que o servidor confirmou: o que a faixa mostra. */
  private get _proformaSalva(): Proforma | null {
    return this.estudoSalvo?.id === this.estudo?.id ? this._calcular('salvo', this.estudoSalvo) : null;
  }

  private _renderFaixa(): TemplateResult {
    const motivos = [this._falhaProdutos ? MOTIVO_PRODUTOS : '', this._falhaAliquota ? MOTIVO_CONFIG : ''].filter(Boolean);
    return renderFaixa(kpisFaixaPreliminar(this._proformaSalva, motivos.join(' ') || undefined));
  }

  private _situacoesMemo: { chave: unknown[]; valor: Record<EtapaPreliminarId, SituacaoEtapaPreliminar> | null } | null = null;
  private get _situacoes(): Record<EtapaPreliminarId, SituacaoEtapaPreliminar> | null {
    const chave = [this.estudo, this._proforma, this._produtos, this._mercado];
    const m = this._situacoesMemo;
    if (m && m.chave.every((v, i) => v === chave[i])) return m.valor;
    const valor = situacoesDasEtapasPreliminar(this.estudo ? {
      estudo: this.estudo, proforma: this._proforma, analiseMercado: this._mercado,
      produtos: this._produtos && produtosComRascunho(this._produtos, this.rascunho, this.estudo),
    } : null);
    this._situacoesMemo = { chave, valor };
    return valor;
  }

  /**
   * Escrita pela régua do servidor (`acessoEscritaEstudo`): editor em status
   * aberto; só aprovador em Aprovado/Reprovado/Arquivado. É o que as abas de IA
   * (Apelo, Análise de Mercado) usam — sem isto elas ofereciam anexar e analisar
   * num estudo travado, e o clique terminava em 403 (com o upload já feito).
   * É `podeEditarEstudo`, a MESMA função que o `PATCH /estudos/:id` chama, sobre
   * a função efetiva que `_permissao` descreve (`funcaoDaPermissao`).
   */
  private get _podeEscrever(): boolean {
    return podeEditarEstudo(this.status, funcaoDaPermissao({ podeEditar: this.podeEditar, podeAprovar: this.podeAprovar }));
  }

  // Aprovado e Reprovado: leitura para todos (decisão de tela). Arquivado: só o
  // aprovador — o servidor recusa o editor, e a tela deixava digitar e anexar.
  private get _editavelPremissas(): boolean {
    return this._podeEscrever && !premissasSoLeitura(this.status);
  }

  /** Vai para outra página: a URL leva o id dela (`apelo` segue sendo o slug de Análise de Mercado). */
  private _irPara(id: string) {
    this.dispatchEvent(new CustomEvent('viab:aba-topo', { detail: { id }, bubbles: true, composed: true }));
  }

  /**
   * O slot da página ativa. Página sem sub-abas entra num `urbi-hospedeiro`, que lhe
   * dá o respiro; nas outras ele fica em volta de cada sub-aba, e aqui dobraria.
   */
  private _renderSlot(): TemplateResult {
    return SUBABAS[this._aba]
      ? html`<urbi-stack slot=${this.aba} @viab:produtos-alterados=${this._aoAlterarProdutos}>${this._renderPagina()}</urbi-stack>`
      : html`<urbi-hospedeiro slot=${this.aba} @viab:produtos-alterados=${this._aoAlterarProdutos}>${this._renderPagina()}</urbi-hospedeiro>`;
  }

  render(): TemplateResult {
    // Rodada 18, fase 15: a barra de etapas do Avançado, no Preliminar. A página
    // ativa vai no slot dela; as outras não são montadas, como antes. A faixa vem
    // antes da barra, fora do que rola (ver `tela-avancado.ts`).
    return html`
      ${this._renderFaixa()}
      ${this._renderFalha()}
      <urbi-abas class="etapas" @viab:tentar-de-novo=${this._relerFalhas}
        .abas=${abasDasEtapasPreliminar(PAGINAS, this._situacoes)}
        .ativa=${this.aba}
        @urbi:aba-selecionar=${(e: CustomEvent) => {
          // As sub-abas (urbi-abas aninhado) também borbulham até aqui; só a barra troca de página.
          if (e.target !== e.currentTarget) return;
          this._irPara(e.detail?.id || 'premissas');
        }}
      >
        ${this._renderSlot()}
      </urbi-abas>
    `;
  }

  /** Premissas avisa que o catálogo gravado mudou: a faixa e a barra passam a usar o novo. */
  private _aoAlterarProdutos = (e: CustomEvent<{ produtos: any[] }>): void => {
    if (!Array.isArray(e.detail?.produtos)) return;
    this._produtos = e.detail.produtos;
    this._falhaProdutos = null;
  };

  private _renderPagina(): TemplateResult {
    switch (this.aba) {
      case 'premissas':
      case 'proforma':
        return this._renderComAbas(this.aba);
      case 'graficos':
        return html`<viab-tela-graficos .estudo=${this.estudo} .rascunho=${this.rascunho}></viab-tela-graficos>`;
      case 'apelo':
        // Rodada 18, fase 15 (D10): a aba segue chamada "Análise de Mercado" e o
        // slug segue `apelo` (link antigo abre a aba), mas a página é a mesma do
        // Avançado, com o Apelo dentro. No Preliminar o lado "projeto" vem do
        // cálculo estático; nenhuma rota do Avançado é chamada.
        return html`<viab-tela-analise-mercado .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._podeEscrever}></viab-tela-analise-mercado>`;
      default:
        return html`${nothing}`;
    }
  }

  // Página com sub-abas — uma ÚNICA instância do componente da página, com
  // `slot` reatribuído dinamicamente à sub-aba ativa (ver comentário no
  // topo do arquivo). `urbi-abas` mostra as demais sub-abas vazias até serem
  // selecionadas (sem custo, já que não há conteúdo montado para elas).
  private _renderComAbas(topo: AbaTopo): TemplateResult {
    const subs = SUBABAS[topo] || [];
    const ativa = this.subAtiva[topo] || subs[0]?.id;
    return html`
      <urbi-abas
        .abas=${subs.map((s) => ({ id: s.id, label: s.label, icone: s.icone }))}
        .ativa=${ativa}
        @urbi:aba-selecionar=${(e: CustomEvent) => {
          const id = e.detail?.id || subs[0]?.id;
          this.subAtiva = { ...this.subAtiva, [topo]: id };
          this.dispatchEvent(new CustomEvent('viab:subaba-topo', {
            detail: { aba: topo, sub: id }, bubbles: true, composed: true,
          }));
        }}
      >
        <urbi-hospedeiro slot=${ativa}>${this._renderSubConteudo(topo, ativa)}</urbi-hospedeiro>
      </urbi-abas>
    `;
  }

  private _renderSubConteudo(topo: AbaTopo, sub: string): TemplateResult {
    if (topo === 'premissas') {
      return html`<viab-tela-premissas .estudo=${this.estudo} .estudoSalvo=${this.estudoSalvo} .rascunho=${this.rascunho} .editavel=${this._editavelPremissas} .secao=${sub}></viab-tela-premissas>`;
    }
    if (topo === 'proforma') {
      return html`<viab-tela-proforma .estudo=${this.estudo} .estudoSalvo=${this.estudoSalvo} .rascunho=${this.rascunho} .secao=${sub}></viab-tela-proforma>`;
    }
    return html`${nothing}`;
  }
}

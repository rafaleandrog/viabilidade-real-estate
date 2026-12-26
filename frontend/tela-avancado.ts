import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { urbiVerso } from './viabilidade-api.js';
import './tela-cenarios.js';
import './tela-fluxo-cronograma.js';
import './tela-empreendimento-info.js';
import './tela-empreendimento-tipologias.js';
import './data-room-painel.js';
import './tela-fluxo-receitas.js';
import './tela-fluxo-custos.js';
import './tela-fluxo-ver.js';
import './tela-financeiro.js';
import { RascunhoEstudo } from './premissas-rascunho.js';
import './tela-funding.js';
import { ABAS_FUNDING } from './funding-abas.js';
import { ABAS_RESUMO, abaResumoValida } from './resumo-abas.js';
import './tela-resumo.js';
import './tela-analise-mercado.js';
import { podeEditarEstudo, funcaoDaPermissao, premissasSoLeitura } from './estudo-status.js';
import { EstudoAvancadoContexto, type EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import {
  abasDasEtapas, carregarExtrasEtapas, situacoesDasEtapas,
  type ExtrasEtapas,
} from './etapas-barra.js';
import type { EtapaId, SituacaoEtapa } from './etapas-estado.js';
import { kpisFaixaAvancado, renderFaixa } from './faixa-indicadores.js';
import { avisoLeitura, botaoTentarDeNovo, type FalhaLeitura } from './leitura.js';
import { falhaDoEstudo } from './indicadores-ao-vivo.js';

// ─────────────────────────────────────────────────────────────────────────
// Tela do estudo AVANÇADO — reestruturação de navegação (Etapa 3 · #39/#40).
//
// Nova arquitetura de navegação (item 7):
//  · Nível 1 (PÁGINAS): a barra de etapas (urbi-abas), em toda largura,
//    sincronizada com a URL (/detalhe/:id/:aba). Emite viab:aba-topo →
//    tela-estudo navega. Rodada 18, fase 4: a lista lateral (urbi-nav) saiu
//    do desktop (D13) e cada etapa mostra o sinal do que falta nela (D1).
//  · Nível 2 (ABAS): urbi-abas no topo da página (nome + ícone por aba),
//    estado interno (não vai para a URL) — só nas páginas com mais de uma seção.
//
// O conteúdo de cada seção é o mesmo já roteado nos lotes 4–8; a Etapa 3 só
// troca o CHASSI de navegação (urbi-abas de topo → urbi-nav; urbi-badge de
// sub-nav → urbi-abas). O Preliminar não muda (árvore própria em tela-estudo).
//
// Mapa de páginas → conteúdo (#40: "Obra" renomeada para "Custos"):
//   Resumo            → Proforma · Indicadores · Pendências, dentro de um viab-tela-resumo só
//   Empreendimento    → Informações · Cronograma · Tipologias
//   Viabilidade       → Receitas · Financeiro (Premissas removida no Avançado · #88)
//   Funding           → Operações · Financiamento à produção · Estrutura de capital,
//                        as três dentro de um viab-funding só (uma carga, uma simulação)
//   Custos            → Terreno · Obra · Diretos · Indiretos · Financeiro
//   Resultados        → Fluxo de Caixa, sem sub-abas
//   Cenários          → Simulação de cenários (sliders + fluxo do cenário)
//   Análise de mercado→ Projeto × mercado (#199)
//
// #199 — a aba "Análise de mercado" apontava para o Apelo Comercial, que é
// outra coisa: o Apelo pontua o ATIVO (localização, infraestrutura, vetor de
// crescimento) e não compara o projeto com o mercado. A aba passou a ser a
// análise de mercado de verdade e o Apelo ganhou página própria — nada foi
// removido, só desambiguado. Decisão registrada em docs/analise-mercado.md.
//
// #1049: a página Apelo Comercial saiu do Avançado, por pedido do dono. O
// Preliminar a mantém (aba "Análise de Mercado"); rotas, tabelas e o evento do
// Apelo continuam. Um link antigo `…/apelo` cai no fallback da aba padrão.
// ─────────────────────────────────────────────────────────────────────────

type AbaTopo = 'resumo' | 'empreendimento' | 'viabilidade' | 'funding' | 'obra' | 'fluxo' | 'cenarios' | 'mercado';

// Páginas (nível 1) — ordem da lista lateral (urbi-nav). O id 'obra' é
// preservado como slug de rota; só o rótulo virou "Custos" (#40).
// #589: Custos vem ANTES de Viabilidade, por pedido do autor. É ordem de
// APRESENTAÇÃO e nada mais: o id da página de Custos continua 'obra' (#40), os
// slugs públicos continuam vindo de SLUG_POR_ID/ID_POR_SLUG (#250/#350, mapas
// por chave — indiferentes a posição) e a aba default continua 'resumo', fixada
// no fallback do setter e no `_aba` inicial, não pela 1ª posição deste array.
// Quem for "arrumar" esta lista: a inversão é o pedido, não um descuido.
//
// #638: essa independência é GUARDADA, e não só afirmada aqui. `resumo` é, por
// coincidência, a 1ª entrada — então `PAGINAS[0].id` produziria o mesmo
// resultado em toda entrada, e nenhum teste de comportamento acusaria a troca
// (medido: a suíte inteira e o render ficam verdes). Quem responde é
// `scripts/guard-aba-default-literal.mjs`, pelo parser do TypeScript: cada
// origem do default tem de ser um LITERAL, e as duas têm de concordar.
// #718: Funding entra logo ABAIXO de Viabilidade — pedido explícito do autor.
// É ordem de APRESENTAÇÃO, mesma nota da inversão Custos/Viabilidade acima: o
// id 'funding' é literal de propósito e não veio de nenhuma outra página.
const PAGINAS: { id: AbaTopo; label: string }[] = [
  { id: 'resumo',         label: 'Resumo' },
  { id: 'empreendimento', label: 'Empreendimento' },
  { id: 'obra',           label: 'Custos' },
  { id: 'viabilidade',    label: 'Viabilidade' },
  { id: 'funding',        label: 'Funding' },
  { id: 'fluxo',          label: 'Resultados' },
  { id: 'cenarios',       label: 'Cenários' },
  { id: 'mercado',        label: 'Análise de mercado' },
];
const IDS_TOPO = PAGINAS.map((a) => a.id) as AbaTopo[];

// #250: a página de Custos tem id interno 'obra' (preservado pela #40 para não
// migrar rota nem estado), mas o slug PÚBLICO na URL passa a ser 'custos' — o
// rótulo que o usuário vê. 'obra' continua aceito como alias de compatibilidade
// (deep links e favoritos antigos). O mapa vive aqui porque o vocabulário de
// páginas é desta tela.
// #350: mesmo padrão para a página renomeada de "Fluxo de Caixa" para
// "Resultados" — id interno 'fluxo' preservado (rota e estado dependem
// dele), slug público 'resultados', e 'fluxo' segue aceito como
// alias. As demais páginas têm slug = id.
const SLUG_POR_ID: Partial<Record<AbaTopo, string>> = { obra: 'custos', fluxo: 'resultados' };
const ID_POR_SLUG: Record<string, AbaTopo> = { custos: 'obra', resultados: 'fluxo' };
const idDaSlug = (s: string): string => ID_POR_SLUG[s] ?? s;
const slugDoId = (id: string): string => SLUG_POR_ID[id as AbaTopo] ?? id;

// Abas (nível 2) por página — só as páginas com mais de uma seção. Cada aba
// leva nome + ícone (urbi-abas suporta `icone` FontAwesome por aba).
type SubAba = { id: string; label: string; icone: string };
const SUBABAS: Partial<Record<AbaTopo, SubAba[]>> = {
  // A barra é desenhada por `viab-tela-resumo`, como a de Funding; aqui a lista
  // serve para a sub-aba entrar e sair da URL.
  resumo: ABAS_RESUMO,
  empreendimento: [
    { id: 'informacoes', label: 'Informações', icone: 'fa-solid fa-circle-info' },
    { id: 'cronograma',  label: 'Cronograma',  icone: 'fa-solid fa-calendar-days' },
    { id: 'tipologias',  label: 'Tipologias',  icone: 'fa-solid fa-table-list' },
    { id: 'data-room',   label: 'Data room',   icone: 'fa-solid fa-folder-open' },
  ],
  // Premissas removida no Avançado (#88): todo o seu conteúdo (áreas/produtos/
  // custos/impostos/deduções estáticos) só faz sentido no Preliminar. Os campos
  // seguem no schema — proforma.ts ainda os lê para os KPIs do Resumo — mas sem
  // superfície de edição aqui. Sobram Receitas e Financeiro.
  //
  // #718: Funding SAIU daqui — virou página de nível 1 própria (logo abaixo de
  // Viabilidade em PAGINAS), porque a tela dela já tem abas próprias
  // e ficava 3 níveis fundo (Viabilidade → Funding → Operações). Ver
  // `case 'funding'` em `_renderPagina()`.
  viabilidade: [
    { id: 'receitas',   label: 'Receitas',   icone: 'fa-solid fa-hand-holding-dollar' },
    { id: 'financeiro', label: 'Financeiro', icone: 'fa-solid fa-percent' },
  ],
  // Resultados não tem sub-abas: a página é o Fluxo de Caixa. Endereço antigo com
  // sub-aba (`/resultados/<qualquer coisa>`) abre a mesma página.
  // Funding em 3 abas. A barra é desenhada por `viab-funding`, que é um só para
  // as três; aqui a lista serve para a sub-aba entrar e sair da URL.
  funding: ABAS_FUNDING,
  // Custos em 5 abas (#40 renomeou a página). Cada uma exibe o grupo
  // correspondente em viab-fluxo-custos (tabela + consolidado próprio).
  obra: [
    { id: 'terreno',    label: 'Terreno',    icone: 'fa-solid fa-mountain-sun' },
    { id: 'obra',       label: 'Obras',      icone: 'fa-solid fa-helmet-safety' },
    { id: 'diretos',    label: 'Diretos',    icone: 'fa-solid fa-truck-ramp-box' },
    { id: 'indireto',   label: 'Indiretos',  icone: 'fa-solid fa-briefcase' },
    { id: 'financeiro', label: 'Financeiro', icone: 'fa-solid fa-building-columns' },
  ],
};

/** Telas com leitura própria do estudo (`_carregar`), que `recarregarPaginas` refaz. */
export const PAGINAS_QUE_RELEEM = [
  'viab-empreendimento-info',
  'viab-fluxo-ver', 'viab-tela-cenarios', 'viab-funding', 'viab-fluxo-receitas', 'viab-fluxo-custos',
  'viab-empreendimento-tipologias', 'viab-tela-analise-mercado',
] as const;

@customElement('viab-tela-avancado')
export class ViabTelaAvancado extends LitElement {
  /** A linha SALVA do estudo; o que foi digitado e não salvo vem em `rascunho`. */
  @property({ type: Object }) estudo: any = null;
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  // Guardas de edição vêm de tela-estudo (permissão + status); computados aqui
  // para cada tela conforme o mesmo critério de antes da reestruturação.
  @property({ type: Boolean }) podeEditar = false;
  @property({ type: Boolean }) podeAprovar = false;
  @property({ type: String }) status = '';

  // Página ativa — vem da URL via tela-estudo. Setter normaliza para uma das 8
  // (URLs antigas do Preliminar, ex. 'premissas', caem em 'resumo'). #250: o
  // slug 'custos' (e o alias 'obra') resolve para o id interno 'obra'.
  @property({ type: String })
  set aba(v: string) {
    const id = idDaSlug(v);
    // #638: o `'resumo'` é literal DE PROPÓSITO — não o troque por `PAGINAS[0].id`
    // "porque é o mesmo valor". Ver `scripts/guard-aba-default-literal.mjs`.
    const val = IDS_TOPO.includes(id as AbaTopo) ? (id as AbaTopo) : 'resumo';
    const antigo = this._aba;
    this._aba = val;
    this.requestUpdate('aba', antigo);
  }
  /**
   * A página pedida, com uma exceção: a Proforma, que era sub-aba de Resultados,
   * abre no Resumo. É lida aqui, e não no setter, porque `aba` e `subAba` chegam
   * em qualquer ordem.
   */
  get aba(): AbaTopo { return this._aba === 'fluxo' && this.subAba === 'proforma' ? 'resumo' : this._aba; }
  // #638: literal de propósito — ver `scripts/guard-aba-default-literal.mjs`.
  private _aba: AbaTopo = 'resumo';

  // #251: subaba (2º nível) vinda da URL. Aplica-se à página ativa; sincronizada
  // com subAtiva em updated() para que deep link e voltar/avançar funcionem.
  @property({ type: String }) subAba = '';

  /**
   * Rodada 18, fase 3: o estado compartilhado do estudo (uma carga, um
   * cálculo por edição) e os indicadores da faixa. Ele escuta
   * `viab:estudo-alterado`, que as telas filhas emitem depois de gravar, e só
   * busca alguma coisa quando alguém se inscreve. Quem se inscreve é esta tela
   * (`connectedCallback`), para a faixa de indicadores e para a barra de
   * etapas, em todas as páginas; as páginas seguem com as próprias cargas. Ver `estudo-avancado-contexto.ts`.
   */
  readonly contexto = new EstudoAvancadoContexto(this);

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('estudo')) {
      // Outro estudo abre o Resumo na Proforma (ou na aba da URL), e não na aba em que o anterior ficou.
      if ((changed.get('estudo') as any)?.id !== this.estudo?.id) {
        this.subAtiva = { ...this.subAtiva, resumo: this.aba === 'resumo' ? abaResumoValida(this.subAba) : 'proforma' };
      }
      this.contexto.definirEstudo(this.estudo);
      if (this.estudo?.id !== this._extrasDoEstudo) {
        this._extras = null;
        this._falhaExtras = null;
        if (this.isConnected) void this._recarregarExtras();
      }
    }
    // Saiu de uma página que grava fora do canal: relê as leituras extras.
    const anterior = changed.get('aba') as string | undefined;
    if (changed.has('aba') && anterior && anterior !== this.aba
        && ViabTelaAvancado._PAGINAS_DE_EXTRAS.includes(anterior) && this.isConnected) {
      void this._recarregarExtras();
    }
  }

  // Aba ativa por página (default: 1ª aba de cada uma).
  @state() private subAtiva: Record<string, string> = {
    resumo: 'proforma',
    empreendimento: 'informacoes',
    viabilidade: 'receitas',
    funding: 'operacoes',
    obra: 'terreno',
  };

  // #251: quando a URL traz uma subaba válida para a página ativa, ela vira a
  // aba corrente daquela página. Feito em updated (não no setter) porque `aba` e
  // `subAba` chegam como propriedades sem ordem garantida — aqui os dois já
  // estão resolvidos. O guard de igualdade evita laço de atualização.
  updated(changed: Map<string, unknown>) {
    if ((changed.has('aba') || changed.has('subAba')) && this.subAba) {
      const subs = SUBABAS[this.aba];
      if (subs?.some((s) => s.id === this.subAba) && this.subAtiva[this.aba] !== this.subAba) {
        this.subAtiva = { ...this.subAtiva, [this.aba]: this.subAba };
      }
    }
    // Voltar do navegador até o endereço sem a sub-aba: a página é a mesma e só a
    // sub-aba some da URL (ou fica uma inválida), então a página abre na primeira.
    // Entrar numa página por outra mantém a última aba dela.
    if (changed.get('subAba') && !changed.has('aba')) {
      const subs = SUBABAS[this.aba];
      const primeira = subs?.[0].id;
      if (primeira && !subs!.some((s) => s.id === this.subAba) && this.subAtiva[this.aba] !== primeira) {
        this.subAtiva = { ...this.subAtiva, [this.aba]: primeira };
      }
    }
  }

  // Rodada 18, fase 4: sem CSS de tela. A lista lateral e a troca por largura
  // (`.layout`, `.nav-col`, `.paginas-celular`) saíram: a barra de etapas é a
  // mesma em toda largura, e o `urbi-abas` já muda de forma no celular.
  static styles = [estiloPrimitivo, estiloConteudo];

  /** O estado do contexto que a faixa e a barra leem; `null` antes da primeira carga. */
  @state() private _estadoContexto: EstadoEstudoAvancado | null = null;
  /** As leituras de fora do contexto (data room, mercado, cenários). */
  @state() private _extras: ExtrasEtapas | null = null;
  @state() private _falhaExtras: FalhaLeitura | null = null;
  private _cancelarInscricao: (() => void) | null = null;
  private _extrasDoEstudo: number | null = null;
  private _seqExtras = 0;

  connectedCallback() {
    super.connectedCallback();
    // Inscrever-se dispara a carga do contexto (ela é preguiçosa). A partir
    // daqui, toda gravação que as páginas avisam (`viab:estudo-alterado`)
    // refaz o estado, e a faixa e a barra se atualizam sozinhas.
    this._cancelarInscricao = this.contexto.inscrever((e) => { this._estadoContexto = e; });
    if (this._extrasDoEstudo != null) this._recarregarExtras();
  }

  disconnectedCallback() {
    this._cancelarInscricao?.();
    this._cancelarInscricao = null;
    super.disconnectedCallback();
  }

  /**
   * Relê o data room, a análise de mercado e os cenários. Essas gravações não
   * passam pelo canal de alteração do estudo (não entram no cálculo), então a
   * releitura é na troca do estudo e ao SAIR da página onde elas acontecem.
   */
  private async _recarregarExtras() {
    const id = this.estudo?.id;
    if (id == null) return;
    this._extrasDoEstudo = id;
    const seq = ++this._seqExtras;
    const { falha, ...extras } = await carregarExtrasEtapas(id);
    // Resposta velha (outro estudo, ou uma releitura mais nova já saiu) não vale.
    if (seq !== this._seqExtras || this.estudo?.id !== id) return;
    this._extras = extras;
    this._falhaExtras = falha;
  }

  /** Páginas cujas gravações a barra só vê relendo as leituras extras. */
  private static readonly _PAGINAS_DE_EXTRAS: readonly string[] = ['empreendimento', 'cenarios', 'mercado'];

  private _situacoesMemo: { chave: unknown[]; valor: Record<EtapaId, SituacaoEtapa> | null } | null = null;

  /** O estado do contexto, só quando é deste estudo: ao trocar, o do anterior não serve. */
  private get _estadoDoEstudo(): EstadoEstudoAvancado | null {
    const ctx = this._estadoContexto;
    return ctx && ctx.estudoId === this.estudo?.id ? ctx : null;
  }

  /** A situação de cada etapa, recalculada só quando o contexto ou as extras mudam. */
  private get _situacoes(): Record<EtapaId, SituacaoEtapa> | null {
    const dados = this._estadoDoEstudo?.dados ?? null;
    const chave = [dados, this._extras];
    const m = this._situacoesMemo;
    if (m && m.chave.every((v, i) => v === chave[i])) return m.valor;
    const valor = situacoesDasEtapas(dados, this._extras);
    this._situacoesMemo = { chave, valor };
    return valor;
  }

  /** Relê só o que falhou aqui: pelo aviso da casca, ou por um "Tentar de novo" da página aberta. */
  private _relerFalhas = (): void => {
    if (this._estadoDoEstudo?.indicadores.motivos.length) void this.contexto.recarregar(['receitas']);
    if (this._falhaExtras) void this._recarregarExtras();
  };

  /**
   * O que faltou ler (ou calcular) para a faixa e para os sinais das etapas. No Resumo as
   * leituras do estudo têm o aviso da própria página, que lê do mesmo contexto.
   */
  private _renderFalhas(): TemplateResult | typeof nothing {
    const estado = this.aba === 'resumo' ? null : this._estadoDoEstudo;
    const motivos = estado?.indicadores.motivos ?? [];
    const falha = estado && falhaDoEstudo(estado.dados);
    const soFunding = estado != null && estado.indicadores.vgv !== null;
    if (!motivos.length && !this._falhaExtras) return nothing;
    return html`<urbi-hospedeiro class="falha-da-casca">
      ${!motivos.length ? nothing : falha
        ? avisoLeitura(falha, this._relerFalhas,
          soFunding ? 'No topo só o VGV está disponível.' : 'Os indicadores do topo não estão disponíveis.')
        : html`<urbi-banner class="falha-calculo" variante="alerta">${motivos.join(' ')}${botaoTentarDeNovo(this._relerFalhas)}</urbi-banner>`}
      ${this._falhaExtras ? avisoLeitura(this._falhaExtras, this._relerFalhas, 'Os sinais das etapas podem estar incompletos.') : nothing}
    </urbi-hospedeiro>`;
  }

  /**
   * O slot da página ativa. Página sem sub-abas entra num `urbi-hospedeiro`, que lhe
   * dá o respiro; nas outras ele fica em volta de cada sub-aba, e aqui dobraria.
   */
  private _renderSlot(): TemplateResult {
    return SUBABAS[this.aba]
      ? html`<urbi-stack slot=${this.aba}>${this._renderPagina()}</urbi-stack>`
      : html`<urbi-hospedeiro slot=${this.aba}>${this._renderPagina()}</urbi-hospedeiro>`;
  }

  /**
   * Escrita pela régua do servidor (`acessoEscritaEstudo`): editor em status
   * aberto; só aprovador em Aprovado/Reprovado/Arquivado. É o que a aba de IA
   * (Análise de Mercado) usa — sem isto ela oferecia analisar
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
  private get _editavelFluxo(): boolean {
    return this.podeEditar && this.status !== 'aprovado' && this.status !== 'reprovado' && this.status !== 'arquivado';
  }

  /**
   * "Salvar alterações" gravou com uma página já aberta. As que guardam a própria
   * leitura do estudo a refazem no lugar, sem serem remontadas: o que a pessoa tem
   * digitado ou ajustado nelas continua. Devolve quando todas terminaram.
   */
  async recarregarPaginas(): Promise<void> {
    await this.updateComplete;
    const paginas = [...this.renderRoot.querySelectorAll(PAGINAS_QUE_RELEEM.join(','))] as unknown as { _carregar(): Promise<void> }[];
    await Promise.all(paginas.map((p) => p._carregar()));
  }

  /** Vai para outra página: a URL leva o slug público (#250). */
  private _irPara(id: string) {
    this.dispatchEvent(new CustomEvent('viab:aba-topo', { detail: { id: slugDoId(id) }, bubbles: true, composed: true }));
  }

  /**
   * Troca a sub-aba. #251: leva-a para a URL (slug da página + id da subaba) →
   * deep link e histórico. tela-estudo faz o navegarSub com o estudoId.
   */
  private _trocarSubAba(topo: AbaTopo, id: string) {
    this.subAtiva = { ...this.subAtiva, [topo]: id };
    this.dispatchEvent(new CustomEvent('viab:subaba-topo', {
      detail: { aba: slugDoId(topo), sub: id }, bubbles: true, composed: true,
    }));
  }

  render(): TemplateResult {
    // Rodada 18, fase 4: uma barra só, em toda largura (D13), com o sinal do
    // que falta em cada etapa (D1). A página ativa vai no slot dela; as outras
    // não são montadas, como antes.
    //
    // A faixa vem antes da barra, irmã dela: no computador quem rola é o corpo do
    // `urbi-abas`, e a faixa fica parada. Até 900 px a tela inteira tem altura
    // natural (`expandir`, em `tela-estudo.ts`) e a faixa rola com a página.
    return html`
      ${renderFaixa(kpisFaixaAvancado(this._estadoDoEstudo?.indicadores ?? null))}
      ${this._renderFalhas()}
      <urbi-abas class="etapas" @viab:tentar-de-novo=${this._relerFalhas}
        .abas=${abasDasEtapas(PAGINAS, this._situacoes)}
        .ativa=${this.aba}
        @urbi:aba-selecionar=${(e: CustomEvent) => {
          // O evento das sub-abas (urbi-abas aninhado) também borbulha até aqui;
          // só o da própria barra troca de página.
          if (e.target !== e.currentTarget) return;
          this._irPara((e.detail?.id || 'resumo') as AbaTopo);
        }}
      >
        ${this._renderSlot()}
      </urbi-abas>
    `;
  }

  private _renderPagina(): TemplateResult {
    switch (this.aba) {
      case 'empreendimento':
      case 'viabilidade':
      case 'obra':
        return this._renderComAbas(this.aba);
      case 'fluxo':
        return html`<viab-fluxo-ver .estudo=${this.estudo}></viab-fluxo-ver>`;
      case 'cenarios':
        // Cenários (Etapa 8 · #56): simulação de deltas (preço/custo) sobre o
        // fluxo. Componente exclusivo do Avançado; o Preliminar mantém sua aba
        // Gráficos estática em viab-tela-graficos (via tela-estudo).
        // Salvar e Remover cenário são escrita (`exigirEscrita`): a mesma
        // régua de `_podeEscrever`. Os sliders seguem livres — simular não grava.
        return html`<viab-tela-cenarios .estudo=${this.estudo} .editavel=${this._podeEscrever}></viab-tela-cenarios>`;
      case 'funding':
        // #718: página de nível 1 própria. A barra das três abas é do próprio
        // `viab-funding`; daqui sai a aba ativa, e a troca volta para a URL.
        return html`<viab-funding .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelFluxo} .aba=${this.subAtiva['funding']}
          @viab:funding-aba=${(e: CustomEvent) => this._trocarSubAba('funding', e.detail.id)}></viab-funding>`;
      case 'mercado':
        // #199: projeto × mercado (preço/custo por m², VSO, macros). O lado
        // "projeto" é derivado do estudo; o lado "mercado" vem do snapshot que
        // a rota de IA (#200) preenche — ausente, a tela explica a limitação.
        return html`<viab-tela-analise-mercado .estudo=${this.estudo} .editavel=${this._podeEscrever}></viab-tela-analise-mercado>`;
      case 'resumo':
      default:
        // O Resumo lê o contexto do estudo (não busca nada sozinho) e recebe as
        // MESMAS situações que a barra desenha: o total de Pendências é o da
        // barra por construção.
        return html`<viab-tela-resumo .estudo=${this.estudo} .contexto=${this.contexto}
          .situacoes=${this._situacoes} .aba=${this.subAtiva['resumo']}
          @viab:resumo-aba=${(e: CustomEvent) => this._trocarSubAba('resumo', e.detail.id)}></viab-tela-resumo>`;
    }
  }

  // Página com abas de topo (urbi-abas): nome + ícone por aba; a aba ativa é
  // estado interno. Todas as seções são montadas (slots); urbi-abas exibe a ativa.
  private _renderComAbas(topo: AbaTopo): TemplateResult {
    const subs = SUBABAS[topo] || [];
    const ativa = this.subAtiva[topo] || subs[0]?.id;
    return html`
      <urbi-abas
        .abas=${subs.map((s) => ({ id: s.id, label: s.label, icone: s.icone }))}
        .ativa=${ativa}
        @urbi:aba-selecionar=${(e: CustomEvent) => {
          this._trocarSubAba(topo, e.detail?.id || subs[0]?.id);
        }}
      >
        ${subs.map((s) => html`
          <urbi-hospedeiro slot=${s.id}>${this._renderSubConteudo(topo, s.id)}</urbi-hospedeiro>`)}
      </urbi-abas>
    `;
  }

  private _renderSubConteudo(topo: AbaTopo, sub?: string): TemplateResult {
    if (topo === 'empreendimento') {
      switch (sub) {
        case 'cronograma':
          return html`<viab-fluxo-cronograma .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelFluxo}></viab-fluxo-cronograma>`;
        case 'tipologias':
          return html`<viab-empreendimento-tipologias .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelFluxo}></viab-empreendimento-tipologias>`;
        case 'data-room':
          return html`<viab-data-room .estudo=${this.estudo} .editavel=${this._editavelPremissas} .ativa=${this.subAtiva['empreendimento'] === 'data-room'}></viab-data-room>`;
        case 'informacoes':
        default:
          return html`<viab-empreendimento-info .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelPremissas} .podeEditar=${this.podeEditar} .ativa=${(this.subAtiva['empreendimento'] ?? 'informacoes') === 'informacoes'}
            @viab:abrir-data-room=${() => this._trocarSubAba('empreendimento', 'data-room')}></viab-empreendimento-info>`;
      }
    }
    if (topo === 'viabilidade') {
      switch (sub) {
        case 'financeiro':
          return html`<viab-tela-financeiro .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelPremissas}></viab-tela-financeiro>`;
        // Premissas removida no Avançado (#88): a página abre em Receitas.
        // Funding saiu daqui na #718 — virou página de nível 1 (ver 'funding'
        // em `_renderPagina()`).
        case 'receitas':
        default:
          return html`<viab-fluxo-receitas .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelFluxo}></viab-fluxo-receitas>`;
      }
    }
    if (topo === 'obra') {
      // Uma instância do componente por grupo (aba). Cada uma carrega seus
      // custos e mostra a tabela + consolidado do seu grupo.
      return html`<viab-fluxo-custos .estudo=${this.estudo} .rascunho=${this.rascunho} .editavel=${this._editavelFluxo} .grupo=${sub || 'terreno'}></viab-fluxo-custos>`;
    }
    return html`${nothing}`;
  }
}

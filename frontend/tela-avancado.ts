import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { urbiVerso } from './viabilidade-api.js';
import './tela-cenarios.js';
import './tela-apelo.js';
import './tela-fluxo-cronograma.js';
import './tela-empreendimento-info.js';
import './tela-empreendimento-tipologias.js';
import './data-room-painel.js';
import './tela-fluxo-receitas.js';
import './tela-fluxo-custos.js';
import './tela-fluxo-ver.js';
import './tela-financeiro.js';
import './tela-funding.js';
import './tela-resumo.js';
import './tela-analise-mercado.js';
import { podeEditarEstudo, funcaoDaPermissao, premissasSoLeitura } from './estudo-status.js';
import { EstudoAvancadoContexto } from './estudo-avancado-contexto.js';

// ─────────────────────────────────────────────────────────────────────────
// Tela do estudo AVANÇADO — reestruturação de navegação (Etapa 3 · #39/#40).
//
// Nova arquitetura de navegação (item 7):
//  · Nível 1 (PÁGINAS): urbi-nav lateral (lista à esquerda), sincronizado com
//    a URL (/detalhe/:id/:aba). Emite viab:aba-topo → tela-estudo navega.
//  · Nível 2 (ABAS): urbi-abas no topo da página (nome + ícone por aba),
//    estado interno (não vai para a URL) — só nas páginas com mais de uma seção.
//
// O conteúdo de cada seção é o mesmo já roteado nos lotes 4–8; a Etapa 3 só
// troca o CHASSI de navegação (urbi-abas de topo → urbi-nav; urbi-badge de
// sub-nav → urbi-abas). O Preliminar não muda (árvore própria em tela-estudo).
//
// Mapa de páginas → conteúdo (#40: "Obra" renomeada para "Custos"):
//   Resumo            → Resumo consolidado
//   Empreendimento    → Informações · Cronograma · Tipologias
//   Viabilidade       → Receitas · Financeiro (Premissas removida no Avançado · #88)
//   Funding           → viab-funding direto — Operações · Financiamento à produção ·
//                        Dívida · Equity, TODAS internas ao componente (#586). #718
//                        promoveu Funding de sub-aba de Viabilidade a página de nível 1,
//                        posicionada logo abaixo dela; a tela interna não mudou.
//   Custos            → Terreno · Obra · Diretos · Indiretos · Financeiro
//   Resultados        → Ver Fluxo (#350: era "Fluxo de Caixa")
//   Cenários          → Simulação de cenários (sliders + fluxo do cenário)
//   Análise de mercado→ Projeto × mercado (#199)
//   Apelo Comercial   → Score qualitativo do ativo por IA
//
// #199 — a aba "Análise de mercado" apontava para o Apelo Comercial, que é
// outra coisa: o Apelo pontua o ATIVO (localização, infraestrutura, vetor de
// crescimento) e não compara o projeto com o mercado. A aba passou a ser a
// análise de mercado de verdade e o Apelo ganhou página própria — nada foi
// removido, só desambiguado. Decisão registrada em docs/analise-mercado.md.
// ─────────────────────────────────────────────────────────────────────────

type AbaTopo = 'resumo' | 'empreendimento' | 'viabilidade' | 'funding' | 'obra' | 'fluxo' | 'cenarios' | 'mercado' | 'apelo';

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
  { id: 'apelo',          label: 'Apelo Comercial' },
];
const IDS_TOPO = PAGINAS.map((a) => a.id) as AbaTopo[];

// #250: a página de Custos tem id interno 'obra' (preservado pela #40 para não
// migrar rota nem estado), mas o slug PÚBLICO na URL passa a ser 'custos' — o
// rótulo que o usuário vê. 'obra' continua aceito como alias de compatibilidade
// (deep links e favoritos antigos). O mapa vive aqui porque o vocabulário de
// páginas é desta tela.
// #350: mesmo padrão para a página renomeada de "Fluxo de Caixa" para
// "Resultados" — id interno 'fluxo' preservado (rota, estado e SUBABAS da
// #351 dependem dele), slug público 'resultados', e 'fluxo' segue aceito como
// alias. As demais páginas têm slug = id.
const SLUG_POR_ID: Partial<Record<AbaTopo, string>> = { obra: 'custos', fluxo: 'resultados' };
const ID_POR_SLUG: Record<string, AbaTopo> = { custos: 'obra', resultados: 'fluxo' };
const idDaSlug = (s: string): string => ID_POR_SLUG[s] ?? s;
const slugDoId = (id: string): string => SLUG_POR_ID[id as AbaTopo] ?? id;

// Abas (nível 2) por página — só as páginas com mais de uma seção. Cada aba
// leva nome + ícone (urbi-abas suporta `icone` FontAwesome por aba).
type SubAba = { id: string; label: string; icone: string };
const SUBABAS: Partial<Record<AbaTopo, SubAba[]>> = {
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
  // Viabilidade em PAGINAS), porque a tela dela já tem 4 abas internas próprias
  // (#586) e ficava 3 níveis fundo (Viabilidade → Funding → Operações). Ver
  // `case 'funding'` em `_renderPagina()`.
  viabilidade: [
    { id: 'receitas',   label: 'Receitas',   icone: 'fa-solid fa-hand-holding-dollar' },
    { id: 'financeiro', label: 'Financeiro', icone: 'fa-solid fa-percent' },
  ],
  // #351: Resultados (id interno 'fluxo') em 3 abas. As três leem o MESMO
  // `viab-fluxo-ver`, com a prop `vista` — um único componente carrega e roda
  // `calcularFluxo` uma vez por aba ativa, em vez de três telas repetindo
  // fetch e motor e podendo divergir entre si.
  fluxo: [
    { id: 'fluxo-caixa',        label: 'Fluxo de Caixa',      icone: 'fa-solid fa-money-bill-transfer' },
    { id: 'proforma',           label: 'Proforma',            icone: 'fa-solid fa-table-list' },
    { id: 'analise-financeira', label: 'Análise Financeira',  icone: 'fa-solid fa-chart-line' },
  ],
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

@customElement('viab-tela-avancado')
export class ViabTelaAvancado extends LitElement {
  @property({ type: Object }) estudo: any = null;
  // Guardas de edição vêm de tela-estudo (permissão + status); computados aqui
  // para cada tela conforme o mesmo critério de antes da reestruturação.
  @property({ type: Boolean }) podeEditar = false;
  @property({ type: Boolean }) podeAprovar = false;
  @property({ type: String }) status = '';

  // Página ativa — vem da URL via tela-estudo. Setter normaliza para uma das 9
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
  get aba(): AbaTopo { return this._aba; }
  // #638: literal de propósito — ver `scripts/guard-aba-default-literal.mjs`.
  private _aba: AbaTopo = 'resumo';

  // #251: subaba (2º nível) vinda da URL. Aplica-se à página ativa; sincronizada
  // com subAtiva em updated() para que deep link e voltar/avançar funcionem.
  @property({ type: String }) subAba = '';

  /**
   * Rodada 18, fase 3: o estado compartilhado do estudo (uma carga, um
   * cálculo por edição) e os indicadores do painel ao vivo. Ele escuta
   * `viab:estudo-alterado`, que as telas filhas emitem depois de gravar, e só
   * busca alguma coisa quando alguém se inscreve — nesta fase, ninguém: as
   * telas continuam com as próprias cargas. Ver `estudo-avancado-contexto.ts`.
   */
  readonly contexto = new EstudoAvancadoContexto(this);

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('estudo')) this.contexto.definirEstudo(this.estudo);
  }

  // Aba ativa por página (default: 1ª aba de cada uma).
  @state() private subAtiva: Record<string, string> = {
    empreendimento: 'informacoes',
    viabilidade: 'receitas',
    obra: 'terreno',
    fluxo: 'fluxo-caixa', // #351: Resultados abre no Fluxo de Caixa, como antes das sub-abas
  };

  // #251: quando a URL traz uma subaba válida para a página ativa, ela vira a
  // aba corrente daquela página. Feito em updated (não no setter) porque `aba` e
  // `subAba` chegam como propriedades sem ordem garantida — aqui os dois já
  // estão resolvidos. O guard de igualdade evita laço de atualização.
  updated(changed: Map<string, unknown>) {
    if ((changed.has('aba') || changed.has('subAba')) && this.subAba) {
      const subs = SUBABAS[this._aba];
      if (subs?.some((s) => s.id === this.subAba) && this.subAtiva[this._aba] !== this.subAba) {
        this.subAtiva = { ...this.subAtiva, [this._aba]: this.subAba };
      }
    }
  }

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .layout {
      display: flex;
      gap: 20px;
      align-items: flex-start;
    }
    .nav-col {
      flex: 0 0 210px;
      max-width: 210px;
      border: 1px solid var(--cor-borda);
      border-radius: 8px;
      background: var(--cor-superficie-sutil);
      position: sticky;
      top: 0;
    }
    .conteudo {
      flex: 1 1 0%;
      min-width: 0;
    }
    /* Empilha em telas estreitas: a lista de páginas vira barra superior.
       #1027: em coluna, o align-items do eixo cruzado é a LARGURA. Herdado o
       flex-start do desktop, o .conteudo media a largura do seu conteúdo — até
       4.708px no Fluxo de Caixa — e o excedente saía cortado, sem rolagem,
       porque até o wrapper rolável das tabelas crescia junto. stretch devolve
       ao .conteudo a largura da tela. */
    /* #1035 (decisão do dono, opção 2): no celular a lista lateral de páginas
       virava uma lista vertical de nove itens (~300px) no topo de toda página.
       Em ≤900px ela sai, e as mesmas páginas viram a barra de abas do
       urbi-abas — o formato de botões roláveis que as sub-abas já usam. O
       urbi-abas de páginas não tem conteúdo nos slots: é só a barra; a página
       ativa continua abaixo dela. No desktop nada muda. */
    .paginas-celular { display: none; }
    @media (max-width: 900px) {
      .layout { flex-direction: column; align-items: stretch; }
      .nav-col { display: none; }
      .paginas-celular { display: flex; }
    }
  `];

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
  private get _editavelFluxo(): boolean {
    return this.podeEditar && this.status !== 'aprovado' && this.status !== 'reprovado' && this.status !== 'arquivado';
  }

  render(): TemplateResult {
    return html`
      <div class="layout">
        <div class="nav-col">
          <urbi-nav
            .secoes=${[{ itens: PAGINAS }]}
            .ativo=${this.aba}
            @urbi:nav-selecionar=${(e: CustomEvent) => {
              const id = (e.detail?.id || 'resumo') as AbaTopo;
              // #250: a URL usa o slug público ('custos' p/ a página de Custos).
              this.dispatchEvent(new CustomEvent('viab:aba-topo', { detail: { id: slugDoId(id) }, bubbles: true, composed: true }));
            }}
          ></urbi-nav>
        </div>
        <urbi-abas class="paginas-celular"
          .abas=${PAGINAS.map((p) => ({ id: p.id, label: p.label }))}
          .ativa=${this.aba}
          @urbi:aba-selecionar=${(e: CustomEvent) => {
            const id = (e.detail?.id || 'resumo') as AbaTopo;
            this.dispatchEvent(new CustomEvent('viab:aba-topo', { detail: { id: slugDoId(id) }, bubbles: true, composed: true }));
          }}
        ></urbi-abas>
        <div class="conteudo">${this._renderPagina()}</div>
      </div>
    `;
  }

  private _renderPagina(): TemplateResult {
    switch (this.aba) {
      case 'empreendimento':
      case 'viabilidade':
      case 'obra':
      // #351: 'fluxo' (Resultados) ganhou sub-abas e passou a usar o mesmo
      // chassi das outras páginas com mais de uma seção.
      case 'fluxo':
        return this._renderComAbas(this.aba);
      case 'cenarios':
        // Cenários (Etapa 8 · #56): simulação de deltas (preço/custo) sobre o
        // fluxo. Componente exclusivo do Avançado; o Preliminar mantém sua aba
        // Gráficos estática em viab-tela-graficos (via tela-estudo).
        // Salvar e Remover cenário são escrita (`exigirEscrita`): a mesma
        // régua de `_podeEscrever`. Os sliders seguem livres — simular não grava.
        return html`<viab-tela-cenarios .estudo=${this.estudo} .editavel=${this._podeEscrever}></viab-tela-cenarios>`;
      case 'funding':
        // #718: página de nível 1 própria. `viab-funding` já tem sua própria
        // navegação interna (Operações · Financiamento à produção · Dívida ·
        // Equity, #586) — nenhum `urbi-abas` de nível 2 aqui, mesmo padrão de
        // 'cenarios'/'mercado'/'apelo' logo abaixo.
        return html`<viab-funding .estudo=${this.estudo} .editavel=${this._editavelFluxo}></viab-funding>`;
      case 'mercado':
        // #199: projeto × mercado (preço/custo por m², VSO, macros). O lado
        // "projeto" é derivado do estudo; o lado "mercado" vem do snapshot que
        // a rota de IA (#200) preenche — ausente, a tela explica a limitação.
        return html`<viab-tela-analise-mercado .estudo=${this.estudo} .editavel=${this._podeEscrever}></viab-tela-analise-mercado>`;
      case 'apelo':
        return html`<viab-tela-apelo .estudo=${this.estudo} .editavel=${this._podeEscrever}></viab-tela-apelo>`;
      case 'resumo':
      default:
        // Resumo consolidado do Avançado: KPIs-chave + gráficos que leem os
        // resultados calculados pelas outras páginas. Frontend puro.
        return html`<viab-tela-resumo .estudo=${this.estudo}></viab-tela-resumo>`;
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
          const id = e.detail?.id || subs[0]?.id;
          this.subAtiva = { ...this.subAtiva, [topo]: id };
          // #251: leva a subaba para a URL (slug da página + id da subaba) →
          // deep link e histórico. tela-estudo faz o navegarSub com o estudoId.
          this.dispatchEvent(new CustomEvent('viab:subaba-topo', {
            detail: { aba: slugDoId(topo), sub: id }, bubbles: true, composed: true,
          }));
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
          return html`<viab-fluxo-cronograma .estudo=${this.estudo} .editavel=${this._editavelFluxo}></viab-fluxo-cronograma>`;
        case 'tipologias':
          return html`<viab-empreendimento-tipologias .estudo=${this.estudo} .editavel=${this._editavelFluxo}></viab-empreendimento-tipologias>`;
        case 'data-room':
          return html`<viab-data-room .estudo=${this.estudo} .ativa=${this.subAtiva['empreendimento'] === 'data-room'}></viab-data-room>`;
        case 'informacoes':
        default:
          return html`<viab-empreendimento-info .estudo=${this.estudo} .editavel=${this._editavelPremissas} .podeEditar=${this.podeEditar}></viab-empreendimento-info>`;
      }
    }
    if (topo === 'viabilidade') {
      switch (sub) {
        case 'financeiro':
          return html`<viab-tela-financeiro .estudo=${this.estudo} .editavel=${this._editavelPremissas}></viab-tela-financeiro>`;
        // Premissas removida no Avançado (#88): a página abre em Receitas.
        // Funding saiu daqui na #718 — virou página de nível 1 (ver 'funding'
        // em `_renderPagina()`).
        case 'receitas':
        default:
          return html`<viab-fluxo-receitas .estudo=${this.estudo} .editavel=${this._editavelFluxo}></viab-fluxo-receitas>`;
      }
    }
    if (topo === 'fluxo') {
      // A vista escolhe o que `viab-fluxo-ver` renderiza do MESMO cálculo:
      // tabela+KPIs, a proforma econômica ou os indicadores e gráficos.
      const vista = sub === 'proforma' ? 'proforma'
        : sub === 'analise-financeira' ? 'analise'
          : 'fluxo-caixa';
      return html`<viab-fluxo-ver .estudo=${this.estudo} .vista=${vista}></viab-fluxo-ver>`;
    }
    if (topo === 'obra') {
      // Uma instância do componente por grupo (aba). Cada uma carrega seus
      // custos e mostra a tabela + consolidado do seu grupo.
      return html`<viab-fluxo-custos .estudo=${this.estudo} .editavel=${this._editavelFluxo} .grupo=${sub || 'terreno'}></viab-fluxo-custos>`;
    }
    return html`${nothing}`;
  }
}

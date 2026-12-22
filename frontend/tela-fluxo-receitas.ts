import { LitElement, html, css, nothing, svg, type TemplateResult } from 'lit';
import { algumaFalhou, avisoLeitura } from './leitura.js';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtPct, fmtM2, fmtPctEntrada } from './viab-format.js';
import {
  rotuloPeriodo, rotuloMesRelativo, absorcaoMensal, faixasAbsorcao, pctPosChavesDerivado,
  erroFormularioAbsorcao, totalAntesAlocacao, ramoLegadoDeRecebiveis, vgvTipologia,
  tipologiasDestinoAlocacao, camposDoServidorNaAlocacao,
  type EventoCrono,
} from './fluxo-shared.js';
import {
  pctRepasseDerivado, destinoSaldoChaves, parcelasAoLongoObra, type ResiduoAteMarco,
} from './fluxo-caixa-motor.js';
import {
  erroFormularioPagamento, fluxoPagamentoParaSalvar, formularioPagamentoDoPlano, planoDeNascimento, planoSoCanonico,
} from './fluxo-pagamento-editor.js';
// #431: a lógica do modal de Absorção mora fora do componente, como a do modal
// de Pagamento — método privado de LitElement não é testável neste repo.
import {
  absorcaoParaSalvar, absorcaoSubstituiCurva, curvaNaoRepresentavel, formularioAbsorcao,
  type FormularioAbsorcao,
} from './fluxo-absorcao-editor.js';
import {
  urbiVerso, atualizarEstudo,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarFasesAvancado, criarFaseAvancado, atualizarFaseAvancado, removerFaseAvancado,
  listarTipologiasCatalogo, listarCustosAvancado,
  criarAlocacao, atualizarAlocacao, removerAlocacao,
} from './viabilidade-api.js';
import { avisarSeGravou } from './estudo-alterado.js';
import './viab-num.js';
import { permutaPorGrupo, type PermutaDoGrupo } from './receitas-permuta.js';
import { leituraAbsorcao, leituraPagamento } from './receitas-leitura.js';

// Sub-aba "Viabilidade → Receitas" (nível Avançado · Lote 6 · #19 #20 #21).
//
// #222: na linguagem do usuário este agrupador comercial chama-se GRUPO (antes
// "Fase"). Os identificadores internos seguem sendo `avancado_fases`/`fase_id`/
// `fase_label` (não são renomeados) — só o rótulo mudou. "Fase" continua válido
// no Cronograma, onde representa tempo.
//
// Modelo: um card por GRUPO. Cada grupo é dono da Absorção de Vendas e do Fluxo
// de Pagamento (modais). Dentro da fase, uma tabela de ALOCAÇÕES de venda: cada
// linha escolhe uma tipologia do catálogo (Empreendimento → Tipologias), define
// unidades e preço/m². As unidades da tipologia CASCATEIAM pelas fases (#170):
// o "Total" de cada linha é o que sobrou das linhas acima e o "Saldo" é esse
// total menos as unidades da própria linha. Ao esgotar as unidades no estudo
// inteiro, a tipologia some das opções de novas linhas (trava de saldo agregada
// por estudo, espelhando a do backend). Nada aqui é usado pelo estudo Preliminar.

const n = (v: any): number => Number(v) || 0;

// #248/#342: só "Mensal" é oferecido para linhas NOVAS/editadas — periodicidades
// fora do padrão aprovado (padrao-incorporacao.md §11, "Modelo funcional de
// referência": "quantidade de parcelas mensais... sem periodicidades fora do
// padrão aprovado"). Dado legado com outra periodicidade continua sendo lido
// e calculado normalmente pelo motor (`INTERVALO_PERIODICIDADE`, fluxo-caixa-
// motor.ts) — só não é mais exposto na UI (a #342 removeu a badge seletora,
// que só tinha uma opção sempre ativa desde a #248).
const PERIODICIDADES = ['mensal'];

@customElement('viab-fluxo-receitas')
export class ViabFluxoReceitas extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;

  @state() private fases: any[] = [];
  @state() private tipologias: any[] = [];      // catálogo do estudo
  // Linhas de Custos: só para ler a permuta física (Terreno › Preço › Permuta
  // física), que tira unidades de dentro das alocações. Falha ao carregar não
  // trava a aba — a permuta deixa de aparecer e `custosFalhou` põe um aviso no
  // topo, para o VGV cheio do rodapé não passar por VGV à venda.
  @state() private custos: any[] = [];
  @state() private custosFalhou = false;
  @state() private carregando = true;
  @state() private ilegivel = false;
  @state() private crono: EventoCrono[] = [];
  @state() private dataInicio: string | null = null;
  @state() private confirmRemover: { tipo: 'fase' | 'alocacao'; fase: any; aloc?: any } | null = null;
  // Sobe quando um PATCH de alocação é recusado: o `keyed` do seletor de
  // tipologia recria o elemento, que volta a mostrar o valor gravado em vez
  // da escolha recusada (o estado não muda, então o lit não reescreveria).
  @state() private _versaoAloc = 0;
  // Edições de preço por alocação: a resposta de uma troca de tipologia só
  // aplica o preço do servidor se nenhuma edição de preço saiu depois dela.
  private _edicoesPreco = new Map<number, number>();

  // Modais
  @state() private modalAbs: any = null;      // fase em edição
  @state() private absForm: FormularioAbsorcao | null = null;
  // #431: confirmação explícita antes de substituir uma curva que o formulário
  // não sabe desenhar. O app já tinha o padrão em casa
  // (`confirmRemoverProduto`, tela-premissas.ts) — e reabrir este modal e
  // clicar "Aplicar" destrói mais dado do que aquela exclusão.
  @state() private confirmAbs: { modo: string; pontos: number } | null = null;
  @state() private modalPag: any = null;
  @state() private pagForm: any = null;
  @state() private modalErro = '';
  @state() private aplicando = false;
  // #51 — rascunho local do nome da fase (evita que o re-render/round-trip
  // sobrescreva o input enquanto o usuário digita). Persiste via botão "Salvar".
  @state() private draftNome: Record<number, string> = {};

  private carregado = false;
  // #458: dedupe do console.warn por Grupo — sem isto, cada re-render (a tela
  // é reativa) reimprimiria o mesmo aviso, afogando o console.
  private _avisadoRamoLegado = new Set<any>();

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .cards { display: flex; flex-direction: column; gap: 16px; }
    .card-cab { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
    .card-cab urbi-input.nome { width: 200px; }
    .card-cab .espaco { flex: 1; }

    /* #48 — table-layout fixo + colgroup (mesmo padrão do #44/Tipologias): cabeçalho
       e células alinham por coluna; campos ocupam 100% da célula. */
    .aloc-rolagem { overflow-x: auto; }
    table.aloc {
      width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums;
      table-layout: fixed;
    }
    table.aloc th {
      text-align: left; font-weight: 600; padding: 7px 8px;
      color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem);
      border-bottom: 1px solid var(--cor-borda);
      overflow: hidden;
    }
    table.aloc th.num, table.aloc td.num { text-align: right; }
    table.aloc td {
      padding: 5px 8px; border-bottom: 1px solid var(--cor-borda-sutil);
      font-size: var(--texto-corpo, 0.8125rem); overflow: hidden;
    }
    /* Larguras por coluna (th e td herdadas do table-layout: fixed) */
    col.c-tipo   { width: 190px; }
    col.c-area   { width: 120px; }
    col.c-total  { width: 68px; }
    col.c-un     { width: 92px; }
    col.c-saldo  { width: 68px; }
    col.c-preco  { width: 140px; }
    col.c-punit  { width: 120px; }
    col.c-ptotal { width: 120px; }
    col.c-acao   { width: 56px; }
    table.aloc td viab-num { width: 100%; }
    table.aloc td.tipo urbi-select { width: 100%; }

    .saldo { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.7rem); }
    .saldo.zero { color: var(--cor-erro); }
    .rodape-tip { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; margin-top: 10px; }
    .rodape-tip .espaco { flex: 1; }
    .total-rotulo { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); margin-right: 6px; }
    .total-valor { font-weight: 600; font-variant-numeric: tabular-nums; }
    .em-permuta { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); margin-top: 2px; white-space: normal; overflow-wrap: break-word; line-height: 1.2; }
    .add-linha { margin-top: 16px; }
    .nota-regime-comercial { display: block; margin-top: 6px; font-size: var(--texto-rotulo, 0.75rem); max-width: 60ch; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; }
    .aviso-cat { padding: 8px 0; }

    /* Modal de absorção */
    .abs-grid { display: grid; grid-template-columns: 1fr 300px; gap: 16px; }
    @media (max-width: 760px) { .abs-grid { grid-template-columns: 1fr; } }
    .abs-grafico svg { display: block; width: 100%; height: auto; }
    table.abs { width: 100%; border-collapse: collapse; }
    table.abs td, table.abs th {
      padding: 6px; font-size: var(--texto-corpo, 0.8125rem);
      border-bottom: 1px solid var(--cor-borda-sutil); text-align: left;
    }
    table.abs viab-num { width: 110px; }
    .derivado { font-weight: 600; font-variant-numeric: tabular-nums; }
    .modal-rodape { display: flex; align-items: center; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
    .modal-rodape .espaco { flex: 1; }
    .badges-par { display: inline-flex; gap: 6px; }

    /* Modal de pagamento */
    /* #490: era um grid de 2 colunas (240px + 1fr) — a primeira era só o
       bloco "Definições", removido por não ter controle nenhum. Com um só
       filho, o grid de 2 colunas espremia o conteúdo inteiro nos 240px da
       1ª faixa (auto-placement do CSS Grid); coluna única resolve. */
    .pag-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
    .pag-secao { margin-bottom: 14px; }
    /* #585 rodada 5: aviso de linha que ainda nao passou pelo motor canonico.
       (Sem crase neste bloco, pelo mesmo motivo declarado logo abaixo.) */
    /* Ícone dos dois avisos do modal (no lugar do emoji). */
    .icone-aviso { color: var(--cor-alerta); margin-right: 6px; }
    .plano-legado {
      border-left: 2px solid var(--cor-alerta);
      padding-left: 10px; max-width: 70ch;
    }
    /* #585: a regra .aviso-juros FOI REMOVIDA junto com o aviso de "N taxas
       diferentes gravadas" — ela era a unica consumidora da classe, e o aviso
       saiu com o campo de juros do modal. Nao ha mais plano heterogeneo a
       anunciar: a taxa e do estudo.
       (Sem crase neste bloco de proposito: crase dentro do template literal de
       CSS FECHA o template, e o guard acusa o erro na linha errada.) */
    .pag-secao h4 {
      margin: 0 0 8px; font-size: var(--texto-rotulo, 0.75rem); letter-spacing: 0.04em;
      color: var(--cor-texto-sec); text-transform: uppercase;
    }
    .pag-linha { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 8px; }
    .pag-linha viab-num { width: 92px; }
    .repasse-box {
      padding: 10px 12px; border: 1px solid var(--cor-borda); border-radius: 8px;
      background: var(--cor-superficie-hover);
    }
    .repasse-box .derivado { font-size: 1.05rem; }
  `];

  updated() {
    if (this.estudo?.id && !this.carregado) {
      this.carregado = true;
      this._carregar();
    }
    this._abrirPrimeiroGrupo();
  }

  // O primeiro grupo nasce expandido. O `urbi-card` não tem prop para isso — só
  // o estado interno que o próprio clique liga —, então ele é ligado uma vez, na
  // primeira renderização com grupos; depois o usuário manda. Se o primitivo
  // mudar o nome do estado, o grupo simplesmente nasce recolhido.
  private _primeiroAberto = false;
  private _abrirPrimeiroGrupo(): void {
    if (this._primeiroAberto || this.fases.length === 0) return;
    const card = this.renderRoot.querySelector('urbi-card[data-grupo]') as any;
    if (!card) return;
    // Só conta como feito quando o estado existe: com o card ainda não
    // atualizado pelo navegador, a próxima renderização tenta de novo.
    if (!('_expandido' in card)) return;
    this._primeiroAberto = true;
    card._expandido = true;
    card.requestUpdate?.();
  }

  private async _carregar() {
    this.carregando = true;
    this.ilegivel = false;
    try {
      const [fases, tipologias, crono, params, custos] = await Promise.all([
        listarFasesAvancado(this.estudo.id, 'receita'),
        listarTipologiasCatalogo(this.estudo.id),
        buscarCronogramaAvancado(this.estudo.id),
        buscarParametrosAvancado(this.estudo.id),
        listarCustosAvancado(this.estudo.id).catch(() => null),
      ]);
      this.ilegivel = algumaFalhou(fases, tipologias, crono, params);
      this.custosFalhou = !custos || !!custos.erro;
      this.custos = this.custosFalhou ? [] : (custos.dados || []);
      if (!fases?.erro) this.fases = fases.dados || [];
      if (!tipologias?.erro) this.tipologias = tipologias.dados || [];
      if (!crono?.erro) this.crono = crono.dados || [];
      if (!params?.erro) this.dataInicio = params.data_inicio_projeto ?? null;
    } catch (e: any) {
      this.ilegivel = true;
      urbiVerso.notificar(e?.message || 'Erro ao carregar receitas', 'erro');
    }
    this.carregando = false;
  }

  private _tip(id: any): any {
    return this.tipologias.find((t) => Number(t.id) === Number(id));
  }

  // #584: o campo "Deflator de preço da área aberta" (#462) foi RETIRADO da
  // tela por decisão do autor — não há mais `_deflatorPct()`,
  // `_renderDeflatorAreaAberta()` nem `_salvarDeflatorAreaAberta`. A área
  // aberta passa a valer preço cheio em toda a cadeia de VGV
  // (`frontend/fluxo-shared.ts`, `vgvUnitarioTipologia`).

  /**
   * Saldo global de unidades: quantidade do catálogo − Σ de todas as alocações
   * (todas as fases). Usado para checar disponibilidade ao adicionar/trocar tipologia.
   * #52: saldo agrega todas as fases para não exceder o total do catálogo.
   * A permuta física NÃO desconta: as unidades permutadas em Custos saem de
   * dentro destas alocações (é como o motor as lê) — mesma regra do backend
   * (`saldoTipologiaNoEstudo`).
   */
  private _saldo(tipologiaId: any): number {
    const tip = this._tip(tipologiaId);
    if (!tip) return 0;
    let usado = 0;
    for (const fase of this.fases) {
      for (const a of (fase.alocacoes || [])) {
        if (Number(a.tipologia_id) === Number(tipologiaId)) {
          usado += n(a.unidades);
        }
      }
    }
    return n(tip.quantidade) - usado;
  }

  private _vgvFase(fase: any): number {
    return (fase.alocacoes || []).reduce((s: number, a: any) => {
      const tip = this._tip(a.tipologia_id);
      // Preço PRÓPRIO da alocação (`a.preco_m2`), área da tipologia (fechada +
      // aberta, as duas a preço cheio desde a #584) — reusa a fórmula canônica
      // de `vgvTipologia` em vez de duplicá-la.
      return s + vgvTipologia({ ...tip, preco_m2: a.preco_m2, quantidade: a.unidades });
    }, 0);
  }

  /**
   * Permuta física por Grupo — quantas unidades saem para a permuta e quantas
   * sobram à venda, com a mesma reserva do motor do fluxo. Calculada uma vez
   * por render (as alocações mudam a cada edição).
   */
  private _permuta: Map<number, PermutaDoGrupo> = new Map();

  render() {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando receitas..."></urbi-loading>`;
    if (this.ilegivel) return avisoLeitura('as receitas deste estudo');
    this._permuta = permutaPorGrupo(this.fases, this.tipologias, this.custos);
    const semCatalogo = this.tipologias.length === 0;
    return html`
      ${this.custosFalhou ? html`
        <div class="aviso-cat aviso-permuta">
          <urbi-banner variante="alerta">
            Não foi possível ler os Custos deste estudo: a permuta física não está descontada dos Grupos abaixo. Recarregue a aba para tentar de novo.
          </urbi-banner>
        </div>` : nothing}
      ${semCatalogo ? html`
        <div class="aviso-cat">
          <urbi-banner variante="info">
            Nenhuma tipologia no catálogo. Cadastre as tipologias em <b>Empreendimento → Tipologias</b> antes de alocar vendas.
          </urbi-banner>
        </div>` : nothing}
      ${this.fases.length === 0 ? html`
        <urbi-estado-vazio icone="fa-solid fa-layer-group" mensagem="Nenhum grupo definido"></urbi-estado-vazio>` : nothing}
      <div class="cards">
        ${this.fases.map((f) => this._renderFase(f))}
      </div>
      ${this.editavel ? html`
        <div class="add-linha">
          <urbi-botao variante="secundario" icone="fa-solid fa-plus" @click=${this._adicionarFase}>
            Adicionar Grupo
          </urbi-botao>
          <!-- #585 (revisor externo, rodada 6): esta nota é da #477 e dizia que
               cada Grupo tem "juros de tabela próprios", recomendando dois
               Grupos para Residencial × Não residencial. Deixou de ser verdade:
               a taxa é UMA por estudo. Manter a frase mandaria o usuário criar
               Grupos esperando taxas independentes que o cálculo não representa
               mais — orientação que a própria aba Financeiro contradiz. O que
               sobreviveu da #477 é o resto, que continua valendo. -->
          <span class="sec nota-regime-comercial">
            Cada Grupo tem sua própria absorção e plano de pagamento — para dois regimes comerciais
            diferentes (ex.: Residencial × Não residencial), crie dois Grupos. Os
            <strong>juros de tabela</strong>, porém, são um valor único do estudo, em
            <strong>Financeiro</strong>: valem igual para todos os Grupos.
          </span>
        </div>` : nothing}
      ${this.modalAbs ? this._renderModalAbsorcao() : nothing}
      ${this.confirmAbs ? this._renderConfirmAbsorcao() : nothing}
      ${this.modalPag ? this._renderModalPagamento() : nothing}
      ${this.confirmRemover ? this._renderConfirmRemover() : nothing}
    `;
  }

  // ── Card da fase ──

  private _renderFase(f: any): TemplateResult {
    const dis = !this.editavel;
    const vgv = this._vgvFase(f);
    const ramoLegado = ramoLegadoDeRecebiveis(f?.fluxo_pagamento);
    this._avisarRamoLegadoSeNecessario(f, ramoLegado);
    return html`
      <urbi-card titulo=${f.nome || 'Grupo sem nome'} data-grupo=${f.id}>
        <!-- O clique que abre e fecha o urbi-card está no cartão INTEIRO (campo de
             dentro incluído): digitar no nome ou numa alocação recolheria o grupo.
             Parar a propagação aqui deixa o cabeçalho do cartão como único
             gatilho do recolher. -->
        <div class="corpo-grupo" @click=${(e: Event) => e.stopPropagation()}>
        <div class="card-cab">
          <urbi-input class="nome" ?desabilitado=${dis}
            .valor=${this.draftNome[f.id] ?? (f.nome || '')}
            placeholder="Nome do grupo"
            @urbi:input-change=${(e: CustomEvent) => this._editarNome(f, e.detail.valor)}
          ></urbi-input>
          ${!dis && this._nomeSujo(f) ? html`
            <urbi-botao variante="primario" pequeno icone="fa-solid fa-check"
              @click=${() => this._salvarNome(f)}>Salvar</urbi-botao>` : nothing}
          <span class="espaco"></span>
          <!-- Com o grupo recolhido as duas leituras ficam fora da vista: o que
               está pendente aparece aqui, no cabeçalho. -->
          ${this._aplicado(f, 'absorcao') ? nothing : html`
            <urbi-badge cor="alerta" class="pendente-absorcao">Absorção não definida</urbi-badge>`}
          ${this._aplicado(f, 'fluxo') ? nothing : html`
            <urbi-badge cor="alerta" class="pendente-pagamento">Fluxo de pagamento não definido</urbi-badge>`}
          <!-- #458: torna visível qual motor de recebíveis esta linha usa —
               hoje a escolha é invisível, decidida só pela forma do JSON
               (Array.isArray(fp?.componentes), o mesmo teste que
               recebimentoBrutoMensal faz em fluxo-caixa-motor.ts). -->
          ${ramoLegado ? html`
            <urbi-badge cor="alerta" title="Plano não migrado: enquanto ele estiver assim, o cálculo usa o modelo antigo — sem os juros de tabela do estudo. Abra Fluxo de Pagamento e clique em Aplicar.">
              Plano não migrado
            </urbi-badge>` : nothing}
          ${!dis ? html`
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover grupo'} title="Remover grupo"
              @click=${() => { this.confirmRemover = { tipo: 'fase', fase: f }; }}></urbi-botao>` : nothing}
        </div>
        <urbi-prosa papel="dica" class="resumo-grupo">${this._resumoGrupo(f, vgv)}</urbi-prosa>

        ${this._renderTabelaAlocacoes(f, dis)}

        <div class="rodape-tip">
          ${!dis ? html`
            <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-plus"
              ?desabilitado=${this._tipologiasDisponiveis(f).length === 0}
              @click=${() => this._adicionarAlocacao(f)}>Adicionar tipologia</urbi-botao>` : nothing}
          <span class="espaco"></span>
          ${this._renderTotaisFase(f, vgv)}
        </div>
        </div>

        <urbi-grid slot="detalhe" min="300px" class="leituras-grupo" @click=${(e: Event) => e.stopPropagation()}>
          ${this._renderLeituraAbsorcao(f)}
          ${this._renderLeituraPagamento(f)}
        </urbi-grid>
      </urbi-card>
    `;
  }

  /** "176 unidades · VGV R$ 110.697.600,00" — o cabeçalho do grupo. */
  private _resumoGrupo(f: any, vgv: number): string {
    const un = (f.alocacoes || []).reduce((s: number, a: any) => s + n(a.unidades), 0);
    const lote = this.estudo?.tipo_empreendimento === 'loteamento';
    const rotulo = lote ? (un === 1 ? 'lote' : 'lotes') : (un === 1 ? 'unidade' : 'unidades');
    return `${un} ${rotulo} · VGV ${fmtR$(vgv)}`;
  }

  // ── Leituras do grupo: o que está gravado, sem abrir a janela ──

  private _botaoEditar(rotulo: string, abrir: () => void): TemplateResult {
    // O clique não sobe até o cartão: abrir a janela não recolhe o grupo.
    return html`
      <urbi-botao variante="secundario" pequeno icone=${this.editavel ? 'fa-solid fa-pen' : 'fa-solid fa-eye'}
        .ariaLabel=${`${this.editavel ? 'Editar' : 'Ver'} ${rotulo}`}
        @click=${(e: Event) => { e.stopPropagation(); abrir(); }}>${this.editavel ? 'Editar' : 'Ver'}</urbi-botao>`;
  }

  private _renderLeituraAbsorcao(f: any): TemplateResult {
    const l = leituraAbsorcao(f.absorcao, this.crono, this.dataInicio);
    return html`
      <urbi-stack class="leitura-absorcao">
        <urbi-linha justificar="entre" alinhar="centro">
          <urbi-prosa papel="secao">Absorção de vendas deste grupo</urbi-prosa>
          ${this._botaoEditar('a absorção de vendas', () => this._abrirAbsorcao(f))}
        </urbi-linha>
        ${l.estado === 'nao_definida' ? html`
          <urbi-linha alinhar="centro">
            <urbi-badge cor="alerta">Não definida</urbi-badge>
            <urbi-prosa papel="dica" inline>${this.editavel ? 'Abra Editar e aplique a absorção deste grupo' : 'A absorção deste grupo ainda não foi aplicada'}: sem ela o grupo não vende no fluxo.</urbi-prosa>
          </urbi-linha>` : html`
          <urbi-prosa papel="dica">
            ${l.duracaoMeses > 0
              ? `Vendas a partir de ${l.inicio}, por ${l.duracaoMeses} ${l.duracaoMeses === 1 ? 'mês' : 'meses'}.`
              : 'Defina o cronograma para ver a janela de vendas.'}
            Correção de estoque: ${l.correcaoEstoque ? 'sim' : 'não'}.
          </urbi-prosa>
          ${l.uniforme ? html`
            <urbi-badge cor="info" class="curva-uniforme">Vendas distribuídas por igual na janela</urbi-badge>` : nothing}
          ${l.preLancamentoSemFase > 0 ? html`
            <urbi-prosa papel="dica" class="pre-sem-fase">O Grupo traz ${fmtPct(l.preLancamentoSemFase)} de Pré-lançamento gravados, mas o Cronograma não tem essa fase: esse percentual não entra nas vendas e o Pós-chaves já o desconta. Aplicar a janela o zera.</urbi-prosa>` : nothing}
          ${l.curvaPropria ? html`
            <urbi-badge cor="info" class="curva-propria">
              Curva própria (${l.curvaPropria.modo}${l.curvaPropria.pontos ? `, ${l.curvaPropria.pontos} meses` : ''})
            </urbi-badge>` : html`
            <urbi-grid min="120px" class="faixas-absorcao">
              ${l.faixas.map((fx) => html`
                <urbi-kpi rotulo=${fx.rotulo} .valor=${fmtPct(fx.pct)} formato="texto"
                  title=${fx.derivado ? `${fx.periodo} — o que resta para fechar 100%` : fx.periodo}></urbi-kpi>`)}
            </urbi-grid>`}
          ${l.meses.length > 0 ? html`
            <urbi-grafico-colunas class="curva-absorcao" titulo="Vendas por mês" formato="porcentagem" legenda="nunca" altura="140px"
              .categorias=${l.meses.map((m) => m.rotulo)}
              .series=${[{ rotulo: 'Vendido no mês', valores: l.meses.map((m) => m.pct) }]}></urbi-grafico-colunas>` : nothing}`}
      </urbi-stack>`;
  }

  private _renderLeituraPagamento(f: any): TemplateResult {
    const l = leituraPagamento(f.fluxo_pagamento, n(this.estudo?.juros_tabela_aa_padrao));
    return html`
      <urbi-stack class="leitura-pagamento">
        <urbi-linha justificar="entre" alinhar="centro">
          <urbi-prosa papel="secao">Fluxo de pagamento deste grupo</urbi-prosa>
          ${this._botaoEditar('o fluxo de pagamento', () => this._abrirPagamento(f))}
        </urbi-linha>
        ${l.estado === 'nao_definido' ? html`
          <urbi-linha alinhar="centro">
            <urbi-badge cor="alerta">Não definido</urbi-badge>
            <urbi-prosa papel="dica" inline>${this.editavel ? 'Abra Editar e aplique o plano de pagamento deste grupo.' : 'O plano de pagamento deste grupo ainda não foi aplicado.'}</urbi-prosa>
          </urbi-linha>` : l.estado === 'plano_antigo' ? html`
          <urbi-linha alinhar="centro">
            <urbi-badge cor="alerta">Plano antigo</urbi-badge>
            <urbi-prosa papel="dica" inline>Plano antigo, reabra${this.editavel ? '' : ' (com permissão de edição)'} e aplique: enquanto estiver assim o cálculo usa o modelo antigo, sem os juros de tabela do estudo.</urbi-prosa>
          </urbi-linha>` : html`
          <urbi-grid min="120px" class="partes-pagamento">
            ${l.partes.map((p) => html`
              <urbi-kpi rotulo=${p.rotulo} .valor=${fmtPct(p.pct)} formato="texto"
                title=${p.detalhes.join(' · ')}></urbi-kpi>`)}
          </urbi-grid>
          <urbi-stack class="detalhes-pagamento">
            ${l.partes.map((p) => html`
              <urbi-prosa papel="dica">${p.rotulo}: ${p.detalhes.join(' · ')}</urbi-prosa>`)}
          </urbi-stack>`}
      </urbi-stack>`;
  }

  /**
   * Totais do Grupo. Com permuta física, o que vai para a permuta sai do que
   * se vende: o rodapé mostra as unidades em permuta, as que sobram à venda e
   * o VGV à venda — o mesmo VGV vendável que o fluxo de caixa usa.
   */
  private _renderTotaisFase(f: any, vgv: number): TemplateResult {
    const p = this._permuta.get(Number(f.id));
    if (!p || p.permutadas <= 0) {
      return html`<span><span class="total-rotulo">VGV do grupo</span><span class="total-valor">${fmtR$(vgv)}</span></span>`;
    }
    const un = this.estudo?.tipo_empreendimento === 'loteamento' ? 'lotes' : 'unidades';
    return html`
      <span><span class="total-rotulo">Alocado</span><span class="total-valor">${p.unidades} ${un}</span></span>
      <span><span class="total-rotulo">Em permuta física</span><span class="total-valor">${p.permutadas} ${un} · ${fmtR$(p.vgvPermuta)}</span></span>
      <span><span class="total-rotulo">À venda</span><span class="total-valor">${p.aVenda} ${un}</span></span>
      <span><span class="total-rotulo">VGV à venda</span><span class="total-valor">${fmtR$(p.vgvAVenda)}</span></span>`;
  }

  /** Tipologias com saldo > 0 (agregado por todas as fases; para novas alocações). */
  private _tipologiasDisponiveis(_fase: any): any[] {
    return this.tipologias.filter((t) => this._saldo(t.id) > 0);
  }

  private _renderTabelaAlocacoes(f: any, dis: boolean): TemplateResult {
    const alocacoes = f.alocacoes || [];
    if (alocacoes.length === 0) {
      return html`<p class="sec">Nenhuma alocação — adicione a primeira.</p>`;
    }
    const lote = this.estudo?.tipo_empreendimento === 'loteamento';
    // #1030: wrapper com rolagem lateral — as colunas fixas somam ~970px e, sem
    // ele, o card do Grupo cortava preço, unidades e o botão de remover no celular.
    return html`
      <div class="aloc-rolagem">
      <table class="aloc">
        <colgroup>
          <col class="c-tipo">
          <col class="c-area">
          <col class="c-total">
          <col class="c-un">
          <col class="c-saldo">
          <col class="c-preco">
          <col class="c-punit">
          <col class="c-ptotal">
          ${dis ? nothing : html`<col class="c-acao">`}
        </colgroup>
        <thead>
          <tr>
            <th>${lote ? 'Lote' : 'Tipologia'}</th>
            <th class="num">Área privativa</th>
            <th class="num">Total</th>
            <th class="num">Unidades</th>
            <th class="num">Saldo</th>
            <th class="num">Preço / m²</th>
            <th class="num">Preço unitário</th>
            <th class="num">VGV</th>
            ${dis ? nothing : html`<th></th>`}
          </tr>
        </thead>
        <tbody>
          ${alocacoes.map((a: any) => this._renderAlocacao(f, a, dis))}
        </tbody>
      </table>
      </div>
    `;
  }

  private _renderAlocacao(f: any, a: any, dis: boolean): TemplateResult {
    const tip = this._tip(a.tipologia_id);
    const area = n(tip?.area_privativa_m2);
    // Preço PRÓPRIO da alocação (`a.preco_m2`) sobre a área fechada + aberta,
    // as duas a preço cheio (#584) — reusa `vgvTipologia` em vez de duplicar a
    // fórmula. `area` (fechada, sozinha) segue sendo o que a coluna de m²
    // exibe — não muda de significado.
    const precoUnit = vgvTipologia({ ...tip, preco_m2: a.preco_m2, quantidade: 1 });
    const precoTotal = vgvTipologia({ ...tip, preco_m2: a.preco_m2, quantidade: n(a.unidades) });
    // #170: as unidades da tipologia cascateiam pelas fases. "Total" é o que
    // ainda estava disponível ao chegar nesta linha (catálogo − vendido acima);
    // "Saldo" é esse total menos as unidades vendidas na própria linha.
    const total = totalAntesAlocacao(this.fases, this.tipologias, a.id, a.tipologia_id);
    const saldo = total - n(a.unidades);
    const permutadas = this._permuta.get(Number(f.id))?.porAlocacao.get(Number(a.id)) ?? 0;
    // Opções: a atual, mais os destinos cujo saldo comporta as unidades desta
    // alocação — a regra com que o servidor aceita a troca.
    const opcoes = tipologiasDestinoAlocacao(this.fases, this.tipologias, a)
      .map((t) => ({ valor: String(t.id), rotulo: t.nome || 'Sem nome' }));
    return html`
      <tr>
        <td class="tipo">
          ${keyed(`${a.id}:${this._versaoAloc}`, html`<urbi-select .valor=${String(a.tipologia_id)} .opcoes=${opcoes} ?desabilitado=${dis}
            @urbi:select-change=${(e: CustomEvent) => this._salvarAlocacao(f, a, { tipologia_id: Number(e.detail.valor) })}
          ></urbi-select>`)}
        </td>
        <td class="num">${area ? fmtM2(area) : '—'}</td>
        <td class="num">${tip ? total : '—'}</td>
        <td class="num">
          <viab-num casas-decimais="0" ?desabilitado=${dis}
            .valor=${a.unidades !== null && a.unidades !== undefined ? Number(a.unidades) : null}
            @urbi:input-numero-change=${(e: CustomEvent) => this._salvarAlocacao(f, a, { unidades: e.detail.valor ?? 0 })}
          ></viab-num>
          ${permutadas > 0 ? html`<div class="em-permuta" title=${`${permutadas} em permuta física`}>${permutadas} em permuta</div>` : nothing}
        </td>
        <td class="num"><span class="saldo ${saldo <= 0 ? 'zero' : ''}">${saldo}</span></td>
        <td class="num">
          <viab-num sufixo="R$/m²" ?desabilitado=${dis}
            .valor=${a.preco_m2 !== null && a.preco_m2 !== undefined ? Number(a.preco_m2) : null}
            @urbi:input-numero-change=${(e: CustomEvent) => this._salvarAlocacao(f, a, { preco_m2: e.detail.valor ?? 0 })}
          ></viab-num>
        </td>
        <td class="num">${fmtR$(precoUnit, false)}</td>
        <td class="num">${fmtR$(precoTotal, false)}</td>
        ${dis ? nothing : html`
          <td class="num">
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover tipologia do grupo'} title="Remover tipologia do grupo"
              @click=${() => { this.confirmRemover = { tipo: 'alocacao', fase: f, aloc: a }; }}></urbi-botao>
          </td>`}
      </tr>
    `;
  }

  // ── CRUD ──

  private _adicionarFase = async () => {
    try {
      const res = avisarSeGravou(this, ['receitas'], await criarFaseAvancado(this.estudo.id, { tipo: 'receita' }));
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao criar grupo', 'erro'); return; }
      const criada = { ...res, alocacoes: res.alocacoes || [] };
      this.fases = [...this.fases, await this._nascerCanonico(criada)];
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao criar grupo', 'erro');
    }
  };

  private async _salvarFase(f: any, dados: Record<string, any>) {
    try {
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(this.estudo.id, f.id, dados));
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao salvar', 'erro'); return; }
      this.fases = this.fases.map((x) => (x.id === f.id ? { ...x, ...dados } : x));
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar', 'erro');
    }
  }

  // #51 — edição do nome sem persistir a cada tecla (evita sync que apaga letras).
  private _editarNome(f: any, valor: string) {
    this.draftNome = { ...this.draftNome, [f.id]: valor };
  }

  private _nomeSujo(f: any): boolean {
    const d = this.draftNome[f.id];
    return d !== undefined && d !== (f.nome || '');
  }

  private async _salvarNome(f: any) {
    const valor = this.draftNome[f.id];
    if (valor === undefined) return;
    await this._salvarFase(f, { nome: valor });
    const { [f.id]: _descartado, ...resto } = this.draftNome;
    this.draftNome = resto;
    urbiVerso.notificar('Nome do grupo salvo.', 'sucesso');
  }

  // #49 — estado "aplicado" (verde) por fase, guardado no próprio JSON da seção.
  private _aplicado(f: any, tipo: 'absorcao' | 'fluxo'): boolean {
    return tipo === 'absorcao'
      ? Boolean(f.absorcao?.aplicado)
      : Boolean(f.fluxo_pagamento?.aplicado);
  }

  /**
   * #458: `console.warn` no ramo legado, nomeando a linha — mesma dupla de
   * sinais que a issue pede (badge + warn), do mesmo lado (a tela sabe qual
   * Grupo está em qual ramo sem precisar chamar o motor). Deduplicado por
   * `f.id`: dispara uma vez por Grupo por sessão de tela, não a cada render.
   */
  private _avisarRamoLegadoSeNecessario(f: any, ramoLegado: boolean): void {
    if (!ramoLegado || f?.id === undefined || this._avisadoRamoLegado.has(f.id)) return;
    this._avisadoRamoLegado.add(f.id);
    console.warn(
      `viab-fluxo-receitas: Grupo "${f?.nome || f?.id}" (fase ${f?.id}) ainda está no ramo ` +
      'legado de recebíveis (fluxo_pagamento sem componentes) — abra "Fluxo de Pagamento" e ' +
      'aplique para migrar ao modelo de safras.',
    );
  }

  private async _adicionarAlocacao(f: any) {
    const disponiveis = this._tipologiasDisponiveis(f);
    if (disponiveis.length === 0) { urbiVerso.notificar('Sem tipologias com saldo neste grupo.', 'alerta'); return; }
    try {
      const res = avisarSeGravou(this, ['receitas'], await criarAlocacao(this.estudo.id, f.id, { tipologia_id: disponiveis[0].id, unidades: 0 }));
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao criar alocação', 'erro'); return; }
      this.fases = this.fases.map((x) =>
        x.id === f.id ? { ...x, alocacoes: [...(x.alocacoes || []), res] } : x);
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao criar alocação', 'erro');
    }
  }

  private async _salvarAlocacao(f: any, a: any, dados: Record<string, any>) {
    const id = Number(a.id);
    if (dados.preco_m2 !== undefined) this._edicoesPreco.set(id, (this._edicoesPreco.get(id) ?? 0) + 1);
    const edicoesAntes = this._edicoesPreco.get(id) ?? 0;
    try {
      const res = avisarSeGravou(this, ['receitas'], await atualizarAlocacao(this.estudo.id, f.id, a.id, dados));
      if (res?.erro) { this._versaoAloc++; urbiVerso.notificar(res.mensagem || 'Erro ao salvar', 'erro'); return; }
      // Da resposta só vem o preço/m² que o servidor grava na troca de
      // tipologia, e só se o preço não foi editado depois deste pedido; o
      // resto segue o que foi digitado.
      const doServidor = camposDoServidorNaAlocacao(dados, res, (this._edicoesPreco.get(id) ?? 0) !== edicoesAntes);
      this.fases = this.fases.map((x) =>
        x.id === f.id
          ? { ...x, alocacoes: x.alocacoes.map((y: any) => (y.id === a.id ? { ...y, ...dados, ...doServidor } : y)) }
          : x);
    } catch (e: any) {
      this._versaoAloc++;
      urbiVerso.notificar(e?.message || 'Erro ao salvar', 'erro');
    }
  }

  private _renderConfirmRemover(): TemplateResult {
    const c = this.confirmRemover!;
    const rotulo = c.tipo === 'fase'
      ? `o grupo "${c.fase.nome || 'sem nome'}" e todas as suas alocações`
      : `a alocação de "${this._tip(c.aloc?.tipologia_id)?.nome || 'tipologia'}"`;
    return html`
      <urbi-modal title="Remover" maxWidth="420px" @urbi-modal:close=${() => this.confirmRemover = null}>
        <p>Remover ${rotulo}?</p>
        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.confirmRemover = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemocao}>Remover</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _confirmarRemocao = async () => {
    const c = this.confirmRemover!;
    this.confirmRemover = null;
    try {
      if (c.tipo === 'fase') {
        const res = avisarSeGravou(this, ['receitas'], await removerFaseAvancado(this.estudo.id, c.fase.id));
        if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover', 'erro'); return; }
        this.fases = this.fases.filter((x) => x.id !== c.fase.id);
      } else {
        const res = avisarSeGravou(this, ['receitas'], await removerAlocacao(this.estudo.id, c.fase.id, c.aloc.id));
        if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover', 'erro'); return; }
        this.fases = this.fases.map((x) =>
          x.id === c.fase.id ? { ...x, alocacoes: x.alocacoes.filter((y: any) => y.id !== c.aloc.id) } : x);
      }
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao remover', 'erro');
    }
  };

  // ─────────────────────────────────────────────────────────────────
  // Modal "Absorção de Vendas" (Distribuído — 3 ou 4 períodos conforme o
  // Cronograma tem Pré-lançamento ou não, #330/#347; pós-obra derivado)
  // ─────────────────────────────────────────────────────────────────

  // #347: a fase Pré-lançamento é opcional (#330) — sem ela no Cronograma,
  // `faixasAbsorcao` devolve uma faixa vazia (fim < início) e `absorcaoMensal`
  // simplesmente não espalha esse % em lugar nenhum. Um `pre_lancamento_pct`
  // legado > 0 nesse cenário é % de venda que desaparece em silêncio — por
  // isso a linha some da tela (não só desabilita) e o valor é zerado ao abrir.
  private _temPreLancamento(): boolean {
    return this.crono.some((e) => e.evento === 'pre_lancamento');
  }

  private _abrirAbsorcao(f: any) {
    this.absForm = formularioAbsorcao(f.absorcao, this._temPreLancamento());
    this.modalErro = '';
    this.confirmAbs = null;
    this.modalAbs = f;
  }

  /**
   * O que será gravado. #431: já não é "o formulário renderizado como JSON" —
   * é `absorcaoParaSalvar`, que devolve o persistido verbatim quando os blocos
   * não mudaram. A tabela derivada e o gráfico leem daqui de propósito: eles
   * mostram o que vai ser salvo, não uma projeção parecida.
   */
  private _absorcaoJson(): any {
    return absorcaoParaSalvar(this.absForm!, this.modalAbs?.absorcao);
  }

  private _renderModalAbsorcao(): TemplateResult {
    const f = this.absForm!;
    const dis = !this.editavel;
    // #431: a curva própria que este formulário não sabe desenhar. Enquanto o
    // usuário não editar bloco nenhum ela sobrevive ao "Aplicar"; se editar,
    // ela é substituída — e é por isso que o aviso existe.
    const curva = curvaNaoRepresentavel(this.modalAbs?.absorcao);
    const temPre = this._temPreLancamento();
    const faixas = faixasAbsorcao(this.crono);
    const posDerivado = pctPosChavesDerivado(this._absorcaoJson().blocos);
    const erroAbs = erroFormularioAbsorcao(f);
    // rot: formata o rótulo de período; retorna '—' para faixas vazias (fim < inicio).
    const rot = (fx?: { inicio: number; fim: number }) =>
      fx && fx.fim >= fx.inicio ? rotuloPeriodo(this.dataInicio, fx.inicio, fx.fim - fx.inicio + 1) : '—';
    return html`
      <urbi-modal title="Absorção de vendas" maxWidth="820px" @urbi-modal:close=${() => this.modalAbs = null}>
        <p class="sec">Distribuído em ${temPre ? '4' : '3'} períodos — ${temPre ? 'Pré-lançamento, ' : ''}Lançamento, Obra e Pós-chaves (calculado automaticamente). Os períodos vêm do Cronograma.</p>
        <div class="abs-grid">
          <div>
            <table class="abs">
              <thead><tr><th>Período</th><th>% Vendido</th></tr></thead>
              <tbody>
                ${temPre ? html`
                <tr>
                  <td>Pré-lançamento<br /><span class="sec">${rot(faixas?.pre_lancamento)}</span></td>
                  <td><viab-num sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${f.pre_lancamento_pct}
                    @urbi:input-numero-change=${(e: CustomEvent) => this.absForm = { ...f, pre_lancamento_pct: e.detail.valor ?? 0 }}></viab-num></td>
                </tr>` : nothing}
                <tr>
                  <td>Lançamento<br /><span class="sec">${rot(faixas?.lancamento)}</span></td>
                  <td><viab-num sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${f.lancamento_pct}
                    @urbi:input-numero-change=${(e: CustomEvent) => this.absForm = { ...f, lancamento_pct: e.detail.valor ?? 0 }}></viab-num></td>
                </tr>
                <tr>
                  <td>Durante a obra<br /><span class="sec">${rot(faixas?.obra)}</span></td>
                  <td><viab-num sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${f.obra_pct}
                    @urbi:input-numero-change=${(e: CustomEvent) => this.absForm = { ...f, obra_pct: e.detail.valor ?? 0 }}></viab-num></td>
                </tr>
                <tr>
                  <!-- #348: "Pós-chaves" — janela COMERCIAL, sem relação com a
                       duração da fase "Pós-obras" do Cronograma (#328), que é
                       livre e serve de âncora de CUSTO. Nomes parecidos, dois
                       conceitos diferentes — não confundir. -->
                  <!-- A janela Pós-chaves dura 12 meses fixos (#998): não há
                       campo para editá-la, e ela não muda com a duração de
                       "Pós-obras" do Cronograma. -->
                  <td>Pós-chaves<br /><span class="sec">${rot(faixas?.pos_chaves)}</span></td>
                  <td><span class="derivado">${fmtPctEntrada(posDerivado)}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="abs-grafico">${this._graficoAbsorcao()}</div>
        </div>

        ${curva ? html`
          <urbi-banner variante="alerta">
            Este Grupo tem uma curva de absorção própria (modo "${curva.modo}"${curva.pontos
              ? html`, ${curva.pontos} ponto${curva.pontos === 1 ? '' : 's'} mensais`
              : nothing}) que este formulário não sabe desenhar — por isso os
            percentuais acima aparecem zerados. Aplicar sem mexer neles
            <strong>preserva a curva</strong>. Editar qualquer percentual a
            <strong>substitui</strong> pelos períodos distribuídos, e não há como
            recriá-la por aqui.
          </urbi-banner>` : nothing}
        ${erroAbs ? html`<urbi-banner variante="erro">${erroAbs}</urbi-banner>` : nothing}
        ${this.modalErro && this.modalErro !== erroAbs ? html`<urbi-banner variante="erro">${this.modalErro}</urbi-banner>` : nothing}

        <div class="modal-rodape">
          <span class="sec">Correção de estoque</span>
          <span class="badges-par">
            <urbi-badge cor="info" interativo ?ativo=${!f.correcao_estoque}
              @click=${() => { if (!dis) this.absForm = { ...f, correcao_estoque: false }; }}>Não</urbi-badge>
            <urbi-badge cor="info" interativo ?ativo=${f.correcao_estoque}
              @click=${() => { if (!dis) this.absForm = { ...f, correcao_estoque: true }; }}>Sim</urbi-badge>
          </span>
          <span class="espaco"></span>
          <urbi-botao variante="secundario" @click=${() => this.modalAbs = null}>Cancelar</urbi-botao>
          ${!dis ? html`
            <urbi-botao variante="primario" ?desabilitado=${Boolean(erroAbs)}
              ?carregando=${this.aplicando} @click=${this._aplicarAbsorcao}>Aplicar</urbi-botao>` : nothing}
        </div>
      </urbi-modal>
    `;
  }

  /** Gráfico de absorção acumulada (SVG linha + área). */
  private _graficoAbsorcao(): TemplateResult {
    const r = absorcaoMensal(this._absorcaoJson(), this.crono);
    if (!r || r.pcts.length === 0) {
      return html`<p class="sec">Defina o cronograma para visualizar a absorção.</p>`;
    }
    const W = 420; const H = 240; const padL = 34; const padB = 22; const padT = 10; const padR = 8;
    const gw = W - padL - padR; const gh = H - padT - padB;
    let acc = 0;
    const acum = r.pcts.map((p) => { acc += p; return Math.min(acc, 100); });
    const nPts = acum.length;
    const x = (i: number) => padL + (nPts <= 1 ? 0 : (i / (nPts - 1)) * gw);
    const y = (v: number) => padT + (1 - v / 100) * gh;
    const linha = acum.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const area = `${linha} L${x(nPts - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
    const corLinha = 'var(--cor-primaria-solida)';
    const corTexto = 'var(--cor-texto-sec)';
    const ticksY = [0, 25, 50, 75, 100];
    const passoX = Math.max(1, Math.round(nPts / 6));
    const ticksX: number[] = [];
    for (let i = 0; i < nPts; i += passoX) ticksX.push(i);
    return html`
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Absorção acumulada">
        ${ticksY.map((t) => svg`
          <line x1=${padL} y1=${y(t)} x2=${W - padR} y2=${y(t)} stroke="var(--cor-borda-sutil)" stroke-width="1" />
          <text x=${padL - 6} y=${y(t) + 3} font-size="9" fill=${corTexto} text-anchor="end">${t}%</text>`)}
        ${ticksX.map((i) => svg`
          <text x=${x(i)} y=${H - 6} font-size="9" fill=${corTexto} text-anchor="middle">
            ${rotuloMesRelativo(this.dataInicio, r.inicio + i)}
          </text>`)}
        <path d=${area} fill=${corLinha} opacity="0.12" />
        <path d=${linha} fill="none" stroke=${corLinha} stroke-width="2" />
      </svg>
    `;
  }

  /**
   * #431: porta de entrada do "Aplicar". Se esta aplicação for substituir uma
   * curva que o formulário não sabe recriar, ela PARA aqui e pede confirmação
   * explícita — o mesmo padrão de `confirmRemoverProduto` em tela-premissas.ts.
   * Nos demais casos segue direto, porque não há o que confirmar.
   */
  private _aplicarAbsorcao = async () => {
    const substitui = absorcaoSubstituiCurva(this.absForm!, this.modalAbs?.absorcao);
    if (substitui) { this.confirmAbs = substitui; return; }
    await this._gravarAbsorcao();
  };

  private _renderConfirmAbsorcao(): TemplateResult {
    const c = this.confirmAbs!;
    return html`
      <urbi-modal title="Substituir a curva de absorção?" maxWidth="480px"
        @urbi-modal:close=${() => this.confirmAbs = null}>
        <p>Este Grupo tem uma curva própria (modo "${c.modo}"${c.pontos
          ? html`, com ${c.pontos} ponto${c.pontos === 1 ? '' : 's'} mensais`
          : nothing}). Aplicar os percentuais editados a substitui pelos períodos
          distribuídos, e <strong>não há como recriá-la por esta tela</strong>.</p>
        <div class="modal-rodape">
          <span class="espaco"></span>
          <urbi-botao variante="secundario" @click=${() => this.confirmAbs = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" ?carregando=${this.aplicando}
            @click=${() => { this.confirmAbs = null; void this._gravarAbsorcao(); }}>Substituir</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private async _gravarAbsorcao(): Promise<void> {
    this.modalErro = '';
    const invalido = erroFormularioAbsorcao(this.absForm!);
    if (invalido) { this.modalErro = invalido; return; }
    this.aplicando = true;
    try {
      // #49: `aplicado: true` (bola verde) já vem de `absorcaoParaSalvar`.
      const json = this._absorcaoJson();
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(this.estudo.id, this.modalAbs.id, { absorcao: json }));
      if (res?.erro) { this.modalErro = res.mensagem || 'Erro ao aplicar'; return; }
      this.fases = this.fases.map((x) => (x.id === this.modalAbs.id ? { ...x, absorcao: json } : x));
      this.modalAbs = null;
      urbiVerso.notificar('Absorção de vendas aplicada.', 'sucesso');
    } catch (e: any) {
      this.modalErro = e?.message || 'Erro ao aplicar';
    } finally {
      this.aplicando = false;
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Modal "Fluxo de Pagamento" (multi-linha; Repasse derivado)
  // ─────────────────────────────────────────────────────────────────

  private _abrirPagamento(f: any) {
    this.pagForm = formularioPagamentoDoPlano(f.fluxo_pagamento, this.crono);
    this.modalErro = '';
    this.modalPag = f;
  }

  // #585 — `_setJurosTabela` FOI REMOVIDO junto com o campo do modal. A taxa
  // de tabela deixou de ser do PLANO (uma por Grupo, D-Q02 da #428) e passou a
  // ser do ESTUDO: uma só, digitada em Viabilidade → Financeiro
  // (`estudos.juros_tabela_aa_padrao`), aplicada a todas as linhas de receita,
  // as existentes inclusive. Decisão do autor de 2026-08-26.

  /**
   * #850: o destino do saldo de chaves. Baixar o repasse bancário de 100% sem
   * prazo de carteira gravado preenche 120 parcelas — o prazo típico de
   * loteamento — para o plano nascer válido; o usuário troca em seguida.
   */
  private _setRepasse(campo: 'pct_banco' | 'carteira_parcelas' | 'carteira_carencia_meses', valor: number) {
    const f = this.pagForm;
    const repasse: any = { ...f.repasse, [campo]: valor };
    if (campo === 'pct_banco' && valor < 100 && repasse.carteira_parcelas === undefined) {
      repasse.carteira_parcelas = 120;
    }
    if (campo === 'pct_banco' && valor < 100 && repasse.carteira_carencia_meses === undefined) {
      repasse.carteira_carencia_meses = 0;
    }
    this.pagForm = { ...f, repasse };
  }

  /**
   * #460 — destino do resíduo de um Parcelamento "Ao longo da obra" sem prazo
   * (venda contratada no mês do marco ou depois): rolar para o Repasse
   * (`concentrado`) ou virar caixa imediato (o comportamento de sempre).
   * Escrever a chave é o que marca "o usuário escolheu" — `formularioPagamento`
   * só a propaga quando já existia no persistido (ver a nota de contrato em
   * `FormularioPagamento`).
   */
  private _setResiduoAteMarco(valor: ResiduoAteMarco) {
    this.pagForm = { ...this.pagForm, residuoAteMarco: valor };
  }

  private _setLinha(bloco: 'entrada' | 'parcelas', i: number, campo: string, valor: any) {
    const f = this.pagForm;
    const linhas = f[bloco].map((x: any, j: number) => (j === i ? { ...x, [campo]: valor } : x));
    this.pagForm = { ...f, [bloco]: linhas };
  }

  /**
   * #190/#191: nº de parcelas exibido numa linha de Parcelamento. Em "Ao longo
   * da obra" o número não é digitado nem persistido — sai do Cronograma e da
   * periodicidade da linha (`max(1, floor(duração da obra / intervalo))`), a
   * mesma conta que o motor usa para montar os vencimentos
   * (`parcelasAoLongoObra`). Trocar a periodicidade recalcula na hora: Mensal
   * numa obra de 24 meses mostra 24; Trimestral, 8. Nas demais combinações
   * (sem "ao longo da obra") segue o valor salvo, digitado pelo usuário.
   */
  private _parcelasExibidas(p: any): number {
    if (p?.ao_longo_obra) return parcelasAoLongoObra(this.crono, p?.periodicidade);
    return p?.parcelas ?? 0;
  }

  private _addLinha(bloco: 'entrada' | 'parcelas') {
    const f = this.pagForm;
    if (bloco === 'parcelas' && f.parcelas.length >= 4) return; // #105 — máximo 4
    let nova: any;
    if (bloco === 'entrada') {
      nova = { pct: 0, parcelas: 1, descontoPct: 0 };
    } else {
      // #105 — escolhe a primeira periodicidade ainda não usada
      const usadas = new Set(f.parcelas.map((p: any) => p.periodicidade));
      const disponivel = PERIODICIDADES.find((per) => !usadas.has(per)) ?? 'mensal';
      nova = { periodicidade: disponivel, parcelas: 0, ao_longo_obra: true, pct: 0 };
    }
    this.pagForm = { ...f, [bloco]: [...f[bloco], nova] };
  }

  private _delLinha(bloco: 'entrada' | 'parcelas', i: number) {
    const f = this.pagForm;
    this.pagForm = { ...f, [bloco]: f[bloco].filter((_: any, j: number) => j !== i) };
  }

  private _renderModalPagamento(): TemplateResult {
    const f = this.pagForm;
    // O plano foi gravado com componentes que o espelho (as linhas abaixo) não descreve:
    // nada do espelho é editável, para o Aplicar não descartar componentes.
    const dis = !this.editavel || f.espelhoDivergente === true;
    const repasse = pctRepasseDerivado(f);
    // #850: o destino do saldo de chaves só é editável quando há saldo e o
    // plano tem espelho (linhas de entrada/parcelamento) — num plano só
    // canônico o controle não teria efeito (`planoSoCanonico`).
    const soCanonico = planoSoCanonico(f);
    // No espelho divergente o controle aparece, desabilitado, em vez de sumir.
    const editaDestino = repasse > 0 && (!soCanonico || f.espelhoDivergente === true);
    const erroPagamento = erroFormularioPagamento(f, this.crono);
    // #585: o bloco de juros SAIU deste modal — campo, texto e o aviso de
    // "N taxas diferentes gravadas". Com uma taxa por ESTUDO não há mais o que
    // avisar: a taxa da aba Financeiro vale para todos os componentes de todas
    // as linhas, e `componentesPagamento` a aplica na leitura.
    //
    // ⚠️ O custo, declarado e aceito pelo autor: a EVI Urbitá pratica taxas
    // diferentes para Residencial × Não Residencial, e esse cenário deixou de
    // ser representável. O aviso removido existia exatamente para ele.
    //
    // Os KPIs que se movem com a taxa continuam sendo Receita Bruta, Resultado,
    // margem, VPL e TIR — NÃO o "VGV Vendável", que sai de
    // `vgvLinha(tipologias)` (área × preço) e não conhece juros.
    // #585: a taxa VIGENTE, em leitura. O campo saiu daqui, mas a grandeza
    // continua entrando no cálculo deste modal — tirar o campo E o número
    // deixaria o usuário editando um plano cujos juros ele não tem como
    // conhecer sem trocar de aba. Somente leitura, e dizendo onde se edita.
    const jurosEstudoAA = Number(this.estudo?.juros_tabela_aa_padrao) || 0;
    // #585, achado do revisor externo (rodada 5): a frase acima seria FALSA
    // numa linha cujo `fluxo_pagamento` ainda nao tem `componentes`. Essa linha
    // nao passa pelo motor canonico — `recebiveisComponentesLinha` devolve
    // `null` no guard de shape e o calculo cai no motor legado, que soma
    // entrada/parcelas/repasse SEM juros, qualquer que seja a taxa do estudo.
    //
    // ⚠️ A guarda é ANTERIOR a esta issue — idêntica na `main` (`fd7a9de`), na
    // mesma linha — e trocar o motor legado pelo canonico mudaria o TIMING dos
    // pagamentos, nao so os juros: a divergencia esta MEDIDA no teste `#458` de
    // `frontend/fluxo-caixa-motor.test.ts` (o legado paga no proprio mes da
    // venda; o canonico nunca paga antes de safra + 1). Fazer essa troca aqui
    // seria mudar, dentro de um PR sobre juros, um numero que ninguem pediu.
    //
    // Entao o que esta issue faz é o que o criterio 3 dela pede: DECLARAR o
    // caso e torna-lo VISIVEL, em vez de deixar na tela um numero que nenhum
    // campo explica — a "feature invisivel" que o proprio corpo da #585 nomeia
    // como saida inaceitavel. O fechamento do caso (persistir `componentes` na
    // criacao, ou rotear o legado pelo adaptador) é decisao de desenho do
    // autor, e esta em issue propria.
    const planoLegado = !Array.isArray(this.modalPag?.fluxo_pagamento?.componentes);
    return html`
      <urbi-modal title="Fluxo de pagamento" maxWidth="860px" @urbi-modal:close=${() => this.modalPag = null}>
        <div class="pag-grid">
          <div>
            <p class="sec juros-vigente">Juros de tabela em vigor: <strong>${fmtPct(jurosEstudoAA)} a.a.</strong>
              — valor único do estudo, editado em <strong>Viabilidade → Financeiro</strong>. Vale
              para entrada parcelada, parcelamento, repasse e carteira própria de todas as linhas de receita.</p>
            ${planoLegado ? html`
              <p class="sec plano-legado"><urbi-icone class="icone-aviso" classe="fa-solid fa-triangle-exclamation"></urbi-icone><strong>Neste Grupo os juros ainda nao estao
                valendo.</strong> O plano de pagamento dele nunca foi aplicado, entao o calculo
                usa o formato antigo, que soma entrada, parcelamento e repasse
                <strong>sem juros</strong> — qualquer que seja a taxa do estudo. Clicar em
                <strong>Aplicar</strong>, aqui embaixo, grava o plano no formato atual e poe a
                taxa do estudo em vigor nesta linha.</p>` : nothing}
            ${f.espelhoDivergente ? html`
              <p class="sec espelho-divergente"><urbi-icone class="icone-aviso" classe="fa-solid fa-triangle-exclamation"></urbi-icone><strong>O plano desta linha foi gravado com
                componentes que as linhas abaixo não descrevem.</strong> O cálculo usa os
                componentes gravados, e por isso as linhas abaixo ficam só para leitura.
                <strong>Aplicar</strong> mantém o plano como está.</p>` : nothing}
            <div class="pag-secao">
              <h4>Condições de entrada</h4>
              <p class="sec">Pagamento no ato — 1 parcela paga no mês da contratação; mais de uma
                parcela aqui é o pagamento inicial dividido, ainda começando naquele mês.</p>
              ${f.entrada.map((e: any, i: number) => html`
                <div class="pag-linha">
                  <viab-num label="% do total" sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${e.pct}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setLinha('entrada', i, 'pct', ev.detail.valor ?? 0)}></viab-num>
                  <viab-num label="Nº parcelas" sufixo="x" casas-decimais="0" ?desabilitado=${dis} .valor=${e.parcelas}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setLinha('entrada', i, 'parcelas', ev.detail.valor ?? 1)}></viab-num>
                  <!-- #227: desconto comercial — abate esta fração ANTES da formação do
                       recebível (ex.: 5% no pagamento à vista). Série própria no motor
                       (descontoComercialMensal), nunca embutida no VGV. 0 = sem desconto,
                       comportamento idêntico ao de antes desta issue. -->
                  <viab-num label="Desconto" sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${n(e.descontoPct)}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setLinha('entrada', i, 'descontoPct', ev.detail.valor ?? 0)}></viab-num>
                  ${!dis && f.entrada.length > 1 ? html`
                    <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover entrada'} title="Remover entrada"
                      @click=${() => this._delLinha('entrada', i)}></urbi-botao>` : nothing}
                </div>`)}
              ${!dis ? html`
                <urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus"
                  @click=${() => this._addLinha('entrada')}>Adicionar entrada</urbi-botao>` : nothing}
            </div>
            <div class="pag-secao">
              <h4>Parcelamento</h4>
              <p class="sec">Quantidade de parcelas mensais — "Ao longo da obra" liquida no evento
                do Cronograma (a quantidade vem de lá); sem marcar, é um prazo fixo de N parcelas.</p>
              <!-- #455: a distinção que o critério de aceite exige — Entrada é
                   % do TOTAL da venda; Sinal é % DESTE componente. -->
              <p class="sec">Sinal: um adiantamento pago no mês da contratação, em % <strong>deste
                componente</strong> — diferente da Entrada (acima), que é % do total da venda. O
                sinal não entra na base de juros da parcela (a PMT roda sobre o valor já líquido do
                sinal). 0% é o comportamento de sempre.</p>
              ${f.parcelas.map((p: any, i: number) => {
                return html`
                <div class="pag-linha">
                  <viab-num label="% do total" sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${p.pct}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setLinha('parcelas', i, 'pct', ev.detail.valor ?? 0)}></viab-num>
                  <viab-num label="Sinal" sufixo="%" casas-minimas="2" ?desabilitado=${dis} .valor=${n(p.sinalPct)}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setLinha('parcelas', i, 'sinalPct', ev.detail.valor ?? 0)}></viab-num>
                  ${/* #342: a badge de periodicidade foi removida — só "Mensal"
                       existe desde a #248, então marcar/clicar não tinha mais
                       função (era sempre a única opção, sempre ativa). A
                       periodicidade continua persistida ('mensal' em toda
                       linha nova) porque o motor depende dela
                       (fluxo-caixa-motor.ts). Linha legada com periodicidade
                       diferente (trimestral/semestral/anual) mantém o valor
                       gravado, só sem controle visual para trocá-lo — o motor
                       lê e calcula normalmente, como sempre leu. */ ''}
                  ${/* #190/#191/#344: "Ao longo da obra" → nº de parcelas sai
                       da duração da obra no Cronograma dividida pelo intervalo
                       da periodicidade. O valor é DERIVADO (não persistido): o
                       motor calcula os vencimentos a partir do cronograma,
                       então gravar o número aqui criaria uma segunda fonte de
                       verdade que ficaria velha assim que a duração da obra ou
                       a periodicidade mudasse. Por isso o campo fica oculto
                       (não só desabilitado) nesse modo — não há nada editável
                       para mostrar. */ ''}
                  ${!p.ao_longo_obra ? html`
                  <viab-num label="Nº parcelas" sufixo="x" casas-decimais="0"
                    ?desabilitado=${dis}
                    .valor=${this._parcelasExibidas(p)}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setLinha('parcelas', i, 'parcelas', ev.detail.valor ?? 0)}></viab-num>` : nothing}
                  <urbi-checkbox label="Ao longo da obra" ?desabilitado=${dis} ?marcado=${p.ao_longo_obra}
                    @urbi:checkbox-change=${(ev: CustomEvent) => this._setLinha('parcelas', i, 'ao_longo_obra', ev.detail.marcado)}></urbi-checkbox>
                  ${!dis && f.parcelas.length > 1 ? html`
                    <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover parcelamento'} title="Remover parcelamento"
                      @click=${() => this._delLinha('parcelas', i)}></urbi-botao>` : nothing}
                </div>`;
              })}
              ${!dis && f.parcelas.length < 4 ? html`
                <urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus"
                  @click=${() => this._addLinha('parcelas')}>Adicionar parcelamento</urbi-botao>` : nothing}
            </div>
            <div class="pag-secao">
              <h4>Saldo de chaves</h4>
              <!-- #850: o saldo (o que restar após entrada e parcelamento) se
                   divide entre o banco e a carteira própria. 100% banco é o
                   comportamento de sempre. -->
              <p class="sec">O saldo que restar após entrada e parcelamento. A parte do
                <strong>repasse bancário</strong> (em % do saldo) é paga de uma vez no 1º mês após o fim da obra; o
                restante fica em <strong>carteira própria</strong> — financiamento direto ao
                comprador, em parcelas mensais com os juros de tabela do estudo, começando após a
                entrega e a carência (em meses). Com carteira própria, a venda feita depois da entrega também
                é financiada nessa parte, a partir do mês seguinte à venda.</p>
              <div class="pag-linha">
                <div class="repasse-box">
                  <span class="sec">Saldo de chaves</span><br />
                  <span class="derivado">${fmtPctEntrada(repasse)}</span>
                </div>
                ${editaDestino ? html`
                <viab-num label="Repasse bancário" sufixo="%" casas-minimas="2" ?desabilitado=${dis}
                  .valor=${destinoSaldoChaves(f).pctBanco}
                  @urbi:input-numero-change=${(ev: CustomEvent) => this._setRepasse('pct_banco', ev.detail.valor ?? 100)}></viab-num>` : nothing}
              </div>
              ${soCanonico && !f.espelhoDivergente ? html`
                <p class="sec">Este plano foi gravado só como componentes, sem linhas de entrada e de
                  parcelamento, e por isso o destino do saldo de chaves não é editável aqui. Para
                  mudá-lo, monte o plano com linhas de entrada e de parcelamento.</p>` : nothing}
              ${editaDestino && destinoSaldoChaves(f).pctBanco < 100 ? html`
                <div class="pag-linha carteira-propria">
                  <div class="repasse-box">
                    <span class="sec">Carteira própria</span><br />
                    <span class="derivado">${fmtPctEntrada(repasse - repasse * destinoSaldoChaves(f).pctBanco / 100)}</span>
                  </div>
                  <viab-num label="Nº parcelas" sufixo="x" casas-decimais="0" ?desabilitado=${dis}
                    .valor=${n(f.repasse?.carteira_parcelas)}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setRepasse('carteira_parcelas', ev.detail.valor ?? 0)}></viab-num>
                  <viab-num label="Carência (meses)" casas-decimais="0" ?desabilitado=${dis}
                    .valor=${n(f.repasse?.carteira_carencia_meses)}
                    @urbi:input-numero-change=${(ev: CustomEvent) => this._setRepasse('carteira_carencia_meses', ev.detail.valor ?? 0)}></viab-num>
                </div>` : nothing}
              <!-- #460: destino do resíduo de um "Ao longo da obra" sem prazo
                   (venda no mês do marco ou depois). 'imediato' preserva todo
                   estudo existente; 'concentrado' é a regra da EVI — rola
                   para o Repasse e passa a capitalizar com ele. -->
              <p class="sec">Quando uma venda "Ao longo da obra" acontece no próprio mês do marco
                (ou depois), sem prazo restante para parcelar, o valor pode virar caixa imediato
                (padrão) ou rolar para o Repasse, capitalizando junto com ele.</p>
              <div class="pag-linha">
                <urbi-select label="Resíduo sem prazo" ?desabilitado=${dis}
                  .valor=${f.residuoAteMarco ?? 'imediato'}
                  .opcoes=${[
                    { valor: 'imediato', rotulo: 'Caixa imediato (padrão)' },
                    { valor: 'concentrado', rotulo: 'Rola para o Repasse' },
                  ]}
                  @urbi:select-change=${(ev: CustomEvent) =>
                    this._setResiduoAteMarco(ev.detail.valor as ResiduoAteMarco)}></urbi-select>
              </div>
            </div>
          </div>
        </div>

        ${erroPagamento ? html`<urbi-banner variante="erro">${erroPagamento}</urbi-banner>` : nothing}
        ${this.modalErro && this.modalErro !== erroPagamento ? html`<urbi-banner variante="erro">${this.modalErro}</urbi-banner>` : nothing}

        <div class="modal-rodape">
          <span class="espaco"></span>
          <urbi-botao variante="secundario" @click=${() => this.modalPag = null}>Cancelar</urbi-botao>
          ${this.editavel ? html`
            <urbi-botao variante="primario" ?desabilitado=${Boolean(erroPagamento)}
              ?carregando=${this.aplicando} @click=${this._aplicarPagamento}>Aplicar</urbi-botao>` : nothing}
        </div>
      </urbi-modal>
    `;
  }

  /**
   * #657: converte o plano do Grupo recém-criado para o formato canônico, na
   * hora em que ele nasce.
   *
   * O backend cria a linha com o espelho legado (`fluxoPagamentoPadrao`), e
   * uma linha legada NÃO recebe a taxa de tabela do estudo — o motor a calcula
   * pelo ramo legado, que não tem juros. Sem esta conversão, o Grupo que o
   * usuário acabou de criar nasce com a badge "Plano não migrado" e um cálculo
   * que ignora a taxa da aba Financeiro. Era o caso mais visível em que a
   * promessa da #585 era falsa — e o que fazia a palavra "legado" descrever
   * dado NOVO.
   *
   * ⚠️ Isto NÃO é uma segunda implementação de nada: `planoDeNascimento`
   * delega a `fluxoPagamentoParaSalvar`, o mesmo caminho do botão Aplicar.
   *
   * ⚠️ Falha de rede aqui NÃO é silenciosa nem destrutiva: a linha fica no
   * formato antigo, e é exatamente esse o caso que a badge "Plano não migrado"
   * (#458) existe para mostrar. Degradar para o comportamento anterior, com o
   * aviso na tela, é melhor do que abortar a criação do Grupo — o usuário
   * pediu um Grupo, e ele existe.
   */
  private async _nascerCanonico(fase: any): Promise<any> {
    if (Array.isArray(fase?.fluxo_pagamento?.componentes)) return fase;
    try {
      const fluxo = planoDeNascimento(
        fase.fluxo_pagamento, this.crono, Number(this.estudo?.juros_tabela_aa_padrao) || 0,
      );
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(this.estudo.id, fase.id, { fluxo_pagamento: fluxo }));
      if (res?.erro) return fase;
      return { ...fase, fluxo_pagamento: fluxo };
    } catch {
      return fase;
    }
  }

  private _aplicarPagamento = async () => {
    this.modalErro = '';
    const invalido = erroFormularioPagamento(this.pagForm, this.crono);
    if (invalido) { this.modalErro = invalido; return; }
    this.aplicando = true;
    try {
      // #248: `componentes` é o contrato canônico opt-in. O espelho legado
      // preserva o cálculo até a integração do motor na #283.
      // #585: a taxa de tabela do ESTUDO entra aqui, e é o que
      // `componentesParaSalvar` grava em todo componente financiado — o dado
      // persistido passa a bater com o que o motor calcula.
      const fluxo = fluxoPagamentoParaSalvar(
        this.pagForm, this.crono, Number(this.estudo?.juros_tabela_aa_padrao) || 0,
      );
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(this.estudo.id, this.modalPag.id, { fluxo_pagamento: fluxo }));
      if (res?.erro) { this.modalErro = res.mensagem || 'Erro ao aplicar'; return; }
      this.fases = this.fases.map((x) => (x.id === this.modalPag.id ? { ...x, fluxo_pagamento: fluxo } : x));
      this.modalPag = null;
      urbiVerso.notificar('Fluxo de pagamento aplicado.', 'sucesso');
    } catch (e: any) {
      this.modalErro = e?.message || 'Erro ao aplicar';
    } finally {
      this.aplicando = false;
    }
  };
}

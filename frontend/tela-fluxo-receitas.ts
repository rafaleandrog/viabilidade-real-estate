import { LitElement, html, css, nothing, svg, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtR$Kpi, fmtNum, fmtPct, fmtM2, fmtPctEntrada } from './viab-format.js';
import {
  rotuloPeriodo, rotuloMesRelativo, absorcaoMensal, faixasAbsorcao, pctPosChavesDerivado,
  erroFormularioAbsorcao, totalAntesAlocacao, ramoLegadoDeRecebiveis, vgvTipologia,
  tipologiasDestinoAlocacao,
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
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarFasesAvancado, criarFaseAvancado, atualizarFaseAvancado, removerFaseAvancado,
  listarTipologiasCatalogo, listarCustosAvancado,
  criarAlocacao, removerAlocacao,
} from './viabilidade-api.js';
import { avisoDoEstudo } from './aviso-estudo.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { avisoLeitura, falhaDasLeituras, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import './viab-num.js';
import { permutaPorGrupo, type PermutaDoGrupo } from './receitas-permuta.js';
import { leituraAbsorcao, leituraPagamento } from './receitas-leitura.js';
import { resumoVendas } from './receitas-resumo.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import { RascunhoEstudo, type EventoRascunho } from './premissas-rascunho.js';
import { minDaFileira } from './grade-fileira.js';
import { colgroup, estiloColunas, larguraMinima, tipoMoeda, type TipoColuna } from './larguras-coluna.js';

const COLUNAS_ALOCACAO: TipoColuna[] = [
  'nome', 'm2UnidadeCalculada', 'inteiroCalculado', 'inteiro', 'inteiroCalculado', 'precoM2', 'moedaUnitaria', 'moeda', 'acoes',
];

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
//
// Nome do grupo e alocações vão para o rascunho do estudo e são gravados pelo
// "Salvar alterações" (`receita` e `alocacao` em `premissas-rascunho.ts`); `fases`
// guarda só o que está salvo e a tela desenha `_fasesDigitadas()`. Criar, remover e
// as duas janelas gravam na hora.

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
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho, (e) => this._aoEventoDoRascunho(e));

  /** Os grupos como estão SALVOS. */
  @state() private fases: any[] = [];
  @state() private tipologias: any[] = [];      // catálogo do estudo
  // Linhas de Custos: só para ler a permuta física (Terreno › Preço › Permuta
  // física), que tira unidades de dentro das alocações. Falha ao carregar não
  // trava a aba — a permuta deixa de aparecer e `falhaCustos` põe um aviso no
  // topo, para o VGV cheio do rodapé não passar por VGV à venda.
  @state() private custos: any[] = [];
  @state() private falhaCustos: FalhaLeitura | null = null;
  @state() private falha: FalhaLeitura | null = null;
  /** As leituras deste estudo já deram certo uma vez: falhar depois não tira da tela o que se leu. */
  private _lido = false;
  @state() private carregando = true;
  @state() private crono: EventoCrono[] = [];
  @state() private dataInicio: string | null = null;
  @state() private confirmRemover: { tipo: 'fase' | 'alocacao'; fase: any; aloc?: any } | null = null;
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

  private _idCarregado: number | null = null;
  /** Cada leitura tem a sua vez: a resposta de uma leitura antiga não cobre a nova. */
  private _seq = 0;
  /** Sobe a cada gravação imediata desta tela: a leitura que saiu antes dela é refeita. */
  private _escritas = 0;
  // #458: dedupe do console.warn por Grupo — sem isto, cada re-render (a tela
  // é reativa) reimprimiria o mesmo aviso, afogando o console.
  private _avisadoRamoLegado = new Set<any>();

  static styles = [estiloPrimitivo, estiloConteudo, estiloColunas, css`
    .cards { display: flex; flex-direction: column; gap: 16px; }
    .card-cab { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
    .card-cab urbi-input.nome { flex: 1 1 260px; max-width: 460px; }
    .stat { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; vertical-align: middle; background: var(--cor-erro); }
    .stat.ok { background: var(--cor-sucesso); }
    .card-cab .espaco { flex: 1; }

    /* #48 — table-layout fixo + colgroup (mesmo padrão do #44/Tipologias): cabeçalho
       e células alinham por coluna; campos ocupam 100% da célula. */
    .aloc-rolagem { overflow-x: auto; }
    table.aloc {
      width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums;
      table-layout: fixed;
    }
    ${larguraMinima('table.aloc', COLUNAS_ALOCACAO)}
    table.aloc th {
      text-align: left; font-weight: 600; padding: 7px 4px;
      color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem);
      border-bottom: 1px solid var(--cor-borda);
    }
    table.aloc th.num, table.aloc td.num { text-align: right; }
    table.aloc td {
      padding: 5px 4px; border-bottom: 1px solid var(--cor-borda-sutil);
      font-size: var(--texto-corpo, 0.8125rem);
    }
    table.aloc td viab-num, table.aloc td.tipo urbi-select { width: 100%; }

    .saldo { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.7rem); }
    .saldo.zero { color: var(--cor-erro); }
    .rodape-tip { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; margin-top: 10px; }
    .rodape-tip .espaco { flex: 1; }
    .total-rotulo { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); margin-right: 6px; }
    .total-valor { font-weight: 600; font-variant-numeric: tabular-nums; }
    /* Uma linha só: avança sob a coluna Total, cujo número fica ao meio da linha, acima deste texto. */
    .em-permuta { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); margin-top: 2px; margin-inline-start: -32px; white-space: nowrap; line-height: 1.2; }
    .add-linha { margin-top: 16px; }
    .nota-regime-comercial { display: block; margin-top: 6px; font-size: var(--texto-rotulo, 0.75rem); max-width: 60ch; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; }
    .aviso-cat { padding: 8px 0; }

    /* Modal de absorção */
    .abs-grid { display: grid; grid-template-columns: 1fr 300px; gap: 16px; margin-bottom: 16px; }
    @media (max-width: 760px) { .abs-grid { grid-template-columns: 1fr; } }
    /* Avisos das janelas e o Resumo não encostam no que vem ao lado. */
    .nao-aplicada, .nao-aplicado { display: block; margin-bottom: 14px; }
    .resumo-vendas { margin-top: 16px; }
    .abs-grafico svg { display: block; width: 100%; height: auto; }
    table.abs { width: 100%; border-collapse: collapse; }
    table.abs td, table.abs th {
      padding: 6px; font-size: var(--texto-corpo, 0.8125rem);
      border-bottom: 1px solid var(--cor-borda-sutil); text-align: left;
    }
    table.abs viab-num { width: 130px; }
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
    const id = this.estudo?.id ?? null;
    if (id === null || id === this._idCarregado) return;
    this._idCarregado = id;
    this.fases = [];
    this.tipologias = [];
    this.custos = [];
    this.crono = [];
    this.modalAbs = null;
    this.confirmAbs = null;
    this.modalPag = null;
    this.confirmRemover = null;
    this.falha = null;
    this.falhaCustos = null;
    this._lido = false;
    void this._carregar();
  }

  /** Também é chamada pela tela do estudo depois de salvar (`PAGINAS_QUE_RELEEM`): não desmonta o que está na tela. */
  private async _carregar(): Promise<void> {
    const id = this._idCarregado;
    if (id === null) return;
    const seq = ++this._seq;
    const { rascunho, _escritas: escritas } = this;
    const desde = rascunho.versao;
    if (!this._lido) this.carregando = true;
    const [fases, tipologias, crono, params, custos] = await Promise.all([
      semLancar(listarFasesAvancado(id, 'receita')),
      semLancar(listarTipologiasCatalogo(id)),
      semLancar(buscarCronogramaAvancado(id)),
      semLancar(buscarParametrosAvancado(id)),
      semLancar(listarCustosAvancado(id)),
    ]);
    if (seq !== this._seq || id !== this._idCarregado) return;
    // Um grupo criado, removido ou aplicado durante a leitura pode não estar nela.
    if (escritas !== this._escritas) return await this._carregar();
    // Sem uma destas a tela não abre: o saldo, o VGV e as duas janelas dependem delas, e lista vazia
    // convidaria a cadastrar de novo o que já existe. Nada é conciliado com o digitado.
    this.falha = falhaDasLeituras('os dados de Receitas', [
      ['os grupos de receita', fases], ['as tipologias', tipologias], ['o cronograma', crono], ['os parâmetros do estudo', params],
    ]);
    if (!this.falha) {
      this.falhaCustos = custos?.erro ? falhaDe('os custos do estudo', custos) : null;
      this.custos = this.falhaCustos ? [] : (custos.dados || []);
      this.tipologias = tipologias.dados || [];
      this.crono = crono.dados || [];
      this.dataInicio = params.data_inicio_projeto ?? null;
      this.fases = fases.dados || [];
      this._lido = true;
      rascunho.gravadosDesde(desde).forEach((e) => this._aoEventoDoRascunho(e));
      this._conciliar(rascunho);
    }
    this.carregando = false;
  }

  /** Mudança em grupo, alocação ou tipologia que não existe mais sai do rascunho, com aviso. */
  private _conciliar(rascunho: RascunhoEstudo): void {
    const alocacoes = this.fases.flatMap((f) => f.alocacoes || []);
    const perdidas = [
      ...rascunho.conciliarLista('receita', this.fases),
      ...rascunho.conciliarLista('alocacao', alocacoes),
    ];
    if (perdidas.length > 0) {
      urbiVerso.notificar(`${perdidas.join(', ')}: a linha foi removida, e a mudança nela foi descartada.`, 'alerta');
    }
    const trocas = alocacoes.filter((a) => {
      const nova = rascunho.dados('alocacao', Number(a.id)).tipologia_id;
      return nova !== undefined && !this._tip(nova);
    });
    if (trocas.length === 0) return;
    for (const a of trocas) rascunho.descartar('alocacao', Number(a.id), ['tipologia_id', 'preco_m2']);
    urbiVerso.notificar(
      `${trocas.map((a) => this._tip(a.tipologia_id)?.nome || 'Alocação').join(', ')}: a tipologia escolhida foi removida, e a troca foi descartada.`,
      'alerta',
    );
  }

  private _aoEventoDoRascunho(e: EventoRascunho): void {
    if (e.tipo !== 'gravado') return;
    const { tipo, id } = e.registro;
    const juntar = (linha: any, campos: string[]) => {
      const nova = { ...linha, ...e.dados };
      for (const c of campos) if (e.resposta?.[c] !== undefined) nova[c] = e.resposta[c];
      return nova;
    };
    if (tipo === 'receita') {
      this.fases = this.fases.map((f) => (Number(f.id) === id ? juntar(f, ['nome']) : f));
    } else if (tipo === 'alocacao') {
      this.fases = this.fases.map((f) => ({
        ...f,
        alocacoes: (f.alocacoes || []).map((a: any) =>
          (Number(a.id) === id ? juntar(a, ['tipologia_id', 'unidades', 'preco_m2']) : a)),
      }));
    }
  }

  /** Os grupos com o digitado por cima: é o que a tela desenha e soma. */
  private _fasesDigitadas(): any[] {
    return this.rascunho.aplicarLista('receita', this.fases)
      .map((f) => ({ ...f, alocacoes: this.rascunho.aplicarLista('alocacao', f.alocacoes || []) }));
  }

  private _tip(id: any): any {
    return this.tipologias.find((t) => Number(t.id) === Number(id));
  }

  /**
   * Saldo global de unidades: quantidade do catálogo − Σ de todas as alocações
   * (todas as fases). Usado para checar disponibilidade ao adicionar/trocar tipologia.
   * #52: saldo agrega todas as fases para não exceder o total do catálogo.
   * A permuta física NÃO desconta: as unidades permutadas em Custos saem de
   * dentro destas alocações (é como o motor as lê) — mesma regra do backend
   * (`saldoTipologiaNoEstudo`).
   */
  private _saldo(tipologiaId: any, fases: any[] = this._digitadas): number {
    const tip = this._tip(tipologiaId);
    if (!tip) return 0;
    let usado = 0;
    for (const fase of fases) {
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
      // Preço PRÓPRIO da alocação (`a.preco_m2`), área privativa da tipologia —
      // reusa a fórmula canônica de `vgvTipologia` em vez de duplicá-la.
      return s + vgvTipologia({ ...tip, preco_m2: a.preco_m2, quantidade: a.unidades });
    }, 0);
  }

  /**
   * Permuta física por Grupo — quantas unidades saem para a permuta e quantas
   * sobram à venda, com a mesma reserva do motor do fluxo. Calculada uma vez
   * por render (as alocações mudam a cada edição).
   */
  private _permuta: Map<number, PermutaDoGrupo> = new Map();
  /** `_fasesDigitadas()` desta renderização. */
  private _digitadas: any[] = [];

  render() {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando receitas..."></urbi-loading>`;
    if (this.falha && !this._lido) return avisoLeitura(this.falha, () => this._carregar());
    const fases = this._fasesDigitadas();
    this._digitadas = fases;
    this._permuta = permutaPorGrupo(fases, this.tipologias, this.custos);
    const semCatalogo = this.tipologias.length === 0;
    return html`
      ${this.falha ? html`<div class="aviso-cat">${avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR)}</div>` : nothing}
      ${this.falhaCustos ? html`
        <div class="aviso-cat aviso-permuta">${avisoLeitura(this.falhaCustos, () => this._carregar(),
          'A permuta física não está descontada dos Grupos nem do Resumo das vendas.')}</div>` : nothing}
      ${semCatalogo ? html`
        <div class="aviso-cat">
          <urbi-banner variante="info">
            Nenhuma tipologia no catálogo. Cadastre as tipologias em <b>Empreendimento → Tipologias</b> antes de alocar vendas.
          </urbi-banner>
        </div>` : nothing}
      ${fases.length === 0 ? html`
        <urbi-estado-vazio icone="fa-solid fa-layer-group" mensagem="Nenhum grupo definido"></urbi-estado-vazio>` : nothing}
      <div class="cards">
        ${fases.map((f) => this._renderFase(f))}
      </div>
      ${this.editavel ? html`
        <div class="add-linha">
          <urbi-botao variante="secundario" icone="fa-solid fa-plus"
            ?carregando=${this.criandoGrupo.has(this.estudo?.id)} @click=${this._adicionarFase}>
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
      ${fases.length > 0 ? this._renderResumoVendas(fases) : nothing}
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
        <div class="card-cab">
          <urbi-input class="nome" ?desabilitado=${dis}
            .valor=${f.nome || ''}
            placeholder="Nome do grupo"
            @urbi:input-change=${(e: CustomEvent) => this._mudarNome(f, e.detail.valor)}
          ></urbi-input>
          <span class="espaco"></span>
          ${this._botaoJanela('Absorção de Vendas', 'aplicada', this._aplicado(f, 'absorcao'), 'abrir-absorcao', () => this._abrirAbsorcao(f))}
          ${this._botaoJanela('Fluxo de Pagamento', 'aplicado', this._aplicado(f, 'fluxo'), 'abrir-pagamento', () => this._abrirPagamento(f))}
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
      </urbi-card>
    `;
  }

  /** "176 unidades · VGV R$ 110.697.600,00" — o cabeçalho do grupo. */
  private _resumoGrupo(f: any, vgv: number): string {
    const un = (f.alocacoes || []).reduce((s: number, a: any) => s + n(a.unidades), 0);
    const lote = this.estudo?.tipo_empreendimento === 'loteamento';
    const rotulo = lote ? (un === 1 ? 'lote' : 'lotes') : (un === 1 ? 'unidade' : 'unidades');
    return `${fmtNum(un)} ${rotulo} · VGV ${fmtR$(vgv)}`;
  }

  /**
   * O botão de uma janela do grupo, com a bolinha: vermelha enquanto ela nunca foi
   * aplicada, verde depois. O mesmo estado vai em texto no nome acessível e na dica.
   */
  private _botaoJanela(rotulo: string, palavra: string, aplicado: boolean, classe: string, abrir: () => void): TemplateResult {
    const estado = aplicado ? palavra : `ainda não ${palavra}`;
    return html`
      <urbi-botao class=${classe} variante="secundario" pequeno .ariaLabel=${`${rotulo}: ${estado}`} title=${`${rotulo}: ${estado}`}
        @click=${abrir}><span class="stat ${aplicado ? 'ok' : ''}"></span>${rotulo}</urbi-botao>`;
  }

  // ── Resumo das vendas: todos os grupos somados ──

  private _renderResumoVendas(fases: any[]): TemplateResult {
    const r = resumoVendas(fases, this.tipologias, this.custos, this.crono, this.dataInicio, n(this.estudo?.juros_tabela_aa_padrao));
    const lote = this.estudo?.tipo_empreendimento === 'loteamento';
    const nome = (q: number) => `${fmtNum(q)} ${lote ? (q === 1 ? 'lote' : 'lotes') : (q === 1 ? 'unidade' : 'unidades')}`;
    const semAplicar = fases.filter((f) => !this._aplicado(f, 'absorcao') || !this._aplicado(f, 'fluxo')).length;
    return html`
      <urbi-card class="resumo-vendas" titulo="Resumo das vendas">
        <urbi-grid sem-expandir min="100%" gap="16px" class="resumo-secoes">
          <urbi-prosa papel="dica">Soma de todos os Grupos, já com o que está digitado e ainda não foi salvo.${r.permutadas > 0
            ? ` Fora das vendas: ${nome(r.permutadas)} em permuta física.` : ''}${semAplicar > 0
            ? ` ${semAplicar === 1 ? 'Um Grupo entra' : `${semAplicar} Grupos entram`} com os valores iniciais de absorção ou pagamento, ainda não aplicados.` : ''}</urbi-prosa>
          ${r.semCronograma ? html`
            <urbi-banner variante="info" class="resumo-sem-cronograma">Defina Lançamento, Obra e Pós-obras no Cronograma para ver as vendas por período.</urbi-banner>` : html`
          <urbi-prosa papel="secao">${lote ? 'Lotes vendidos' : 'Unidades vendidas'} por período</urbi-prosa>
          <urbi-grid min=${minDaFileira('140px', r.periodos.length + 1 + (r.semAlocar > 0 ? 1 : 0))} class="resumo-periodos">
            ${r.periodos.map((p) => html`
              <urbi-kpi rotulo=${`${p.rotulo} · ${fmtPct(p.pct)}`} .valor=${p.unidades} title=${p.periodo}></urbi-kpi>`)}
            <urbi-kpi class="total-vendido" rotulo="Total vendido" .valor=${r.vendidas}></urbi-kpi>
            ${r.semAlocar > 0 ? html`
              <urbi-kpi class="sem-alocar" rotulo="Sem alocar" .valor=${r.semAlocar} variante="alerta"
                title="Do catálogo de tipologias, ainda fora dos Grupos"></urbi-kpi>` : nothing}
          </urbi-grid>
          ${r.naoVendidas > 0 ? html`
            <urbi-prosa papel="dica" class="nao-vendidas">${nome(r.naoVendidas)} à venda ${r.naoVendidas === 1 ? 'fica' : 'ficam'} fora das vendas: a curva de absorção não soma 100% nos períodos do Cronograma.</urbi-prosa>` : nothing}
          <urbi-prosa papel="secao">Como os compradores pagam</urbi-prosa>
          <urbi-grid min=${minDaFileira('180px', r.formas.length)} class="resumo-pagamento">
            ${r.formas.map((f) => html`
              <urbi-kpi rotulo=${`${f.rotulo} · ${fmtPct(f.pct)}`} .valor=${fmtR$Kpi(f.valor)} formato="texto" title=${f.detalhe}></urbi-kpi>`)}
          </urbi-grid>
          <urbi-prosa papel="dica">Total recebido ${fmtR$(r.recebido)}, com os juros de tabela e já tirados os descontos. Parcelas incluem a carteira própria; reforços são as parcelas trimestrais, semestrais e anuais.</urbi-prosa>
          <urbi-grafico-linha class="vendas-acumuladas" titulo=${lote ? 'Lotes vendidos, acumulado' : 'Unidades vendidas, acumulado'}
            formato="numero" legenda="nunca" altura="320px" min-y="0"
            .categorias=${r.acumulado.map((p) => p.rotulo)}
            .series=${[{ rotulo: lote ? 'Lotes vendidos' : 'Unidades vendidas', valores: r.acumulado.map((p) => p.unidades) }]}></urbi-grafico-linha>`}
        </urbi-grid>
      </urbi-card>`;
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
      <span><span class="total-rotulo">Alocado</span><span class="total-valor">${fmtNum(p.unidades)} ${un}</span></span>
      <span><span class="total-rotulo">Em permuta física</span><span class="total-valor">${fmtNum(p.permutadas)} ${un} · ${fmtR$(p.vgvPermuta)}</span></span>
      <span><span class="total-rotulo">À venda</span><span class="total-valor">${fmtNum(p.aVenda)} ${un}</span></span>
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
    const vgvs = alocacoes.map((a: any) => vgvTipologia({ ...this._tip(a.tipologia_id), preco_m2: a.preco_m2, quantidade: n(a.unidades) }));
    const colunas = COLUNAS_ALOCACAO.map((t) => (t === 'moeda' ? tipoMoeda('moeda', vgvs) : t));
    // #1030: wrapper com rolagem lateral — sem ele o card do Grupo cortava colunas.
    return html`
      <div class="aloc-rolagem">
      <table class="aloc">
        ${colgroup(colunas, dis)}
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
    // Preço PRÓPRIO da alocação (`a.preco_m2`) sobre a área privativa — reusa
    // `vgvTipologia` em vez de duplicar a fórmula.
    const precoUnit = vgvTipologia({ ...tip, preco_m2: a.preco_m2, quantidade: 1 });
    const precoTotal = vgvTipologia({ ...tip, preco_m2: a.preco_m2, quantidade: n(a.unidades) });
    // #170: as unidades da tipologia cascateiam pelas fases. "Total" é o que
    // ainda estava disponível ao chegar nesta linha (catálogo − vendido acima);
    // "Saldo" é esse total menos as unidades vendidas na própria linha.
    const total = totalAntesAlocacao(this._digitadas, this.tipologias, a.id, a.tipologia_id);
    const saldo = total - n(a.unidades);
    const permutadas = this._permuta.get(Number(f.id))?.porAlocacao.get(Number(a.id)) ?? 0;
    // Opções: a atual, mais os destinos cujo saldo comporta as unidades desta
    // alocação — a regra com que o servidor aceita a troca.
    const opcoes = tipologiasDestinoAlocacao(this._digitadas, this.tipologias, a)
      .map((t) => ({ valor: String(t.id), rotulo: t.nome || 'Sem nome' }));
    return html`
      <tr>
        <td class="tipo" title=${tip?.nome || nothing}>
          <urbi-select .valor=${String(a.tipologia_id)} .opcoes=${opcoes} ?desabilitado=${dis}
            @urbi:select-change=${(e: CustomEvent) => this._trocarTipologia(f, a, Number(e.detail.valor))}
          ></urbi-select>
        </td>
        <td class="num">${area ? fmtM2(area) : '—'}</td>
        <td class="num">${tip ? fmtNum(total) : '—'}</td>
        <td class="num">
          <viab-num casas-decimais="0" ?desabilitado=${dis}
            .valor=${a.unidades !== null && a.unidades !== undefined ? Number(a.unidades) : null}
            @urbi:input-numero-change=${(e: CustomEvent) => this._mudarAlocacao(f, a, 'unidades', e.detail.valor ?? null)}
          ></viab-num>
          ${permutadas > 0 ? html`<div class="em-permuta" title=${`${fmtNum(permutadas)} em permuta física`}>${fmtNum(permutadas)} em permuta</div>` : nothing}
        </td>
        <td class="num"><span class="saldo ${saldo <= 0 ? 'zero' : ''}">${fmtNum(saldo)}</span></td>
        <td class="num">
          <viab-num sufixo="R$/m²" ?desabilitado=${dis}
            .valor=${a.preco_m2 !== null && a.preco_m2 !== undefined ? Number(a.preco_m2) : null}
            @urbi:input-numero-change=${(e: CustomEvent) => this._mudarAlocacao(f, a, 'preco_m2', e.detail.valor ?? null)}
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

  /** A linha SALVA de um grupo ou alocação: é contra ela que o rascunho compara. */
  private _faseSalva(id: any): any { return this.fases.find((f) => f.id === id); }

  private _mudarNome(f: any, valor: string): void {
    const salvo = this._faseSalva(f.id)?.nome ?? '';
    this.rascunho.mudar({ tipo: 'receita', id: Number(f.id), rotulo: `Nome do grupo ${salvo || 'sem nome'}` }, 'nome', valor, salvo);
  }

  private _mudarAlocacao(f: any, a: any, campo: 'tipologia_id' | 'unidades' | 'preco_m2', valor: any): void {
    const salva = this._faseSalva(f.id)?.alocacoes?.find((x: any) => x.id === a.id);
    const oQue = { tipologia_id: 'Tipologia', unidades: 'Unidades', preco_m2: 'Preço' }[campo];
    // Trocada a tipologia, o pedido sem preço faria o servidor gravar o do catálogo.
    const presoA = campo === 'preco_m2' ? 'tipologia_id' : undefined;
    this.rascunho.mudar({
      tipo: 'alocacao', id: Number(a.id), pai: Number(f.id),
      rotulo: `${oQue} de ${this._tip(salva?.tipologia_id)?.nome || 'tipologia'} em ${f.nome || 'grupo sem nome'}`,
    }, campo, valor, salva?.[campo] ?? null, presoA);
  }

  /** A troca leva o preço/m² do destino, como o servidor faria; voltar à tipologia salva devolve o preço salvo. */
  private _trocarTipologia(f: any, a: any, tipologiaId: number): void {
    const salva = this._faseSalva(f.id)?.alocacoes?.find((x: any) => x.id === a.id);
    const volta = Number(salva?.tipologia_id) === tipologiaId;
    this._mudarAlocacao(f, a, 'tipologia_id', tipologiaId);
    this._mudarAlocacao(f, a, 'preco_m2', volta ? (salva?.preco_m2 == null ? null : n(salva.preco_m2)) : n(this._tip(tipologiaId)?.preco_m2));
  }

  /** Uma gravação imediata terminou: sobe a conta e diz se a tela ainda está no mesmo estudo. */
  private _gravouNaHora(estudoId: any): boolean {
    this._escritas += 1;
    return this._idCarregado === estudoId;
  }

  /** Os estudos com um grupo novo a caminho: trocar de estudo não prende o botão do outro. */
  private criandoGrupo = new Set<number>();

  private _marcarCriandoGrupo(estudoId: number, criando: boolean): void {
    if (criando) this.criandoGrupo.add(estudoId); else this.criandoGrupo.delete(estudoId);
    this.requestUpdate();
  }

  private _adicionarFase = async () => {
    const estudoId = this.estudo.id;
    // Dois cliques rápidos criariam dois grupos: o segundo só vale depois da resposta do primeiro.
    if (this.criandoGrupo.has(estudoId)) return;
    this._marcarCriandoGrupo(estudoId, true);
    const avisar = avisoDoEstudo(this);
    // Cronograma e juros são os do estudo do clique: depois da resposta a tela pode estar noutro.
    const { crono } = this;
    const juros = Number(this.estudo?.juros_tabela_aa_padrao) || 0;
    try {
      const res = avisarSeGravou(this, ['receitas'], await criarFaseAvancado(estudoId, { tipo: 'receita' }));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao criar grupo', 'erro'); return; }
      const criada = await this._nascerCanonico(estudoId, { ...res, alocacoes: res.alocacoes || [] }, crono, juros);
      if (this._gravouNaHora(estudoId)) this.fases = [...this.fases, criada];
    } catch (e: any) {
      avisar(e?.message || 'Erro ao criar grupo', 'erro');
    } finally {
      this._marcarCriandoGrupo(estudoId, false);
    }
  };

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
    const estudoId = this.estudo.id;
    const avisar = avisoDoEstudo(this);
    const disponiveis = this._tipologiasDisponiveis(f);
    if (disponiveis.length === 0) { avisar('Sem tipologias com saldo neste grupo.', 'alerta'); return; }
    // O servidor confere o saldo SALVO: unidade liberada só no rascunho ainda não vale lá.
    const livre = disponiveis.find((t) => this._saldo(t.id, this.fases) > 0);
    if (!livre) { avisar('Salve as alterações antes: o saldo desta tipologia só está livre no que você digitou.', 'alerta'); return; }
    try {
      const res = avisarSeGravou(this, ['receitas'], await criarAlocacao(estudoId, f.id, { tipologia_id: livre.id, unidades: 0 }));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao criar alocação', 'erro'); return; }
      if (!this._gravouNaHora(estudoId)) return;
      this.fases = this.fases.map((x) =>
        x.id === f.id ? { ...x, alocacoes: [...(x.alocacoes || []), res] } : x);
    } catch (e: any) {
      avisar(e?.message || 'Erro ao criar alocação', 'erro');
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
    const { rascunho } = this;
    const estudoId = this.estudo.id;
    const avisar = avisoDoEstudo(this);
    this.confirmRemover = null;
    try {
      const res = c.tipo === 'fase'
        ? avisarSeGravou(this, ['receitas'], await removerFaseAvancado(estudoId, c.fase.id))
        : avisarSeGravou(this, ['receitas'], await removerAlocacao(estudoId, c.fase.id, c.aloc.id));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao remover', 'erro'); return; }
      const alocacoes = c.tipo === 'fase' ? (c.fase.alocacoes || []) : [c.aloc];
      if (c.tipo === 'fase') rascunho.esquecer('receita', Number(c.fase.id));
      for (const a of alocacoes) rascunho.esquecer('alocacao', Number(a.id));
      if (!this._gravouNaHora(estudoId)) return;
      this.fases = c.tipo === 'fase'
        ? this.fases.filter((x) => x.id !== c.fase.id)
        : this.fases.map((x) =>
          x.id === c.fase.id ? { ...x, alocacoes: x.alocacoes.filter((y: any) => y.id !== c.aloc.id) } : x);
    } catch (e: any) {
      avisar(e?.message || 'Erro ao remover', 'erro');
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
    const aplicada = this._aplicado(this.modalAbs, 'absorcao');
    const leitura = leituraAbsorcao(this._absorcaoJson(), this.crono, this.dataInicio);
    const preSemFase = leituraAbsorcao(this.modalAbs?.absorcao, this.crono, this.dataInicio).preLancamentoSemFase;
    // rot: formata o rótulo de período; retorna '—' para faixas vazias (fim < inicio).
    const rot = (fx?: { inicio: number; fim: number }) =>
      fx && fx.fim >= fx.inicio ? rotuloPeriodo(this.dataInicio, fx.inicio, fx.fim - fx.inicio + 1) : '—';
    return html`
      <urbi-modal title="Absorção de vendas" maxWidth="820px" @urbi-modal:close=${() => this.modalAbs = null}>
        <p class="sec">Distribuído em ${temPre ? '4' : '3'} períodos — ${temPre ? 'Pré-lançamento, ' : ''}Lançamento, Obra e Pós-chaves (calculado automaticamente). Os períodos vêm do Cronograma.
          ${leitura.duracaoMeses > 0
            ? `Vendas a partir de ${leitura.inicio}, por ${leitura.duracaoMeses} ${leitura.duracaoMeses === 1 ? 'mês' : 'meses'}.`
            : 'Defina o cronograma para ver a janela de vendas.'}</p>
        ${aplicada ? nothing : html`
          <urbi-banner variante="alerta" class="nao-aplicada">${dis
            ? 'A absorção deste Grupo ainda não foi aplicada.'
            : 'A absorção deste Grupo ainda não foi aplicada: confira os percentuais e clique em Aplicar.'}</urbi-banner>`}
        ${leitura.uniforme ? html`
          <urbi-badge cor="info" class="curva-uniforme">Vendas distribuídas por igual na janela</urbi-badge>` : nothing}
        ${preSemFase > 0 ? html`
          <p class="sec pre-sem-fase">O Grupo traz ${fmtPct(preSemFase)} de Pré-lançamento gravados, mas o Cronograma não tem essa fase: esse percentual não entra nas vendas e o Pós-chaves já o desconta. Aplicar a janela o zera.</p>` : nothing}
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
        ${leitura.meses.length > 0 ? html`
          <urbi-grafico-colunas class="curva-absorcao" titulo="Vendas por mês" formato="porcentagem" legenda="nunca" altura="140px"
            .categorias=${leitura.meses.map((m) => m.rotulo)}
            .series=${[{ rotulo: 'Vendido no mês', valores: leitura.meses.map((m) => m.pct) }]}></urbi-grafico-colunas>` : nothing}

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
            <urbi-badge cor=${dis && f.correcao_estoque ? 'padrao' : 'info'} ?interativo=${!dis} ?ativo=${!f.correcao_estoque} aria-current=${dis && !f.correcao_estoque ? 'true' : nothing}
              @click=${() => { if (!dis) this.absForm = { ...f, correcao_estoque: false }; }}>Não</urbi-badge>
            <urbi-badge cor=${dis && !f.correcao_estoque ? 'padrao' : 'info'} ?interativo=${!dis} ?ativo=${f.correcao_estoque} aria-current=${dis && f.correcao_estoque ? 'true' : nothing}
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
    const alvo = this.modalAbs;
    const estudoId = this.estudo.id;
    this.aplicando = true;
    try {
      // #49: `aplicado: true` (bola verde) já vem de `absorcaoParaSalvar`.
      const json = this._absorcaoJson();
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(estudoId, alvo.id, { absorcao: json }));
      if (res?.erro) { this.modalErro = res.mensagem || 'Erro ao aplicar'; return; }
      if (this._gravouNaHora(estudoId)) this.fases = this.fases.map((x) => (x.id === alvo.id ? { ...x, absorcao: json } : x));
      if (this.modalAbs === alvo) this.modalAbs = null;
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
    const gravado = leituraPagamento(this.modalPag?.fluxo_pagamento, jurosEstudoAA);
    // Os campos abaixo já mostram o plano; a leitura dele só entra quando diz algo que eles não dizem.
    const mostraGravado = gravado.foraDosCampos.length > 0 || (gravado.partes.length > 0 && soCanonico);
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
            ${gravado.estado === 'nao_definido' ? html`
              <urbi-banner variante="alerta" class="nao-aplicado">${this.editavel
                ? 'O plano de pagamento deste Grupo ainda não foi aplicado: confira as condições e clique em Aplicar.'
                : 'O plano de pagamento deste Grupo ainda não foi aplicado.'}</urbi-banner>` : nothing}
            ${mostraGravado ? html`
              <div class="pag-secao plano-gravado">
                <h4>Plano gravado</h4>
                ${gravado.partes.map((p) => html`
                  <p class="sec"><strong>${p.rotulo} ${fmtPct(p.pct)}</strong>: ${p.detalhes.join(' · ')}</p>`)}
                ${gravado.foraDosCampos.map((texto) => html`<p class="sec fora-dos-campos">${texto}</p>`)}
              </div>` : nothing}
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
  private async _nascerCanonico(estudoId: number, fase: any, crono: EventoCrono[], juros: number): Promise<any> {
    if (Array.isArray(fase?.fluxo_pagamento?.componentes)) return fase;
    try {
      const fluxo = planoDeNascimento(fase.fluxo_pagamento, crono, juros);
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(estudoId, fase.id, { fluxo_pagamento: fluxo }));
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
    const alvo = this.modalPag;
    const estudoId = this.estudo.id;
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
      const res = avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(estudoId, alvo.id, { fluxo_pagamento: fluxo }));
      if (res?.erro) { this.modalErro = res.mensagem || 'Erro ao aplicar'; return; }
      if (this._gravouNaHora(estudoId)) this.fases = this.fases.map((x) => (x.id === alvo.id ? { ...x, fluxo_pagamento: fluxo } : x));
      if (this.modalPag === alvo) this.modalPag = null;
      urbiVerso.notificar('Fluxo de pagamento aplicado.', 'sucesso');
    } catch (e: any) {
      this.modalErro = e?.message || 'Erro ao aplicar';
    } finally {
      this.aplicando = false;
    }
  };
}

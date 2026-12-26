import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtNum } from './viab-format.js';
import {
  urbiVerso,
  listarTipologiasCatalogo, criarTipologia, removerTipologia,
  listarReceitasAvancado,
} from './viabilidade-api.js';
import { avisoDoEstudo } from './aviso-estudo.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { avisoLeitura, falhaDasLeituras, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { totaisTipologias } from './tipologias-totais.js';
import { unidadesNaoAlocadasPorTipologia } from './fluxo-invariantes.js';
import { sumiu } from './rascunho-gravacao.js';
import { RascunhoEstudo, type EventoRascunho } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import './viab-num.js';
import { colgroup, estiloColunas, larguraMinima, type TipoColuna } from './larguras-coluna.js';

// Sub-aba "Empreendimento → Tipologias" (nível Avançado · Lote 4 · #16, Lote 6 · #19).
//
// Catálogo consolidado de tipologias do estudo. A partir do Lote 6 as tipologias
// são um CATÁLOGO desacoplado (nível estudo) — a venda vira "alocação" na aba
// Viabilidade → Receitas, que referencia a tipologia pelo nome. Aqui só se
// cadastra o catálogo (nome, área, quantidade total, etc.).
//
// Colunas: Nome · Tipo · Área privativa · Dormitórios · Vagas · Unidades ·
// Unidades permutadas. Loteamento oculta Tipo/Dormitórios/Vagas. Nada aqui é
// usado pelo estudo Preliminar.

const TIPOS_UNIDADE_INC = [
  { valor: 'apartamento', rotulo: 'Apartamento' },
  { valor: 'cobertura', rotulo: 'Cobertura' },
  { valor: 'loja', rotulo: 'Loja' },
  { valor: 'outro', rotulo: 'Outro' },
];

const COLUNAS_INC: TipoColuna[] = ['nome', 'tipoUnidade', 'm2Unidade', 'inteiro3', 'inteiro', 'inteiro', 'm2Total', 'acoes'];
const COLUNAS_LOTE: TipoColuna[] = ['nome', 'm2Unidade', 'inteiro', 'm2Total', 'acoes'];

const n = (v: any): number => Number(v) || 0;

@customElement('viab-empreendimento-tipologias')
export class ViabEmpreendimentoTipologias extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;

  // Editar um campo não grava: a mudança vai para o rascunho do estudo, e quem
  // grava é o "Salvar alterações" do cabeçalho. Aqui ficam só as linhas SALVAS.
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho, (e) => this._aoEventoDoRascunho(e));

  @state() private tipologiasSalvas: any[] = [];
  @state() private carregando = true;
  @state() private falha: FalhaLeitura | null = null;
  /** As receitas só servem à conta das não alocadas: sem elas a tabela fica, e a conta não aparece. */
  @state() private falhaReceitas: FalhaLeitura | null = null;
  /** O catálogo deste estudo já foi lido uma vez. */
  private _lido = false;
  @state() private confirmRemover: any | null = null;
  // #340: só para calcular o aviso de unidades não alocadas — a tela não
  // edita nem exibe estes dados de outra forma.
  @state() private receitas: any[] = [];
  /** O estudo que está na tela: outro estudo relê do zero. */
  private _idCarregado: number | null = null;
  /** Ordena as leituras: a resposta mais velha não vence a mais nova. */
  private _seq = 0;
  /** Removidas aqui: uma leitura que saiu antes da remoção não as traz de volta. */
  private readonly _removidas = new Set<number>();

  static styles = [estiloPrimitivo, estiloConteudo, estiloColunas, css`
    /* Larguras por tipo de coluna em larguras-coluna.ts: o Nome ocupa a sobra e,
       abaixo da largura mínima, a tabela rola no contêiner (#1030, #1165). */
    table.tip {
      width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums;
      table-layout: fixed;
    }
    ${larguraMinima('table.tip', COLUNAS_INC)}
    ${larguraMinima('table.tip.lote', COLUNAS_LOTE)}
    .tip-rolagem { overflow-x: auto; }
    table.tip th {
      text-align: left; font-weight: 600; padding: 8px 4px;
      color: var(--cor-texto-sec);
      font-size: var(--texto-rotulo, 0.75rem);
      border-bottom: 1px solid var(--cor-borda);
      vertical-align: bottom;
    }
    table.tip th.num, table.tip td.num { text-align: right; }
    table.tip td {
      padding: 6px 4px;
      border-bottom: 1px solid var(--cor-borda-sutil);
      font-size: var(--texto-corpo, 0.8125rem);
    }
    table.tip td.nome urbi-input, table.tip td.tipo urbi-select, table.tip td viab-num { width: 100%; }

    tr.total td {
      font-weight: 700; border-top: 2px solid var(--cor-borda);
      border-bottom: none; padding-top: 10px; font-size: 0.9rem;
    }
    .acoes-topo { margin-top: 16px; }
    .vazio { padding: 8px 0; }
    .aviso-lista { margin: 4px 0 0; padding-left: 20px; }
  `];

  updated() {
    const id = this.estudo?.id ?? null;
    if (id === null || id === this._idCarregado) return;
    this._idCarregado = id;
    this._removidas.clear();
    this.tipologiasSalvas = [];
    this.receitas = [];
    this.falha = null;
    this.falhaReceitas = null;
    this._lido = false;
    this._carregar();
  }

  private async _carregar() {
    if (this.estudo?.nivel_analise !== 'avancado') { this.carregando = false; return; }
    const id = this.estudo.id;
    const seq = ++this._seq;
    const rascunho = this.rascunho;
    const desde = rascunho.versao;
    const conhecidas = new Set(this.tipologiasSalvas.map((t) => t.id));
    if (!this._lido) this.carregando = true;
    try {
      const [r, receitas] = await Promise.all([
        semLancar(listarTipologiasCatalogo(id)),
        semLancar(listarReceitasAvancado(id)),
      ]);
      if (this._idCarregado !== id || seq !== this._seq) return;
      this.falhaReceitas = receitas?.erro ? falhaDe('as receitas', receitas) : null;
      if (!receitas?.erro) this.receitas = receitas.dados || [];
      this.falha = r?.erro ? falhaDasLeituras('as tipologias', [['as tipologias', r], ['as receitas', receitas]]) : null;
      if (this.falha) return;
      // Criada ou removida aqui enquanto a leitura viajava: vale o que se fez aqui.
      const lidas = (r.dados || []).filter((t: any) => !this._removidas.has(Number(t.id)));
      const criadas = this.tipologiasSalvas.filter((t) => !conhecidas.has(t.id) && !lidas.some((l: any) => l.id === t.id));
      this.tipologiasSalvas = [...lidas, ...criadas];
      this._lido = true;
      // O que foi gravado enquanto a leitura viajava pode não estar nela.
      rascunho.gravadosDesde(desde).forEach((e) => this._aoEventoDoRascunho(e));
      const perdidas = rascunho.conciliarLista('tipologia', this.tipologiasSalvas);
      if (perdidas.length > 0) {
        urbiVerso.notificar(`${perdidas.join(', ')}: a tipologia foi removida, e a mudança nela foi descartada.`, 'alerta');
      }
    } finally {
      if (this._idCarregado === id && seq === this._seq) this.carregando = false;
    }
  }

  private _aoEventoDoRascunho(e: EventoRascunho) {
    if (e.tipo !== 'gravado' || e.registro.tipo !== 'tipologia') return;
    this.tipologiasSalvas = this.tipologiasSalvas.map((t) => (Number(t.id) === e.registro.id ? { ...t, ...e.dados, ...e.resposta } : t));
  }

  /** As linhas como estão na tela: as salvas com o digitado por cima. */
  private get tipologias(): any[] {
    return this.rascunho.aplicarLista('tipologia', this.tipologiasSalvas);
  }

  /** Leva uma edição ao rascunho; `valorSalvo` é sempre o da linha gravada. */
  private _mudar(t: any, campo: string, valor: any) {
    const salva = this.tipologiasSalvas.find((x) => x.id === t.id);
    if (!this.editavel || !salva) return;
    this.rascunho.mudar({ tipo: 'tipologia', id: Number(t.id), rotulo: `Tipologia ${salva.nome || 'sem nome'}` },
      campo, valor, salva[campo] ?? (campo === 'tipo_unidade' ? 'apartamento' : salva[campo]));
  }

  // #340: unidades do catálogo ainda não alocadas em Receitas — mesma conta do
  // alerta PRODUTO_SUBALOCADO da Reconciliação (fluxo-invariantes.ts), aqui
  // como aviso local. A permuta física sai de dentro das alocações e não
  // desconta.
  private get _naoAlocadas() {
    return unidadesNaoAlocadasPorTipologia(this.receitas, this.tipologias);
  }

  render(): TemplateResult {
    if (this.estudo?.nivel_analise !== 'avancado') return html`${nothing}`;
    if (this.carregando) return html`<urbi-loading mensagem="Carregando tipologias..."></urbi-loading>`;
    if (this.falha && !this._lido) return avisoLeitura(this.falha, () => this._carregar());
    const lote = this.estudo?.tipo_empreendimento === 'loteamento';
    return html`
      ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
      <urbi-card titulo="Tipologias do empreendimento">
        ${this.tipologias.length === 0 ? html`
          <div class="vazio">
            <urbi-estado-vazio icone="fa-solid fa-table-list"
              mensagem="Nenhuma tipologia cadastrada — adicione a primeira."></urbi-estado-vazio>
          </div>` : this._renderTabela(this.tipologias, lote)}

        ${this.editavel ? html`
          <div class="acoes-topo">
            <urbi-botao variante="secundario" icone="fa-solid fa-plus" @click=${this._adicionar}>
              Adicionar Tipologia
            </urbi-botao>
          </div>` : nothing}
      </urbi-card>
      ${this._renderAvisoNaoAlocadas()}
      ${this.confirmRemover ? this._renderConfirm() : nothing}
    `;
  }

  // #340: aviso, por tipologia, de quantas unidades ainda faltam ser
  // alocadas em grupos de Receitas (a permuta física é parte das alocadas).
  private _renderAvisoNaoAlocadas(): TemplateResult {
    if (this.falha) return html`${nothing}`;
    if (this.falhaReceitas) {
      return avisoLeitura(this.falhaReceitas, () => this._carregar(), 'Por isso não dá para dizer quantas unidades faltam alocar.');
    }
    const naoAlocadas = this._naoAlocadas;
    if (naoAlocadas.length === 0) return html`${nothing}`;
    return html`
      <urbi-banner variante="alerta">
        <strong>Unidades ainda não alocadas em Receitas:</strong>
        <ul class="aviso-lista">
          ${naoAlocadas.map((t) => html`
            <li>${t.nome}: ${fmtNum(t.naoAlocado)} de ${fmtNum(t.quantidadeTotal)}</li>`)}
        </ul>
      </urbi-banner>
    `;
  }

  private _renderTabela(tips: any[], lote: boolean): TemplateResult {
    const dis = !this.editavel;
    const { unidades: totalUnidades, areaPrivativa: areaTotal, vagas: totalVagas } = totaisTipologias(tips);
    // #1030: wrapper com rolagem lateral — sem ele o card cortava as colunas da direita.
    return html`
      <div class="tip-rolagem">
      <table class=${lote ? 'tip lote' : 'tip'}>
        ${colgroup(lote ? COLUNAS_LOTE : COLUNAS_INC, dis)}
        <thead>
          <tr>
            <th>Nome</th>
            ${lote ? nothing : html`<th>Tipo</th>`}
            <th class="num">Área privativa</th>
            ${lote ? nothing : html`<th class="num">Dormitórios</th><th class="num">Vagas</th>`}
            <th class="num">Unidades</th>
            <th class="num">Área total</th>
            ${dis ? nothing : html`<th></th>`}
          </tr>
        </thead>
        <tbody>
          ${tips.map((t) => this._linha(t, lote, dis))}
          <tr class="total">
            <td>Total</td>
            ${lote ? nothing : html`<td></td>`}
            <td class="num"></td>
            ${lote ? nothing : html`<td></td><td class="num">${fmtNum(totalVagas)}</td>`}
            <td class="num">${fmtNum(totalUnidades)}</td>
            <td class="num">${fmtNum(areaTotal)} m²</td>
            ${dis ? nothing : html`<td></td>`}
          </tr>
        </tbody>
      </table>
      </div>
    `;
  }

  private _linha(t: any, lote: boolean, dis: boolean): TemplateResult {
    const num = (campo: string, sufixo: string, casas = 2) => html`
      <viab-num sufixo=${sufixo} casas-decimais=${casas} ?desabilitado=${dis}
        .valor=${t[campo] !== null && t[campo] !== undefined ? Number(t[campo]) : null}
        @urbi:input-numero-change=${(e: CustomEvent) => this._mudar(t, campo, e.detail.valor)}
      ></viab-num>`;

    return html`
      <tr>
        <td class="nome" title=${t.nome || ''}>
          <urbi-input ?desabilitado=${dis} .valor=${t.nome || ''}
            placeholder=${lote ? 'Lote' : 'Ex.: Studio'}
            @urbi:input-change=${(e: CustomEvent) => this._mudar(t, 'nome', e.detail.valor)}
          ></urbi-input>
        </td>
        ${lote ? nothing : html`
          <td class="tipo">
            <urbi-select .valor=${t.tipo_unidade || 'apartamento'} .opcoes=${TIPOS_UNIDADE_INC} ?desabilitado=${dis}
              @urbi:select-change=${(e: CustomEvent) => this._mudar(t, 'tipo_unidade', e.detail.valor)}
            ></urbi-select>
          </td>`}
        <td class="num">${num('area_privativa_m2', 'm²')}</td>
        ${lote ? nothing : html`
          <td class="num">${num('dormitorios', '', 0)}</td>
          <td class="num">${num('vagas', '', 0)}</td>`}
        <td class="num">${num('quantidade', '', 0)}</td>
        <td class="num">${fmtNum(n(t.area_privativa_m2) * n(t.quantidade))} m²</td>
        ${dis ? nothing : html`
          <td class="num acoes">
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover tipologia'} title="Remover tipologia"
              @click=${() => { this.confirmRemover = t; }}></urbi-botao>
          </td>`}
      </tr>
    `;
  }

  // ── CRUD (catálogo — nível estudo) ──

  private _adicionar = async () => {
    const estudoId = this.estudo.id;
    const avisar = avisoDoEstudo(this);
    try {
      const res = avisarSeGravou(this, ['tipologias'], await criarTipologia(estudoId, { ordem: this.tipologias.length }));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao criar tipologia', 'erro'); return; }
      if (this.estudo?.id !== estudoId) return;
      this.tipologiasSalvas = [...this.tipologiasSalvas, res];
      avisar('Tipologia adicionada.', 'sucesso');
    } catch (e: any) {
      avisar(e?.message || 'Erro ao criar tipologia', 'erro');
    }
  };

  private _renderConfirm(): TemplateResult {
    const c = this.confirmRemover!;
    return html`
      <urbi-modal title="Remover tipologia" maxWidth="420px" @urbi-modal:close=${() => this.confirmRemover = null}>
        <p>Remover a tipologia "${c?.nome || 'sem nome'}"?</p>
        <p class="sec">Não é possível remover uma tipologia com alocações de venda — remova as alocações primeiro.</p>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <urbi-botao variante="secundario" @click=${() => this.confirmRemover = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmar}>Remover</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _confirmar = async () => {
    const c = this.confirmRemover!;
    const avisar = avisoDoEstudo(this);
    this.confirmRemover = null;
    try {
      const res = avisarSeGravou(this, ['tipologias'], await removerTipologia(this.estudo.id, c.id));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao remover', 'erro'); return; }
    } catch (e: any) {
      // Outra pessoa já tinha removido: a linha sai daqui também.
      if (!sumiu('tipologia', e?.codigo)) { avisar(e?.message || 'Erro ao remover', 'erro'); return; }
    }
    this._removidas.add(Number(c.id));
    this.tipologiasSalvas = this.tipologiasSalvas.filter((y) => y.id !== c.id);
    this.rascunho.esquecer('tipologia', Number(c.id));
    avisar('Tipologia removida.', 'sucesso');
  };
}

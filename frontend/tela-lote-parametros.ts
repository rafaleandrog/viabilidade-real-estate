import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { fmtNum } from './viab-format.js';
import './viab-num.js';
import {
  formDoRegistro, corpoDoCadastro, localizacaoVazia, validarForm, ROTULO_STATUS, UFS, UOS_CATALOGO, uosDoCatalogo,
  type FormParametros, type LoteNucleo, type StatusVinculo,
} from './lote-parametros.js';

// Modal do cadastro do terreno, na aba Terrenos do Painel: cidade, UF e localização (lote e gleba) e, só no
// lote, coeficiente mínimo e máximo e gabarito máximo (e UOS/uso, informativos — a UOS é escolhida no catálogo
// e o uso sai dela). Um registro por imóvel do módulo, no schema do app (`lote_parametros`), ligado pelo id
// dele. O módulo é só leitura aqui — nada disto volta para ele.
//
// O PUT NÃO mora aqui: o modal pode sair da tela (cancelar, troca de aba) com a requisição em voo, e o
// resultado se perderia. Ele emite `viab-parametros-salvar` (detail: { imovelId, corpo }) e
// `viab-parametros-fechar`; quem salva, atualiza o cache e fecha é o Painel, que continua vivo.
// `salvando` e `erro` vêm de lá.

@customElement('viab-lote-parametros')
export class ViabLoteParametros extends LitElement {
  /** Lote ou gleba do módulo (linha da aba Terrenos): `{ id, id_legivel, area, rua, numero_lote, parcelamento_id, … }`. */
  @property({ attribute: false }) lote: LoteNucleo | null = null;
  @property() tipo: 'lote' | 'gleba' = 'lote';
  /** Registro de `lote_parametros` desse terreno, ou `null` se ainda não há. */
  @property({ attribute: false }) registro: any = null;
  /** Conferência do carimbo do registro contra o lote de hoje. */
  @property() status: StatusVinculo = 'sem-dados';
  @property({ type: Boolean }) editavel = false;
  /** O Painel está com o PUT em voo: fechar é ignorado e os botões ficam desabilitados. */
  @property({ type: Boolean }) salvando = false;
  /** Erro do último salvamento, devolvido pelo Painel. */
  @property() erro = '';

  @state() private form: FormParametros = {};
  @state() private erroLocal = '';

  static styles = css`
    .resumo { margin: 0 0 12px; color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); }
    .grade { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; flex-wrap: wrap; }
  `;

  willUpdate(changed: Map<string, unknown>) {
    // O Painel relê os registros depois de uma falha: o mesmo conteúdo num objeto novo não apaga o que foi digitado.
    const mesmo = (c: string) => !changed.has(c) || JSON.stringify(changed.get(c) ?? null) === JSON.stringify((this as any)[c] ?? null);
    if (!this.hasUpdated || !mesmo('registro') || !mesmo('lote')) {
      this.form = formDoRegistro(this.registro);
      this.erroLocal = '';
    }
  }

  /** Sem permissão, vínculo a conferir ou PUT em voo: uma edição feita depois de Salvar seria descartada ao fechar. */
  private get _bloqueado(): boolean {
    return !this.editavel || this.salvando || this.status === 'removido';
  }

  /** Os parâmetros são da identidade do lote: com o vínculo a conferir eles travam, e a localização segue editável. */
  private get _parametrosBloqueados(): boolean {
    return this._bloqueado || this.status === 'identificacao';
  }

  private _set(campo: string, valor: string | number | null) { this.form = { ...this.form, [campo]: valor }; }

  // Enquanto o Painel salva, fechar é ignorado e os botões ficam desabilitados.
  private _fechar = () => {
    if (this.salvando) return;
    this.dispatchEvent(new CustomEvent('viab-parametros-fechar', { bubbles: true, composed: true }));
  };

  private _pedir(corpo: Record<string, any>) {
    this.dispatchEvent(new CustomEvent('viab-parametros-salvar', {
      detail: { imovelId: Number(this.lote!.id), corpo }, bubbles: true, composed: true,
    }));
  }

  private _salvar = () => {
    if (this.salvando || !this.lote) return;
    const msg = validarForm(this.form);
    if (msg) { this.erroLocal = msg; return; }
    this.erroLocal = '';
    const soLocalizacao = this.tipo === 'gleba' || this.status === 'identificacao';
    if (soLocalizacao && this.registro == null && localizacaoVazia(this.form)) {
      this.erroLocal = 'Preencha a cidade, a UF ou o bairro, setor ou endereço.'; return;
    }
    this._pedir(corpoDoCadastro(this.form, this.lote, this.registro, { soLocalizacao }));
  };

  /** Regrava o carimbo com o lote de hoje: o usuário confirma que é o mesmo lote (ex.: retificação de área). */
  private _reconfirmar = () => {
    if (this.salvando || !this.lote) return;
    // Com o vínculo em "área mudou" o formulário continua editável: o que a pessoa já digitou vai junto
    // (um pedido só com o carimbo fecharia o modal e descartaria as edições visíveis).
    const msg = validarForm(this.form);
    if (msg) { this.erroLocal = msg; return; }
    this.erroLocal = '';
    this._pedir(corpoDoCadastro(this.form, this.lote, this.registro, { reconfirmar: true }));
  };

  /** Trocar a UOS reescreve o uso; "Não definida" limpa os dois. */
  private _escolherUos(valor: string) {
    const c = uosDoCatalogo(valor);
    this.form = { ...this.form, uos: c?.uos ?? '', uso: c?.uso ?? '' };
  }

  private _uos(): TemplateResult {
    const atual = String(this.form.uos ?? '').trim();
    const doCatalogo = uosDoCatalogo(atual);
    // Registro antigo com UOS fora do catálogo (digitada ou importada): continua visível e selecionada.
    const legado = atual && !doCatalogo ? [{ valor: atual, rotulo: `${atual} (fora do catálogo)` }] : [];
    return html`
      <urbi-select
        label="UOS (zoneamento)"
        ?desabilitado=${this._parametrosBloqueados}
        .valor=${doCatalogo?.uos ?? atual}
        .opcoes=${[{ valor: '', rotulo: 'Não definida' }, ...legado,
          ...UOS_CATALOGO.map((c) => ({ valor: c.uos, rotulo: c.uos }))]}
        @urbi:select-change=${(e: CustomEvent) => this._escolherUos(e.detail.valor)}
      ></urbi-select>`;
  }

  /** O uso é derivado da UOS, nunca digitado. */
  private _uso(): TemplateResult {
    return html`
      <urbi-input
        label="Uso"
        placeholder="Definido pela UOS"
        desabilitado
        .valor=${String(this.form.uso ?? '')}
      ></urbi-input>`;
  }

  private _num(campo: string, rotulo: string, casas = 2): TemplateResult {
    return html`
      <viab-num
        rotulo-em-uma-linha
        label=${rotulo}
        casas-decimais=${casas}
        ?desabilitado=${this._parametrosBloqueados}
        .valor=${this.form[campo] as number | null}
        @urbi:input-numero-change=${(e: CustomEvent) => this._set(campo, e.detail.valor)}
      ></viab-num>`;
  }

  private _texto(campo: string, rotulo: string, exemplo: string): TemplateResult {
    return html`
      <urbi-input
        label=${rotulo}
        placeholder=${exemplo}
        ?desabilitado=${this._bloqueado}
        .valor=${String(this.form[campo] ?? '')}
        @urbi:input-change=${(e: CustomEvent) => this._set(campo, String(e.detail.valor ?? ''))}
      ></urbi-input>`;
  }

  private _localizacao(): TemplateResult {
    return html`
      <div class="grade">
        ${this._texto('cidade', 'Cidade', 'Brasília')}
        <urbi-select
          label="UF"
          ?desabilitado=${this._bloqueado}
          .valor=${String(this.form.uf ?? '')}
          .opcoes=${[{ valor: '', rotulo: 'Não informada' }, ...UFS.map((u) => ({ valor: u, rotulo: u }))]}
          @urbi:select-change=${(e: CustomEvent) => this._set('uf', String(e.detail.valor ?? ''))}
        ></urbi-select>
        ${this._texto('localizacao', 'Bairro, setor ou endereço', 'Setor Sudoeste')}
      </div>`;
  }

  private _avisoStatus(): TemplateResult | typeof nothing {
    if (this.status === 'identificacao') {
      return html`<urbi-banner variante="alerta">O lote mudou no módulo desde o cadastro (parcelamento, rua, número,
        quadra ou conjunto diferentes). Confira que é o mesmo lote antes de usar os parâmetros.</urbi-banner>`;
    }
    if (this.status === 'area') {
      return html`<urbi-banner variante="info">A área do lote no módulo mudou desde o cadastro
        (${fmtNum(Number(this.registro?.area_m2) || 0)} m² → ${fmtNum(Number(this.lote?.area) || 0)} m²).
        Pode ser retificação: os valores continuam valendo.</urbi-banner>`;
    }
    return nothing;
  }

  render(): TemplateResult {
    if (!this.lote) return html`${nothing}`;
    const nome = this.lote.id_legivel || `#${this.lote.id}`;
    const gleba = this.tipo === 'gleba';
    const reconfirmavel = this.editavel && (this.status === 'identificacao' || this.status === 'area');
    return html`
      <urbi-modal title="${gleba ? 'Gleba' : 'Lote'} ${nome}" maxWidth="720px" @urbi-modal:close=${this._fechar}>
        <p class="resumo">
          Área no módulo: ${fmtNum(Number(this.lote.area) || 0)} m²${gleba ? '' : ` · Vínculo: ${ROTULO_STATUS[this.status]}`}.
          Estes dados são da app de viabilidade e não alteram o cadastro do módulo.
        </p>
        <urbi-grid sem-expandir min="100%" gap="16px">
        ${this._avisoStatus()}
        ${gleba ? nothing : html`<urbi-prosa papel="secao">Localização</urbi-prosa>`}
        ${this._localizacao()}
        ${gleba ? nothing : html`
        <urbi-prosa papel="secao">Parâmetros do lote</urbi-prosa>
        <div class="grade">
          ${this._num('coef_minimo', 'Coeficiente de aproveitamento mínimo')}
          ${this._num('coef_maximo', 'Coeficiente de aproveitamento máximo')}
          ${this._num('gabarito_maximo', 'Gabarito máximo (pavimentos)')}
          ${this._uos()}
          ${this._uso()}
        </div>`}
        ${(this.erroLocal || this.erro) ? html`<urbi-banner variante="erro">${this.erroLocal || this.erro}</urbi-banner>` : nothing}
        </urbi-grid>
        <div class="acoes">
          <urbi-botao variante="fantasma" ?desabilitado=${this.salvando} @click=${this._fechar}>${this.editavel ? 'Cancelar' : 'Fechar'}</urbi-botao>
          ${reconfirmavel
            ? html`<urbi-botao variante="fantasma" ?desabilitado=${this.salvando} @click=${this._reconfirmar}>Reconfirmar vínculo</urbi-botao>`
            : nothing}
          ${this.editavel
            ? html`<urbi-botao variante="primario" ?desabilitado=${this._bloqueado} ?carregando=${this.salvando} @click=${this._salvar}>Salvar</urbi-botao>`
            : nothing}
        </div>
      </urbi-modal>`;
  }
}

import { LitElement, html, css, nothing } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { customElement, property, state } from 'lit/decorators.js';
import { parseNumeroBR, textoCampoEdicao, textoCampoRepouso } from './viab-format.js';

// Input numérico com máscara pt-BR (bug #1): separador de milhar "." e decimal
// ",". Espelha a API do `urbi-input-numero` (valor: number|null, label, sufixo,
// desabilitado, evento `urbi:input-numero-change`) para ser drop-in — mas, ao
// contrário do primitivo (que usa <input type="number"> e por isso NÃO consegue
// exibir separador de milhar), mostra o número agrupado no estado de repouso.
//
// Estratégia (evita "pulo" de cursor): agrupamento no repouso (sem foco); ao
// focar, mostra o valor cru com vírgula decimal, fácil de editar; ao digitar,
// faz o parse e emite o número limpo.
//
// A flag `atenuado` (bug #15) deixa o campo em cinza para sinalizar que o dado
// não está sendo usado no cálculo naquele momento.
// #908: contador para o `id` do <input>, único por instância.
let _seqCampo = 0;

@customElement('viab-num')
export class ViabNum extends LitElement {
  // O <label> e o <input> moram no MESMO shadow root, então `for`/`id` resolve
  // ali dentro; o `id` único por instância evita colisão se o componente um
  // dia passar a renderizar em light DOM.
  private readonly _idCampo = `viab-num-${++_seqCampo}`;
  @property() label = '';
  // #908: nome acessível para quando NÃO há `label` visível (campo em célula de
  // tabela, cujo rótulo é a <td>/<th> vizinha). Com `label`, o `label` manda.
  @property({ attribute: 'rotulo-acessivel' }) rotuloAcessivel = '';
  @property({ type: Number }) valor: number | null = null;
  @property() sufixo = '';
  // #197: rótulo secundário, inline após o sufixo — mês correspondente ao
  // valor (ex.: "jan/27"), calculado pelo consumidor (`rotuloMesRelativo`).
  // Distinto de `sufixo` (unidade, ex.: "meses") porque os dois aparecem
  // juntos: "6 meses · jan/27".
  @property({ attribute: 'sufixo-mes' }) sufixoMes = '';
  // #197: passo do incremento/decremento das setas ⇅. 0 (padrão) esconde as
  // setas — mantém o campo como antes para quem não usa a feature.
  @property({ type: Number }) passo = 0;
  @property() placeholder = '';
  @property({ type: Boolean }) desabilitado = false;
  @property({ type: Boolean, reflect: true }) atenuado = false;
  @property({ type: Boolean }) obrigatorio = false;
  @property() erro = '';
  @property({ type: Number, attribute: 'casas-decimais' }) casasDecimais = 2;
  // #177: piso de casas decimais SEMPRE exibidas (1,2 → "1,20"); 0 (padrão)
  // mantém o comportamento anterior ("mínimo zero" — 12 continua "12", não
  // "12,00"). Campos de % passam `casas-minimas="2"`; campos de mês
  // (casas-decimais="0") não usam esta prop.
  @property({ type: Number, attribute: 'casas-minimas' }) casasMinimas = 0;
  /** Numa fileira em que todos os rótulos cabem numa linha, tira a segunda linha reservada acima deles. */
  @property({ type: Boolean, reflect: true, attribute: 'rotulo-em-uma-linha' }) rotuloEmUmaLinha = false;

  @state() private _foco = false;
  @state() private _rascunho = '';

  static styles = css`
    :host { display: block; }
    .campo { display: flex; flex-direction: column; gap: 4px; }
    /* #4: label com altura fixa de 2 linhas (ancorado ao rodapé) para que o
       campo alinhe com os vizinhos independentemente de o rótulo ter 1 ou 2
       linhas. O espaço reservado fica ACIMA do texto, mantendo o gap
       rótulo→campo constante em toda a fileira. */
    label {
      font-size: 0.75rem; text-transform: uppercase;
      color: var(--cor-texto-sec);
      font-weight: 700; letter-spacing: 0.4px;
      display: flex; align-items: flex-end;
      min-height: 2.4em; line-height: 1.2;
    }
    :host([rotulo-em-uma-linha]) label { min-height: 0; }
    .input-wrap {
      display: flex; align-items: center; gap: 6px;
      background: var(--cor-superficie-hover);
      border: 1px solid var(--cor-borda-forte);
      border-radius: 8px; padding: 0 10px; transition: border-color 0.15s, opacity 0.15s;
    }
    .input-wrap:focus-within { border-color: var(--cor-primaria-solida); }
    /* #245: o afixo é INFORMAÇÃO SECUNDÁRIA — a unidade ("meses") e o mês
       correspondente ("dez/30") acompanham o número, não competem com ele.
       Antes dividia o mesmo 0.875rem do input e disputava o olho em pé de
       igualdade. Menor corpo também devolve espaço horizontal ao número, que
       é a causa raiz do truncamento. */
    .afixo {
      color: var(--cor-texto-sec);
      font-size: 0.78rem; font-variant-numeric: tabular-nums;
      flex-shrink: 0; user-select: none;
    }
    /* #245: "min-width: 0" deixava o input encolher até truncar o número —
       os afixos têm "flex-shrink: 0", então TODO o aperto do container caía
       aqui. "4ch" reserva os dígitos do pior caso (999 + cursor) em unidade
       relativa à fonte, e não em px: o número nunca é cortado, e quem cede
       espaço passa a ser o container, não o dado. */
    input {
      flex: 1; min-width: 4ch; background: none; border: none; outline: none;
      color: var(--cor-texto);
      font-family: inherit; font-size: 0.875rem; padding: 8px 0;
      font-variant-numeric: tabular-nums;
    }
    input::placeholder { color: var(--cor-texto-fraco); }
    input:disabled { opacity: 0.5; }
    .stepper { display: flex; flex-direction: column; flex-shrink: 0; }
    .stepper button {
      all: unset; cursor: pointer; line-height: 1; font-size: 0.55rem;
      color: var(--cor-texto-sec); padding: 1px 3px;
    }
    .stepper button:hover:not(:disabled) { color: var(--cor-texto); }
    .stepper button:disabled { cursor: default; opacity: 0.35; }
    .afixo-mes { font-variant-numeric: normal; }
    /* #15: dado não utilizado no cálculo → cinza/atenuado. */
    :host([atenuado]) .input-wrap { opacity: 0.45; }
    :host([atenuado]) label { opacity: 0.6; }
    /* Campo obrigatório: asterisco no label; estado de erro: borda + mensagem. */
    .req { color: var(--cor-erro); margin-left: 2px; }
    .input-wrap.tem-erro { border-color: var(--cor-erro); }
    .erro-msg { color: var(--cor-erro); font-size: 0.72rem; margin-top: 2px; }
  `;

  // Repouso e foco mostram no MÁXIMO 2 casas (`CASAS_MAX_CAMPO`), qualquer que
  // seja `casas-decimais`: o teto é do app, não do consumidor. É só exibição —
  // `valor` continua exato e só o que a pessoa digita o substitui (focar e
  // sair sem digitar não emite evento). Com piso de casas (#177), o foco
  // completa com zeros — "1,2" edita como "1,20".
  private _fmtAgrupado(v: unknown): string {
    return textoCampoRepouso(v, this.casasDecimais, this.casasMinimas);
  }

  private _paraEdicao(v: unknown): string {
    return textoCampoEdicao(v, this.casasDecimais, this.casasMinimas);
  }

  private _display(): string {
    return this._foco ? this._rascunho : this._fmtAgrupado(this.valor);
  }

  // Rótulo efetivo: o `label` visível; na falta dele, o `rotulo-acessivel`.
  private _nomeAcessivel(): string {
    return this.label.trim() || this.rotuloAcessivel.trim();
  }

  // Nome acessível dos botões do stepper: com rótulo, "Aumentar <rótulo>".
  private _rotuloPasso(verbo: 'Aumentar' | 'Diminuir'): string {
    const rotulo = this._nomeAcessivel();
    return rotulo ? `${verbo} ${rotulo}` : verbo;
  }

  render() {
    return html`
      <div class="campo">
        ${this.label.trim() ? html`<label for=${this._idCampo}>${this.label}${this.obrigatorio ? html`<span class="req" aria-hidden="true">*</span>` : nothing}</label>` : nothing}
        <div class="input-wrap ${this.erro ? 'tem-erro' : ''}">
          <input
            id=${this._idCampo}
            type="text"
            inputmode="decimal"
            .value=${this._display()}
            placeholder=${this.placeholder}
            ?disabled=${this.desabilitado}
            aria-label=${ifDefined(!this.label.trim() && this.rotuloAcessivel.trim() ? this.rotuloAcessivel.trim() : undefined)}
            aria-required=${this.obrigatorio ? 'true' : 'false'}
            aria-invalid=${this.erro ? 'true' : 'false'}
            @focus=${this._onFocus}
            @blur=${this._onBlur}
            @input=${this._onInput}
          />
          ${this.passo > 0 && !this.desabilitado ? html`
            <span class="stepper">
              <button type="button" aria-label=${this._rotuloPasso('Aumentar')} @click=${() => this._incrementar(this.passo)}><urbi-icone classe="fa-solid fa-caret-up"></urbi-icone></button>
              <button type="button" aria-label=${this._rotuloPasso('Diminuir')} @click=${() => this._incrementar(-this.passo)}><urbi-icone classe="fa-solid fa-caret-down"></urbi-icone></button>
            </span>` : nothing}
          ${this.sufixo ? html`<span class="afixo">${this.sufixo}</span>` : nothing}
          ${this.sufixoMes ? html`<span class="afixo afixo-mes">${this.sufixoMes}</span>` : nothing}
        </div>
        ${this.erro ? html`<span class="erro-msg">${this.erro}</span>` : nothing}
      </div>
    `;
  }

  private _onFocus() {
    this._foco = true;
    this._rascunho = this._paraEdicao(this.valor);
  }

  private _onBlur() {
    this._foco = false;
  }

  private _onInput(e: Event) {
    const bruto = (e.target as HTMLInputElement).value;
    this._rascunho = bruto;
    const valor = parseNumeroBR(bruto);
    this.valor = valor;
    this.dispatchEvent(new CustomEvent('urbi:input-numero-change', {
      detail: { valor }, bubbles: true, composed: true,
    }));
  }

  // O evento sai no próprio clique: ele alimenta o rascunho, não um pedido, e uma
  // espera aqui deixaria a última seta fora de um "Salvar alterações" em seguida.
  private _incrementar(delta: number) {
    const novo = Math.max(0, (this.valor ?? 0) + delta);
    this.valor = novo;
    this.dispatchEvent(new CustomEvent('urbi:input-numero-change', {
      detail: { valor: novo }, bubbles: true, composed: true,
    }));
  }
}

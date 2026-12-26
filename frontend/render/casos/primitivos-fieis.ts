// Primitivos com o MARKUP e o CSS de dentro, para os casos que medem largura de
// coluna (`larguras-colunas`). O stub do espelho carrega só o `:host`: ele não
// desenha linha no `urbi-tabela` nem o `<input>`/`<select>` de dentro, então
// largura medida sobre ele seria ficção.
//
// O CSS é cópia do bundle público do shell (`urbi-tabela`, `urbi-input`,
// `urbi-select`, `urbi-botao`, `urbi-badge`), nas regras que decidem largura:
// padding, fonte, borda, gap e `max-width`. Não é o contrato de aparência — só
// a geometria. Quem usa passa `semStubDe: TAGS_FIEIS` ao `verificarRender`.

import { LitElement, css, html, nothing } from 'lit';
import w400 from '../../../scripts/render-fontes/montserrat-latin-400-normal.woff2';
import w600 from '../../../scripts/render-fontes/montserrat-latin-600-normal.woff2';
import w700 from '../../../scripts/render-fontes/montserrat-latin-700-normal.woff2';

export const TAGS_FIEIS = ['urbi-tabela', 'urbi-input', 'urbi-select', 'urbi-botao', 'urbi-badge', 'urbi-icone'];

/** A fonte padrão do tema: o harness fixa Liberation Sans, que é mais estreita. */
export async function carregarFonteDoTema(raiz: HTMLElement): Promise<void> {
  for (const [peso, url] of [[400, w400], [600, w600], [700, w700]] as const) {
    const f = new FontFace('Montserrat', `url(${url})`, { weight: String(peso) });
    await f.load();
    document.fonts.add(f);
  }
  raiz.style.fontFamily = 'Montserrat, sans-serif';
}

class Tabela extends LitElement {
  static properties = { colunas: { attribute: false }, linhas: { attribute: false } };
  declare colunas: any[];
  declare linhas: any[];
  static styles = css`
    :host { display: block; }
    .wrap { min-width: 0; overflow: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
    th {
      text-align: left; padding: 10px 12px; font-size: 0.6875rem; text-transform: uppercase;
      letter-spacing: 0.5px; font-weight: 700; white-space: nowrap;
    }
    td { padding: 10px 12px; vertical-align: middle; }
  `;
  render() {
    const cols = this.colunas ?? [];
    return html`<div class="wrap"><table>
      <thead><tr>${cols.map((c) => html`<th style=${c.largura ? `width:${c.largura}` : ''}>${c.label ?? ''}</th>`)}</tr></thead>
      <tbody>${(this.linhas ?? []).map((l) => html`<tr>${cols.map((c) => html`<td>${c.render ? c.render(l) : c.valor ? c.valor(l) : l[c.id]}</td>`)}</tr>`)}</tbody>
    </table></div>`;
  }
}

class Input extends LitElement {
  static properties = { valor: {}, placeholder: {} };
  declare valor: unknown;
  declare placeholder: string;
  static styles = css`
    :host { display: block; }
    .input-wrap { display: flex; align-items: center; gap: 8px; border: 1px solid; padding: 0 10px; }
    input {
      flex: 1; min-width: 0; text-overflow: ellipsis; border: none; background: none;
      font-family: inherit; font-size: 0.875rem; padding: 8px 0;
    }
  `;
  render() {
    return html`<div class="input-wrap"><input .value=${String(this.valor ?? '')} placeholder=${this.placeholder ?? ''}></div>`;
  }
}

class Select extends LitElement {
  static properties = { valor: {}, opcoes: { attribute: false }, placeholder: {} };
  declare valor: string;
  declare opcoes: { valor: string; rotulo: string }[];
  declare placeholder: string;
  static styles = css`
    :host { display: block; position: relative; }
    select {
      border: 1px solid; padding: 8px 10px; font-family: inherit; font-size: 0.875rem;
      max-width: 100%; box-sizing: border-box;
    }
  `;
  render() {
    const lista = this.opcoes ?? [];
    const comVazio = !!this.placeholder || !lista.some((o) => o.valor === this.valor);
    return html`<select>
      ${comVazio ? html`<option value="">${this.placeholder || 'Selecione'}</option>` : nothing}
      ${lista.map((o) => html`<option value=${o.valor} ?selected=${o.valor === this.valor}>${o.rotulo}</option>`)}
    </select>`;
  }
}

class Botao extends LitElement {
  static properties = { icone: {}, pequeno: { type: Boolean } };
  declare icone: string;
  declare pequeno: boolean;
  static styles = css`
    :host { display: inline-block; }
    button {
      box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px;
      border: none; font-family: inherit; font-size: 0.8125rem; font-weight: 600; line-height: 1.4;
    }
    button.pequeno { padding: 4px 10px; font-size: 0.75rem; }
  `;
  render() {
    return html`<button class=${this.pequeno ? 'pequeno' : ''}>
      ${this.icone ? html`<urbi-icone></urbi-icone>` : nothing}<slot></slot></button>`;
  }
}

class Badge extends LitElement {
  static styles = css`
    :host { display: inline-block; }
    .badge {
      display: inline-flex; align-items: center; padding: 2px 8px; font-size: 0.6875rem;
      font-weight: 600; line-height: 1.6; white-space: nowrap; border: 1px solid transparent;
    }
  `;
  render() { return html`<span class="badge"><slot></slot></span>`; }
}

// Sem a folha do Font Awesome o ícone teria largura zero.
class Icone extends LitElement {
  static styles = css`:host { display: inline-flex; width: 1em; height: 1em; }`;
}

const DEFINICOES = [Tabela, Input, Select, Botao, Badge, Icone];
TAGS_FIEIS.forEach((tag, i) => {
  if (!customElements.get(tag)) customElements.define(tag, DEFINICOES[i]);
});

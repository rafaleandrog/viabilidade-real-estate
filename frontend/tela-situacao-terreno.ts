import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ROTULO_SITUACAO, type SituacaoDoTerreno } from './terrenos-situacao.js';

// Janela em que a pessoa marca o terreno à mão como Comprometido ou Usado. Quem grava é o Painel, que
// continua vivo se a janela sair da tela com o pedido em voo: ela emite `viab-situacao-salvar`
// (detail: { situacao, observacao }) e `viab-situacao-fechar`; `salvando` e `erro` vêm de lá.

const MARCAVEIS = ['comprometido', 'usado'] as const;

@customElement('viab-situacao-terreno')
export class ViabSituacaoTerreno extends LitElement {
  @property() nome = '';
  /** A situação de hoje. O formulário nasce dela uma vez: a releitura não apaga o que foi digitado. */
  @property({ attribute: false }) atual: SituacaoDoTerreno | null = null;
  @property({ type: Boolean }) salvando = false;
  @property() erro = '';

  @state() private situacao: string = MARCAVEIS[0];
  @state() private observacao = '';

  static styles = css`
    .observacao { display: flex; flex-direction: column; gap: 4px; }
    .acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; flex-wrap: wrap; }
  `;

  willUpdate() {
    if (this.hasUpdated || !this.atual) return;
    if (this.atual.situacao === 'usado') this.situacao = 'usado';
    this.observacao = this.atual.observacao;
  }

  private _fechar = () => {
    if (!this.salvando) this.dispatchEvent(new CustomEvent('viab-situacao-fechar'));
  };

  private _salvar = () => {
    if (this.salvando) return;
    this.dispatchEvent(new CustomEvent('viab-situacao-salvar', { detail: { situacao: this.situacao, observacao: this.observacao } }));
  };

  render(): TemplateResult {
    return html`
      <urbi-modal title="Situação de ${this.nome}" maxWidth="520px" @urbi-modal:close=${this._fechar}>
        <urbi-grid sem-expandir min="100%" gap="16px">
          <urbi-prosa papel="secundario">A marcação é um aviso: não impede estudos neste terreno. Ela vale até alguém
            voltar ao automático, mesmo que os estudos mudem.</urbi-prosa>
          <urbi-select
            label="Situação"
            ?desabilitado=${this.salvando}
            .valor=${this.situacao}
            .opcoes=${MARCAVEIS.map((valor) => ({ valor, rotulo: ROTULO_SITUACAO[valor] }))}
            @urbi:select-change=${(e: CustomEvent) => { this.situacao = e.detail.valor; }}
          ></urbi-select>
          <div class="observacao">
            <urbi-textarea
              label="Observação"
              placeholder="Por que o terreno está nesta situação"
              rows="3"
              ?desabilitado=${this.salvando}
              .valor=${this.observacao}
              @urbi:input-change=${(e: CustomEvent) => { this.observacao = String(e.detail.valor ?? ''); }}
            ></urbi-textarea>
            <urbi-prosa papel="dica" data-campo="visibilidade">A observação é visível a todos que usam o app, inclusive quem não tem
              acesso aos estudos deste terreno.</urbi-prosa>
          </div>
          ${this.erro ? html`<urbi-banner variante="erro">${this.erro}</urbi-banner>` : nothing}
        </urbi-grid>
        <div class="acoes">
          <urbi-botao variante="fantasma" ?desabilitado=${this.salvando} @click=${this._fechar}>Cancelar</urbi-botao>
          <urbi-botao variante="primario" ?carregando=${this.salvando} @click=${this._salvar}>Salvar</urbi-botao>
        </div>
      </urbi-modal>`;
  }
}

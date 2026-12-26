import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import {
  urbiVerso, uploadDocumentoApelo, anexarDocumentoApelo, removerDocumentoApelo, analisarApelo,
} from './viabilidade-api.js';
import {
  fatoresDoApelo, linhasDeFontes, notaApeloExibida, NOTA_MAXIMA_APELO, NOTA_ALERTA_APELO, NOTA_CRITICA_APELO,
  OPCOES_TIPO_FONTE, type LinhaFonte,
} from './mercado-leitura.js';
import { minDaFileira } from './grade-fileira.js';
import { acoesDoArquivo } from './arquivo-acoes.js';
import { avisoLeitura, falhaDe } from './leitura.js';

// Os dois blocos do Apelo Comercial dentro da Análise de mercado (Rodada 18,
// fase 12), extraídos de da antiga tela do Apelo sem mudar rota nem tabela: as mesmas
// chamadas de API, a mesma regra de quem pode escrever. Quem carrega o Apelo é
// a página; os blocos recebem o que está gravado e avisam
// (`viab:apelo-alterado`) quando gravaram algo, para a página reler.

/** Aviso de que o Apelo foi gravado (fonte anexada, removida ou nota recalculada). */
export const EVENTO_APELO_ALTERADO = 'viab:apelo-alterado';

function avisar(el: HTMLElement) {
  el.dispatchEvent(new CustomEvent(EVENTO_APELO_ALTERADO, { bubbles: true, composed: true }));
}

/** O cartão quando a leitura do Apelo falha: diz que falhou e relê pelo mesmo aviso de quem gravou. */
function cartaoIlegivel(el: HTMLElement, titulo: string, oQue: string, motivo: string): TemplateResult {
  return html`<urbi-card titulo=${titulo}>${avisoLeitura(falhaDe(oQue, { mensagem: motivo }), () => avisar(el))}</urbi-card>`;
}

/** Card "Apelo comercial": nota geral em medidor, uma nota por fator e Recalcular. */
@customElement('viab-apelo-nota')
export class ViabApeloNota extends LitElement {
  @property({ attribute: false }) estudo: any = null;
  @property({ attribute: false }) apelo: any = null;
  @property({ attribute: false }) documentos: any[] = [];
  @property({ type: Boolean }) editavel = false;
  /** A leitura falhou: não há como dizer que não existe análise nem fonte. */
  @property({ type: Boolean }) ilegivel = false;
  /** Por que a leitura falhou, quando se sabe. */
  @property() motivo = '';
  @state() private analisando = false;

  render(): TemplateResult {
    if (this.ilegivel) return cartaoIlegivel(this, 'Apelo comercial', 'a nota do apelo', this.motivo);
    const nota = notaApeloExibida(this.apelo?.score_geral);
    const fatores = fatoresDoApelo(this.apelo);
    return html`
      <urbi-card titulo="Apelo comercial">
        ${this.editavel ? html`
          <urbi-linha justificar="fim">
            <urbi-botao variante="secundario" pequeno icone="fa-solid fa-rotate"
              ?carregando=${this.analisando}
              ?desabilitado=${(this.documentos?.length ?? 0) === 0}
              @click=${this._recalcular}>Recalcular</urbi-botao>
          </urbi-linha>
          ${(this.documentos?.length ?? 0) === 0 ? html`
            <urbi-prosa papel="dica">Anexe ao menos uma fonte para calcular o apelo.</urbi-prosa>` : nothing}
        ` : nothing}
        ${nota === null ? html`
          <urbi-estado-vazio icone="fa-solid fa-robot" mensagem="Nenhuma análise de apelo ainda."></urbi-estado-vazio>
        ` : html`
          <urbi-grid min="220px">
            <urbi-grafico-medidor rotulo="Nota geral" .min=${0} .max=${NOTA_MAXIMA_APELO} .valor=${nota}
              formato="numero"
              .faixas=${[
                { ate: NOTA_CRITICA_APELO, cor: 'var(--cor-erro)' },
                { ate: NOTA_ALERTA_APELO, cor: 'var(--cor-alerta)' },
                { ate: NOTA_MAXIMA_APELO, cor: 'var(--cor-sucesso)' },
              ]}></urbi-grafico-medidor>
          </urbi-grid>
          <urbi-grid min=${minDaFileira('140px', Math.min(3, fatores.length))}>
            ${fatores.map((f) => html`
              <urbi-kpi rotulo=${f.nome} formato="texto" .valor=${f.nota}
                variante=${f.alerta ? 'alerta' : ''}></urbi-kpi>`)}
          </urbi-grid>`}
      </urbi-card>`;
  }

  private _recalcular = async () => {
    if (this.analisando || !this.estudo) return;
    this.analisando = true;
    try {
      const res = await analisarApelo(this.estudo.id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro na análise', 'erro'); return; }
      // Falha de leitura de fonte não passa em silêncio (BUG7-15).
      const falhas: { nome_arquivo: string | null }[] = res?.falhas || [];
      if (falhas.length > 0) {
        const nomes = falhas.map((f) => f.nome_arquivo || 'arquivo sem nome').join(', ');
        urbiVerso.notificar(`Análise concluída, mas não foi possível ler: ${nomes}.`, 'alerta');
      } else {
        urbiVerso.notificar('Análise concluída.', 'sucesso');
      }
      avisar(this);
    } catch (err: any) {
      urbiVerso.notificar(err?.message || 'Erro na análise', 'erro');
    } finally {
      this.analisando = false;
    }
  };
}

/** Card "Fontes do apelo": as fontes anexadas e Adicionar fonte. */
@customElement('viab-apelo-fontes')
export class ViabApeloFontes extends LitElement {
  @property({ attribute: false }) estudo: any = null;
  @property({ attribute: false }) documentos: any[] = [];
  @property({ type: Boolean }) editavel = false;
  /** A leitura falhou: a lista vazia diria que não existe fonte. */
  @property({ type: Boolean }) ilegivel = false;
  /** Por que a leitura falhou, quando se sabe. */
  @property() motivo = '';
  @state() private formAberto = false;
  @state() private tipoDado = 'anuncios';
  @state() private textoAdicional = '';

  render(): TemplateResult {
    if (this.ilegivel) return cartaoIlegivel(this, 'Fontes do apelo', 'as fontes do apelo', this.motivo);
    const linhas = linhasDeFontes(this.documentos);
    const colunas: any[] = [
      { id: 'fonte', label: 'Fonte', valor: (l: LinhaFonte) => l.fonte },
      { id: 'tipo', label: 'Tipo', valor: (l: LinhaFonte) => l.tipo,
        render: (l: LinhaFonte) => html`<urbi-badge cor="info">${l.tipo}</urbi-badge>` },
      { id: 'arquivo', label: 'Arquivo', valor: (l: LinhaFonte) => l.arquivo,
        render: (l: LinhaFonte) => html`${l.arquivo === l.fonte ? nothing : l.arquivo} <urbi-linha quebrar>${acoesDoArquivo(l.item, true)}</urbi-linha>` },
    ];
    if (this.editavel) {
      colunas.push({ id: 'acoes', label: 'Ação', valor: () => '', largura: '110px',
        render: (l: LinhaFonte) => html`
          <urbi-botao variante="perigo" pequeno .ariaLabel=${`Remover ${l.fonte}`} @click=${() => this._remover(l.id)}>Remover</urbi-botao>` });
    }
    return html`
      <urbi-card titulo="Fontes do apelo">
        ${this.editavel ? html`
          <urbi-linha justificar="fim">
            <urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus"
              @click=${() => { this.formAberto = !this.formAberto; }}>Adicionar fonte</urbi-botao>
          </urbi-linha>` : nothing}
        ${this.editavel && this.formAberto ? this._renderForm() : nothing}
        <urbi-tabela .colunas=${colunas} .linhas=${linhas} responsivo="multiline"
          mensagem-vazio="Nenhuma fonte anexada."></urbi-tabela>
      </urbi-card>`;
  }

  private _renderForm(): TemplateResult {
    return html`
      <urbi-select label="Tipo de fonte" .valor=${this.tipoDado} .opcoes=${OPCOES_TIPO_FONTE}
        @urbi:select-change=${(e: CustomEvent) => { this.tipoDado = e.detail.valor; }}></urbi-select>
      <urbi-seletor-arquivo label="Arquivo" texto="Selecionar arquivo" accept=".pdf,.doc,.docx,.xls,.xlsx"
        @urbi:seletor-arquivo-change=${this._arquivo}></urbi-seletor-arquivo>
      <urbi-textarea label="Texto adicional" placeholder="Ex.: população do município/bairro" rows="3"
        .valor=${this.textoAdicional}
        @urbi:input-change=${(e: CustomEvent) => { this.textoAdicional = e.detail.valor; }}></urbi-textarea>
      <urbi-linha justificar="fim">
        <urbi-botao variante="secundario" pequeno ?desabilitado=${!this.textoAdicional.trim()}
          @click=${this._anexarTexto}>Anexar texto</urbi-botao>
      </urbi-linha>`;
  }

  private _arquivo = async (e: CustomEvent) => {
    const file: File | null = e.detail?.arquivo ?? (e.detail?.arquivos?.[0] ?? null);
    if (!file || !this.estudo) return;
    try {
      const up = await uploadDocumentoApelo(file);
      if (!up?.upload_id) { urbiVerso.notificar('Falha no upload', 'erro'); return; }
      await anexarDocumentoApelo(this.estudo.id, { upload_id: up.upload_id, tipo_dado: this.tipoDado, nome_arquivo: file.name });
      urbiVerso.notificar('Documento anexado.', 'sucesso');
      this.formAberto = false;
      avisar(this);
    } catch (err: any) { urbiVerso.notificar(err?.message || 'Erro no upload', 'erro'); }
  };

  private _anexarTexto = async () => {
    if (!this.estudo) return;
    try {
      await anexarDocumentoApelo(this.estudo.id, { tipo_dado: this.tipoDado, texto_adicional: this.textoAdicional.trim() });
      this.textoAdicional = '';
      this.formAberto = false;
      urbiVerso.notificar('Texto anexado.', 'sucesso');
      avisar(this);
    } catch (err: any) { urbiVerso.notificar(err?.message || 'Erro', 'erro'); }
  };

  private async _remover(docId: number) {
    if (!this.estudo) return;
    try { await removerDocumentoApelo(this.estudo.id, docId); avisar(this); }
    catch (err: any) { urbiVerso.notificar(err?.message || 'Erro', 'erro'); }
  }
}

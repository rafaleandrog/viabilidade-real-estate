import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import {
  urbiVerso,
  listarDocumentosEmpreendimento, uploadDocumentoEmpreendimento,
  anexarDocumentoEmpreendimento, removerDocumentoEmpreendimento,
} from './viabilidade-api.js';
import { RascunhoEstudo, REGISTRO_UNICO } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import { nomeDeArquivo, SECAO_PADRAO } from './documento-regras.js';
import './tela-terreno-nucleo.js';
import './viab-num.js';
import { deveRecarregarDataRoom } from './data-room.js';
import './viab-imagem-principal.js';
import { minDaFileira } from './grade-fileira.js';

// Sub-aba "Empreendimento → Informações" (nível Avançado · Lote 4 · #16).
//
// Dados de identificação do empreendimento + anexos. Matrícula e descrição são
// campos novos na tabela `estudos` (gravados via PATCH /estudos/:id). Os anexos
// (imagem principal, renders, plantas) vivem em `estudo_documentos` e usam o
// mesmo fluxo de upload do Apelo Comercial.

// A imagem principal (capa) tem card próprio com prévia (viab-imagem-principal,
// S7 · #89); aqui ficam só os demais anexos (renders, plantas).
const CATEGORIAS: { id: string; rotulo: string; accept: string; dica: string }[] = [
  { id: 'render', rotulo: 'Renders', accept: 'image/*', dica: 'Imagens de perspectiva/render.' },
  { id: 'planta', rotulo: 'Plantas baixas', accept: 'image/*,.pdf', dica: 'Plantas em PDF ou imagem.' },
];

@customElement('viab-empreendimento-info')
export class ViabEmpreendimentoInfo extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  @property({ type: Boolean }) podeEditar = false;
  /** true quando a sub-aba Informações é a visível; a volta a ela relê os anexos e a imagem. */
  @property({ type: Boolean }) ativa = true;

  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho);

  @state() private documentos: any[] = [];
  @state() private carregando = true;
  /** O estudo cujos anexos estão na tela: outro estudo relê do zero. */
  private _idCarregado: number | null = null;
  private ativaAntes = true;
  /** Só a leitura mais recente desenha; uma remoção também invalida as que estão em voo. */
  private seqDocumentos = 0;

  /** O campo como está na tela: o digitado, ou o salvo. */
  private _valor(campo: string): any { return this.rascunho.aplicar('estudo', this.estudo)[campo]; }
  private _texto(campo: string): string { return this._valor(campo) ?? ''; }
  private _numero(campo: string): number | null {
    const v = this._valor(campo);
    return v === null || v === undefined || v === '' ? null : Number(v);
  }
  private _mudar(campo: string, rotulo: string, valor: any): void {
    this.rascunho.mudar({ tipo: 'estudo', id: REGISTRO_UNICO, rotulo }, campo, valor, this.estudo[campo]);
  }

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .grid { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-end; }
    .campo { display: flex; flex-direction: column; gap: 4px; }
    /* #678 removeu o campo "Nome do empreendimento", mas a classe .campo.nome
       segue em uso por "Nome do terreno" manual (_renderTerreno) — a regra
       fica, sem ela esse campo perde a largura fixa e destoa de .matricula. */
    .campo.nome urbi-input { width: 280px; }
    .campo.matricula urbi-input { width: 220px; }
    .rotulo { font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); }
    .descricao { margin-top: 16px; }
    .cat { margin-top: 8px; }
    .cat h4 { margin: 0 0 2px; font-size: var(--texto-corpo, 0.8125rem); }
    .cat p.dica { margin: 0 0 8px; font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); }
    .docs { display: flex; flex-direction: column; }
    .doc { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--cor-borda-sutil); }
  `];

  updated() {
    const id = this.estudo?.id ?? null;
    const voltou = deveRecarregarDataRoom(this.ativaAntes, this.ativa, id !== null && id === this._idCarregado);
    this.ativaAntes = this.ativa;
    if (voltou) this._carregarDocumentos();
    if (id !== null && id !== this._idCarregado) {
      this._idCarregado = id;
      this.documentos = [];
      this.carregando = true;
      this._carregarDocumentos();
    }
  }

  /** `carregando` nasce true e só vale na primeira leitura: reler não troca a lista pelo aviso. */
  private async _carregarDocumentos() {
    const seq = ++this.seqDocumentos;
    try {
      const res = await listarDocumentosEmpreendimento(this.estudo.id);
      if (seq !== this.seqDocumentos) return;
      if (res?.erro) urbiVerso.notificar(res.mensagem || 'Erro ao carregar anexos', 'erro');
      else this.documentos = res.dados || [];
    } catch (e: any) {
      if (seq !== this.seqDocumentos) return;
      urbiVerso.notificar(e?.message || 'Erro ao carregar anexos', 'erro');
    }
    this.carregando = false;
  }

  render(): TemplateResult {
    if (this.estudo?.nivel_analise !== 'avancado') return html`${nothing}`;
    const dis = !this.editavel;
    // Rodada 18, fase 7: os quatro cartões em duas colunas no desktop e uma no
    // celular (`urbi-grid`). Os campos são gravados pelo "Salvar alterações" do
    // cabeçalho do estudo; anexos e imagem, na hora.
    return html`
      <urbi-stack>
        <urbi-grid min=${minDaFileira('440px', 2)}>
          <urbi-card titulo="Informações do empreendimento">
            <div class="grid">
              <div class="campo matricula">
                <span class="rotulo">Matrícula</span>
                <urbi-input ?desabilitado=${dis} placeholder="Nº da matrícula" .valor=${this._texto('matricula')}
                  @urbi:input-change=${(e: CustomEvent) => this._mudar('matricula', 'Matrícula', e.detail.valor)}
                ></urbi-input>
              </div>
            </div>

            <div class="descricao">
              <urbi-textarea label="Descrição" rows="4" ?desabilitado=${dis}
                placeholder="Descrição do empreendimento"
                .valor=${this._texto('descricao')}
                @urbi:input-change=${(e: CustomEvent) => this._mudar('descricao', 'Descrição', e.detail.valor)}
              ></urbi-textarea>
            </div>
          </urbi-card>

          <urbi-card titulo="Imagem principal">
            <viab-imagem-principal .estudo=${this.estudo} .editavel=${this.editavel} .ativa=${this.ativa}></viab-imagem-principal>
          </urbi-card>

          ${this._renderTerreno(dis)}

          <urbi-card titulo="Anexos">
            ${this.carregando
              ? html`<urbi-loading mensagem="Carregando anexos..."></urbi-loading>`
              : CATEGORIAS.map((c) => this._renderCategoria(c, dis))}
          </urbi-card>
        </urbi-grid>
      </urbi-stack>
    `;
  }

  private _renderCategoria(cat: { id: string; rotulo: string; accept: string; dica: string }, dis: boolean): TemplateResult {
    const docs = this.documentos.filter((d) => d.categoria === cat.id);
    return html`
      <div class="cat">
        <h4>${cat.rotulo}</h4>
        <p class="dica">${cat.dica}</p>
        ${docs.length === 0 ? html`<p class="sec">Nenhum arquivo.</p>` : html`
          <div class="docs">
            ${docs.map((d) => html`
              <div class="doc">
                <span><strong>${d.nome || d.nome_arquivo || 'arquivo'}</strong></span>
                ${!dis ? html`
                  <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover arquivo'} title="Remover arquivo"
                    @click=${() => this._remover(d.id)}></urbi-botao>` : nothing}
              </div>`)}
          </div>`}
        ${!dis ? html`
          <urbi-seletor-arquivo
            texto="Adicionar arquivo"
            accept=${cat.accept}
            @urbi:seletor-arquivo-change=${(e: CustomEvent) => this._arquivo(e, cat.id)}
          ></urbi-seletor-arquivo>` : nothing}
      </div>
    `;
  }

  private _renderTerreno(dis: boolean): TemplateResult {
    const nucleo = this.estudo.origem_terreno === 'nucleo';
    const inc = this.estudo.tipo_empreendimento === 'incorporacao';
    return html`
      <urbi-card titulo="Dados do terreno">
        ${nucleo
          ? html`<viab-terreno-nucleo
              .estudo=${this.estudo}
              .editavel=${this.editavel && this.estudo.status === 'rascunho'}
            ></viab-terreno-nucleo>`
          : html`
              <div class="grid">
                <div class="campo nome">
                  <span class="rotulo">Nome do terreno</span>
                  <urbi-input ?desabilitado=${dis} .valor=${this._texto('terreno_manual_nome')}
                    @urbi:input-change=${(e: CustomEvent) => this._mudar('terreno_manual_nome', 'Nome do terreno', e.detail.valor)}
                  ></urbi-input>
                </div>
                <viab-num label="Área do terreno" sufixo="m²" ?desabilitado=${dis}
                  .valor=${this._numero('terreno_manual_area')}
                  @urbi:input-numero-change=${(e: CustomEvent) => this._mudar('terreno_manual_area', 'Área do terreno', e.detail.valor)}
                ></viab-num>
              </div>`}
        ${inc ? html`
          <div class="grid" style="margin-top:12px">
            <viab-num label="Coeficiente mínimo" ?desabilitado=${dis}
              .valor=${this._numero('coef_aproveitamento_basico')}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudar('coef_aproveitamento_basico', 'Coeficiente mínimo', e.detail.valor)}
            ></viab-num>
            <viab-num label="Coeficiente máximo" ?desabilitado=${dis}
              .valor=${this._numero('coef_aproveitamento_maximo')}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudar('coef_aproveitamento_maximo', 'Coeficiente máximo', e.detail.valor)}
            ></viab-num>
          </div>` : nothing}
      </urbi-card>
    `;
  }

  private async _arquivo(e: CustomEvent, categoria: string) {
    const file: File | null = e.detail?.arquivo ?? (e.detail?.arquivos?.[0] ?? null);
    if (!file) return;
    // O estudo pode mudar enquanto o arquivo sobe: o anexo é do estudo em que foi escolhido.
    const estudoId = this.estudo.id;
    try {
      const up = await uploadDocumentoEmpreendimento(file);
      if (!up?.upload_id) { urbiVerso.notificar('Falha no upload', 'erro'); return; }
      const doc = await anexarDocumentoEmpreendimento(estudoId, {
        upload_id: up.upload_id, categoria, secao: SECAO_PADRAO, nome: nomeDeArquivo(file.name), nome_arquivo: file.name,
      });
      if (doc?.erro) { urbiVerso.notificar(doc.mensagem || 'Erro ao anexar', 'erro'); return; }
      urbiVerso.notificar('Arquivo anexado.', 'sucesso');
      this._carregarDocumentos();
    } catch (err: any) {
      urbiVerso.notificar(err?.message || 'Erro no upload', 'erro');
    }
  }

  private async _remover(docId: number) {
    try {
      const res = await removerDocumentoEmpreendimento(this.estudo.id, docId);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover', 'erro'); return; }
      this.documentos = this.documentos.filter((d) => d.id !== docId);
      urbiVerso.notificar('Arquivo removido.', 'sucesso');
      this._carregarDocumentos();
    } catch (err: any) {
      urbiVerso.notificar(err?.message || 'Erro ao remover', 'erro');
    }
  }
}

import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloConteudo } from './estilos.js';
import { anexarDocumentoEmpreendimento, editarDocumentoEmpreendimento, uploadDocumentoEmpreendimento, urbiVerso } from './viabilidade-api.js';
import {
  ACCEPT_ARQUIVO, LIMITE_ARQUIVO_MB, nomeDeArquivo, SECOES_DATA_ROOM, validarArquivo, validarLink, validarNome,
  type SecaoDataRoom,
} from './documento-regras.js';
import type { ItemDataRoom } from './data-room.js';

// Janela do Data room: adicionar um arquivo ou um link numa seção, ou mudar o nome e a
// seção de um item. Grava na hora, com aviso. Falhou, a janela continua aberta com o motivo
// e o que foi digitado. Um arquivo que subiu e não foi registrado fica provisório, e a
// plataforma o apaga sozinha: aqui não há o que desfazer.
//
// Eventos: `viab:data-room-gravado` (gravou; quem abriu relê a lista) e `viab:data-room-fechar`.

type Tipo = 'arquivo' | 'link';

const OPCOES_TIPO = [
  { valor: 'arquivo', rotulo: 'Arquivo' },
  { valor: 'link', rotulo: 'Link' },
];

@customElement('viab-data-room-janela')
export class ViabDataRoomJanela extends LitElement {
  @property({ type: Number }) estudoId: number | null = null;
  /** A seção do botão "Adicionar" clicado. */
  @property() secao: SecaoDataRoom = 'projeto';
  /** O item em edição; nulo para adicionar. */
  @property({ attribute: false }) item: ItemDataRoom | null = null;

  @state() private tipo: Tipo = 'arquivo';
  @state() private nome = '';
  @state() private link = '';
  @state() private secaoEscolhida: SecaoDataRoom = 'projeto';
  @state() private erros: { nome?: string; link?: string; geral?: string } = {};
  @state() private gravando = false;
  private arquivo: File | null = null;
  /** O nome que a escolha do arquivo preencheu: trocar o arquivo o troca, e o digitado não. */
  private nomeDoArquivo = '';

  static styles = [estiloConteudo];

  connectedCallback() {
    super.connectedCallback();
    this.nome = this.item?.nome ?? '';
    this.secaoEscolhida = this.item && this.item.categoria !== 'outros' ? this.item.categoria : this.secao;
  }

  render(): TemplateResult {
    const rotuloSecao = SECOES_DATA_ROOM.find((s) => s.id === this.secao)?.rotulo ?? '';
    return html`
      <urbi-modal title=${this.item ? 'Editar item' : `Adicionar em ${rotuloSecao}`} maxWidth="520px"
        .closeOnBackdrop=${false} @urbi-modal:close=${this._fechar}>
        <urbi-stack>
          ${this.item ? nothing : html`
            <urbi-select label="Tipo" .valor=${this.tipo} .opcoes=${OPCOES_TIPO} ?desabilitado=${this.gravando}
              @urbi:select-change=${(e: CustomEvent) => { this.tipo = e.detail.valor; this.arquivo = null; this.erros = {}; }}></urbi-select>`}
          ${this.item || this.tipo !== 'arquivo' ? nothing : html`
            <urbi-seletor-arquivo label="Arquivo" drop accept=${ACCEPT_ARQUIVO} ?desabilitado=${this.gravando}
              dica=${`PDF, imagem, Word, Excel ou PowerPoint, até ${LIMITE_ARQUIVO_MB} MB`}
              @urbi:seletor-arquivo-change=${this._escolherArquivo}></urbi-seletor-arquivo>`}
          ${this.item || this.tipo !== 'link' ? nothing : html`
            <urbi-input label="Endereço" tipo="url" placeholder="https://" obrigatorio .valor=${this.link}
              .erro=${this.erros.link ?? ''} ?desabilitado=${this.gravando}
              @urbi:input-change=${(e: CustomEvent) => { this.link = e.detail.valor; }}></urbi-input>`}
          <urbi-input label="Nome" obrigatorio .valor=${this.nome} .erro=${this.erros.nome ?? ''} ?desabilitado=${this.gravando}
            @urbi:input-change=${(e: CustomEvent) => { this.nome = e.detail.valor; }}></urbi-input>
          ${this.item ? html`
            <urbi-select label="Seção" .valor=${this.secaoEscolhida} ?desabilitado=${this.gravando}
              .opcoes=${SECOES_DATA_ROOM.map((s) => ({ valor: s.id, rotulo: s.rotulo }))}
              @urbi:select-change=${(e: CustomEvent) => { this.secaoEscolhida = e.detail.valor; }}></urbi-select>` : nothing}
          ${this.erros.geral ? html`<urbi-banner variante="erro">${this.erros.geral}</urbi-banner>` : nothing}
          <urbi-linha justificar="fim">
            <urbi-botao variante="secundario" ?desabilitado=${this.gravando} @click=${this._fechar}>Cancelar</urbi-botao>
            <urbi-botao ?carregando=${this.gravando} @click=${this._gravar}>${this.item ? 'Salvar' : 'Adicionar'}</urbi-botao>
          </urbi-linha>
        </urbi-stack>
      </urbi-modal>`;
  }

  private _fechar = () => {
    // A gravação já saiu: fechar agora esconderia o resultado dela.
    if (this.gravando) return;
    this.dispatchEvent(new CustomEvent('viab:data-room-fechar', { bubbles: true, composed: true }));
  };

  private _escolherArquivo = (e: CustomEvent) => {
    this.arquivo = e.detail?.arquivo ?? e.detail?.arquivos?.[0] ?? null;
    if (this.arquivo && (this.nome.trim() === '' || this.nome === this.nomeDoArquivo)) {
      this.nomeDoArquivo = nomeDeArquivo(this.arquivo.name);
      this.nome = this.nomeDoArquivo;
    }
    this.erros = {};
  };

  private _gravar = async () => {
    if (this.gravando || this.estudoId == null) return;
    const estudoId = this.estudoId;
    const nome = validarNome(this.nome);
    const erros: typeof this.erros = 'erro' in nome ? { nome: nome.erro } : {};
    let link = '', mime = '';
    if (!this.item && this.tipo === 'link') {
      // Espaço nas pontas vem de copiar e colar; no meio, o servidor recusa.
      const r = validarLink(this.link.trim());
      if ('erro' in r) erros.link = r.erro; else link = r.valor;
    }
    if (!this.item && this.tipo === 'arquivo') {
      const r = this.arquivo ? validarArquivo(this.arquivo) : { erro: 'Escolha um arquivo.' };
      if ('erro' in r) erros.geral = r.erro; else mime = r.valor;
    }
    this.erros = erros;
    if ('erro' in nome || erros.link || erros.geral) return;

    this.gravando = true;
    try {
      let res: any;
      if (this.item) {
        res = await editarDocumentoEmpreendimento(estudoId, this.item.id, { nome: nome.valor, secao: this.secaoEscolhida });
      } else if (this.tipo === 'link') {
        res = await anexarDocumentoEmpreendimento(estudoId, { secao: this.secao, nome: nome.valor, link });
      } else {
        // O navegador deduz o tipo pelo sistema da pessoa e às vezes o deixa vazio, o que a
        // plataforma recusa: vale o tipo da extensão.
        const arquivo = this.arquivo!;
        const up: any = await uploadDocumentoEmpreendimento(new File([arquivo], arquivo.name, { type: mime }));
        if (!up?.upload_id) throw new Error(up?.mensagem || 'Não foi possível enviar o arquivo.');
        res = await anexarDocumentoEmpreendimento(estudoId, {
          secao: this.secao, nome: nome.valor, upload_id: up.upload_id, nome_arquivo: arquivo.name,
        });
      }
      if (!res || res.erro) throw new Error(res?.mensagem || 'Não foi possível salvar.');
      urbiVerso.notificar(this.item ? 'Alterações salvas.' : this.tipo === 'link' ? 'Link adicionado.' : 'Arquivo adicionado.', 'sucesso');
      this.dispatchEvent(new CustomEvent('viab:data-room-gravado', { bubbles: true, composed: true }));
    } catch (e: any) {
      this.erros = { geral: e?.message || 'Não foi possível salvar.' };
    } finally {
      this.gravando = false;
    }
  };
}

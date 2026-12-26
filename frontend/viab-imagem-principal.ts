import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import {
  urbiVerso,
  listarDocumentosEmpreendimento, uploadDocumentoEmpreendimento,
  anexarDocumentoEmpreendimento, editarDocumentoEmpreendimento, removerDocumentoEmpreendimento,
} from './viabilidade-api.js';
import { avisoDoEstudo } from './aviso-estudo.js';
import { nomeDeArquivo, SECAO_PADRAO } from './documento-regras.js';
import { deveRecarregarDataRoom } from './data-room.js';
import { avisoLeitura, falhaDe, semLancar, type FalhaLeitura } from './leitura.js';

// Imagem principal (capa) do estudo — Preliminar e Avançado (S7 · #89).
//
// Componente reutilizável, hospedado tanto em Premissas (Preliminar) quanto em
// Empreendimento → Informações (Avançado). A imagem vive em `estudo_documentos`
// na categoria `imagem_principal` (mesma infra dos renders/plantas). É ÚNICA por
// estudo: o servidor desmarca a anterior ao marcar outra. No Avançado, a anterior
// continua no Data room, e "remover" aqui só tira a marca; apagar é lá. O
// Preliminar não tem Data room, então o servidor apaga a anterior ao trocar.
//
// A tabela `estudo_documentos` é `restrito`, então a prévia usa a URL assinada
// (`url`) que o backend anexa a cada documento — não o download direto por sessão.

// Extraída para ser testável sem harness de DOM: decide se `updated()` deve
// recarregar, comparando o id do estudo atual contra o último carregado —
// nunca contra um booleano "já carreguei alguma vez", que ficava preso na
// capa do primeiro estudo ao navegar para outro sem reload de página.
//
// `Number.isFinite` descarta `NaN`/`Infinity`: sem o guard, um id malformado
// chegando do backend faria `NaN !== NaN` (sempre `true` em JS) recarregar em
// loop a cada `updated()`. Achado na revisão do PR, registrado como observação
// não-bloqueante — corrigido junto por ser uma linha.
export function precisaCarregar(estudoId: number | null | undefined, idCarregado: number | null): boolean {
  return Number.isFinite(estudoId) && estudoId !== idCarregado;
}

/**
 * O guard usado nos três pontos de `_carregar()` (abaixo) para descartar a
 * resposta de uma fetch que ficou para trás — extraída pelo mesmo motivo de
 * `precisaCarregar`: sem harness de DOM neste repo, a decisão precisa ser uma
 * função pura para ter cobertura de teste. `_carregar()` chama esta mesma
 * função nos três pontos, não uma cópia inline — o teste exercita o código
 * real, não uma reimplementação que poderia divergir dele.
 */
export function respostaAindaVale(idDaChamada: number | undefined, idAtual: number | undefined): boolean {
  return idDaChamada === idAtual;
}

@customElement('viab-imagem-principal')
export class ViabImagemPrincipal extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  /** Quem a hospeda numa sub-aba avisa quando ela fica visível: o Data room troca a imagem. */
  @property({ type: Boolean }) ativa = true;

  @state() private doc: any = null;
  @state() private carregando = true;
  @state() private enviando = false;
  /** A leitura falhou: não se sabe se há imagem. */
  @state() private falha: FalhaLeitura | null = null;
  private idCarregado: number | null = null;
  private ativaAntes = true;
  /** Só a leitura mais recente desenha; trocar ou remover também invalida as que estão em voo. */
  private seqCarga = 0;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .previa {
      display: block; max-width: 320px; max-height: 220px; width: auto; height: auto;
      border-radius: 8px; object-fit: cover;
      border: 1px solid var(--cor-borda);
    }
    p.vazio {
      margin: 0 0 8px; font-size: var(--texto-rotulo, 0.75rem);
      color: var(--cor-texto-sec);
    }
    .acoes { margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  `];

  updated() {
    const voltou = deveRecarregarDataRoom(this.ativaAntes, this.ativa, this.idCarregado != null);
    this.ativaAntes = this.ativa;
    if (precisaCarregar(this.estudo?.id, this.idCarregado)) {
      this.idCarregado = this.estudo.id;
      this.carregando = true;
      this.falha = null;
      this.doc = null; // a do estudo anterior não fica na tela se a leitura falhar
      this._carregar();
    } else if (voltou && this.estudo?.id != null) {
      this._carregar();
    }
  }

  /**
   * Achado bloqueante da revisão do PR (2026-08-18): trocar o guard booleano
   * por comparação de id (acima) permite, pela primeira vez, DUAS chamadas de
   * `_carregar()` concorrentes — antes `_carregar()` só rodava uma vez por
   * tempo de vida do componente. Sem controle de qual fetch é a mais recente,
   * uma resposta antiga (estudo 42) pode chegar DEPOIS de uma nova (estudo
   * 99) — não há ordem garantida entre duas fetches HTTP — e sobrescrever
   * `this.doc` com a capa errada: o mesmo bug que este componente existe para
   * corrigir, reaparecendo por uma corrida assíncrona em vez do booleano.
   *
   * O `id` é capturado no início; toda escrita de estado (`doc`, `carregando`
   * no catch, `carregando` no fim) confere que o estudo não mudou de novo
   * enquanto a fetch estava em voo, e descarta a resposta em silêncio quando
   * mudou — quem vai atualizar a tela é a chamada mais nova, não esta.
   */
  private async _carregar() {
    const id = this.estudo?.id;
    const seq = ++this.seqCarga;
    const res = await semLancar(listarDocumentosEmpreendimento(id));
    if (!respostaAindaVale(id, this.estudo?.id)) return; // estudo mudou de novo enquanto isto estava em voo
    // Trocar ou remover a imagem durante a leitura a deixa para trás: vale o que se fez aqui.
    if (seq === this.seqCarga) {
      // Falha ao ler não é "sem imagem".
      this.falha = res?.erro ? falhaDe('a imagem principal', res) : null;
      if (!res?.erro) this.doc = (res?.dados || []).find((d: any) => d.principal) || null;
    }
    this.carregando = false;
  }

  render(): TemplateResult {
    if (this.carregando) {
      return html`<urbi-loading mensagem="Carregando imagem..."></urbi-loading>`;
    }
    // Sem ter lido, não se sabe se há imagem: escolher outra trocaria a que está gravada.
    const dis = !this.editavel || (!!this.falha && !this.doc);
    const falha = this.falha ?? (this.doc?.url_falhou && !this.doc?.url ? falhaDe('o arquivo da imagem principal') : null);
    return html`
      ${falha ? avisoLeitura(falha, () => this._carregar(), this.doc ? 'O arquivo continua guardado.' : '') : nothing}
      ${this.doc?.url
        ? html`<img class="previa" src=${this.doc.url} alt="Imagem principal do estudo" />`
        : falha ? nothing : html`<p class="vazio">${this._semImagem()}</p>`}
      ${!dis ? html`
        <div class="acoes">
          <urbi-seletor-arquivo
            texto=${this.doc ? 'Trocar imagem' : 'Adicionar imagem'}
            accept="image/*"
            @urbi:seletor-arquivo-change=${this._arquivo}
          ></urbi-seletor-arquivo>
          ${this.doc ? html`
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" ?carregando=${this.enviando}
              .ariaLabel=${'Remover imagem'} title="Remover imagem" @click=${this._remover}></urbi-botao>` : nothing}
        </div>` : nothing}
    `;
  }

  /** Por que não há imagem na tela: só é "nenhuma" quando a leitura disse isso. */
  private _semImagem(): string {
    return this.doc
      ? 'O arquivo da imagem principal não está mais disponível. Escolha outra imagem.' : 'Nenhuma imagem principal definida.';
  }

  private get _temDataRoom(): boolean { return this.estudo?.nivel_analise === 'avancado'; }

  private async _arquivo(e: CustomEvent) {
    const file: File | null = e.detail?.arquivo ?? (e.detail?.arquivos?.[0] ?? null);
    if (!file) return;
    this.enviando = true;
    const id = this.estudo.id;
    const avisar = avisoDoEstudo(this);
    try {
      const up = await uploadDocumentoEmpreendimento(file);
      if (!up?.upload_id) { avisar('Falha no upload', 'erro'); return; }
      const doc = await anexarDocumentoEmpreendimento(id, {
        upload_id: up.upload_id, categoria: 'imagem_principal', nome_arquivo: file.name,
        secao: SECAO_PADRAO, nome: nomeDeArquivo(file.name),
      });
      if (doc?.erro) { avisar(doc.mensagem || 'Erro ao anexar', 'erro'); return; }
      if (respostaAindaVale(id, this.estudo?.id)) { this.seqCarga++; this.falha = null; this.doc = doc; }
      avisar('Imagem principal atualizada.', 'sucesso');
      this._notificarMudanca();
    } catch (err: any) {
      avisar(err?.message || 'Erro no upload', 'erro');
    } finally {
      this.enviando = false;
    }
  }

  private async _remover() {
    if (!this.doc) return;
    this.enviando = true;
    const id = this.estudo.id;
    const avisar = avisoDoEstudo(this);
    try {
      const res = this._temDataRoom
        ? await editarDocumentoEmpreendimento(id, this.doc.id, { imagem_principal: false })
        : await removerDocumentoEmpreendimento(id, this.doc.id);
      if (res?.erro) { avisar(res.mensagem || 'Erro ao remover', 'erro'); return; }
      if (respostaAindaVale(id, this.estudo?.id)) { this.seqCarga++; this.falha = null; this.doc = null; }
      avisar(this._temDataRoom
        ? 'O estudo ficou sem imagem principal. O arquivo continua no Data room.' : 'Imagem removida.', 'sucesso');
      this._notificarMudanca();
    } catch (err: any) {
      avisar(err?.message || 'Erro ao remover', 'erro');
    } finally {
      this.enviando = false;
    }
  }

  private _notificarMudanca() {
    this.dispatchEvent(new CustomEvent('viab:imagem-principal-change', { bubbles: true, composed: true }));
  }
}

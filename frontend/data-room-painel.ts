import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import {
  buscarApelo, editarDocumentoEmpreendimento, listarDocumentosEmpreendimento, removerDocumentoEmpreendimento, urbiVerso,
} from './viabilidade-api.js';
import { precisaCarregar } from './viab-imagem-principal.js';
import { formatarData } from './viab-shared.js';
import {
  agruparDataRoom, categoriaIncompleta, categoriaVisivel, CATEGORIAS_DATA_ROOM, checklistDoPainel, deveRecarregarDataRoom,
  ICONE_FAMILIA, respostaDaCargaVale,
  type CategoriaDataRoom, type ItemDataRoom,
} from './data-room.js';
import type { SecaoDataRoom } from './documento-regras.js';
import './data-room-janela.js';

// Data room do estudo: em cada seção, os arquivos e links que a pessoa adicionou, com nome.
// Adicionar, editar, marcar a imagem principal e remover gravam na hora, com aviso. As
// fontes do Apelo Comercial aparecem só para leitura: são mantidas na Análise de mercado.

@customElement('viab-data-room')
export class ViabDataRoom extends LitElement {
  @property({ type: Object }) estudo: any = null;
  /** true quando a sub-aba Data room é a visível; a volta a ela recarrega. */
  @property({ type: Boolean }) ativa = false;
  /** Quem só lê não vê Adicionar nem as ações que gravam. O servidor confere de novo. */
  @property({ type: Boolean }) editavel = false;

  @state() private carregando = true;
  @state() private docsEmpreendimento: any[] | null = null;
  @state() private docsApelo: any[] | null = null;
  @state() private avisos: string[] = [];
  /** A janela aberta: adicionar na seção, ou editar o item. */
  @state() private janela: { secao: SecaoDataRoom; item: ItemDataRoom | null } | null = null;
  /** O item cuja gravação está em curso: as ações dele esperam. */
  @state() private ocupado: number | null = null;
  private idCarregado: number | null = null;
  private ativaAntes = false;
  /** Contador de requisição: só a carga mais recente desta instância atualiza a tela. */
  private seqCarga = 0;
  /** true depois da primeira carga terminar (mesmo com falha): recarga não pisca o loading. */
  private cargaConcluida = false;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    :host { display: block; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    p.vazio { margin: 0 0 8px; color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); }
    .check { margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--cor-borda); }
    .check li { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); }
    .check li.ok { color: var(--cor-texto); }
    /* Marca do item (presente/pendente): urbi-icone, no lugar de glifo de texto.
       O de presente leva rótulo acessível — é a única marca textual desse estado;
       o de pendente é decorativo, porque o sufixo em texto já diz "pendente". */
    .check .marca { margin-right: 6px; }
  `];

  updated() {
    const voltou = deveRecarregarDataRoom(this.ativaAntes, this.ativa, this.idCarregado != null);
    this.ativaAntes = this.ativa;
    if (precisaCarregar(this.estudo?.id, this.idCarregado)) {
      this.idCarregado = this.estudo.id;
      this.cargaConcluida = false;
      this.janela = null;
      this._carregar();
    } else if (voltou && this.estudo?.id != null) {
      this._carregar();
    }
  }

  private async _carregar() {
    const id = this.estudo?.id;
    const seq = ++this.seqCarga;
    // Recarga depois de uma carga concluída mantém a lista na tela (sem piscar o loading).
    if (!this.cargaConcluida) this.carregando = true;
    const [emp, ape] = await Promise.allSettled([
      listarDocumentosEmpreendimento(id),
      buscarApelo(id),
    ]);
    // Descarta se o estudo trocou ou se uma carga mais nova do mesmo estudo já foi disparada.
    if (!respostaDaCargaVale(seq, this.seqCarga, id, this.estudo?.id)) return;
    const avisos: string[] = [];
    // O wrapper da API devolve `{ erro }` em vez de lançar: resposta com erro é falha, não lista vazia.
    if (emp.status === 'fulfilled' && !emp.value?.erro) this.docsEmpreendimento = emp.value?.dados || [];
    else { this.docsEmpreendimento = null; avisos.push('Não foi possível carregar os documentos do Empreendimento.'); }
    if (ape.status === 'fulfilled' && !ape.value?.erro) this.docsApelo = ape.value?.documentos || [];
    else { this.docsApelo = null; avisos.push('Não foi possível carregar as fontes comerciais.'); }
    this.avisos = avisos;
    this.cargaConcluida = true;
    this.carregando = false;
  }

  /** Uma gravação direto na lista: avisa, e relê para mostrar o que ficou no servidor. */
  private async _gravar(id: number, acao: () => Promise<any>, sucesso: string) {
    if (this.ocupado != null) return;
    this.ocupado = id;
    try {
      const res = await acao();
      if (!res || res.erro) urbiVerso.notificar(res?.mensagem || 'Não foi possível salvar.', 'erro');
      else urbiVerso.notificar(sucesso, 'sucesso');
      await this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Não foi possível salvar.', 'erro');
    } finally {
      this.ocupado = null;
    }
  }

  private _marcarPrincipal(i: ItemDataRoom) {
    const estudoId = this.estudo.id;
    return this._gravar(i.id, async () => await editarDocumentoEmpreendimento(estudoId, i.id, { imagem_principal: !i.principal }),
      i.principal ? 'O estudo ficou sem imagem principal.' : 'Imagem principal atualizada.');
  }

  private async _remover(i: ItemDataRoom) {
    const estudoId = this.estudo.id;
    const sim = await urbiVerso.confirmar({
      titulo: i.link ? 'Remover link' : 'Remover arquivo',
      mensagem: `Remover "${i.nome}" do Data room?${i.link ? '' : ' O arquivo é apagado e não dá para desfazer.'}`,
      rotuloConfirmar: 'Remover', perigo: true,
    });
    if (!sim) return;
    await this._gravar(i.id, async () => await removerDocumentoEmpreendimento(estudoId, i.id),
      i.link ? 'Link removido.' : 'Arquivo removido.');
  }

  private _renderAcoes(i: ItemDataRoom): TemplateResult {
    const espera = this.ocupado != null;
    // PDF e imagem abrem no navegador; os demais só baixam.
    const abre = i.link ?? (i.familia === 'pdf' || i.familia === 'imagem' ? i.url : null);
    const editavel = this.editavel && i.origem === 'empreendimento';
    // Dois grupos, um em cada ponta: abrir e baixar à esquerda; estrela, lápis e lixeira à
    // direita, sempre nesta ordem, para cada botão cair na mesma posição em todas as linhas.
    return html`
      <urbi-linha justificar="entre">
        <urbi-linha>
          ${abre ? this._renderAbrir('Abrir', i, abre) : nothing}
          ${i.url ? this._renderAbrir('Baixar', i, enderecoParaBaixar(i.url)) : nothing}
          ${i.origem === 'apelo' ? html`<span>Só leitura</span>` : nothing}
          ${i.disponivel ? nothing : html`<urbi-badge cor="alerta">Arquivo indisponível</urbi-badge>`}
        </urbi-linha>
        ${editavel ? html`
          <urbi-linha gap="4px" data-acoes>
            ${i.familia === 'imagem' && i.disponivel ? html`
              <urbi-botao variante="fantasma" pequeno icone=${i.principal ? 'fa-solid fa-star' : 'fa-regular fa-star'} ?desabilitado=${espera}
                .ariaLabel=${i.principal ? `Desmarcar ${i.nome} como imagem principal` : `Usar ${i.nome} como imagem principal`}
                title=${i.principal ? 'Desmarcar imagem principal' : 'Usar como imagem principal'}
                @click=${() => this._marcarPrincipal(i)}></urbi-botao>` : nothing}
            <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-pen" ?desabilitado=${espera}
              .ariaLabel=${`Editar ${i.nome}`} title="Editar nome e seção"
              @click=${() => { this.janela = { secao: i.categoria as SecaoDataRoom, item: i }; }}></urbi-botao>
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" ?desabilitado=${espera}
              .ariaLabel=${`Remover ${i.nome}`} title="Remover" @click=${() => this._remover(i)}></urbi-botao>
          </urbi-linha>` : nothing}
      </urbi-linha>`;
  }

  /**
   * Abre o endereço em outra aba, sem dar a ela acesso a esta. É botão, e não `<a>`: a célula é
   * desenhada dentro da `urbi-tabela`, onde o estilo daqui não chega, e o `href` do `urbi-botao`
   * abriria nesta aba. A variante `texto` traz a cor de link do tema.
   */
  private _renderAbrir(rotulo: 'Abrir' | 'Baixar', i: ItemDataRoom, endereco: string): TemplateResult {
    return html`<urbi-botao variante="texto" pequeno compacto .ariaLabel=${`${rotulo} ${i.nome}`}
      @click=${() => window.open(endereco, '_blank', 'noopener,noreferrer')}>${rotulo}</urbi-botao>`;
  }

  private _colunas(): any[] {
    return [
      { id: 'nome', label: 'Nome', valor: (i: ItemDataRoom) => i.nome,
        render: (i: ItemDataRoom) => html`<urbi-icone classe=${ICONE_FAMILIA[i.familia]} aria-hidden="true"></urbi-icone> ${i.nome}` },
      { id: 'tipo', label: 'Tipo', largura: '180px', valor: (i: ItemDataRoom) => i.rotuloTipo,
        render: (i: ItemDataRoom) => i.principal ? html`${i.rotuloTipo} <urbi-badge cor="info">Imagem principal</urbi-badge>` : i.rotuloTipo },
      { id: 'data', label: 'Adicionado em', largura: '130px', valor: (i: ItemDataRoom) => formatarData(i.data) },
      { id: 'acoes', label: 'Ações', semRotuloMobile: true, largura: '240px', valor: () => '', render: (i: ItemDataRoom) => this._renderAcoes(i) },
    ];
  }

  render(): TemplateResult {
    if (this.carregando) {
      return html`<urbi-loading mensagem="Carregando documentos..."></urbi-loading>`;
    }
    const grupos = agruparDataRoom(this.docsEmpreendimento, this.docsApelo);
    const indisponiveis = { empreendimento: this.docsEmpreendimento === null, apelo: this.docsApelo === null };
    const lista = checklistDoPainel(grupos, indisponiveis);
    const colunas = this._colunas();
    return html`
      <urbi-stack>
        ${this.avisos.map((a) => html`<urbi-banner variante="alerta">${a}</urbi-banner>`)}
        ${CATEGORIAS_DATA_ROOM.filter(({ id }) => categoriaVisivel(id, grupos[id], indisponiveis)).map(({ id, rotulo }) => html`
          <urbi-card titulo=${rotulo} data-categoria=${id}>
            <!-- A vaga existe sempre, mesmo vazia: o cartão só lê "acoes" ao se desenhar, e o
                 botão que nascesse depois, quando a pessoa passa a poder editar, não apareceria. -->
            <span slot="acoes">${this.editavel && id !== 'outros' ? html`
              <urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus"
                .ariaLabel=${`Adicionar em ${rotulo}`} title="Adicionar arquivo ou link"
                @click=${() => { this.janela = { secao: id as SecaoDataRoom, item: null }; }}></urbi-botao>` : nothing}</span>
            ${this._renderItens(id, grupos[id], colunas, categoriaIncompleta(id, indisponiveis))}
            ${lista[id].length ? html`
              <ul class="check">
                ${lista[id].map((c) => html`
                  <li class=${c.estado === 'presente' ? 'ok' : c.estado}>${c.estado === 'presente'
                    ? html`<urbi-icone class="marca" classe="fa-solid fa-check" role="img" aria-label="Presente:"></urbi-icone>`
                    : c.estado === 'pendente' ? html`<urbi-icone class="marca" classe="fa-regular fa-circle" aria-hidden="true"></urbi-icone>` : nothing} ${c.rotulo}${c.estado === 'pendente' ? ' — pendente' : c.estado === 'indisponivel' ? ' — não verificado' : ''}</li>`)}
              </ul>` : nothing}
          </urbi-card>`)}
      </urbi-stack>
      ${this.janela && this.editavel ? html`
        <viab-data-room-janela .estudoId=${this.estudo?.id} .secao=${this.janela.secao} .item=${this.janela.item}
          @viab:data-room-fechar=${() => { this.janela = null; }}
          @viab:data-room-gravado=${() => { this.janela = null; this._carregar(); }}></viab-data-room-janela>` : nothing}
    `;
  }

  private _renderItens(id: CategoriaDataRoom, itens: ItemDataRoom[], colunas: any[], incompleta: boolean): TemplateResult {
    if (!itens.length) {
      return html`<p class="vazio">${incompleta ? 'Não foi possível carregar estes documentos.' : 'Nenhum arquivo ou link nesta seção.'}</p>`;
    }
    return html`
      <urbi-tabela data-itens=${id} .colunas=${colunas} .linhas=${itens} responsivo="multiline"></urbi-tabela>
      ${incompleta ? html`<p class="vazio">Pode faltar documento: uma das fontes não carregou.</p>` : nothing}`;
  }
}

/** O endereço assinado do arquivo, pedindo para baixar em vez de abrir. */
export function enderecoParaBaixar(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}download=true`;
}

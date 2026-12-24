import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import {
  urbiVerso, buscarApelo, buscarCronogramaAvancado, buscarParametrosAvancado,
  listarDocumentosEmpreendimento, listarTipologiasCatalogo,
} from './viabilidade-api.js';
import { RascunhoEstudo, REGISTRO_UNICO } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import { deveRecarregarDataRoom, enderecoParaAbrir, ICONE_FAMILIA, respostaDaCargaVale, type ItemDataRoom } from './data-room.js';
import { enderecoParaBaixar } from './data-room-painel.js';
import {
  anexosDaPagina, dadosEmLeitura, opcoesUf, SEM_DADO, type LeiturasInformacoes,
} from './informacoes-dados.js';
import { terrenoReal } from './terreno-estudo.js';
import './tela-terreno-nucleo.js';
import './viab-num.js';

// Sub-aba "Empreendimento → Informações" (nível Avançado): uma página para ver.
//
// No alto, as imagens do Data room; depois os dados do estudo, dos quais só nome,
// matrícula, UF e descrição são editáveis de cara, e o terreno em "Alterar terreno" (gravados pelo "Salvar
// alterações" do topo); e os projetos e links. Arquivo e link se acrescentam e
// removem só no Data room.

/** Os campos do terreno que o "Alterar terreno" edita. */
const CAMPOS_TERRENO = ['terreno_manual_nome', 'terreno_manual_cidade', 'terreno_manual_area', 'coef_aproveitamento_basico', 'coef_aproveitamento_maximo'];

/** A rota do Apelo não devolve o endereço do arquivo, e nenhuma página do app o abre. */
const SEM_ENDERECO = 'Fonte do Apelo: não abre pelo app';

/** Estudos com o terreno aberto para edição. Fora do componente: trocar o imóvel recarrega o estudo e remonta a página. */
const terrenoAberto = new Set<number>();

interface Anexos { docs: any[] | null; apelo: any[] | null }

@customElement('viab-empreendimento-info')
export class ViabEmpreendimentoInfo extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  @property({ type: Boolean }) podeEditar = false;
  /** true quando a sub-aba Informações é a visível; a volta a ela relê tudo. */
  @property({ type: Boolean }) ativa = true;

  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho);

  @state() private anexos: Anexos | null = null;
  @state() private lido: LeiturasInformacoes = {};
  /** Os nomes que o cartão "Imóveis vinculados" leu; `null` se ele não conseguiu. */
  @state() private imoveis: string[] | null | undefined = undefined;
  /** As cidades do cadastro desses imóveis, também lidas pelo cartão. */
  @state() private cidades: string[] | null | undefined = undefined;
  /** Imagens cujo arquivo o navegador não conseguiu mostrar, pelo endereço. */
  @state() private falhas = new Set<string>();
  @state() private ampliada: ItemDataRoom | null = null;

  /** O estudo cujos dados estão na tela: outro estudo relê do zero. */
  private _idCarregado: number | null = null;
  private ativaAntes = true;
  /** Só a leitura mais recente desenha. */
  private seqCarga = 0;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .fileira { display: flex; gap: 12px; overflow-x: auto; padding: 2px 2px 8px; }
    .imagem { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; gap: 4px; max-width: 280px; }
    .imagem img { display: block; height: 160px; max-width: 260px; object-fit: cover; border-radius: var(--raio-md); }
    .legenda { font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); overflow-wrap: anywhere; text-align: center; }
    .ampliada { display: block; max-width: 100%; max-height: 70vh; margin: 0 auto 16px; }
    .dados { display: flex; flex-wrap: wrap; gap: 16px 32px; }
    .dado { display: flex; flex-direction: column; gap: 4px; min-width: 120px; }
    .rotulo { font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); }
    .valor { font-size: var(--texto-corpo, 0.8125rem); overflow-wrap: anywhere; }
    .campos { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; margin-bottom: 16px; }
    .campo { display: flex; flex-direction: column; gap: 4px; max-width: 100%; }
    .campo.nome urbi-input { width: 320px; max-width: 100%; }
    .campo.matricula urbi-input { width: 220px; }
    .campo.uf urbi-select { width: 110px; }
    .descricao { max-width: 720px; margin-bottom: 16px; }
    .descricao .valor { white-space: pre-wrap; }
    .rodape { margin-top: 16px; }
  `];

  updated() {
    const id = this.estudo?.id ?? null;
    const voltou = deveRecarregarDataRoom(this.ativaAntes, this.ativa, id !== null && id === this._idCarregado);
    this.ativaAntes = this.ativa;
    if (this.estudo?.nivel_analise !== 'avancado') return;
    if (id !== null && id !== this._idCarregado) {
      this._idCarregado = id;
      this.anexos = null;
      this.lido = {};
      this.imoveis = undefined;
      this.cidades = undefined;
      this.falhas = new Set();
      this.ampliada = null;
      this._carregar();
    } else if (voltou) this._carregar();
  }

  /** Relê tudo o que a página mostra e é de outra página. `recarregarPaginas` chama depois de salvar. */
  async _carregar(): Promise<void> {
    const id = this.estudo?.id;
    if (id == null || this.estudo.nivel_analise !== 'avancado') return;
    const seq = ++this.seqCarga;
    const pedidos = await Promise.allSettled([
      listarDocumentosEmpreendimento(id),
      buscarApelo(id),
      listarTipologiasCatalogo(id),
      buscarCronogramaAvancado(id),
      buscarParametrosAvancado(id),
    ]);
    if (!respostaDaCargaVale(seq, this.seqCarga, id, this.estudo?.id)) return;
    // Resposta com `erro` é falha, como a exceção: nunca vira lista vazia.
    const [docs, apelo, tipologias, crono, parametros] = pedidos.map((p) =>
      (p.status === 'fulfilled' && p.value && !p.value.erro ? p.value : null));
    const anexosDoServidor = pedidos[0];
    if (!docs) {
      const falha: any = anexosDoServidor.status === 'fulfilled' ? anexosDoServidor.value : anexosDoServidor.reason;
      urbiVerso.notificar(falha?.mensagem || falha?.message || 'Erro ao carregar anexos', 'erro');
    }
    // Releitura que falha deixa na tela o que já tinha sido lido.
    this.anexos = {
      docs: docs ? docs.dados || [] : this.anexos?.docs ?? null,
      apelo: apelo ? apelo.documentos || [] : this.anexos?.apelo ?? null,
    };
    this.lido = {
      tipologias: tipologias ? tipologias.dados || [] : this.lido.tipologias ?? null,
      cronograma: crono ? crono.dados || [] : this.lido.cronograma ?? null,
      parametros: parametros ?? this.lido.parametros ?? null,
    };
    // Endereço novo pode carregar: o que falhou antes tenta de novo.
    this.falhas = new Set();
  }

  render(): TemplateResult {
    if (this.estudo?.nivel_analise !== 'avancado') return html`${nothing}`;
    const { imagens, projetosELinks } = anexosDaPagina(this.anexos?.docs, this.anexos?.apelo);
    return html`
      <urbi-grid sem-expandir min="100%" gap="16px">
        ${this._renderImagens(imagens)}
        ${this._renderDados()}
        ${this._renderTerreno()}
        ${this._renderProjetos(projetosELinks)}
      </urbi-grid>
      ${this.ampliada ? this._renderAmpliada(this.ampliada) : nothing}
    `;
  }

  private _atalhoDataRoom(): TemplateResult {
    return html`<urbi-botao class="atalho" variante="texto" pequeno icone="fa-solid fa-folder-open"
      @click=${() => this.dispatchEvent(new CustomEvent('viab:abrir-data-room'))}>Abrir o Data room</urbi-botao>`;
  }

  private _semArquivo(i: ItemDataRoom): boolean {
    return !i.disponivel || !i.url || this.falhas.has(i.url);
  }

  private _falhou(url: string) {
    this.falhas = new Set([...this.falhas, url]);
  }

  private _renderImagens(imagens: ItemDataRoom[]): TemplateResult {
    let corpo: TemplateResult;
    if (!this.anexos) corpo = html`<urbi-loading mensagem="Carregando imagens..."></urbi-loading>`;
    else if (this.anexos.docs === null) corpo = html`<p class="sec">Não foi possível carregar as imagens.</p>`;
    else if (imagens.length === 0) {
      corpo = html`<urbi-linha quebrar alinhar="centro">
        <span class="sec">Nenhuma imagem. Elas se acrescentam no Data room.</span>${this._atalhoDataRoom()}
      </urbi-linha>`;
    } else {
      corpo = html`<div class="fileira" role="list">
        ${imagens.map((i) => html`
          <div class="imagem" role="listitem">
            ${this._semArquivo(i)
              ? html`<urbi-badge cor="alerta">Imagem indisponível</urbi-badge>`
              : html`<urbi-botao variante="fantasma" .ariaLabel=${`Ampliar ${i.nome}`} title="Ampliar"
                  @click=${() => { this.ampliada = i; }}>
                  <img src=${i.url!} alt=${i.nome} @error=${() => this._falhou(i.url!)}>
                </urbi-botao>`}
            <span class="legenda">${i.nome}${i.principal ? ' (principal)' : ''}</span>
          </div>`)}
      </div>`;
    }
    return html`<urbi-card class="imagens" titulo="Imagens do projeto">${corpo}</urbi-card>`;
  }

  private _renderAmpliada(i: ItemDataRoom): TemplateResult {
    return html`
      <urbi-modal .title=${i.nome} maxWidth="960px" @urbi-modal:close=${() => { this.ampliada = null; }}>
        ${this._semArquivo(i)
          ? html`<p class="sec">Não foi possível mostrar ${i.nome}.</p>`
          : html`<img class="ampliada" src=${i.url!} alt=${i.nome} @error=${() => this._falhou(i.url!)}>`}
        ${i.url ? html`<urbi-linha justificar="fim">
          <urbi-botao variante="secundario" icone="fa-solid fa-download"
            @click=${() => this._abrir(enderecoParaBaixar(i.url!))}>Baixar</urbi-botao>
        </urbi-linha>` : nothing}
      </urbi-modal>`;
  }

  private _abrir(endereco: string) {
    window.open(endereco, '_blank', 'noopener,noreferrer');
  }

  // ── Dados ──────────────────────────────────────────────────────────────────

  /** O campo como está na tela: o digitado, ou o salvo. */
  private _valor(campo: string): any { return this.rascunho.aplicar('estudo', this.estudo)[campo]; }
  private _texto(campo: string): string { return this._valor(campo) ?? ''; }
  private _numero(campo: string): number | null {
    const v = this._valor(campo);
    return v === null || v === undefined || v === '' ? null : Number(v);
  }
  private _mudar(campo: string, rotulo: string, valor: any): void {
    if (!this.editavel) return;
    this.rascunho.mudar({ tipo: 'estudo', id: REGISTRO_UNICO, rotulo }, campo, valor, this.estudo[campo]);
  }

  private _leitura(rotulo: string, valor: string, classe = ''): TemplateResult {
    return html`<div class="dado ${classe}"><span class="rotulo">${rotulo}</span><span class="valor">${valor}</span></div>`;
  }

  private _campoTexto(classe: string, campo: string, rotulo: string): TemplateResult {
    if (!this.editavel) return this._leitura(rotulo, this._texto(campo).trim() || SEM_DADO, classe);
    return html`
      <div class="campo ${classe}">
        <urbi-input label=${rotulo} .valor=${this._texto(campo)}
          @urbi:input-change=${(e: CustomEvent) => this._mudar(campo, rotulo, e.detail.valor)}></urbi-input>
      </div>`;
  }

  private _renderEditaveis(): TemplateResult {
    const uf = this._texto('uf');
    const descricao = this._texto('descricao');
    return html`
      <div class="campos">
        ${this._campoTexto('nome', 'nome', 'Nome')}
        ${this._campoTexto('matricula', 'matricula', 'Matrícula')}
        ${this.editavel ? html`
          <div class="campo uf">
            <urbi-select label="UF" .valor=${uf} .opcoes=${opcoesUf(uf)}
              @urbi:select-change=${(e: CustomEvent) => this._mudar('uf', 'UF', e.detail.valor)}></urbi-select>
          </div>` : this._leitura('UF', uf || SEM_DADO, 'uf')}
      </div>
      <div class="descricao">
        ${this.editavel ? html`
          <urbi-textarea label="Descrição" rows="4" .valor=${descricao}
            @urbi:input-change=${(e: CustomEvent) => this._mudar('descricao', 'Descrição', e.detail.valor)}></urbi-textarea>`
          : this._leitura('Descrição', descricao.trim() || SEM_DADO)}
      </div>`;
  }

  private _renderDados(): TemplateResult {
    const porSalvar = this.rascunho.dados('estudo');
    const CAMPO_DO_DADO: Record<string, string> = {
      'terreno-nome': 'terreno_manual_nome', 'terreno-cidade': 'terreno_manual_cidade', 'terreno-area': 'terreno_manual_area',
      'coef-minimo': 'coef_aproveitamento_basico', 'coef-maximo': 'coef_aproveitamento_maximo',
    };
    return html`
      <urbi-card class="gerais" titulo="Dados gerais">
        ${this._renderEditaveis()}
        <div class="dados">
          ${dadosEmLeitura(this.rascunho.aplicar('estudo', this.estudo), { ...this.lido, imoveis: this.imoveis, cidades: this.cidades }).map((d) =>
            this._leitura(CAMPO_DO_DADO[d.id] in porSalvar ? `${d.rotulo} (por salvar)` : d.rotulo, d.valor, d.id))}
        </div>
        ${this._podeAlterarTerreno && !this._terrenoAberto ? html`
          <div class="rodape">
            <urbi-botao class="alterar-terreno" variante="secundario" pequeno icone="fa-solid fa-pen"
              @click=${() => { terrenoAberto.add(this.estudo.id); this.requestUpdate(); }}>Alterar terreno</urbi-botao>
          </div>` : nothing}
      </urbi-card>`;
  }

  // ── Terreno ────────────────────────────────────────────────────────────────

  private get _nucleo(): boolean { return terrenoReal(this.estudo); }

  /** Manual: nome, área e coeficientes. Núcleo: os imóveis (só em rascunho) e os coeficientes. */
  private get _podeAlterarTerreno(): boolean {
    if (!this.editavel) return false;
    return !this._nucleo || this.estudo.status === 'rascunho' || this.estudo.tipo_empreendimento === 'incorporacao';
  }

  private get _terrenoAberto(): boolean {
    if (!this._podeAlterarTerreno) return false;
    const pendente = this.rascunho.dados('estudo');
    return terrenoAberto.has(this.estudo.id) || CAMPOS_TERRENO.some((c) => c in pendente);
  }

  private _numeroTerreno(campo: string, rotulo: string, sufixo = ''): TemplateResult {
    return html`<viab-num rotulo-em-uma-linha label=${rotulo} sufixo=${sufixo}
      .valor=${this._numero(campo)}
      @urbi:input-numero-change=${(e: CustomEvent) => this._mudar(campo, rotulo, e.detail.valor)}></viab-num>`;
  }

  /** Os imóveis vinculados do Núcleo, para ver; e os campos do terreno, depois de "Alterar terreno". */
  private _renderTerreno(): TemplateResult {
    const aberto = this._terrenoAberto;
    if (!this._nucleo && !aberto) return html`${nothing}`;
    const inc = this.estudo.tipo_empreendimento === 'incorporacao';
    return html`
      <urbi-card class="terreno" titulo=${this._nucleo ? 'Imóveis vinculados' : 'Alterar terreno'}>
        ${this._nucleo ? html`
          <viab-terreno-nucleo .estudo=${this.estudo} .rascunho=${this.rascunho}
            @viab:imoveis-lidos=${(e: CustomEvent) => {
              if (e.detail.estudoId !== this.estudo.id) return;
              this.imoveis = e.detail.nomes;
              this.cidades = e.detail.cidades;
            }}
            .podeRefazer=${this.editavel && this.estudo.status === 'rascunho'}
            .editavel=${aberto && this.estudo.status === 'rascunho'}></viab-terreno-nucleo>` : nothing}
        ${aberto ? html`
          <div class="campos">
            ${this._nucleo ? nothing : html`
              ${this._campoTexto('terreno-nome-campo', 'terreno_manual_nome', 'Nome do terreno')}
              ${this._campoTexto('terreno-cidade-campo', 'terreno_manual_cidade', 'Cidade do terreno')}
              ${this._numeroTerreno('terreno_manual_area', 'Área do terreno', 'm²')}`}
            ${inc ? html`
              ${this._numeroTerreno('coef_aproveitamento_basico', 'Coeficiente mínimo')}
              ${this._numeroTerreno('coef_aproveitamento_maximo', 'Coeficiente máximo')}` : nothing}
          </div>` : nothing}
      </urbi-card>`;
  }

  // ── Projetos e links ───────────────────────────────────────────────────────

  private _colunas(): any[] {
    return [
      { id: 'nome', label: 'Nome', valor: (i: ItemDataRoom) => i.nome,
        render: (i: ItemDataRoom) => html`<urbi-icone classe=${ICONE_FAMILIA[i.familia]} aria-hidden="true"></urbi-icone> ${i.nome}` },
      { id: 'acoes', label: 'Ações', semRotuloMobile: true, largura: '220px', valor: () => '', render: (i: ItemDataRoom) => {
        const abre = enderecoParaAbrir(i);
        const baixa = !abre && i.url ? enderecoParaBaixar(i.url) : null;
        return html`
          <urbi-linha quebrar alinhar="centro">
            ${abre && i.disponivel ? html`<urbi-botao variante="texto" pequeno compacto .ariaLabel=${`Abrir ${i.nome}`}
              @click=${() => this._abrir(abre)}>Abrir</urbi-botao>` : nothing}
            ${baixa && i.disponivel ? html`<urbi-botao variante="texto" pequeno compacto .ariaLabel=${`Baixar ${i.nome}`}
              @click=${() => this._abrir(baixa)}>Baixar</urbi-botao>` : nothing}
            ${i.disponivel ? nothing : html`<urbi-badge cor="alerta">Arquivo indisponível</urbi-badge>`}
            ${i.disponivel && !abre && !baixa ? html`<span>${SEM_ENDERECO}</span>` : nothing}
          </urbi-linha>`;
      } },
    ];
  }

  private _renderProjetos(itens: ItemDataRoom[]): TemplateResult {
    let corpo: TemplateResult;
    if (!this.anexos) corpo = html`<urbi-loading mensagem="Carregando..."></urbi-loading>`;
    else {
      const incompleta = this.anexos.docs === null || this.anexos.apelo === null;
      corpo = html`
        ${itens.length === 0
          ? incompleta ? nothing : html`<p class="sec">Nenhum projeto ou link.</p>`
          : html`<urbi-tabela class="itens" .colunas=${this._colunas()} .linhas=${itens} responsivo="multiline"></urbi-tabela>`}
        ${incompleta ? html`<p class="sec">Não foi possível carregar parte dos arquivos; a lista pode estar incompleta.</p>` : nothing}`;
    }
    return html`
      <urbi-card class="projetos" titulo="Projetos e links">
        ${corpo}
        <urbi-linha quebrar alinhar="centro">
          <span class="sec">Arquivos e links se acrescentam e removem no Data room.</span>${this._atalhoDataRoom()}
        </urbi-linha>
      </urbi-card>`;
  }
}

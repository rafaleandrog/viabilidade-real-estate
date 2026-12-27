import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { avisoLeitura, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { estiloConteudo } from './estilos.js';
import { minDaFileira } from './grade-fileira.js';
import { formatarData } from './viab-shared.js';
import type { ItemMenu } from './estudo-cartao.js';
import { avisoDeExcluida, avisoDeExclusao, LIMITE_NOME_EMPRESA, nomeEmpresaLimpo, podeGerirEmpresas, type Empresa } from './empresas.js';
import { urbiVerso, listarEmpresas, criarEmpresa, atualizarEmpresa, removerEmpresa } from './viabilidade-api.js';

// Aba Empresas do Painel: a lista em cartões, criar, editar e excluir. Alocar um estudo
// é na tela dele (`tela-estudo.ts`), por quem o edita.
//
// O clique em qualquer ponto do cartão abre a página da Empresa (`tela-empresa.ts`); no teclado, quem
// abre é a seta, como no cartão do estudo (`estudo-cartao.ts`).

/** Largura mínima de cada metade do cartão (identidade e números) para ficarem lado a lado. */
const MEIO_CARTAO = 400;

/** O que está aberto na janela: `id` nulo é uma Empresa nova. */
interface Formulario { id: number | null; nome: string; descricao: string }

@customElement('viab-tela-empresas')
export class ViabTelaEmpresas extends LitElement {
  /** `null` = ainda não lidas. */
  @state() private empresas: Empresa[] | null = null;
  @state() private falha: FalhaLeitura | null = null;
  @state() private form: Formulario | null = null;
  @state() private formErro = '';
  @state() private excluirAlvo: Empresa | null = null;
  @state() private excluirErro = '';
  @state() private gravando = false;
  /** Lista estreita: os números ficam abaixo do nome, como no cartão de estudo. */
  @state() private empilhado = false;
  private _medidor: ResizeObserver | null = null;
  private _medida: Element | null = null;
  private _carga = 0;
  private _aoEscolher: ((id: string) => void) | null = null;

  static styles = [estiloConteudo, css`
    .form-campos { display: flex; flex-direction: column; gap: 12px; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
  `];

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('urbi:contexto-app', this._aoMudarContexto);
    void this._carregar();
  }

  disconnectedCallback() {
    window.removeEventListener('urbi:contexto-app', this._aoMudarContexto);
    super.disconnectedCallback();
    this._medidor?.disconnect();
    this._medida = null;
  }

  /** Mede a linha do topo, que tem a largura da lista e não depende dos cartões. */
  updated() {
    const topo = this.renderRoot.querySelector('[data-campo="topo"]');
    if (topo === this._medida) return;
    this._medidor ??= new ResizeObserver(([m]) => {
      // As duas metades, os 12px entre elas e o respiro com a borda do `urbi-card` (34px).
      if (m.contentRect.width > 0) this.empilhado = m.contentRect.width < 2 * MEIO_CARTAO + 12 + 34;
    });
    this._medidor.disconnect();
    this._medida = topo;
    if (topo) this._medidor.observe(topo);
  }

  /** O nível chega depois da tela montada, e pode mudar com ela aberta: os controles seguem o de agora. */
  private _aoMudarContexto = () => this.requestUpdate();

  private get _podeGerir(): boolean {
    return podeGerirEmpresas(urbiVerso.contexto()?.nivel);
  }

  private async _carregar(): Promise<void> {
    const carga = ++this._carga;
    const r = await semLancar(listarEmpresas());
    // Só a última leitura vale: a de antes de uma gravação traria a lista velha.
    if (carga !== this._carga) return;
    if (r?.erro || !Array.isArray(r?.dados)) { this.falha = falhaDe('as Empresas', r); return; }
    this.falha = null;
    this.empresas = r.dados;
  }

  render(): TemplateResult {
    const tentar = () => this._carregar();
    // Sem o nível ainda, "só leitura" seria um palpite: espera por ele como espera pela lista.
    if (!this.empresas || urbiVerso.contexto()?.carregado === false) {
      return this.falha ? avisoLeitura(this.falha, tentar) : html`<urbi-loading mensagem="Carregando Empresas..."></urbi-loading>`;
    }
    const podeGerir = this._podeGerir;
    return html`
      <urbi-stack>
        ${this.falha ? avisoLeitura(this.falha, tentar, LEITURA_ANTERIOR) : nothing}
        <urbi-linha quebrar justificar="entre" gap="12px" data-campo="topo">
          <urbi-prosa papel="secundario">Uma Empresa reúne estudos. Só os aprovados entram no consolidado dela.</urbi-prosa>
          ${podeGerir ? html`
            <urbi-botao class="nova-empresa" variante="primario" icone="fa-solid fa-plus" @click=${() => this._abrirForm(null)}>Nova Empresa</urbi-botao>` : nothing}
        </urbi-linha>
        ${this.empresas.length === 0 ? html`
          <urbi-estado-vazio icone="fa-solid fa-building"
            mensagem="Nenhuma Empresa ainda"
            submensagem=${'Uma Empresa agrupa os estudos de um mesmo negócio, para somar os aprovados num consolidado. '
              + (podeGerir ? 'Clique em “Nova Empresa” para criar a primeira e depois escolha a Empresa dentro de cada estudo.'
                : 'Quem tem nível de escrita no app cria a primeira.')}></urbi-estado-vazio>` : html`
          <urbi-stack role="list">
            ${repeat(this.empresas, (e) => e.id, (e) => this._cartao(e, podeGerir))}
          </urbi-stack>`}
      </urbi-stack>
      <urbi-menu-contexto @urbi:menu-escolha=${(e: CustomEvent) => this._aoEscolher?.(String(e.detail?.id ?? ''))}></urbi-menu-contexto>
      ${this.form ? this._renderForm(this.form) : nothing}
      ${this.excluirAlvo ? this._renderExcluir(this.excluirAlvo) : nothing}
    `;
  }

  private _cartao(e: Empresa, podeGerir: boolean): TemplateResult {
    const origem = ['Criada', e.autor_nome ? `por ${e.autor_nome}` : '', e.criado_em ? `em ${formatarData(e.criado_em)}` : ''].filter(Boolean).join(' ');
    // Lado a lado, a metade vazia antes dos números os deixa nas duas últimas colunas do cartão de estudo.
    const lado = this.empilhado ? 'inicio' : 'fim';
    const numero = (chave: string, rotulo: string, valor: number, dica: string) => html`
      <div data-numero=${chave} title=${dica}>
        <urbi-linha justificar=${lado}><urbi-prosa><strong>${valor}</strong></urbi-prosa></urbi-linha>
        <urbi-linha justificar=${lado}><urbi-prosa papel="fraco">${rotulo}</urbi-prosa></urbi-linha>
      </div>`;
    const numeros = html`
      ${numero('estudos', 'Estudos', e.estudos_alocados, 'Estudos nesta Empresa, em qualquer status, inclusive os que você não acessa')}
      ${numero('aprovados', 'Aprovados', e.estudos_aprovados, 'Estudos aprovados: os que entram no consolidado')}`;
    const abrir = () => urbiVerso.navegarSub(`/empresas/${e.id}`);
    // Os botões param o clique, para o cartão não agir junto.
    const parar = (fn: (ev: Event) => void) => (ev: Event) => { ev.stopPropagation(); fn(ev); };
    const botoes = html`
      <urbi-linha gap="0" justificar="fim">
        ${podeGerir ? html`
          <urbi-botao class="cartao-menu" variante="fantasma" pequeno icone="fa-solid fa-ellipsis"
            title="Mais ações" .ariaLabel=${`Mais ações de ${e.nome}`}
            @click=${parar((ev) => this._abrirMenu(ev.currentTarget as HTMLElement, e))}></urbi-botao>` : nothing}
        <urbi-botao class="cartao-abrir" variante="fantasma" pequeno icone="fa-solid fa-arrow-right"
          title="Abrir Empresa" .ariaLabel=${`Abrir ${e.nome}`} @click=${parar(abrir)}></urbi-botao>
      </urbi-linha>`;
    return html`
      <urbi-card clicavel role="listitem" data-empresa=${e.id} @urbi:card-click=${abrir}>
        <urbi-grid min=${this.empilhado ? '100%' : minDaFileira(`${MEIO_CARTAO}px`, 2)} gap="12px">
          <urbi-linha expandir gap="16px">
            <urbi-avatar tamanho="40" nome=${e.nome} icone="fa-regular fa-building"></urbi-avatar>
            <div expandir>
              <urbi-prosa truncar data-campo="nome" title=${e.nome}><strong>${e.nome}</strong></urbi-prosa>
              ${e.descricao ? html`<urbi-prosa truncar papel="secundario" data-campo="descricao" title=${e.descricao}>${e.descricao}</urbi-prosa>` : nothing}
              ${origem !== 'Criada' ? html`<urbi-prosa papel="dica" data-campo="origem">${origem}</urbi-prosa>` : nothing}
            </div>
          </urbi-linha>
          ${this.empilhado ? html`
            <urbi-grid min=${minDaFileira('80px', 3)} gap="8px">
              ${numeros}${botoes}
            </urbi-grid>` : html`
            <urbi-linha expandir gap="12px">
              <div expandir></div>
              <urbi-grid expandir min=${minDaFileira('72px', 2)} gap="8px">${numeros}</urbi-grid>
              ${botoes}
            </urbi-linha>`}
        </urbi-grid>
      </urbi-card>`;
  }

  private _abrirMenu(gatilho: HTMLElement, e: Empresa) {
    const menu = this.renderRoot.querySelector('urbi-menu-contexto') as
      (HTMLElement & { rotulo: string; abrirEm(x: number, y: number, itens: ItemMenu[]): void }) | null;
    if (!menu) return;
    const r = gatilho.getBoundingClientRect();
    this._aoEscolher = (id) => {
      if (id === 'editar') this._abrirForm(e);
      else if (id === 'excluir') { this.excluirErro = ''; this.excluirAlvo = e; }
    };
    menu.rotulo = `Ações de ${e.nome}`;
    menu.abrirEm(r.left, r.bottom + 4, [
      { id: 'editar', rotulo: 'Editar', icone: 'fa-solid fa-pen' },
      { id: 'sep-excluir', rotulo: '', separador: true },
      { id: 'excluir', rotulo: 'Excluir', icone: 'fa-solid fa-trash' },
    ]);
  }

  private _abrirForm(e: Empresa | null) {
    this.formErro = '';
    this.form = { id: e?.id ?? null, nome: e?.nome ?? '', descricao: e?.descricao ?? '' };
  }

  // Com a gravação em voo a janela não fecha: a resposta decide se ela some ou mostra o erro.
  private _fechar = () => { if (!this.gravando) { this.form = null; this.excluirAlvo = null; } };

  private _renderForm(f: Formulario): TemplateResult {
    return html`
      <urbi-modal title=${f.id === null ? 'Nova Empresa' : 'Editar Empresa'} maxWidth="520px" @urbi-modal:close=${this._fechar}>
        <div class="form-campos">
          <urbi-input label="Nome" obrigatorio placeholder="Ex.: Incorporadora Norte" .valor=${f.nome}
            @urbi:input-change=${(e: CustomEvent) => { this.formErro = ''; this.form = { ...this.form!, nome: String(e.detail?.valor ?? '') }; }}></urbi-input>
          <urbi-textarea label="Descrição" rows="3" .valor=${f.descricao}
            @urbi:input-change=${(e: CustomEvent) => { this.form = { ...this.form!, descricao: String(e.detail?.valor ?? '') }; }}></urbi-textarea>
          ${this.formErro ? html`<urbi-banner variante="erro">${this.formErro}</urbi-banner>` : nothing}
          <div class="form-acoes">
            <urbi-botao variante="fantasma" ?desabilitado=${this.gravando} @click=${this._fechar}>Cancelar</urbi-botao>
            <urbi-botao class="salvar-empresa" variante="primario" ?carregando=${this.gravando} @click=${this._salvar}>
              ${f.id === null ? 'Criar' : 'Salvar'}</urbi-botao>
          </div>
        </div>
      </urbi-modal>`;
  }

  private _salvar = async () => {
    const f = this.form;
    if (!f || this.gravando) return;
    const nome = nomeEmpresaLimpo(f.nome);
    if (nome === null) { this.formErro = `Informe um nome de 1 a ${LIMITE_NOME_EMPRESA} caracteres.`; return; }
    this.gravando = true;
    this.formErro = '';
    const dados = { nome, descricao: f.descricao.trim() };
    const r = await semLancar(f.id === null ? criarEmpresa(dados) : atualizarEmpresa(f.id, dados));
    this.gravando = false;
    if (r?.erro) this.formErro = r.mensagem || 'Não foi possível salvar a Empresa.';
    else {
      this.form = null;
      urbiVerso.notificar(f.id === null ? 'Empresa criada.' : 'Empresa salva.', 'sucesso');
    }
    // Relê também na recusa: a gravação sem resposta pode ter valido, e a Empresa pode ter sido excluída.
    await this._carregar();
  };

  private _renderExcluir(e: Empresa): TemplateResult {
    return html`
      <urbi-modal title="Excluir Empresa" maxWidth="440px" @urbi-modal:close=${this._fechar}>
        <div class="form-campos">
          <urbi-prosa data-campo="excluir">Excluir <strong>${e.nome}</strong>? ${avisoDeExclusao(e.estudos_alocados)}</urbi-prosa>
          ${this.excluirErro ? html`<urbi-banner variante="erro">${this.excluirErro}</urbi-banner>` : nothing}
          <div class="form-acoes">
            <urbi-botao variante="fantasma" ?desabilitado=${this.gravando} @click=${this._fechar}>Cancelar</urbi-botao>
            <urbi-botao class="confirmar-excluir" variante="perigo" ?carregando=${this.gravando} @click=${this._excluir}>Excluir</urbi-botao>
          </div>
        </div>
      </urbi-modal>`;
  }

  private _excluir = async () => {
    const alvo = this.excluirAlvo;
    if (!alvo || this.gravando) return;
    this.gravando = true;
    this.excluirErro = '';
    const r = await semLancar(removerEmpresa(alvo.id));
    this.gravando = false;
    if (r?.erro) this.excluirErro = r.mensagem || 'Não foi possível excluir a Empresa.';
    else {
      this.excluirAlvo = null;
      urbiVerso.notificar(avisoDeExcluida(Number(r?.estudos_desalocados) || 0), 'sucesso');
    }
    await this._carregar();
  };
}

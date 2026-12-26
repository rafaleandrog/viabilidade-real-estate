import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { avisoLeitura, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { customElement, state } from 'lit/decorators.js';
import { estiloConteudo } from './estilos.js';
import {
  urbiVerso, listarRegioesMercado, criarRegiaoMercado, atualizarRegiaoMercado,
  removerRegiaoMercado, listarColetasMercado, lerColetasRecentesMercado,
} from './viabilidade-api.js';
import {
  coletasRecentes, curvaColetas, dataColeta, regiaoAtiva, resumoRegioes, situacaoColeta, type JanelaColetas, type SerieRegiao,
} from './regioes-resumo.js';
import { minDaFileira } from './grade-fileira.js';

// Tela de configuração das REGIÕES MONITORADAS (#200) — manifesto
// `telas_config.mercado_regioes`. Injetada pelo shell na área de config, sem
// urbi-shell-page (mesmo padrão de viabilidade-config-curvas/benchmarks).
//
// Cada região é uma região administrativa/bairro que a rotina diária
// (`rotinas.coleta_mercado_diaria`, framework de agenda) varre em busca de
// notícias e anúncios de imóveis, usando as palavras-chave daqui. O resultado
// aparece no estudo, na aba Análise de mercado.
//
// Escrita é admin-only (o backend também bloqueia).

@customElement('viabilidade-config-mercado')
export class ViabConfigMercado extends LitElement {
  // BUG7-14: era `@property`, mas o shell instancia esta tela em Admin → Apps
  // via `document.createElement` e nunca passa props (só `expandir`) — o campo
  // ficava sempre `false` e um não-admin via os botões de escrita, que tomam
  // 403 no backend. Derivado direto de `urbiVerso`, funciona em qualquer host.
  private get somenteLeitura(): boolean {
    return urbiVerso.contexto()?.nivel !== 'admin';
  }

  @state() private regioes: any[] = [];
  @state() private carregando = true;
  /** Coletas dos últimos 30 dias por região; `null` = a leitura não veio. */
  @state() private recentes: SerieRegiao[] | null = null;
  /** A janela que o servidor mediu: é o eixo das curvas dos cartões. */
  @state() private janela: JanelaColetas | null = null;
  @state() private editando: any = null;
  @state() private formNome = '';
  @state() private formUf = 'DF';
  @state() private formChaves = '';
  @state() private formAtiva = true;
  @state() private salvando = false;
  @state() private removerAlvo: any = null;
  @state() private coletasDe: any = null;
  @state() private coletas: any[] = [];
  @state() private falha: FalhaLeitura | null = null;
  @state() private falhaRecentes: FalhaLeitura | null = null;
  @state() private falhaColetas: FalhaLeitura | null = null;
  @state() private lendoColetas = false;
  /** A lista já foi lida: uma releitura que falha não a apaga. */
  private _lida = false;

  static styles = [estiloConteudo, css`
    .topo { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
    .topo .nota { margin: 0; }
    .form-linha { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; margin-bottom: 10px; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; }
    .coleta { border-bottom: 1px solid var(--cor-borda-sutil); padding: 8px 0; }
    .coleta p { margin: 2px 0 0; font-size: 0.82rem; }
    .nota { font-size: 0.8rem; color: var(--cor-texto-sec); }
  `];

  connectedCallback() {
    super.connectedCallback();
    this._carregar();
  }

  private async _carregar() {
    this.carregando = true;
    const [r] = await Promise.all([semLancar(listarRegioesMercado()), this._lerRecentes()]);
    this.falha = !r || r.erro ? falhaDe('as regiões monitoradas', r) : null;
    if (!this.falha) { this.regioes = r.dados || []; this._lida = true; }
    this.carregando = false;
  }

  // Falha aqui não esconde a lista: o KPI sai `—`, os cartões ficam sem curva, e o aviso diz por quê.
  private async _lerRecentes(): Promise<void> {
    const r = await semLancar(lerColetasRecentesMercado());
    const veio = !r?.erro && Array.isArray(r?.regioes);
    this.falhaRecentes = veio ? null : falhaDe('as coletas dos últimos 30 dias', r);
    this.recentes = veio ? r.regioes : null;
    this.janela = veio && r.desde && r.ate ? { desde: r.desde, ate: r.ate } : null;
  }

  render(): TemplateResult {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando regiões..."></urbi-loading>`;
    if (this.falha && !this._lida) return avisoLeitura(this.falha, () => this._carregar());
    return html`
      ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
      <div class="topo">
        <!-- Sem título próprio: a página do Painel e a aba do Admin já dizem "Regiões monitoradas". -->
        <p class="nota">
          A coleta roda <strong>uma vez por dia</strong> e usa o modelo de IA mais barato para
          triar o que encontrar. Sem uma fonte de busca configurada nos parâmetros da app
          (<code>mercado_busca_url</code>), a coleta registra "sem fonte externa" e não inventa
          conteúdo.
        </p>
        ${!this.somenteLeitura ? html`
          <urbi-botao variante="primario" icone="fa-solid fa-plus" @click=${this._novo}>
            Adicionar região
          </urbi-botao>` : nothing}
      </div>

      ${this.regioes.length === 0
        ? html`<urbi-estado-vazio icone="fa-solid fa-location-dot"
            mensagem="Nenhuma região monitorada. Adicione as regiões administrativas ou bairros que interessam aos seus estudos."></urbi-estado-vazio>`
        : html`
          <urbi-stack>
            ${this.falhaRecentes ? avisoLeitura(this.falhaRecentes, () => this._lerRecentes(), 'As curvas dos cartões não aparecem.') : nothing}
            ${this._renderResumo()}
            <urbi-grid min=${minDaFileira('260px', this.regioes.length)}>
              ${this.regioes.map((r) => this._cartao(r))}
            </urbi-grid>
          </urbi-stack>`}

      ${this.editando ? this._renderForm() : nothing}
      ${this.removerAlvo ? this._renderConfirm() : nothing}
      ${this.coletasDe ? this._renderColetas() : nothing}
    `;
  }

  private _renderResumo(): TemplateResult {
    const resumo = resumoRegioes(this.regioes);
    const recentes = coletasRecentes(this.regioes, this.recentes);
    return html`
      <urbi-grid min=${minDaFileira('140px', 5)}>
        <urbi-kpi rotulo="Regiões monitoradas" .valor=${resumo.total}></urbi-kpi>
        <urbi-kpi rotulo="Na coleta diária" .valor=${resumo.naColetaDiaria}></urbi-kpi>
        <urbi-kpi rotulo="Itens coletados em 30 dias" formato=${recentes === null ? 'texto' : 'numero'}
          .valor=${recentes ?? '—'}></urbi-kpi>
        <urbi-kpi rotulo="Última coleta" formato="texto" .valor=${dataColeta(resumo.ultimaColeta, true)}></urbi-kpi>
        <urbi-kpi rotulo="Itens nas últimas coletas" .valor=${resumo.itensUltimasColetas}></urbi-kpi>
      </urbi-grid>`;
  }

  private _cartao(r: any): TemplateResult {
    const situacao = situacaoColeta(r.ultima_coleta_status);
    const ativa = regiaoAtiva(r);
    const curva = curvaColetas(r.id, this.recentes, this.janela);
    return html`
      <urbi-card expandir data-regiao=${r.id} titulo=${r.uf ? `${r.nome}/${r.uf}` : r.nome}>
        <urbi-linha justificar="entre" alinhar="centro" quebrar>
          <urbi-badge data-campo="ativa" cor=${ativa ? 'sucesso' : 'padrao'}>${ativa ? 'Ativa' : 'Pausada'}</urbi-badge>
          <urbi-badge data-campo="situacao" cor=${situacao.cor}>${situacao.rotulo}</urbi-badge>
        </urbi-linha>
        <urbi-prosa papel="secundario">${String(r.palavras_chave || '').trim() || '— (usa termos padrão)'}</urbi-prosa>
        <urbi-linha justificar="entre" quebrar>
          <urbi-prosa papel="dica" inline>Última coleta</urbi-prosa>
          <urbi-prosa inline data-campo="data">${dataColeta(r.ultima_coleta_em)}${r.ultima_coleta_status
            ? ` · ${r.ultima_coleta_itens ?? 0} item(ns)` : nothing}</urbi-prosa>
        </urbi-linha>
        ${r.ultima_coleta_msg ? html`<urbi-prosa papel="dica">${r.ultima_coleta_msg}</urbi-prosa>` : nothing}
        ${curva ? html`
          <urbi-grafico-linha titulo="Itens por dia, 30 dias" formato="numero" legenda="nunca" altura="140px"
            marcadores .minY=${0} .categorias=${curva.categorias} .series=${curva.series}></urbi-grafico-linha>` : nothing}
        ${!this.somenteLeitura ? html`
          <urbi-linha justificar="fim">
            <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-list" .ariaLabel=${'Ver coletas'} title="Ver coletas"
              @click=${() => this._verColetas(r)}></urbi-botao>
            <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-pen" .ariaLabel=${'Editar região'} title="Editar região"
              @click=${() => this._editar(r)}></urbi-botao>
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover região'} title="Remover região"
              @click=${() => this.removerAlvo = r}></urbi-botao>
          </urbi-linha>` : nothing}
      </urbi-card>
    `;
  }

  private _novo = () => {
    this.editando = { id: null };
    this.formNome = ''; this.formUf = 'DF'; this.formChaves = ''; this.formAtiva = true;
  };

  private _editar(r: any) {
    this.editando = r;
    this.formNome = r.nome || '';
    this.formUf = r.uf || 'DF';
    this.formChaves = r.palavras_chave || '';
    this.formAtiva = regiaoAtiva(r);
  }

  private _renderForm(): TemplateResult {
    const novo = !this.editando?.id;
    return html`
      <urbi-modal title=${novo ? 'Nova região' : 'Editar região'} maxWidth="560px"
        @urbi-modal:close=${() => this.editando = null}>
        <div class="form-linha">
          <urbi-input label="Nome" placeholder="Ceilândia" .valor=${this.formNome}
            @urbi:input-change=${(e: CustomEvent) => this.formNome = e.detail.valor}></urbi-input>
          <urbi-input label="UF" .valor=${this.formUf}
            @urbi:input-change=${(e: CustomEvent) => this.formUf = e.detail.valor}></urbi-input>
        </div>
        ${/* urbi-input (e não urbi-textarea): o SDK confirma `urbi:input-change`,
             mas não expõe o nome do evento do textarea, e evento errado deixaria
             o campo mudo sem erro nenhum — justo o campo de que a coleta inteira
             depende. `termosBusca` já aceita vírgula, ponto-e-vírgula ou quebra
             de linha como separador, então nada se perde. */ ''}
        <urbi-input
          label="Palavras-chave (separadas por vírgula)"
          placeholder="lançamento imobiliário, apartamento à venda, obras e infraestrutura"
          .valor=${this.formChaves}
          @urbi:input-change=${(e: CustomEvent) => this.formChaves = e.detail.valor}
        ></urbi-input>
        <p class="nota">
          Cada palavra-chave é combinada com o nome da região na busca diária. Em branco, a coleta
          usa termos padrão (lançamentos, imóveis à venda, obras e infraestrutura).
        </p>
        <urbi-checkbox label="Ativa (entra na coleta diária)" ?marcado=${this.formAtiva}
          @urbi:checkbox-change=${(e: CustomEvent) => this.formAtiva = e.detail.marcado}></urbi-checkbox>
        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.editando = null}>Cancelar</urbi-botao>
          <urbi-botao variante="primario" ?carregando=${this.salvando} @click=${this._salvar}>Salvar</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _salvar = async () => {
    const nome = this.formNome.trim();
    if (!nome) { urbiVerso.notificar('Informe o nome da região.', 'erro'); return; }
    this.salvando = true;
    try {
      const dados = {
        nome, uf: this.formUf.trim().toUpperCase().slice(0, 2),
        palavras_chave: this.formChaves, ativa: this.formAtiva,
      };
      const r = this.editando?.id
        ? await atualizarRegiaoMercado(this.editando.id, dados)
        : await criarRegiaoMercado(dados);
      if (r?.erro) { urbiVerso.notificar(r.mensagem || 'Erro ao salvar', 'erro'); return; }
      this.editando = null;
      await this._carregar();
      urbiVerso.notificar('Região salva.', 'sucesso');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar', 'erro');
    } finally {
      this.salvando = false;
    }
  };

  private _renderConfirm(): TemplateResult {
    return html`
      <urbi-modal title="Remover região" maxWidth="380px" @urbi-modal:close=${() => this.removerAlvo = null}>
        <p>Remover <strong>${this.removerAlvo.nome}</strong> e todas as coletas dela?</p>
        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.removerAlvo = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemover}>Remover</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _confirmarRemover = async () => {
    const alvo = this.removerAlvo;
    this.removerAlvo = null;
    if (!alvo) return;
    try {
      const r = await removerRegiaoMercado(alvo.id);
      if (r?.erro) { urbiVerso.notificar(r.mensagem || 'Erro ao remover', 'erro'); return; }
      await this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao remover', 'erro');
    }
  };

  private async _verColetas(r: any) {
    this.coletasDe = r;
    this.coletas = [];
    this.falhaColetas = null;
    this.lendoColetas = true;
    // Só a última abertura vale: a resposta de outra região (ou de antes de fechar) não entra na janela desta.
    const leitura = ++this._leituraColetas;
    const res = await semLancar(listarColetasMercado(r.id));
    if (leitura !== this._leituraColetas) return;
    this.lendoColetas = false;
    this.falhaColetas = !res || res.erro ? falhaDe('as coletas desta região', res) : null;
    if (!this.falhaColetas) this.coletas = res.dados || [];
  }
  private _leituraColetas = 0;

  private _renderColetas(): TemplateResult {
    return html`
      <urbi-modal title=${`Coletas — ${this.coletasDe.nome}`} maxWidth="720px"
        @urbi-modal:close=${() => this.coletasDe = null}>
        ${this.lendoColetas ? html`<urbi-loading mensagem="Carregando coletas..."></urbi-loading>`
          : this.falhaColetas ? avisoLeitura(this.falhaColetas, () => this._verColetas(this.coletasDe)) : this.coletas.length === 0
          ? html`<urbi-estado-vazio icone="fa-solid fa-inbox"
              mensagem="Nenhuma coleta registrada para esta região ainda."></urbi-estado-vazio>`
          : this.coletas.map((c) => html`
            <div class="coleta">
              <urbi-badge cor=${c.tipo === 'anuncio' ? 'sucesso' : 'info'}>
                ${c.tipo === 'anuncio' ? 'Anúncio' : 'Notícia'}
              </urbi-badge>
              ${c.url
                ? html`<a href=${c.url} target="_blank" rel="noopener noreferrer">${c.titulo}</a>`
                : html`<strong>${c.titulo}</strong>`}
              <p>${c.resumo}</p>
              <p class="nota">${[c.fonte, c.publicado_em, c.data_coleta].filter(Boolean).join(' · ')}</p>
            </div>`)}
      </urbi-modal>
    `;
  }
}

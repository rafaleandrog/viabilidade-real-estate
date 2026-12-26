import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { avisoLeitura, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { customElement, state } from 'lit/decorators.js';
import { estiloConteudo, estiloPrimitivo } from './estilos.js';
import {
  urbiVerso, listarCurvas, criarCurva, atualizarCurva, removerCurva, semearCurvas,
} from './viabilidade-api.js';
import './viab-num.js';
import { curvaEmPontos, somaFecha } from './curva-pontos.js';
import { fmtPctEntrada as pct } from './viab-format.js';

// Tela de configuração das Curvas de Distribuição (manifesto telas_config.curvas).
// Injetada pelo shell na área de config: NÃO renderiza urbi-shell-page (padrão
// da viabilidade-config-benchmarks). Curvas são GLOBAIS da instância e usadas
// pelas linhas de custo do estudo Avançado. Escrita é admin-only (o backend
// também bloqueia); a "Curva S" padrão nunca pode ser excluída.

const rotuloMeses = (c: any) => {
  const n = (c?.valores || []).length;
  return n === 1 ? '1 mês' : `${n} meses`;
};
const rotuloEmUso = (n: number) =>
  n === 0 ? 'Sem uso em estudos' : n === 1 ? 'Em uso em 1 estudo' : `Em uso em ${n} estudos`;

@customElement('viabilidade-config-curvas')
export class ViabConfigCurvas extends LitElement {
  // BUG7-14: era `@property`, mas o shell instancia esta tela em Admin → Apps
  // via `document.createElement` e nunca passa props (só `expandir`) — o campo
  // ficava sempre `false` e um não-admin via os botões de escrita, que tomam
  // 403 no backend. Derivado direto de `urbiVerso`, funciona em qualquer host.
  private get somenteLeitura(): boolean {
    return urbiVerso.contexto()?.nivel !== 'admin';
  }

  @state() private curvas: any[] = [];
  @state() private carregando = true;
  @state() private editando: any = null;   // curva em edição (null = fechado)
  @state() private formNome = '';
  @state() private formValores: { mes: number; pct: number }[] = [];
  @state() private formErro = '';
  @state() private salvando = false;
  @state() private removerAlvo: any = null;
  @state() private falha: FalhaLeitura | null = null;
  /** A lista já foi lida: uma releitura que falha não a apaga. */
  private _lida = false;
  @state() private selecionadaId: number | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .topo { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
    .topo h2 { margin: 0; }
    .topo .acoes { display: flex; gap: 8px; }
    table.curva { width: 100%; border-collapse: collapse; }
    table.curva th, table.curva td {
      padding: 5px 8px; text-align: left; font-size: var(--texto-corpo, 0.8125rem);
      border-bottom: 1px solid var(--cor-borda-sutil);
    }
    table.curva viab-num { width: 120px; }
    .soma { margin-top: 8px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .soma.invalida { color: var(--cor-erro); }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; }
    .valores-scroll { max-height: 340px; overflow-y: auto; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this._carregar();
  }

  private async _carregar() {
    this.carregando = true;
    const res = await semLancar(listarCurvas(true));
    this.falha = !res || res.erro ? falhaDe('as curvas de distribuição', res) : null;
    if (!this.falha) { this.curvas = res.dados || []; this._lida = true; }
    this.carregando = false;
  }

  render() {
    return html`
      <div class="topo">
        <div>
          <h2>Curvas de distribuição</h2>
          <p class="sec">Curvas reutilizáveis para distribuir custos no tempo (estudo Avançado). A soma de cada curva deve ser 100%.</p>
        </div>
        ${!this.somenteLeitura && !this.falha ? html`
          <div class="acoes">
            <urbi-botao variante="secundario" pequeno @click=${this._semear}>Criar Curva S padrão</urbi-botao>
            <urbi-botao variante="primario" pequeno icone="fa-solid fa-plus" @click=${() => this._abrirForm(null)}>Nova curva</urbi-botao>
          </div>` : nothing}
      </div>

      ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), this._lida ? LEITURA_ANTERIOR : '') : nothing}
      ${this.falha && !this._lida ? nothing : html`
      <urbi-2x1 largura="largo" gap="16px">
        <urbi-hospedeiro slot="esquerda">${this._renderLista()}</urbi-hospedeiro>
        <urbi-hospedeiro slot="direita">${this._renderSelecionada()}</urbi-hospedeiro>
      </urbi-2x1>`}

      ${this.editando !== null ? this._renderForm() : nothing}
      ${this.removerAlvo ? this._renderConfirmRemover() : nothing}
    `;
  }

  /** A curva aberta à direita: a escolhida na lista, ou a primeira. */
  private get _selecionada(): any {
    return this.curvas.find((c) => c.id === this.selecionadaId) ?? this.curvas[0] ?? null;
  }

  private _renderLista(): TemplateResult {
    const atual = this._selecionada;
    return html`
      <urbi-card titulo="Curvas de distribuição">
        <urbi-lista clicavel separador
          .itens=${this.curvas}
          .carregando=${this.carregando}
          .mensagemVazio=${'Nenhuma curva ainda — a Curva S padrão é criada no primeiro uso.'}
          .itemAtivo=${(c: any) => c.id === atual?.id}
          .indicador=${(c: any) => (c.id === atual?.id ? 'var(--cor-primaria)' : '')}
          .render_item=${(c: any) => html`
            <urbi-linha justificar="entre" alinhar="centro">
              <urbi-prosa inline>${c.nome}</urbi-prosa>
              <urbi-prosa papel="dica" inline>${rotuloMeses(c)}</urbi-prosa>
            </urbi-linha>`}
          @urbi:lista-click=${(e: CustomEvent) => { this.selecionadaId = (e.detail?.item as any)?.id ?? null; }}
        ></urbi-lista>
      </urbi-card>`;
  }

  private _renderSelecionada(): TemplateResult | typeof nothing {
    const c = this._selecionada;
    if (!c) return nothing;
    const { pontos, soma, somaFecha: fecha } = curvaEmPontos(c.valores);
    const categorias = pontos.map((p) => `M${p.mes}`);
    return html`
      <urbi-card titulo=${c.nome}>
        <urbi-stack>
          <urbi-linha quebrar alinhar="centro" gap="8px">
            ${c.is_padrao ? html`<urbi-badge cor="info">Padrão</urbi-badge>` : nothing}
            <urbi-prosa class="meses" inline>${rotuloMeses(c)}</urbi-prosa>
            <urbi-prosa class="soma-curva" inline>Soma: ${pct(soma)}</urbi-prosa>
            ${c.estudos_em_uso === undefined ? nothing
              : html`<urbi-prosa class="em-uso" inline>${rotuloEmUso(c.estudos_em_uso)}</urbi-prosa>`}
          </urbi-linha>
          ${fecha ? nothing : html`
            <urbi-banner class="soma-invalida" variante="alerta">A soma dos percentuais é ${pct(soma)}, não 100%. Edite a curva.</urbi-banner>`}
          <urbi-grafico-area class="curva-acumulada" titulo="Acumulado" formato="porcentagem" legenda="nunca" altura="200px"
            .categorias=${categorias}
            .series=${[{ rotulo: 'Acumulado', valores: pontos.map((p) => p.acumulado) }]}></urbi-grafico-area>
          <urbi-grafico-area class="curva-mensal" titulo="Por mês" formato="porcentagem" legenda="nunca" altura="160px"
            .categorias=${categorias}
            .series=${[{ rotulo: 'No mês', valores: pontos.map((p) => p.pct) }]}></urbi-grafico-area>
          <urbi-tabela
            .colunas=${[
              { id: 'mes', label: 'Mês', valor: (p: any) => String(p.mes) },
              { id: 'pct', label: '% do total', alinhamento: 'direita', valor: (p: any) => pct(p.pct) },
              { id: 'acumulado', label: 'Acumulado', alinhamento: 'direita', valor: (p: any) => pct(p.acumulado) },
            ]}
            .linhas=${pontos}
          ></urbi-tabela>
          ${this.somenteLeitura ? nothing : html`
            <urbi-linha class="acoes-curva" quebrar justificar="fim" gap="8px">
              <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-pen" @click=${() => this._abrirForm(c)}>Editar</urbi-botao>
              <urbi-botao class="duplicar" variante="fantasma" pequeno icone="fa-solid fa-copy" @click=${() => this._duplicar(c)}>Duplicar</urbi-botao>
              <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" ?desabilitado=${Boolean(c.is_padrao)} .ariaLabel=${'Excluir curva'}
                title=${c.is_padrao ? 'A Curva S padrão não pode ser excluída' : 'Excluir'}
                @click=${() => { if (!c.is_padrao) this.removerAlvo = c; }}></urbi-botao>
            </urbi-linha>`}
        </urbi-stack>
      </urbi-card>`;
  }

  /** A janela de sempre, como curva NOVA, já preenchida com os pontos da copiada. */
  private _duplicar(curva: any) {
    this._abrirForm(curva);
    this.editando = { id: 0 };
    this.formNome = `${curva.nome} (cópia)`;
  }

  private _abrirForm(curva: any) {
    this.editando = curva ?? { id: 0 };
    this.formNome = curva?.nome || '';
    this.formValores = (curva?.valores || [{ mes: 1, pct: 0 }]).map((v: any) => ({
      mes: Number(v.mes), pct: Number(v.pct) || 0,
    }));
    this.formErro = '';
  }

  private get _soma(): number {
    return this.formValores.reduce((s, v) => s + (Number(v.pct) || 0), 0);
  }

  private _renderForm(): TemplateResult {
    const soma = this._soma;
    const somaOk = somaFecha(soma);
    const nova = !this.editando?.id;
    return html`
      <urbi-modal title=${nova ? 'Nova curva' : 'Editar curva'} maxWidth="480px"
        @urbi-modal:close=${() => this.editando = null}>
        <urbi-input label="Nome da curva" obrigatorio placeholder="Ex.: Linear 24m"
          .valor=${this.formNome}
          @urbi:input-change=${(e: CustomEvent) => this.formNome = e.detail.valor}
        ></urbi-input>

        <div class="valores-scroll">
          <table class="curva">
            <thead><tr><th>Mês</th><th>% do total</th><th></th></tr></thead>
            <tbody>
              ${this.formValores.map((v, i) => html`
                <tr>
                  <td>${v.mes}</td>
                  <td>
                    <viab-num sufixo="%" casas-minimas="2" .valor=${v.pct || null}
                      @urbi:input-numero-change=${(e: CustomEvent) => {
                        this.formValores = this.formValores.map((x, j) =>
                          j === i ? { ...x, pct: e.detail.valor ?? 0 } : x);
                      }}
                    ></viab-num>
                  </td>
                  <td>
                    <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-xmark"
                      ?desabilitado=${this.formValores.length <= 1}
                      @click=${() => {
                        this.formValores = this.formValores.filter((_, j) => j !== i)
                          .map((x, j) => ({ ...x, mes: j + 1 }));
                      }}>Tirar</urbi-botao>
                  </td>
                </tr>`)}
            </tbody>
          </table>
        </div>
        <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-plus"
          @click=${() => { this.formValores = [...this.formValores, { mes: this.formValores.length + 1, pct: 0 }]; }}
        >Adicionar mês</urbi-botao>

        <div class="soma ${somaOk ? '' : 'invalida'}">Σ Total: ${soma.toFixed(2).replace('.', ',')}%</div>
        ${this.formErro ? html`<urbi-banner variante="erro">${this.formErro}</urbi-banner>` : nothing}

        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.editando = null}>Cancelar</urbi-botao>
          <urbi-botao variante="primario" ?carregando=${this.salvando} @click=${this._salvar}>Salvar</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _salvar = async () => {
    if (!this.formNome.trim()) { this.formErro = 'Informe o nome da curva.'; return; }
    if (!somaFecha(this._soma)) {
      this.formErro = `A soma deve ser 100% — atual: ${this._soma.toFixed(2).replace('.', ',')}%.`;
      return;
    }
    this.salvando = true;
    this.formErro = '';
    try {
      const dados = { nome: this.formNome.trim(), valores: this.formValores };
      const res = this.editando?.id
        ? await atualizarCurva(this.editando.id, dados)
        : await criarCurva(dados);
      if (res?.erro) { this.formErro = res.mensagem || 'Erro ao salvar'; return; }
      // A curva salva (nova, duplicada ou editada) é a que fica aberta à direita.
      this.selecionadaId = res?.id ?? this.editando?.id ?? null;
      this.editando = null;
      urbiVerso.notificar('Curva salva.', 'sucesso');
      this._carregar();
    } catch (e: any) {
      this.formErro = e?.message || 'Erro ao salvar';
    } finally {
      this.salvando = false;
    }
  };

  private _renderConfirmRemover(): TemplateResult {
    return html`
      <urbi-modal title="Excluir curva" maxWidth="420px" @urbi-modal:close=${() => this.removerAlvo = null}>
        <p>Excluir a curva <strong>${this.removerAlvo.nome}</strong>? Linhas de custo que a usam voltam para distribuição Linear.</p>
        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.removerAlvo = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemocao}>Excluir</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _confirmarRemocao = async () => {
    const alvo = this.removerAlvo;
    this.removerAlvo = null;
    try {
      const res = await removerCurva(alvo.id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao excluir', 'erro'); return; }
      urbiVerso.notificar('Curva excluída.', 'sucesso');
      this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao excluir', 'erro');
    }
  };

  private _semear = async () => {
    try {
      const res = await semearCurvas();
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao semear', 'erro'); return; }
      urbiVerso.notificar(res.criadas > 0 ? 'Curva S criada.' : 'Curva S já existia.', 'sucesso');
      this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao semear', 'erro');
    }
  };
}

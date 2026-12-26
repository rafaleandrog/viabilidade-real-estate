import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { algumaFalhou, avisoLeitura, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { customElement, state, property } from 'lit/decorators.js';
import { TIPO_LABEL } from './viab-shared.js';
import { estiloConteudo } from './estilos.js';
import { fmtNum, textoCampoRepouso } from './viab-format.js';
import { montarMedidorDaMeta } from './medidor-faixas.js';
import { ROTULOS_INDICADOR } from './benchmarks-indicadores.js';
import {
  urbiVerso, listarBenchmarks, atualizarBenchmark, removerBenchmark, criarBenchmark, semearBenchmarks,
} from './viabilidade-api.js';
import './viab-num.js';
import { semeaduraNecessaria } from './benchmarks-semeadura.js';

// Indicadores de SENSIBILIDADE = as 4 variáveis estressadas na Proforma. Os demais
// `campo` são metas de benchmark. Rótulos amigáveis na seção de sensibilidade.
// #971: `velocidade` é a sensibilidade dos Cenários do Avançado (velocidade de vendas).
export const CAMPOS_SENS = new Set(['preco', 'permuta_fisica', 'permuta_financeira', 'custo_obras', 'velocidade']);
export const ROTULO_SENS: Record<string, string> = {
  preco: 'Preço R$/m²',
  permuta_fisica: 'Permuta física',
  permuta_financeira: 'Permuta financeira',
  custo_obras: 'Custo de obras',
  velocidade: 'Velocidade de vendas',
};

// Títulos dos cartões de meta. O benchmark vale para os dois níveis de estudo, e
// `margem_liquida` tem um rótulo em cada um ("Margem sobre VGV" no Preliminar,
// "Margem" no Avançado): aqui vai o nome neutro do indicador.
export const ROTULO_META: Record<string, string> = {
  ...ROTULOS_INDICADOR,
  margem_liquida: 'Margem líquida',
  margem_bruta: 'Margem bruta',
};

const ROTULO_REGRA: Record<string, string> = {
  atingir_ou_superar: 'atingir ou superar', nao_exceder: 'não exceder',
};

const LIMITES_MEDIDOR = [
  ['medidor_min', 'Mín'], ['medidor_faixa1_ate', 'Faixa 1 até'],
  ['medidor_faixa2_ate', 'Faixa 2 até'], ['medidor_max', 'Máx'],
] as const;

// Aba Benchmark do Painel e tela de configuração (manifesto telas_config.benchmarks).
// Injetada pelo shell na área de config (Template C): NÃO renderiza
// urbi-shell-page; o respiro vem de <urbi-hospedeiro>. Escrita é admin-only.
//
// O schema `benchmarks` guarda dois papéis na mesma tabela, e a tela os separa:
// - META: um cartão por indicador, com os campos (meta, regra e os quatro limites)
//   e, ao lado, o medidor desenhado com o que está nos campos e a agulha na meta;
// - SENSIBILIDADE: a tabela de variações (`variacao_positiva_pct`/`_negativa_pct`).
// Cada campo grava sozinho ao mudar; o desenho não espera a gravação (`_patch`).
//
// Props `tipoFixo` (trava o tipo e some com o seletor) e `somenteLeitura`
// (não-admin vê os valores, mas não edita) seguem disponíveis para reuso.
@customElement('viabilidade-config-benchmarks')
export class ViabConfigBenchmarks extends LitElement {
  @property({ attribute: false }) tipoFixo: 'loteamento' | 'incorporacao' | '' = '';
  @property({ type: Boolean }) somenteLeitura = false;

  @state() private tipo: 'loteamento' | 'incorporacao' = 'incorporacao';
  @state() private itens: any[] = [];
  @state() private carregando = true;
  @state() private falha: FalhaLeitura | null = null;
  @state() private mostrarNovo = false;
  @state() private novoCampo = '';
  @state() private removerId: number | null = null;
  // Última versão confirmada pelo servidor, por id (ver `_patch`).
  private _gravados = new Map<number, any>();
  // Gravações em andamento, em ordem, por linha e coluna (ver `_patch`).
  private _fila = new Map<string, Promise<void>>();
  // Só a carga mais recente escreve na tela.
  private _carga = 0;
  // #13: garante uma única tentativa de auto-seed por instância (evita re-semear
  // ao trocar de tipo se um tipo ficar legitimamente vazio após o seed).
  private _semeadoTentado = false;
  private _semeadura: Promise<unknown> | null = null;
  // #971: a semeadura do indicador que falta (`velocidade`) só vale na 1ª carga.
  private _carregouUmaVez = false;

  static styles = estiloConteudo;

  connectedCallback() {
    super.connectedCallback();
    if (this.tipoFixo) this.tipo = this.tipoFixo;
    this._carregar();
  }

  private async _carregar() {
    this.carregando = true;
    this.falha = null;
    const carga = ++this._carga;
    const tipo = this.tipo;
    try {
      // Ler antes de a gravação (ou a semeadura) chegar traria a lista antiga.
      if (this._fila.size || this._semeadura) await Promise.all([...this._fila.values(), this._semeadura]);
      let res = await listarBenchmarks(tipo);
      if (carga !== this._carga) return;
      // Lista que não veio não é lista vazia: nem estado vazio, nem semeadura.
      if (algumaFalhou(res)) { this.falha = falhaDe('os benchmarks', res); this.carregando = false; return; }
      let itens = res?.dados || [];
      // #13: auto-seed silencioso no 1º acesso (sem botão). Seed é idempotente e
      // admin-only no backend — só tenta para quem pode escrever (não somenteLeitura).
      // #971: também com a lista preenchida, quando falta um indicador padrão novo
      // (`velocidade`) — e aí semeia SÓ ele, e só na PRIMEIRA carga da tela: a
      // recarga depois de Remover não pode desfazer a remoção (`semeaduraNecessaria`).
      const primeiraCarga = !this._carregouUmaVez;
      this._carregouUmaVez = true;
      const semeadura = semeaduraNecessaria(itens, primeiraCarga);
      if (semeadura && !this.somenteLeitura && !this._semeadoTentado) {
        this._semeadoTentado = true;
        this._semeadura = (async () => {
          await semearBenchmarks(semeadura.campos);
        })().catch((e) => console.error(e));
        await this._semeadura;
        this._semeadura = null;
        // Se a releitura falhar, fica a lista já lida. Sem nada lido (o 1º acesso, que acabou de
        // semear), "nenhum benchmark" seria falso: é leitura que falhou.
        let releu = false;
        res = await semLancar(listarBenchmarks(tipo));
        releu = !algumaFalhou(res);
        if (releu) itens = res?.dados || [];
        if (!releu && carga === this._carga) this.falha = falhaDe('os benchmarks', res);
        if (!releu && !itens.length) {
          if (carga === this._carga) this.carregando = false;
          return;
        }
      }
      if (carga !== this._carga) return;
      this.itens = itens;
      this._gravados = new Map(itens.map((b: any) => [b.id, b]));
    } catch (e) {
      if (carga === this._carga) this.falha = falhaDe('os benchmarks', e);
      console.error(e);
    }
    if (carga === this._carga) this.carregando = false;
  }

  private _num(v: any): number | null {
    if (v === '' || v == null) return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  }

  private _itensMeta() { return this.itens.filter((b) => !CAMPOS_SENS.has(String(b.campo))); }
  private _itensSensibilidade() { return this.itens.filter((b) => CAMPOS_SENS.has(String(b.campo))); }

  render() {
    return html`
      <urbi-hospedeiro>
        ${this.tipoFixo ? this._renderConteudo() : html`
          <urbi-abas
            formato-desktop="botoes"
            .abas=${(['incorporacao', 'loteamento'] as const).map((id) => ({ id, label: TIPO_LABEL[id] }))}
            .ativa=${this.tipo}
            @urbi:aba-selecionar=${this._trocarTipo}
          ><urbi-stack slot=${this.tipo}>${this._renderConteudo()}</urbi-stack></urbi-abas>`}
      </urbi-hospedeiro>

      ${this.mostrarNovo ? this._renderNovo() : nothing}
      ${this.removerId != null ? this._renderConfirmRemover() : nothing}
    `;
  }

  private _trocarTipo = (e: CustomEvent) => {
    // O evento sobe: na aba do Painel, o `urbi-abas` de fora leria este id como aba dele.
    e.stopPropagation();
    if (e.detail.id === this.tipo) return;
    this.tipo = e.detail.id;
    this.itens = [];
    this._carregar();
  };

  private _renderConteudo(): TemplateResult {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando benchmarks..."></urbi-loading>`;
    if (this.falha && this.itens.length === 0) return avisoLeitura(this.falha, () => this._carregar());
    const metas = this._itensMeta();
    return html`
      <urbi-stack>
        ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
        <urbi-linha justificar="entre" quebrar>
          <h3>Indicador de Benchmark${this.tipoFixo ? html` · ${TIPO_LABEL[this.tipo]}` : nothing}</h3>
          ${this.somenteLeitura ? nothing : html`
            <urbi-botao variante="primario" pequeno icone="fa-solid fa-plus" @click=${() => { this.novoCampo = ''; this.mostrarNovo = true; }}>Novo indicador</urbi-botao>`}
        </urbi-linha>
        <urbi-prosa papel="dica">
          A meta de cada indicador e as faixas do medidor, para todos os estudos deste tipo. Aqui a agulha
          marca a meta; dentro de um estudo, ela marca o valor do estudo.
          ${this.somenteLeitura ? 'Edição restrita a administradores.' : ''}
        </urbi-prosa>
        ${metas.length === 0
          ? html`<urbi-estado-vazio icone="fa-solid fa-gauge-high" mensagem="Nenhum benchmark definido para este tipo"></urbi-estado-vazio>`
          : html`<urbi-grid min="590px">${metas.map((b) => this._renderCartao(b))}</urbi-grid>`}

        <h3>Indicador de Sensibilidade</h3>
        <urbi-prosa papel="dica">
          Faixa de variação (± %) que estressa cada variável nos cenários Bear / Base / Bull da Proforma e nos
          Cenários do Avançado (velocidade de vendas).
        </urbi-prosa>
        <urbi-tabela
          responsivo="multiline"
          .colunas=${this._colunasSensibilidade()}
          .linhas=${this._itensSensibilidade()}
          mensagem-vazio="Nenhum indicador definido para este tipo."
        ></urbi-tabela>
      </urbi-stack>`;
  }

  // Um cartão por indicador de meta: campos à esquerda, medidor à direita. No
  // celular o medidor desce para baixo dos campos, e não o contrário: ele some e
  // volta enquanto os limites estão incompletos, e acima deles empurraria o campo
  // que a pessoa está digitando. O 45% limita a grade a duas colunas em tela larga.
  private _renderCartao(b: any): TemplateResult {
    return html`
      <urbi-card expandir titulo=${ROTULO_META[b.campo] ?? b.campo}>
        <urbi-grid min="max(270px, 45%)">
          ${this.somenteLeitura ? this._renderNumeros(b) : this._renderCampos(b)}
          ${this._renderMedidor(b)}
        </urbi-grid>
      </urbi-card>`;
  }

  private _renderMedidor(b: any): TemplateResult {
    const cfg = montarMedidorDaMeta(b);
    if (!cfg) {
      return html`<urbi-prosa papel="dica">Sem medidor: ele aparece com a meta e os quatro limites preenchidos,
        em ordem crescente. Com os limites em branco, os estudos usam faixas automáticas em torno da meta.</urbi-prosa>`;
    }
    return html`
      <urbi-stack>
        <urbi-grafico-medidor
          rotulo=${`Meta: ${textoCampoRepouso(cfg.meta, 2)}%`}
          .min=${cfg.min} .max=${cfg.max} .valor=${cfg.meta}
          .faixas=${cfg.faixas}
          formato="porcentagem"
        ></urbi-grafico-medidor>
        ${cfg.foraEscala ? html`<urbi-badge cor="alerta">Meta fora da escala</urbi-badge>` : nothing}
      </urbi-stack>`;
  }

  private _renderCampos(b: any): TemplateResult {
    const campo = (key: string, label: string) => html`
      <viab-num
        label=${label} sufixo="%"
        .valor=${this._num(b[key])}
        @urbi:input-numero-change=${(e: CustomEvent) => this._patch(b.id, { [key]: e.detail.valor })}
      ></viab-num>`;
    return html`
      <urbi-stack>
        ${campo('valor', 'Meta')}
        <urbi-select
          label="Regra"
          .valor=${b.regra_comparacao}
          .opcoes=${Object.entries(ROTULO_REGRA).map(([valor, rotulo]) => ({ valor, rotulo }))}
          @urbi:select-change=${(e: CustomEvent) => this._patch(b.id, { regra_comparacao: e.detail.valor })}
        ></urbi-select>
        <urbi-grid min="max(100px, 45%)">${LIMITES_MEDIDOR.map(([key, label]) => campo(key, label))}</urbi-grid>
        <urbi-linha>
          <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover benchmark'} title="Remover benchmark"
            @click=${() => this.removerId = b.id}></urbi-botao>
        </urbi-linha>
      </urbi-stack>`;
  }

  private _renderNumeros(b: any): TemplateResult {
    const linha = (rotulo: string, texto: string) => html`
      <urbi-linha justificar="entre">
        <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
        <urbi-prosa inline>${texto}</urbi-prosa>
      </urbi-linha>`;
    const pct = (v: any) => { const t = textoCampoRepouso(v, 2); return t ? `${t}%` : '—'; };
    return html`
      <urbi-stack>
        ${linha('Meta', pct(b.valor))}
        ${linha('Regra', ROTULO_REGRA[b.regra_comparacao] ?? b.regra_comparacao)}
        ${LIMITES_MEDIDOR.map(([key, label]) => linha(label, pct(b[key])))}
      </urbi-stack>`;
  }

  // Célula numérica editável (ou só-leitura) para uma coluna decimal.
  private _celulaNum(b: any, key: string) {
    return this.somenteLeitura
      ? html`${fmtNum(Number(b[key]) || 0, 2)}`
      : html`<viab-num
          .valor=${this._num(b[key])}
          @urbi:input-numero-change=${(e: CustomEvent) => this._patch(b.id, { [key]: e.detail.valor })}
        ></viab-num>`;
  }

  // Colunas da seção "Indicador de Sensibilidade": faixa de variação (± %).
  private _colunasSensibilidade() {
    return [
      { id: 'campo', label: 'Indicador', valor: (b: any) => ROTULO_SENS[b.campo] ?? b.campo },
      {
        id: 'varpos', label: 'Var + (%)', alinhamento: 'direita',
        render: (b: any) => this._celulaNum(b, 'variacao_positiva_pct'),
      },
      {
        id: 'varneg', label: 'Var − (%)', alinhamento: 'direita',
        render: (b: any) => this._celulaNum(b, 'variacao_negativa_pct'),
      },
    ];
  }

  private _renderNovo(): TemplateResult {
    return html`
      <urbi-modal title="Novo indicador" maxWidth="420px" @urbi-modal:close=${() => this.mostrarNovo = false}>
        <urbi-input
          label="Identificador do indicador"
          placeholder="ex: resultado_final"
          .valor=${this.novoCampo}
          @urbi:input-change=${(e: CustomEvent) => this.novoCampo = e.detail.valor}
        ></urbi-input>
        <urbi-linha justificar="fim">
          <urbi-botao variante="fantasma" @click=${() => this.mostrarNovo = false}>Cancelar</urbi-botao>
          <urbi-botao variante="primario" ?desabilitado=${!this.novoCampo.trim()} @click=${this._novo}>Criar</urbi-botao>
        </urbi-linha>
      </urbi-modal>
    `;
  }

  private _renderConfirmRemover(): TemplateResult {
    return html`
      <urbi-modal title="Remover benchmark" maxWidth="380px" @urbi-modal:close=${() => this.removerId = null}>
        <p>Remover este benchmark?</p>
        <urbi-linha justificar="fim">
          <urbi-botao variante="fantasma" @click=${() => this.removerId = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemover}>Remover</urbi-botao>
        </urbi-linha>
      </urbi-modal>
    `;
  }

  /**
   * Muda a linha na tela e grava o campo. A tela muda ANTES da gravação, para o
   * medidor acompanhar o que se digita. As gravações da mesma coluna saem uma de
   * cada vez, na ordem em que foram digitadas: em paralelo, uma resposta fora de
   * ordem deixaria a tela diferente do servidor.
   */
  private _patch(id: number, dados: Record<string, any>): Promise<void> {
    this._aplicar(id, dados);
    const chave = `${id}:${Object.keys(dados).join()}`;
    const vez: Promise<void> = (this._fila.get(chave) ?? Promise.resolve())
      .then(() => this._gravar(id, dados, () => this._fila.get(chave) === vez))
      .finally(() => { if (this._fila.get(chave) === vez) this._fila.delete(chave); });
    this._fila.set(chave, vez);
    return vez;
  }

  /** Recusada, a última edição da coluna volta ao gravado; se há outra na fila, ela decide. */
  private async _gravar(id: number, dados: Record<string, any>, ultima: () => boolean) {
    try {
      const res = await atualizarBenchmark(id, dados);
      if (res?.erro) throw new Error(res.mensagem || 'Erro ao salvar');
      this._gravados.set(id, { ...this._gravados.get(id), ...dados });
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar', 'erro');
      const gravado = this._gravados.get(id);
      if (gravado && ultima()) this._aplicar(id, Object.fromEntries(Object.keys(dados).map((k) => [k, gravado[k]])));
    }
  }

  private _aplicar(id: number, dados: Record<string, any>) {
    this.itens = this.itens.map((b) => (b.id === id ? { ...b, ...dados } : b));
  }

  private _confirmarRemover = async () => {
    const id = this.removerId;
    this.removerId = null;
    if (id == null) return;
    try {
      const res = await removerBenchmark(id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro', 'erro'); return; }
      this._carregar();
    } catch (e: any) { urbiVerso.notificar(e?.message || 'Erro', 'erro'); }
  };

  private async _novo() {
    const campo = this.novoCampo.trim();
    if (!campo) return;
    this.mostrarNovo = false;
    try {
      const res = await criarBenchmark({ tipo_empreendimento: this.tipo, campo, regra_comparacao: 'atingir_ou_superar' });
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro', 'erro'); return; }
      this._carregar();
    } catch (e: any) { urbiVerso.notificar(e?.message || 'Erro', 'erro'); }
  }

}

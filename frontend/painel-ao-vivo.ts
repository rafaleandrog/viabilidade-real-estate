// ─────────────────────────────────────────────────────────────────────────
// Painel "Resultado ao vivo" do estudo Avançado (Rodada 18, fase 5).
//
// Só leitura. Mostra, de cima para baixo, os números que o Resumo mostra
// depois do funding (`indicadoresAoVivo`, fase 3), lidos do contexto do
// estudo (`EstudoAvancadoContexto`), que refaz a carga a cada gravação:
//
//   1. Resultado em destaque e a margem de caixa;
//   2. a curva do fluxo acumulado, pequena;
//   3. VGV potencial, TIR, VPL, Payback e Exposição máxima;
//   4. as pendências do estudo, resumidas, num banner de alerta (some sem
//      pendência);
//   5. o botão "Ver resultados", que pede a etapa Resultados a quem montou o
//      painel (evento `viab:painel-ver-resultados`).
//
// O painel é CARTÃO DE KPI: R$ sai sem casas e % com uma casa. Os textos saem
// de `painel-ao-vivo-dados.ts`, que é o arquivo que o inventário de
// `frontend/kpi-casas-decimais.test.ts` conta.
//
// Leitura que falhou nunca vira zero: o indicador que dependia dela sai "—" e
// o motivo aparece logo abaixo (os `motivos` de `indicadoresAoVivo`).
//
// O painel não mostra o rascunho de nenhuma tela: muda quando a tela grava e
// o contexto relê. Quem o monta é `tela-avancado.ts`, em volta das páginas de
// preenchimento, dentro de um `urbi-3-colunas` com a coluna da direita
// recolhível; o estado recolhido é lembrado por `lerPainelRecolhido` e
// `gravarPainelRecolhido` (`painel-ao-vivo-dados.ts`).
// ─────────────────────────────────────────────────────────────────────────

import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ESCALA_MILHOES } from './fluxo-graficos.js';
import { rotuloMesRelativo } from './fluxo-shared.js';
import type { EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import type { IndicadoresAoVivo } from './indicadores-ao-vivo.js';
import type { Pendencia } from './etapas-estado.js';
import type { Proforma } from './proforma.js';
import { kpisPreliminar, roiPreliminar } from './kpis-preliminar.js';
import { dataInicioDoEstado, resumoPendencias, valoresPainel } from './painel-ao-vivo-dados.js';

export {
  CHAVE_PAINEL_RECOLHIDO, lerPainelRecolhido, gravarPainelRecolhido,
} from './painel-ao-vivo-dados.js';

// ── Componente ─────────────────────────────────────────────────────────────

/** O que o painel usa do contexto: só a inscrição. */
export interface FonteAoVivo {
  inscrever(fn: (estado: EstadoEstudoAvancado) => void): () => void;
}

/** O evento que o botão "Ver resultados" emite; atravessa as shadow roots. */
export const EVENTO_VER_RESULTADOS = 'viab:painel-ver-resultados';

@customElement('viab-painel-ao-vivo')
export class ViabPainelAoVivo extends LitElement {
  /** O contexto do estudo (fase 3). Trocar o contexto troca a inscrição. */
  @property({ attribute: false }) contexto: FonteAoVivo | null = null;
  /** As pendências do estudo inteiro, de `estadoDasEtapas` (fase 2). */
  @property({ attribute: false }) pendencias: readonly Pick<Pendencia, 'mensagem'>[] = [];
  /**
   * Fase 15: o estudo Preliminar usa o MESMO painel, alimentado pelo cálculo
   * estático dele. Com `modo="preliminar"` o painel não lê o contexto do
   * estudo Avançado: mostra Resultado, margem, VGV e ROI de `proforma`
   * (`kpisPreliminar`, a mesma função da faixa de KPIs da aba Gráficos).
   */
  @property({ type: String }) modo: 'avancado' | 'preliminar' = 'avancado';
  @property({ attribute: false }) proforma: Proforma | null = null;

  @state() private _estado: EstadoEstudoAvancado | null = null;

  private _cancelar: (() => void) | null = null;
  private _inscritoEm: FonteAoVivo | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    this._inscrever();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._desinscrever();
  }

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('contexto') && this.isConnected) this._inscrever();
  }

  private _inscrever(): void {
    if (this._inscritoEm === this.contexto && this._cancelar) return;
    this._desinscrever();
    this._estado = null;
    const ctx = this.modo === 'preliminar' ? null : this.contexto;
    if (!ctx) return;
    this._inscritoEm = ctx;
    this._cancelar = ctx.inscrever((estado) => { this._estado = estado; });
  }

  private _desinscrever(): void {
    this._cancelar?.();
    this._cancelar = null;
    this._inscritoEm = null;
  }

  private _verResultados(): void {
    this.dispatchEvent(new CustomEvent(EVENTO_VER_RESULTADOS, { bubbles: true, composed: true }));
  }

  private _termo(rotulo: string, valor: string) {
    return html`
      <urbi-linha justificar="entre">
        <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
        <urbi-prosa inline>${valor}</urbi-prosa>
      </urbi-linha>`;
  }

  private _curva(ind: IndicadoresAoVivo, dataInicio: string | null) {
    if (ind.acumulado.length === 0) return nothing;
    // Em milhões: o eixo do primitivo não comporta reais cheios e cortava o rótulo pela
    // esquerda, levando o "-" dos valores negativos.
    const categorias = ind.acumulado.map((_, i) => rotuloMesRelativo(dataInicio, i));
    return html`
      <urbi-grafico-area titulo="Fluxo de caixa acumulado (R$ milhões)" formato="numero" altura="150px" legenda="nunca"
        .categorias=${categorias}
        .series=${[{ rotulo: 'Fluxo acumulado', valores: ind.acumulado.map((v) => v / ESCALA_MILHOES) }]}></urbi-grafico-area>`;
  }

  private _renderPreliminar() {
    const resumo = resumoPendencias(this.pendencias);
    const banner = resumo ? html`<urbi-banner variante="alerta">${resumo}</urbi-banner>` : nothing;
    const botao = html`
      <urbi-botao variante="primario" bloco @click=${this._verResultados}>Ver resultados</urbi-botao>`;
    const p = this.proforma;
    if (!p || p.semProdutos) {
      return html`
        <urbi-stack>
          <urbi-prosa papel="secao">Resultado ao vivo</urbi-prosa>
          <urbi-prosa papel="dica">${p ? 'Cadastre produtos com preço para ver o resultado.' : 'Calculando o resultado do estudo…'}</urbi-prosa>
          ${banner}
          ${botao}
        </urbi-stack>`;
    }
    const k = Object.fromEntries(kpisPreliminar(p).map((x) => [x.chave, x]));
    return html`
      <urbi-stack>
        <urbi-prosa papel="secao">Resultado ao vivo</urbi-prosa>
        <urbi-kpi rotulo="Resultado final" formato="texto" .valor=${k.resultado.valor}
          variante=${p.resultado >= 0 ? 'sucesso' : 'erro'}></urbi-kpi>
        <urbi-prosa papel="dica">Margem sobre VGV de tabela ${k.margemVgvTabela.valor}</urbi-prosa>
        ${this._termo('VGV do incorporador', k.vgv.valor)}
        ${this._termo('ROI', roiPreliminar(p))}
        ${banner}
        ${botao}
      </urbi-stack>`;
  }

  render() {
    if (this.modo === 'preliminar') return this._renderPreliminar();
    const resumo = resumoPendencias(this.pendencias);
    const banner = resumo ? html`<urbi-banner variante="alerta">${resumo}</urbi-banner>` : nothing;
    const botao = html`
      <urbi-botao variante="primario" bloco @click=${this._verResultados}>Ver resultados</urbi-botao>`;
    const estado = this._estado;
    if (!estado) {
      return html`
        <urbi-stack>
          <urbi-prosa papel="secao">Resultado ao vivo</urbi-prosa>
          <urbi-prosa papel="dica">Calculando o resultado do estudo…</urbi-prosa>
          ${banner}
          ${botao}
        </urbi-stack>`;
    }
    const ind = estado.indicadores;
    const dataInicio = dataInicioDoEstado(estado);
    const v = valoresPainel(ind, dataInicio);
    return html`
      <urbi-stack>
        <urbi-prosa papel="secao">Resultado ao vivo</urbi-prosa>
        <urbi-kpi rotulo="Resultado" formato="texto" .valor=${v.resultado} variante=${v.varianteResultado}></urbi-kpi>
        <urbi-prosa papel="dica">Margem de caixa ${v.margem}${ind.aposFunding ? ' · depois do funding' : ''}</urbi-prosa>
        ${this._curva(ind, dataInicio)}
        ${this._termo('VGV potencial', v.vgv)}
        ${this._termo('TIR', v.tir)}
        ${this._termo('VPL', v.vpl)}
        ${this._termo('Payback', v.payback)}
        ${this._termo('Exposição máxima', v.exposicao)}
        ${ind.motivos.map((m) => html`<urbi-prosa papel="erro">${m}</urbi-prosa>`)}
        ${banner}
        ${botao}
      </urbi-stack>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'viab-painel-ao-vivo': ViabPainelAoVivo;
  }
}

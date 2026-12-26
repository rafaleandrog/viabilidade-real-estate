import { LitElement, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './tela-dashboard.js';
import './tela-estudo.js';
import './tela-empresa.js';
import type { ViabTelaEstudo } from './tela-estudo.js';
import './viabilidade-config-benchmarks.js';
import './viabilidade-config-curvas.js';
import './viabilidade-config-mercado.js';
import { urbiVerso } from './viabilidade-api.js';
import { estiloPagina } from './estilos.js';

// Web component raiz da app. O shell monta <app-viabilidade> e injeta window.urbiVerso.
// Roteamento interno por sub-rota: '/', '/empresas', '/empresas/{id}', '/terrenos', '/terrenos/{id do imóvel}', '/detalhe/{id}',
// '/detalhe/{id}/{aba}' e '/detalhe/{id}/{aba}/{subaba}' (#251: a subaba passa a
// viver na URL, habilitando deep link e histórico do navegador). O vocabulário
// de aba/subaba é do estudo (Avançado normaliza em tela-avancado) — este parser
// só carrega os segmentos crus, sem conhecê-los.

interface Rota {
  tela: 'dashboard' | 'estudo' | 'empresa';
  aba?: 'estudos' | 'empresas' | 'terrenos' | 'benchmark' | 'curvas' | 'regioes';
  estudoId?: number;
  empresaId?: number;    // a Empresa da página do consolidado.
  terrenoId?: number;    // o terreno a abrir na aba Terrenos.
  abaEstudo?: string;    // guia dentro do estudo. Preliminar: premissas|proforma|graficos|apelo.
                         // Avançado: resumo|empreendimento|viabilidade|custos|fluxo|cenarios|mercado.
  subAbaEstudo?: string; // #251: 2º nível dentro da guia (ex. viabilidade → receitas).
}

function parsearSubRota(sub: string): Rota {
  const partes = (sub || '').replace(/^\//, '').split('/').filter(Boolean);
  if (partes[0] === 'detalhe' && partes[1]) {
    const id = parseInt(partes[1]);
    if (!isNaN(id)) return { tela: 'estudo', estudoId: id, abaEstudo: partes[2], subAbaEstudo: partes[3] };
  }
  if (partes[0] === 'terrenos') return { tela: 'dashboard', aba: 'terrenos', terrenoId: Number(partes[1]) || undefined };
  if (partes[0] === 'empresas' && Number(partes[1]) > 0) return { tela: 'empresa', empresaId: Number(partes[1]) };
  if (partes[0] === 'empresas') return { tela: 'dashboard', aba: 'empresas' };
  if (partes[0] === 'benchmarks') return { tela: 'dashboard', aba: 'benchmark' };
  // BUG7-16: Curvas como aba geral — a tela já existia só em telas_config.curvas
  // (Admin → Apps); esta rota nova é a 2ª exposição, mesmo padrão do Benchmark.
  if (partes[0] === 'curvas') return { tela: 'dashboard', aba: 'curvas' };
  // #437: Regiões monitoradas como aba geral. A tela existia só em
  // telas_config.mercado_regioes (Admin → Apps) e o autor relatou não achá-la;
  // esta rota é a 2ª exposição, no mesmo padrão que a #314 deu às Curvas.
  if (partes[0] === 'regioes') return { tela: 'dashboard', aba: 'regioes' };
  return { tela: 'dashboard', aba: 'estudos' };
}

@customElement('app-viabilidade')
export class AppViabilidade extends LitElement {
  @state() private rota: Rota = { tela: 'dashboard', aba: 'estudos' };
  private _cleanupRota?: () => void;
  /** A sub-rota que está na tela: é para ela que a URL volta quando a pessoa desiste de sair. */
  private _subAtual = '';
  private _seqRota = 0;

  // Contrato de página: o shell provê fundo e cor; a raiz só ancora a
  // cadeia de altura (height:100%) pras telas filhas herdarem.
  static styles = [estiloPagina];

  connectedCallback() {
    super.connectedCallback();
    this._subAtual = urbiVerso.subRota();
    this.rota = parsearSubRota(this._subAtual);
    this._cleanupRota = urbiVerso.escutarRota((sub) => { void this._aoMudarRota(sub); });
  }

  /**
   * Aplica a rota nova. Quando ela tira a pessoa do estudo aberto, a tela dele
   * decide antes (alterações não salvas). A URL já mudou nesse momento, inclusive
   * pelo voltar do navegador; desistir a repõe.
   */
  private async _aoMudarRota(sub: string): Promise<void> {
    const nova = parsearSubRota(sub);
    const seq = ++this._seqRota;
    const estudo = this.renderRoot.querySelector('viab-tela-estudo') as ViabTelaEstudo | null;
    if (estudo && this.rota.tela === 'estudo') {
      const sai = nova.tela !== 'estudo' || nova.estudoId !== this.rota.estudoId;
      if (!sai) estudo.cancelarPergunta();
      else {
        const pode = await estudo.podeSair();
        // Outra navegação chegou enquanto a pergunta estava aberta: ela é que vale.
        if (seq !== this._seqRota) return;
        if (!pode) { urbiVerso.navegarSub(this._subAtual); return; }
      }
    }
    this._subAtual = sub;
    this.rota = nova;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._cleanupRota?.();
  }

  render() {
    if (this.rota.tela === 'estudo') {
      return html`<viab-tela-estudo
        .estudoId=${this.rota.estudoId || 0}
        .aba=${this.rota.abaEstudo || 'premissas'}
        .subAba=${this.rota.subAbaEstudo || ''}
      ></viab-tela-estudo>`;
    }
    if (this.rota.tela === 'empresa') return html`<viab-tela-empresa .empresaId=${this.rota.empresaId ?? 0}></viab-tela-empresa>`;
    return html`<viab-tela-dashboard .aba=${this.rota.aba || 'estudos'} .terrenoId=${this.rota.terrenoId ?? null}></viab-tela-dashboard>`;
  }
}

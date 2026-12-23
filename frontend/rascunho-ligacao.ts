// Liga uma tela ao rascunho do estudo: redesenha a cada mudança e avisa a cada
// gravação confirmada. Troca de rascunho (outro estudo) e desmontagem cancelam a
// inscrição antiga, então uma resposta atrasada nunca chega à tela de outro estudo.

import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { EventoRascunho, RascunhoEstudo } from './premissas-rascunho.js';

export class LigacaoRascunho implements ReactiveController {
  private _atual: RascunhoEstudo | null = null;
  private _cancelar: (() => void) | null = null;

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly obter: () => RascunhoEstudo | null,
    private readonly aoEvento?: (e: EventoRascunho) => void,
  ) { host.addController(this); }

  hostConnected(): void { this._ligar(); }
  hostUpdate(): void { this._ligar(); }
  hostDisconnected(): void { this._desligar(); }

  private _ligar(): void {
    const r = this.obter();
    if (r === this._atual) return;
    this._desligar();
    this._atual = r;
    if (r) {
      this._cancelar = r.assinar((e) => {
        // A tela já recebeu outro estudo e ainda não redesenhou: o evento não é dela.
        if (this.obter() !== r) return;
        this.aoEvento?.(e);
        this.host.requestUpdate();
      });
    }
  }

  private _desligar(): void {
    this._cancelar?.();
    this._cancelar = null;
    this._atual = null;
  }
}

// Variação do caso `data-room` com a rota do Apelo falhando: Comercial e Outros avisam a
// falha, e o que carregou continua na tela.

import { ACEITA, DOCS_ANTIGOS, lerPainel, montarDataRoom } from './data-room.js';

export const caso = {
  nome: 'data-room-falha',
  exigir: [
    { seletor: 'viab-data-room', minimo: 1 },
    { seletor: 'urbi-card[data-categoria]', minimo: 6 },
  ],
  aceitaNaoReproduzido: ACEITA,
  async montar(raiz: HTMLElement): Promise<void> { await montarDataRoom(raiz, { iniciais: DOCS_ANTIGOS, apeloFalha: true }); },
  async medir(raiz: HTMLElement): Promise<ReturnType<typeof lerPainel>> {
    return lerPainel(raiz.querySelector('viab-tela-avancado'));
  },
};

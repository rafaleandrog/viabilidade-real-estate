import { urbiVerso } from './viabilidade-api.js';

/**
 * O aviso de uma gravação imediata (adicionar, remover, enviar), preso ao estudo aberto no
 * clique: chamado antes da gravação, só mostra a mensagem se a tela ainda estiver nele.
 */
export function avisoDoEstudo(tela: { estudo?: any }): typeof urbiVerso.notificar {
  const id = tela.estudo?.id;
  return (...aviso) => { if (tela.estudo?.id === id) urbiVerso.notificar(...aviso); };
}

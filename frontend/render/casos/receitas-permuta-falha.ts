// Caso de render: a aba Receitas quando a leitura dos Custos FALHA (#1060).
//
// Mesmo estudo de `receitas-permuta-fisica.ts`, com a rota dos Custos
// devolvendo erro. Sem os Custos a permuta física não pode ser descontada, e o
// rodapé volta ao VGV cheio do Grupo. Antes isso acontecia CALADO; agora a tela
// põe um `urbi-banner variante="alerta"` no topo (`.aviso-permuta`). Apagar o
// `custosFalhou` de `_carregar` tira o aviso, e o `exigir` fica vermelho.

import '../../tela-fluxo-receitas.js';
import { ACEITA_RECEITAS, apiReceitas, montarReceitas, caso as base } from './receitas-permuta-fisica.js';

export const caso = {
  nome: 'receitas-permuta-falha',
  exigir: [
    { seletor: 'div.card-cab', minimo: 2 },
    { seletor: 'div.aviso-permuta urbi-banner', minimo: 1 },
  ],
  aceitaNaoReproduzido: [...ACEITA_RECEITAS, 'urbi-banner.variante'],
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = apiReceitas(async () => ({ erro: 'ERRO_INTERNO', mensagem: 'falhou' }));
    await montarReceitas(raiz);
  },
  medir: base.medir,
};

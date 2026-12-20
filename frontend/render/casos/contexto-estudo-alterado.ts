// Caso de render: a cadeia do canal de edição, de ponta a ponta (Rodada 18,
// fase 3). `viab-tela-avancado` de verdade, na página Viabilidade › Financeiro;
// alguém se inscreve no contexto dele; a tela Financeiro de verdade grava; o
// evento `viab:estudo-alterado` sai dela, atravessa as shadow roots até o
// hospedeiro, e o contexto relê a linha do estudo e refaz o cálculo.
//
// O teste de fiação em Node (`frontend/estudo-alterado.test.ts`) prova que
// toda gravação está embrulhada; este prova que o embrulho chega ao contexto
// pela árvore real de componentes. Apagar a criação do contexto em
// `tela-avancado.ts`, a escuta em `hostConnected` ou a emissão em
// `tela-financeiro.ts` deixa este caso vermelho.
//
// `recusa = true` mede o contrário: o servidor recusa a gravação, e nada é
// recarregado.

import '../../tela-avancado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

export function casoCadeia(nome: string, recusa: boolean) {
  const chamadas: { metodo: string; rota: string }[] = [];
  return {
    nome,
    exigir: [
      { seletor: 'viab-tela-financeiro', minimo: 1 },
    ],
    // Medida de fiação, não de geometria: a página é montada inteira, e o que
    // o stub não reproduz nela não pesa no que este caso afere.
    aceitaNaoReproduzido: comPainelNaCasca([
      'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-banner.variante', 'urbi-botao.icone',
      'urbi-botao.variante', 'urbi-card.titulo', 'urbi-linha.justificar',
    ]),
    async montar(raiz: HTMLElement): Promise<void> {
      const dados = respostasEstudoAvancado(true);
      // Depois de uma gravação aceita, o servidor devolve a linha nova.
      let gravado = false;
      (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string } = {}) => {
        const metodo = opcoes.method ?? 'GET';
        chamadas.push({ metodo, rota });
        if (metodo !== 'GET') {
          if (recusa) return { erro: 'VALIDACAO', mensagem: 'recusado no teste' };
          gravado = true;
          return { ...ESTUDO_AVANCADO, nome: 'gravado' };
        }
        if (gravado && rota === `/estudos/${ESTUDO_AVANCADO.id}`) return { ...ESTUDO_AVANCADO, nome: 'gravado' };
        const r = respostaDaRota(rota, dados);
        return r === undefined ? { dados: [] } : structuredClone(r);
      };
      const el = document.createElement('viab-tela-avancado') as any;
      el.estudo = { ...ESTUDO_AVANCADO };
      el.podeEditar = true;
      el.status = 'em_elaboracao';
      el.aba = 'viabilidade';
      el.subAba = 'financeiro';
      raiz.appendChild(el);
      await el.updateComplete;
    },
    async medir(raiz: HTMLElement) {
      const el = raiz.querySelector('viab-tela-avancado') as any;
      const esperar = async (cond: () => boolean) => {
        for (let i = 0; i < 200 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
      };
      const versoes: number[] = [];
      el.contexto.inscrever((e: any) => versoes.push(e.versao));
      await esperar(() => versoes.length >= 1);
      const emDocumento: string[][] = [];
      document.addEventListener('viab:estudo-alterado', (e: any) => emDocumento.push(e.detail.partes));
      const marca = chamadas.length;
      const fin = el.shadowRoot.querySelector('viab-tela-financeiro') as any;
      await fin.updateComplete;
      await fin._salvar();
      await esperar(() => recusa || versoes.length >= 2);
      // Folga para uma recarga indevida aparecer, no caso da recusa.
      await new Promise((r) => setTimeout(r, 50));
      const depois = chamadas.slice(marca);
      return {
        versoes,
        gravou: depois.filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.rota}`),
        releuEstudo: depois.some((c) => c.metodo === 'GET' && c.rota === `/estudos/${ESTUDO_AVANCADO.id}`),
        eventosNoDocumento: emDocumento,
        nomeNoContexto: el.contexto.estado?.dados?.estudo?.nome ?? null,
      };
    },
  };
}

export const caso = casoCadeia('contexto-estudo-alterado', false);

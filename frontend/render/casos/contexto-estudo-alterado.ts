// Caso de render: a cadeia do canal de edição, de ponta a ponta (Rodada 18,
// fase 3). `viab-tela-estudo` de verdade, na página Viabilidade › Financeiro;
// alguém se inscreve no contexto dela; muda-se a taxa de juros e clica-se em
// "Salvar alterações"; o evento `viab:estudo-alterado` sai da casca do Avançado,
// e o contexto relê a linha do estudo e refaz o cálculo.
//
// O teste de fiação em Node (`frontend/estudo-alterado.test.ts`) prova que
// toda gravação está embrulhada; este prova que o embrulho chega ao contexto
// pela árvore real de componentes. Apagar a criação do contexto em
// `tela-avancado.ts`, a escuta em `hostConnected` ou a emissão em
// `tela-estudo.ts` deixa este caso vermelho.
//
// `recusa = true` mede o contrário: o servidor recusa a gravação, e nada é
// recarregado.

import '../../tela-estudo.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { cascaDe, comFaixa, montarEstudo, pausa } from './faixa-apoio.js';
import { botaoSalvar, digitarNumero } from './salvar-apoio.js';

export function casoCadeia(nome: string, recusa: boolean) {
  const chamadas: { metodo: string; rota: string }[] = [];
  return {
    nome,
    exigir: [
      { seletor: 'viab-tela-financeiro', minimo: 1 },
    ],
    // Medida de fiação, não de geometria: a página é montada inteira, e o que
    // o stub não reproduz nela não pesa no que este caso afere.
    aceitaNaoReproduzido: comFaixa([
      'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-banner.variante', 'urbi-botao.icone',
      'urbi-botao.variante', 'urbi-card.titulo', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.pequeno',
      'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo',
      // Com a recusa, a mudança continua pendente e o botão segue ligado.
      ...(recusa ? [] : ['urbi-botao.desabilitado']),
    ]),
    async montar(raiz: HTMLElement): Promise<void> {
      const dados = respostasEstudoAvancado(true) as any;
      dados.estudo = { ...dados.estudo, status: 'rascunho', _permissao: { podeEditar: true, funcao: 'editor' } };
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
      const estudo = await montarEstudo(raiz, ESTUDO_AVANCADO.id, 'viabilidade');
      estudo.subAba = 'financeiro';
      await estudo.updateComplete;
      await pausa(20);
    },
    async medir(raiz: HTMLElement) {
      const estudo = raiz.querySelector('viab-tela-estudo') as any;
      const el = cascaDe(estudo);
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
      await digitarNumero(estudo, fin.shadowRoot.querySelector('viab-num[label="Juros de tabela"]'), '9');
      botaoSalvar(estudo).click();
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

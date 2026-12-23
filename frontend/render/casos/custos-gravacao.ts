// O corpo que cada campo de Custos e de Tipologias grava. Ver `custos-gravacao.render.test.ts`.
import '../../tela-fluxo-custos.js';
import '../../tela-empreendimento-tipologias.js';
import { GESTOS, montarCustos, montarTipologias, pausa, servidorGravacao, type Pedido } from './gravacao-apoio.js';

export const caso = {
  nome: 'custos-gravacao',
  exigir: [{ seletor: 'viab-fluxo-custos', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-linha.justificar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement) { servidorGravacao(); await montarCustos(raiz, 'terreno'); },
  async medir(raiz: HTMLElement) {
    const saida: Record<string, { antes: Pedido[]; gravados: Pedido[] }> = {};
    for (const [nome, tela, fazer] of GESTOS) {
      const s = servidorGravacao();
      const caixa = document.createElement('div');
      raiz.appendChild(caixa);
      const el = tela === 'tipologias' ? await montarTipologias(caixa) : await montarCustos(caixa, tela);
      const montagem = s.escritas().length;
      try { await fazer(el); } catch (e: any) { saida[nome] = { erro: e.message } as any; caixa.remove(); continue; }
      await pausa(5);
      saida[nome] = { antes: s.escritas().slice(0, montagem), gravados: s.escritas().slice(montagem) };
      caixa.remove();
    }
    return saida;
  },
};

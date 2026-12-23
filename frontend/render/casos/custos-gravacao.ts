// O corpo que cada campo de Custos e de Tipologias grava. Ver `custos-gravacao.render.test.ts`.
import '../../tela-fluxo-custos.js';
import '../../tela-empreendimento-tipologias.js';
import { RascunhoEstudo } from '../../premissas-rascunho.js';
import { gravarRascunho } from '../../rascunho-gravacao.js';
import { ESTUDO_AVANCADO } from '../../fixtures/estudo-avancado-respostas.js';
import { ESTUDO_ID, GESTOS, montarCustos, montarTipologias, pausa, servidorGravacao, type Pedido } from './gravacao-apoio.js';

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
    const saida: Record<string, { antes: Pedido[]; gravados: Pedido[]; resta: boolean }> = {};
    for (const [nome, tela, fazer] of GESTOS) {
      const s = servidorGravacao();
      const caixa = document.createElement('div');
      raiz.appendChild(caixa);
      const rascunho = new RascunhoEstudo(ESTUDO_ID);
      const el = tela === 'tipologias' ? await montarTipologias(caixa, { rascunho }) : await montarCustos(caixa, tela, { rascunho });
      try { await fazer(el); } catch (e: any) { saida[nome] = { erro: e.message } as any; caixa.remove(); continue; }
      await pausa(5);
      // Até aqui nada pode ter saído: quem grava é o clique em "Salvar alterações".
      const antes = [...s.escritas()];
      await gravarRascunho(rascunho, ESTUDO_AVANCADO);
      saida[nome] = { antes, gravados: s.escritas().slice(antes.length), resta: rascunho.pendente };
      caixa.remove();
    }
    return saida;
  },
};

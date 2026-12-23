// Caso de render (R18 · fase 13): a lista de Estudos do Painel, com busca, filtros
// e estado vazio. Três tamanhos de lista (0, 1 e 30), nos mesmos dois fluxos:
// o que a tela mostra ao abrir e o que mostra depois de digitar uma busca.
//
// O que se mede é a FIAÇÃO — se `urbi-input` aciona o filtro, se a lista desenha os
// cartões certos e se o estado vazio troca de texto —, não geometria: o conteúdo
// do hospedeiro colapsa para altura 0 neste harness (ver `painel-abas-lazy.ts`).

import '../../tela-dashboard.js';

const NOMES = ['Calliandra', 'Água Branca', 'Residencial Parque das Águas', 'Torre Aurora'];

export function estudosDe(n: number): Record<string, unknown>[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    nome: i < NOMES.length ? NOMES[i] : `Estudo ${i + 1}`,
    nome_exibicao: i < NOMES.length ? NOMES[i] : `Estudo ${i + 1}`,
    status: 'rascunho',
    nivel_analise: 'preliminar',
    tipo_empreendimento: i % 2 ? 'loteamento' : 'incorporacao',
    atualizado_em: '2026-12-01T12:00:00Z',
  }));
}

export function criarCaso(nome: string, n: number) {
  return {
    nome,
    exigir: [{ seletor: 'urbi-hospedeiro[slot="estudos"]', minimo: 1 }],
    aceitaNaoReproduzido: [
      'urbi-linha.gap', ...(n ? ['urbi-badge.cor', 'urbi-card.clicavel', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-prosa.truncar'] : []),
      // Só o cartão lado a lado estica o grid dos números; na lista estreita o arranjo é outro.
      ...(n && innerWidth > 1000 ? ['urbi-grid.expandir'] : []),
      'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir',
      'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-prosa.papel',
      'urbi-botao.icone', 'urbi-botao.variante', 'urbi-shell-page.titulo',
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      (globalThis as any).urbiVerso.api = async (rota: string) => (rota.startsWith('/estudos') ? { dados: estudosDe(n) } : { dados: [] });
      const el = document.createElement('viab-tela-dashboard');
      (el as any).aba = 'estudos';
      raiz.appendChild(el);
      await (el as any).updateComplete;
      await new Promise((r) => setTimeout(r, 0));
      await (el as any).updateComplete;
    },
    async medir(): Promise<Record<string, unknown>> {
      const el = document.querySelector('viab-tela-dashboard') as any;
      const raiz = el.shadowRoot as ShadowRoot;
      const ler = () => ({
        linhas: raiz.querySelectorAll('urbi-card[data-estudo]').length || null,
        vazio: raiz.querySelector('urbi-estado-vazio')?.getAttribute('mensagem') ?? null,
        busca: !!raiz.querySelector('urbi-input[icone]'),
      });
      const antes = ler();
      // O rótulo de criação: botão do cabeçalho e a dica do estado vazio.
      const rotulos = {
        cabecalho: raiz.querySelector('urbi-botao[slot="actions"][variante="primario"]')?.textContent?.trim() ?? null,
        dica: raiz.querySelector('urbi-estado-vazio')?.getAttribute('submensagem') ?? null,
      };
      const digitar = async (valor: string) => {
        raiz.querySelector('urbi-input[icone]')!.dispatchEvent(
          new CustomEvent('urbi:input-change', { detail: { valor }, bubbles: true, composed: true }));
        await el.updateComplete;
      };
      await digitar('agua');
      const semAcento = ler();
      await digitar('CALL');
      const maiuscula = ler();
      await digitar('zzzz');
      const semResultado = ler();
      await digitar('');
      const limpa = ler();
      return { antes, rotulos, semAcento, maiuscula, semResultado, limpa };
    },
  };
}

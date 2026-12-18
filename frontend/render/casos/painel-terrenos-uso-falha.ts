// Caso de render: a leitura do uso dos terrenos falhou.
//
// `urbiVerso.api` resolve `{ erro: true }` em vez de lançar. A falha não pode virar "todo terreno
// está livre": a coluna mostra "—", o filtro de situação some, um aviso aparece, a lista de terrenos
// segue valendo e a aba não fica marcada como carregada (voltar a ela tenta de novo).

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, montarCaso } from './painel-terrenos-regularizacao.js';

export interface MedidaUsoFalha { linhas: number; selects: number; aviso: string; carregada: boolean; celula: string }

export const caso = {
  nome: 'painel-terrenos-uso-falha',
  exigir: [{ seletor: 'urbi-hospedeiro[slot="terrenos"]', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoComFiltros, 'urbi-banner.variante'],
  async montar(raiz: HTMLElement): Promise<void> {
    await montarCaso('ok')(raiz);
    const base = (globalThis as any).urbiVerso.api;
    (globalThis as any).urbiVerso.api = async (rota: string, ...resto: any[]) => (
      String(rota).startsWith('/imoveis/uso') ? { erro: true, codigo: 'ERRO_INTERNO', mensagem: 'falhou' } : base(rota, ...resto)
    );
    const el: any = raiz.querySelector('viab-tela-dashboard');
    await el._carregarTerrenos();
    for (let i = 0; i < 3; i++) { await el.updateComplete; await new Promise((r) => setTimeout(r, 0)); }
  },
  async medir(raiz: HTMLElement): Promise<MedidaUsoFalha> {
    const el: any = raiz.querySelector('viab-tela-dashboard');
    const tabela = el.shadowRoot.querySelector('urbi-tabela') as any;
    const coluna = ((tabela?.colunas ?? []) as any[]).find((c) => c.id === 'situacao');
    // O `render` devolve um TemplateResult; o texto fixo dele está em `strings`.
    const celula = coluna ? (coluna.render(tabela.linhas[0], 0)?.strings ?? []).join('').replace(/<[^>]*>/g, '').trim() : '';
    const avisos = [...el.shadowRoot.querySelectorAll('urbi-banner')].map((b: any) => b.textContent.replace(/\s+/g, ' ').trim());
    return {
      linhas: (tabela?.linhas ?? []).length,
      selects: el.shadowRoot.querySelectorAll('.filtros-bar urbi-select').length,
      aviso: avisos.find((a) => /Situação dos terrenos/.test(a)) ?? '',
      carregada: !!el.terrenosCarregados,
      celula,
    };
  },
};

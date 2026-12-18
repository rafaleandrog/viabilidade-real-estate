// Caso de render: carimbo de uso na aba Terrenos do Painel.
//
// `GET /imoveis/uso` diz quais imóveis já têm estudo. O caso existe porque a função pura
// (`terrenos-uso.ts`) estar testada não prova que o Painel pede o dado, o guarda e filtra por ele.
// Os ids 3 e 7 aparecem com os dois tipos de propósito, e só um de cada existe na fixture (LOTE-NORMAL
// é o lote 3, GLEBA-A é a gleba 7): indexar só por id trocaria a situação das duas linhas.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, montarCaso } from './painel-terrenos-regularizacao.js';

export interface MedidaUso { temColuna: boolean; aprovados: string[]; emEstudo: string[]; livres: string[]; selects: number }

const USO = [
  { tipo_imovel: 'gleba', imovel_nucleo_id: 7, em_estudo: 1, aprovados: 1, estudos: [{ id: 50, nome: 'Estudo A', status: 'aprovado' }] },
  { tipo_imovel: 'lote', imovel_nucleo_id: 7, em_estudo: 1, aprovados: 0, estudos: [] },
  { tipo_imovel: 'lote', imovel_nucleo_id: 3, em_estudo: 2, aprovados: 0, estudos: [] },
  { tipo_imovel: 'gleba', imovel_nucleo_id: 3, em_estudo: 0, aprovados: 1, estudos: [] },
];

async function assentar(el: any): Promise<void> {
  for (let i = 0; i < 3; i++) { await el.updateComplete; await new Promise((r) => setTimeout(r, 0)); }
}

export const caso = {
  nome: 'painel-terrenos-uso',
  exigir: [{ seletor: 'urbi-hospedeiro[slot="terrenos"]', minimo: 1 }],
  aceitaNaoReproduzido: aceitaNaoReproduzidoComFiltros,
  async montar(raiz: HTMLElement): Promise<void> {
    await montarCaso('ok')(raiz);
    // `montarCaso` instala o `api` base; o uso é respondido por cima dele e a aba é recarregada.
    const base = (globalThis as any).urbiVerso.api;
    (globalThis as any).urbiVerso.api = async (rota: string, ...resto: any[]) => (
      String(rota).startsWith('/imoveis/uso') ? { dados: USO } : base(rota, ...resto)
    );
    const el: any = raiz.querySelector('viab-tela-dashboard');
    await el._carregarTerrenos();
    await assentar(el);
  },
  async medir(raiz: HTMLElement): Promise<MedidaUso> {
    const el: any = raiz.querySelector('viab-tela-dashboard');
    const tabela = () => el.shadowRoot.querySelector('urbi-tabela') as any;
    const linhasCom = async (situacao: string): Promise<string[]> => {
      el.filtroSituacao = situacao;
      await assentar(el);
      return ((tabela()?.linhas ?? []) as any[]).map((l) => l.id_legivel).sort();
    };
    const temColuna = ((tabela()?.colunas ?? []) as any[]).some((c) => c.id === 'situacao');
    const selects = el.shadowRoot.querySelectorAll('.filtros-bar urbi-select').length;
    return {
      temColuna, selects,
      aprovados: await linhasCom('aprovado'),
      emEstudo: await linhasCom('em_estudo'),
      livres: await linhasCom('livre'),
    };
  },
};

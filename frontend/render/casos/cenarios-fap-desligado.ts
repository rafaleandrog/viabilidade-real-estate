// Caso de render: a aba Cenários com SÓ um Financiamento à produção desligado
// (#1060) — as seções de funding não podem aparecer. Ver `cenarios-nota-funding.ts`.

import '../../tela-cenarios.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, forcarEstado } from './dados.js';
import { caso as base } from './tabela-fluxo-cenarios.js';
import { medirCartaoDoFluxo } from './cenarios-nota-funding.js';

const SO_FAP_DESLIGADO = [{
  tipo: 'financiamento_producao', nome: 'Financiamento à produção', valor: 0, inicio_mes: 0,
  taxa_anual: 12, exposicao_minima: 5, percentual_financiavel: 80, custo_linha_ids: [2],
  amortizar_com_caixa_disponivel: true, ativo: false,
}] as any[];

export const caso = {
  ...base,
  nome: 'cenarios-fap-desligado',
  exigir: [
    { seletor: 'table.fx', minimo: 1 },
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-cenarios');
    forcarEstado(el, {
      editavel: true,
      carregando: false,
      baseConfig: {
        dataInicio: DATA_INICIO, taxaDescontoAa: 12, cronograma: CRONO,
        linhasReceita: RECEITAS, linhasCusto: CUSTOS, curvas: [], areaTerreno: 4_800,
        ret: { ativo: true, pct: 4 }, operacoesFunding: SO_FAP_DESLIGADO,
      },
      crono: CRONO, dataInicio: DATA_INICIO, operacoes: SO_FAP_DESLIGADO,
      cenarios: [], colapso: {}, fluxoAberto: true, visao: 'mensal', precoPct: 0, custoPct: 0,
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  async medir(raiz: HTMLElement) {
    return medirCartaoDoFluxo(raiz);
  },
};

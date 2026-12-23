// Caso de render: a Proforma do AVANÇADO sem nenhum custo indireto. A linha
// "= Custo indireto total" publica zero, e zero sai sem parênteses nas colunas
// R$ e R$/m². Mede o texto que a tela publica, não o formatador.

import '../../tela-resumo.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, forcarEstado, listaDoStubRedesenha } from './dados.js';
import { calcularFluxo } from '../../fluxo-caixa-motor.js';

const SEM_INDIRETO = CUSTOS.filter((c) => c.grupo !== 'indireto' && c.grupo !== 'financeiro');

export const caso = {
  nome: 'proforma-avancada-custo-zero',
  exigir: [
    { seletor: 'table.proforma', minimo: 1 },
    { seletor: 'tr.n0.custo', minimo: 2 },
  ],
  aceitaNaoReproduzido: ['urbi-abas.abas', 'urbi-abas.ativa', 'urbi-grid.gap', 'urbi-grid.min'],
  async montar(raiz: HTMLElement): Promise<void> {
    const calc = calcularFluxo({
      dataInicio: DATA_INICIO, taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, cronograma: CRONO,
      linhasReceita: RECEITAS, linhasCusto: SEM_INDIRETO, curvas: [], areaTerreno: 4_800, ret: { ativo: true, pct: 4 },
    });
    const el = document.createElement('viab-tela-resumo');
    listaDoStubRedesenha();
    forcarEstado(el, {
      carregando: false, calc, benchmarks: [], dados: { crono: CRONO, dataInicio: DATA_INICIO },
      proforma: { receitas: RECEITAS, custos: SEM_INDIRETO, tipologias: [], funding: null },
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<{ indireto: string[]; direto: string[] }> {
    const linhas = [...(raiz.querySelector('viab-tela-resumo') as any).shadowRoot.querySelectorAll('table.proforma tr')] as HTMLElement[];
    const celulas = (rotulo: string) => [...(linhas.find((l) => l.textContent!.includes(rotulo))?.querySelectorAll('td') ?? [])]
      .slice(1).map((td) => (td.textContent ?? '').trim());
    return { indireto: celulas('= Custo indireto total'), direto: celulas('= Custo direto total') };
  },
};

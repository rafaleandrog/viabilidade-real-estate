// Caso de render: a faixa de indicadores nas oito páginas do estudo Avançado.
//
// `viab-tela-estudo` de verdade, carregando pela API do caso. A medida abre cada
// página, lê os quatro cartões, compara os tamanhos e rola 1.000px. Apagar a faixa
// em `tela-avancado.ts`, ou o `expandir` em `tela-estudo.ts` (sem ele quem rola no
// computador é a página inteira, e a faixa vai junto), deixa este caso vermelho.

import '../../tela-estudo.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { indicadoresAoVivo } from '../../indicadores-ao-vivo.js';
import { kpisFaixaAvancado } from '../../faixa-indicadores.js';
import { PAGINAS_AVANCADO } from './paginas-celular.js';
import { medirPaginas, montarEstudo } from './faixa-apoio.js';

let el: any;

export const caso = {
  nome: 'faixa-paginas-avancado',
  exigir: [{ seletor: 'urbi-hospedeiro.faixa-indicadores urbi-kpi', minimo: 4 }],
  async montar(raiz: HTMLElement): Promise<void> {
    const dados = respostasEstudoAvancado(true);
    dados.estudo = { ...ESTUDO_AVANCADO, nome_exibicao: 'INC - Estudo de paridade', status: 'rascunho', _permissao: { podeEditar: true, funcao: 'editor' } } as any;
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
      if ((opcoes.method ?? 'GET') !== 'GET') return { id: 9000, ...JSON.parse(opcoes.body ?? '{}') };
      const r = respostaDaRota(rota, dados);
      return r === undefined ? { dados: [] } : structuredClone(r);
    };
    el = await montarEstudo(raiz, ESTUDO_AVANCADO.id, 'resumo');
  },
  async medir() {
    const esperado = kpisFaixaAvancado(indicadoresAoVivo(respostasEstudoAvancado(true)));
    return {
      paginas: await medirPaginas(el, PAGINAS_AVANCADO),
      esperado: Object.fromEntries(esperado.map((k) => [k.chave, k.valor])),
    };
  },
};

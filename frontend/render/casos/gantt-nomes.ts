// Caso de render: o Gantt do Cronograma com nome de fase curto, longo e muito longo.
// Mede, no navegador, se algum nome passa da borda esquerda do desenho ou encosta na barra.

import '../../tela-fluxo-cronograma.js';
import { CRONO, DATA_INICIO, forcarEstado } from './dados.js';

export const NOMES = {
  curto: 'Repasse',
  longo: 'Comercialização da segunda torre',
  muitoLongo: 'Comercialização da segunda torre e das lojas do térreo voltadas para a avenida',
  maiusculas: 'COMERCIALIZAÇÃO DAS LOJAS MMMM WWWW DO TÉRREO',
};

const montarCom = async (raiz: HTMLElement, id: string, nomes: string[]): Promise<void> => {
  (globalThis as any).urbiVerso.api = async (rota: string) => {
    if (rota.endsWith('/avancado/parametros')) return { data_inicio_projeto: DATA_INICIO, tem_pre_lancamento: true };
    if (rota.endsWith('/avancado/cronograma')) return { dados: structuredClone(CRONO) };
    return { dados: rota.includes('/avancado/fases') ? nomes.map((nome, i) => ({ id: i + 1, nome, inicio_mes: 0, duracao_meses: 6 })) : [] };
  };
  const el = document.createElement('viab-fluxo-cronograma');
  el.id = id;
  forcarEstado(el, { estudo: { id: 1, nome: 'Render Check', nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' }, editavel: true });
  raiz.appendChild(el);
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await (el as any).updateComplete;
  }
};

export const caso = {
  nome: 'gantt-nomes',
  exigir: [{ seletor: '.gantt-wrap svg', minimo: 2 }],
  aceitaNaoReproduzido: [
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-checkbox.label',
    'urbi-checkbox.marcado',
    'urbi-icone.classe',
    'urbi-input-data.label',
    'urbi-input-data.obrigatorio',
    'urbi-input.placeholder',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    await montarCom(raiz, 'curtos', [NOMES.curto]);
    await montarCom(raiz, 'todos', Object.values(NOMES));
  },
  async medir(raiz: HTMLElement) {
    const gantt = (id: string) => {
      const svg = (raiz.querySelector(`#${id}`) as any).shadowRoot.querySelector('.gantt-wrap svg') as SVGSVGElement;
      const barraMaisAEsquerda = Math.min(...[...svg.querySelectorAll('rect')].map((r) => r.getBBox().x));
      return {
        barraMaisAEsquerda,
        nomes: [...svg.querySelectorAll('text[text-anchor="end"]')].map((t) => {
          const caixa = (t as SVGTextElement).getBBox();
          const titulo = t.querySelector('title')?.textContent ?? null;
          const visivel = [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('').trim();
          return { visivel, titulo, esquerda: caixa.x, direita: caixa.x + caixa.width };
        }),
      };
    };
    return { curtos: gantt('curtos'), todos: gantt('todos') };
  },
};

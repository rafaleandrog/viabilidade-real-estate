// Caso de render: Empreendimento › Cronograma na casca do estudo Avançado
// (Rodada 18, fase 7). O que se prova é a ordem do cartão — data de início e
// Pré-lançamento, depois o Gantt, depois as fases — e que o Gantt redesenha
// quando uma duração muda só no rascunho, antes de salvar.

import '../../tela-avancado.js';
import { ESTUDO, CRONO, DATA_INICIO } from './dados.js';
import { comFaixa } from './faixa-apoio.js';
import { digitarNumero } from './salvar-apoio.js';

export const caso = {
  nome: 'empreendimento-cronograma',
  exigir: [
    { seletor: 'viab-tela-avancado', minimo: 1 },
  ],
  aceitaNaoReproduzido: comFaixa([
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-botao.icone',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-botao.pequeno', 'urbi-grid.sem-expandir', 'urbi-input.label', 'urbi-linha.alinhar', 'urbi-linha.quebrar',
    'urbi-input-data.label',
    'urbi-input-data.obrigatorio',
    'urbi-input.placeholder',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    const crono = CRONO.map((e) => ({ ...e, travado_inicio: false, travado_duracao: false }));
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/avancado/parametros')) return { data_inicio_projeto: DATA_INICIO, tem_pre_lancamento: true };
      if (rota.includes('/avancado/cronograma')) return { dados: crono };
      if (rota.includes('/avancado/fases')) return { dados: [{ id: 1, nome: 'Comercialização', inicio_mes: 12, duracao_meses: 36 }] };
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado', status: 'rascunho' };
    el.aba = 'empreendimento';
    el.subAba = 'cronograma';
    el.podeEditar = true;
    raiz.appendChild(el);
    await el.updateComplete;
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const c = el.shadowRoot?.querySelector('viab-fluxo-cronograma') as any;
      if (c) await c.updateComplete;
    }
  },
  /** Roda no navegador: lê a ordem do cartão e o redesenho do Gantt. */
  async medir(raiz: HTMLElement): Promise<{
    ordem: string[]; ganttAntesDaTabela: boolean; ganttAntes: string; ganttDepois: string; ganttDepoisFase: string; larguraData: number;
  }> {
    const av = raiz.querySelector('viab-tela-avancado') as any;
    const c = av?.shadowRoot?.querySelector('viab-fluxo-cronograma') as any;
    const sr: ShadowRoot | null = c?.shadowRoot ?? null;
    const card = sr?.querySelector('urbi-card') as HTMLElement | null;
    const marca = (n: Element): string =>
      n.matches('.params') ? 'params'
        : n.matches('.gantt-wrap') ? 'gantt'
          : n.matches('.tabela-wrap') ? 'fases'
            : n.matches('.acoes-fase') ? 'adicionar' : '';
    const ordem = Array.from(card?.children ?? []).map(marca).filter(Boolean);
    const gantt = () => sr?.querySelector('.gantt-wrap svg')?.innerHTML ?? '';
    const antes = gantt();
    // Muda a duração da Obra só no rascunho, digitando no campo.
    const campo = (rotulo: string) => sr?.querySelector(`viab-num[rotulo-acessivel="${rotulo}"]`);
    await digitarNumero(av, campo('Duração de Obra'), '48');
    await c.updateComplete;
    const depois = gantt();
    // E a duração de uma fase CUSTOMIZADA, que é outro registro do rascunho.
    await digitarNumero(av, campo('Duração de Comercialização'), '60');
    await c.updateComplete;
    const depoisFase = gantt();
    return {
      ordem,
      larguraData: (sr?.querySelector('.params urbi-input-data') as HTMLElement).getBoundingClientRect().width,
      ganttAntesDaTabela: ordem.indexOf('gantt') >= 0 && ordem.indexOf('gantt') < ordem.indexOf('fases'),
      ganttAntes: antes,
      ganttDepois: depois,
      ganttDepoisFase: depoisFase,
    };
  },
};

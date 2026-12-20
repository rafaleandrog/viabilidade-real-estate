// Caso de render: a leitura da Absorção e do Fluxo de pagamento POR GRUPO, sem
// abrir janela (Rodada 18, fase 9).
//
// Quatro grupos no mesmo caso, de propósito, porque a ausência é tão parte do
// contrato quanto a presença:
//  1. Torre A — absorção 10/25/45 e plano com entrada, parcelas, obra e saldo;
//  2. Lojas — outra absorção (0/15/45) e outro plano: a leitura é DE CADA grupo,
//     não um valor comum;
//  3. Sem nada aplicado — os dois estados "Não definida"/"Não definido";
//  4. Plano antigo — absorção aplicada, plano sem `componentes`.
//
// O que só este caso pega: `receitas-leitura.test.ts` prova as funções puras;
// nada provava que a tela as chama e desenha o resultado (classe de defeito nº 1
// do `CLAUDE.md`). Apagar `leituraAbsorcao`/`leituraPagamento` do template
// deixa o `exigir` abaixo vermelho. O `urbi-card` do harness é o stub: abrir o
// primeiro grupo (estado interno do primitivo real) não é medido aqui.

import '../../tela-fluxo-receitas.js';
import { CRONO, DATA_INICIO, forcarEstado } from './dados.js';

const ALOC = [{ tipologia_id: 1, unidades: 40, preco_m2: 11_000 }];
const abs = (pre: number, lanc: number, obra: number) => ({
  modo: 'distribuido', aplicado: true, correcao_estoque: false,
  blocos: [
    { evento: 'pre_lancamento', pct: pre }, { evento: 'lancamento', pct: lanc },
    { evento: 'obra', pct: obra }, { evento: 'pos_obra', pct: 100 - pre - lanc - obra },
  ],
});

export const FASES = [
  {
    id: 1, nome: 'Torre A — residencial', alocacoes: ALOC, absorcao: abs(10, 25, 45),
    fluxo_pagamento: {
      aplicado: true,
      componentes: [
        { tipo: 'imediato', participacaoPct: 10, descontoPct: 0 },
        { tipo: 'prazo_fixo', participacaoPct: 30, sinalPct: 5, prazoMeses: 18, defasagemMeses: 1, taxaMensal: 0, jurosNoMesDaContratacao: false },
        { tipo: 'ate_marco', participacaoPct: 20, sinalPct: 0, marcoMes: 36, defasagemMeses: 1, taxaMensal: 0, jurosNoMesDaContratacao: false },
        { tipo: 'concentrado', participacaoPct: 40, mesPagamento: 37, taxaMensal: 0 },
      ],
    },
  },
  {
    id: 2, nome: 'Lojas — comercial', alocacoes: ALOC, absorcao: abs(0, 15, 45),
    fluxo_pagamento: {
      aplicado: true,
      componentes: [
        { tipo: 'imediato', participacaoPct: 20, descontoPct: 0 },
        { tipo: 'concentrado', participacaoPct: 80, mesPagamento: 37, taxaMensal: 0 },
      ],
    },
  },
  {
    id: 3, nome: 'Sem nada aplicado', alocacoes: ALOC,
    absorcao: { modo: 'linear' }, fluxo_pagamento: { aplicado: false, componentes: [] },
  },
  {
    id: 4, nome: 'Plano antigo', alocacoes: ALOC, absorcao: abs(10, 25, 45),
    fluxo_pagamento: {
      aplicado: true,
      entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
      parcelas: [{ pct: 80, parcelas: 0, periodicidade: 'mensal', ao_longo_obra: true }],
      repasse: { apos_entrega_meses: 0 },
    },
  },
];

export const caso = {
  nome: 'receitas-leitura-grupos',
  exigir: [
    { seletor: 'urbi-card[data-grupo]', minimo: 4 },
    // As duas leituras de cada grupo, sempre — com ou sem o que foi aplicado.
    { seletor: 'urbi-stack.leitura-absorcao', minimo: 4 },
    { seletor: 'urbi-stack.leitura-pagamento', minimo: 4 },
    // Faixas da absorção: 4 faixas × 2 grupos definidos (com Pré-lançamento no Cronograma).
    { seletor: 'urbi-grid.faixas-absorcao urbi-kpi', minimo: 8 },
    // Partes do pagamento: 4 do grupo 1 + 2 do grupo 2.
    { seletor: 'urbi-grid.partes-pagamento urbi-kpi', minimo: 6 },
    { seletor: 'urbi-grafico-colunas.curva-absorcao', minimo: 3 },
  ],
  // O que o stub não reproduz e este caso usa mesmo assim: registro do que a
  // medida NÃO cobre (a geometria dos primitivos de dentro, não o conteúdo).
  aceitaNaoReproduzido: [
    'urbi-badge.cor',
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grafico-colunas.categorias',
    'urbi-grafico-colunas.series',
    'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-colunas.titulo',
    'urbi-input.placeholder',
    'urbi-kpi.formato',
    'urbi-linha.alinhar',
    'urbi-grid.min',
    'urbi-linha.justificar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-select.opcoes',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-fluxo-receitas');
    forcarEstado(el, {
      carregando: false,
      carregado: true,
      editavel: true,
      fases: FASES,
      tipologias: [{ id: 1, nome: 'Tipo 62', quantidade: 200, area_privativa_m2: 62 }],
      crono: CRONO,
      dataInicio: DATA_INICIO,
      estudo: { id: 1, tipo_empreendimento: 'incorporacao', juros_tabela_aa_padrao: 12 },
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  /** Roda no navegador: o que cada grupo diz, em texto. */
  async medir(raiz: HTMLElement) {
    const sr = (raiz.querySelector('viab-fluxo-receitas') as any).shadowRoot as ShadowRoot;
    const texto = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const grupos = [...sr.querySelectorAll('urbi-card[data-grupo]')].map((c) => ({
      faixas: [...c.querySelectorAll('urbi-grid.faixas-absorcao urbi-kpi')]
        .map((k) => `${k.getAttribute('rotulo')}=${(k as any).valor}`),
      partes: [...c.querySelectorAll('urbi-grid.partes-pagamento urbi-kpi')]
        .map((k) => `${k.getAttribute('rotulo')}=${(k as any).valor}`),
      absorcao: texto(c.querySelector('urbi-stack.leitura-absorcao')),
      pagamento: texto(c.querySelector('urbi-stack.leitura-pagamento')),
      pendentes: [...c.querySelectorAll('urbi-badge.pendente-absorcao, urbi-badge.pendente-pagamento')].map(texto),
      botoesEditar: [...c.querySelectorAll('urbi-stack.leitura-absorcao urbi-botao, urbi-stack.leitura-pagamento urbi-botao')].length,
    }));
    // O botão Editar de cada leitura abre a MESMA janela de hoje (e fecha-se
    // de novo, para a medida seguinte). Apagar o @click do botão deixa os dois
    // contadores em 0.
    const el = raiz.querySelector('viab-fluxo-receitas') as any;
    const clicar = async (seletor: string, estado: 'modalAbs' | 'modalPag') => {
      (sr.querySelector(`urbi-card[data-grupo="2"] ${seletor} urbi-botao`) as HTMLElement | null)?.click();
      await el.updateComplete;
      const aberta = el[estado]?.id === 2 ? sr.querySelectorAll('urbi-modal').length : 0;
      el[estado] = null;
      await el.updateComplete;
      return aberta;
    };
    const janelaAbsorcao = await clicar('urbi-stack.leitura-absorcao', 'modalAbs');
    const janelaPagamento = await clicar('urbi-stack.leitura-pagamento', 'modalPag');
    return { grupos, janelaAbsorcao, janelaPagamento };
  },
};

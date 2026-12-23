// Caso de render: a aba Viabilidade → Receitas de um Loteamento com uma linha de
// Custos Terreno › Preço › Permuta física (#1060).
//
// O que este caso pega e nenhuma outra camada pega: `receitas-permuta.test.ts`
// prova a REPARTIÇÃO (função pura `permutaPorGrupo`); nada provava que a tela
// lê os Custos, chama a função e desenha o rodapé do Grupo e a nota "N em
// permuta" na célula de unidades — classe de defeito nº 1 do `CLAUDE.md`.
//
// Por isso a tela carrega PELA API, como na instância: `urbiVerso.api` é
// trocado no `montar` por respostas fixas e `_carregar` roda de verdade
// (`estudo` COM `id`). Apagar a leitura de `listarCustosAvancado` em
// `_carregar`, ou a chamada de `permutaPorGrupo` em `render()`, tira o rodapé
// da permuta e a `.em-permuta` — e o `exigir` abaixo fica vermelho.
//
// A tipologia permutada (Lote 250) aparece nos dois Grupos: a reserva de 70
// lotes consome os 60 do Grupo 1 e 10 dos 40 do Grupo 2, como o motor faz.

import '../../tela-fluxo-receitas.js';
import { CRONO, DATA_INICIO } from './dados.js';

const FLUXO_CANONICO = {
  componentes: [
    { tipo: 'ate_marco', participacaoPct: 80, marcoMes: 36, defasagemMeses: 1, sinalPct: 0, taxaMensal: 0 },
    { tipo: 'imediato', participacaoPct: 20, descontoPct: 0 },
  ],
  aplicado: true,
};

export const TIPOLOGIAS = [
  { id: 11, nome: 'Lote padrão 250 m²', quantidade: 100, area_privativa_m2: 250, preco_m2: 1_850 },
  { id: 12, nome: 'Lote de esquina 360 m²', quantidade: 20, area_privativa_m2: 360, preco_m2: 2_100 },
];

export const FASES = [
  {
    id: 1, nome: 'Etapa 1 — quadras A a F', ordem: 0, absorcao: { modo: 'linear' }, fluxo_pagamento: FLUXO_CANONICO,
    alocacoes: [
      { id: 101, fase_id: 1, tipologia_id: 11, unidades: 60, preco_m2: 1_850, ordem: 0 },
      { id: 102, fase_id: 1, tipologia_id: 12, unidades: 20, preco_m2: 2_100, ordem: 1 },
    ],
  },
  {
    id: 2, nome: 'Etapa 2 — quadras G a J', ordem: 1, absorcao: { modo: 'linear' }, fluxo_pagamento: FLUXO_CANONICO,
    alocacoes: [
      { id: 201, fase_id: 2, tipologia_id: 11, unidades: 40, preco_m2: 1_900, ordem: 0 },
    ],
  },
];

export const CUSTOS_PERMUTA = [
  {
    id: 7, estudo_id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física',
    orcamento_valor: null, orcamento_unidade: 'rs', cronograma_evento: 'planejamento',
    inicio_mes: 0, duracao_meses: 1, ordem: 0, distribuicao_modo: 'fixo',
    permuta_tipologia_id: 11, permuta_quantidade: 70,
  },
];

/** `urbiVerso.api` que responde às cinco leituras de `_carregar`; `custos` decide a dos Custos. */
export function apiReceitas(custos: () => Promise<unknown>) {
  return async (rota: string) => {
    if (rota.includes('/avancado/fases')) return { dados: FASES };
    if (rota.includes('/avancado/tipologias')) return { dados: TIPOLOGIAS };
    if (rota.includes('/avancado/cronograma')) return { dados: CRONO };
    if (rota.includes('/avancado/parametros')) return { data_inicio_projeto: DATA_INICIO };
    if (rota.includes('/avancado/custos')) return custos();
    return { dados: [] };
  };
}

/** Monta a aba e espera `_carregar` assentar. */
export async function montarReceitas(raiz: HTMLElement): Promise<void> {
  const el = document.createElement('viab-fluxo-receitas') as any;
  el.estudo = { id: 1, nivel_analise: 'avancado', tipo_empreendimento: 'loteamento' };
  el.editavel = true;
  raiz.appendChild(el);
  for (let i = 0; i < 6 && (el.carregando || el._idCarregado === null); i++) {
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
  }
  await el.updateComplete;
}

export const ACEITA_RECEITAS = [
  'urbi-card.titulo',
  'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir',
  'urbi-kpi.formato',
  'urbi-grafico-linha.categorias',
  'urbi-grafico-linha.formato',
  'urbi-grafico-linha.legenda',
  'urbi-grafico-linha.minY',
  'urbi-grafico-linha.series',
  'urbi-grafico-linha.titulo',
  'urbi-prosa.papel',
  'urbi-botao.ariaLabel',
  'urbi-botao.desabilitado',
  'urbi-botao.icone',
  'urbi-botao.pequeno',
  'urbi-botao.variante',
  'urbi-input.placeholder',
  'urbi-select.opcoes',
];

export const caso = {
  nome: 'receitas-permuta-fisica',
  exigir: [
    { seletor: 'div.card-cab', minimo: 2 },
    // O rodapé da permuta nos dois Grupos: Alocado, Em permuta física, À venda,
    // VGV à venda — quatro rótulos por Grupo (sem permuta seria um só).
    { seletor: 'div.rodape-tip .total-rotulo', minimo: 8 },
    // A nota "N em permuta" na célula de unidades das duas alocações do Lote 250.
    { seletor: '.em-permuta', minimo: 2 },
  ],
  aceitaNaoReproduzido: ACEITA_RECEITAS,
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = apiReceitas(async () => ({ dados: CUSTOS_PERMUTA }));
    await montarReceitas(raiz);
  },
  /** Roda no navegador: o que o rodapé de cada Grupo e as notas de permuta dizem. */
  async medir(raiz: HTMLElement) {
    const sr = (raiz.querySelector('viab-fluxo-receitas') as any).shadowRoot as ShadowRoot;
    const grupos = [...sr.querySelectorAll('div.rodape-tip')].map((r) => {
      const pares: Record<string, string> = {};
      for (const rot of r.querySelectorAll('.total-rotulo')) {
        pares[(rot.textContent ?? '').trim()] = (rot.nextElementSibling?.textContent ?? '').replace(/\s+/g, ' ').trim();
      }
      return pares;
    });
    return {
      grupos,
      emPermuta: [...sr.querySelectorAll('.em-permuta')].map((n) => (n.textContent ?? '').trim()),
      avisoPermuta: sr.querySelectorAll('.aviso-permuta').length,
    };
  },
};

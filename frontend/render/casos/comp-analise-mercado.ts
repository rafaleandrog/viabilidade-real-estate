// Caso de render: o card Projeto × mercado da Análise de Mercado com um R$/m²
// de 9 DÍGITOS dos dois lados (#579 — "o VALOR salta para fora do quadro do
// KPI"). Desde a Rodada 18 (fase 12) o card é só primitivos (`urbi-card`,
// `urbi-linha`, `urbi-prosa`), sem markup nem CSS próprio; o caso segue como a
// prova de que o valor longo não estoura a caixa.
//
// `precoMedioM2Projeto` é a média PONDERADA pela área (`frontend/analise-mercado.ts:26`);
// com uma única tipologia, a média pondera para o próprio `preco_m2` — por
// isso a tipologia abaixo usa o valor grande DIRETO, sem precisar reconstruir
// a fórmula. O lado MERCADO vem de `this.analise.preco_medio_m2` (a coluna
// que `lerIndicador` lê, `frontend/analise-mercado.ts:149`), sem precisar de
// API: como o Preliminar/`medidores-graficos`, o estado entra por
// `forcarEstado`, não por fetch — `estudo: null` impede o `updated()` de
// disparar `_carregar()`.

import '../../tela-analise-mercado.js';
import { CRONO, forcarEstado } from './dados.js';

const GRANDE = 171_448_400.00; // 9 dígitos, 2 casas — o exemplo literal da #579

const RECEITA_LONGA = {
  id: 1,
  nome: 'Torre A',
  fase_label: 'lancamento',
  tipologias: [{ id: 1, quantidade: 80, area_privativa_m2: 62, preco_m2: GRANDE }],
  absorcao: { modo: 'linear' },
  fluxo_pagamento: {
    entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }],
    parcelas: [{ pct: 50, parcelas: 24, periodicidade: 'mensal' }],
    repasse: [{ pct: 30, mesesAposObra: 3 }],
  },
};
const AREA_PRIVATIVA_TOTAL = 80 * 62;

export const caso = {
  nome: 'comp-analise-mercado',
  exigir: [
    { seletor: 'urbi-card', minimo: 1 },
    { seletor: 'urbi-linha', minimo: 2 },
  ],
  aceitaNaoReproduzido: [
    'urbi-badge.cor',
    'urbi-banner.icone',
    'urbi-banner.variante',
    'urbi-card.titulo',
    'urbi-grafico-medidor.faixas',
    'urbi-grafico-medidor.formato',
    'urbi-grafico-medidor.max',
    'urbi-grafico-medidor.min',
    'urbi-grid.min',
    'urbi-icone.classe',
    'urbi-kpi.formato',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio',
    'urbi-tabela.responsivo',
  ],

  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-analise-mercado');
    forcarEstado(el, {
      estudo: null, // impede o fetch real em updated()
      carregando: false,
      receitas: [RECEITA_LONGA],
      crono: CRONO,
      areaPrivativaTotal: AREA_PRIVATIVA_TOTAL,
      unidades: 80,
      calc: { linhasCusto: [{ grupo: 'obra', total: GRANDE * AREA_PRIVATIVA_TOTAL }] },
      analise: {
        // #579: 9 dígitos do lado MERCADO também — o próprio card compara os
        // dois lados na mesma caixa (frontend/tela-analise-mercado.ts:449-456).
        preco_medio_m2: GRANDE,
        resultado: {
          indicadores: {
            preco_medio_m2: { origem: 'stress #579', confianca: 'alta', observacao: '' },
          },
        },
        abrangencia: 'municipio',
      },
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
};

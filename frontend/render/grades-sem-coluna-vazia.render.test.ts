// Nenhuma fileira de cartões reserva coluna sem item. O `urbi-grid` cria todas as
// colunas que cabem (`auto-fill`), e em tela larga as que sobram ficam vazias, com
// os cartões espremidos à esquerda. Quem impede é `minDaFileira`; trocar o `min` de
// uma destas grades por um comprimento fixo reprova aqui.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, relato } from './apoio.js';
import type { GradeMedida } from './casos/medir-grades.js';

const pular = await motivoParaPular();

/** Por tela: quantas colunas cada grade usa em tela larga, na ordem em que aparece. */
const TELAS: Record<string, number[]> = {
  // A faixa de indicadores do estudo; KPIs, benchmark, custos ao lado da leitura e os quatro cartões dela.
  resumo: [4, 6, 4, 2, 2],
  // KPIs de Operações; o cartão da escolhida (duas metades, resumo, indicadores); o contrato do
  // Financiamento à produção; totais e visão do investidor.
  funding: [4, 2, 2, 2, 4, 4, 2],
  custos: [1, 2, 1, 1, 1],
  receitas: [6, 4], // unidades por período; formas de pagamento
  mercado: [2, 2, 3, 5],
  regioes: [5, 2],
  empreendimento: [4], // Informações é uma pilha de blocos; a única fileira é a da faixa
  medidores: [6, 4, 2, 2],
  antecipacao: [2, 2, 2],
};

// Um medidor sozinho numa grade não é fileira: ali o `min` só limita a largura do arco.
const medidorSozinho = (g: GradeMedida) => g.itens === 1 && g.tags === 'urbi-grafico-medidor';

// Pilha de cartões numa coluna só (`min="100%"`): é espaçamento, não fileira.
const pilha = (g: GradeMedida) => g.min === '100%';

for (const [tela, esperado] of Object.entries(TELAS)) {
  test(`Grades sem coluna vazia: ${tela}`, { skip: pular ?? false }, async () => {
    const a = await verificarRender({ caso: `grades-${tela}`, larguras: [1360] });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
    const grades = ((a.extra?.['1360'] ?? []) as GradeMedida[]).filter((g) => !medidorSozinho(g) && !pilha(g));
    assert.deepEqual(grades.filter((g) => g.colunas > g.itens), [], 'grade que reserva coluna sem item');
    assert.deepEqual(grades.map((g) => g.colunas), esperado, JSON.stringify(grades, null, 1));
  });
}

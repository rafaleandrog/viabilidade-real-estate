// Render das caixas de seleção em estudo só leitura (#1144). Ver o topo de
// `casos/selects-so-leitura.ts` para o que é provado e por quê.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';
import type { MedidaSoLeitura } from './casos/selects-so-leitura.js';

const pular = await motivoParaPular();

test('#1144 só leitura: nenhuma caixa de seleção de Tipologias e Custos fica ativa', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'selects-so-leitura', larguras: [1280] });

  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  const m = a.extra?.['1280'] as MedidaSoLeitura | undefined;
  assert.ok(m, 'o caso não devolveu a medida extra' + relato(a));

  const esperadas = [
    'tipologias:tipo',
    'preco:categoria', 'preco:subcategoria', 'preco:distribuicao', 'preco:cronograma',
    'permuta-fisica:categoria', 'permuta-fisica:subcategoria', 'permuta-fisica:orcamento',
    // A permuta financeira tem os dois checkboxes de dedução na coluna Distribuição.
    'permuta-financeira:categoria', 'permuta-financeira:subcategoria',
    'permuta-financeira:distribuicao', 'permuta-financeira:distribuicao',
    'generica:categoria', 'generica:distribuicao', 'generica:cronograma',
    'financeiro:imposto',
  ];
  assert.deepEqual(m!.leitura.map((c) => c.onde), esperadas, 'faltou ou sobrou caixa medida' + relato(a));
  assert.deepEqual(m!.leitura.filter((c) => !c.desabilitado), [], 'caixa ativa em estudo só leitura' + relato(a));
  // Controle: em edição nenhuma delas sai desabilitada.
  assert.deepEqual(m!.edicao.map((c) => c.onde), esperadas, relato(a));
  assert.deepEqual(m!.edicao.filter((c) => c.desabilitado), [], relato(a));
  // Selo de unidade: só leitura não se apresenta como clicável, e a unidade em uso segue em destaque.
  assert.ok(m!.selosEdicao.total > 1, relato(a));
  assert.equal(m!.selosEdicao.clicaveis, m!.selosEdicao.total, relato(a));
  assert.deepEqual(m!.selosLeitura, { total: m!.selosEdicao.total, clicaveis: 0, destaque: 1, emUso: ['R$'] }, relato(a));
  assert.deepEqual(m!.selosEdicao.emUso, [], relato(a));
});

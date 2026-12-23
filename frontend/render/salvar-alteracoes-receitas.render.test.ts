// Viabilidade → Receitas no "Salvar alterações": nome do grupo e alocações só gravam no
// botão; as janelas e a remoção gravam na hora, sem levar nem perder o que está pendente.
// O roteiro está no topo de `casos/salvar-alteracoes-receitas.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const opcoes = { skip: pular ?? false };

let _medida: Promise<any> | undefined;
const medir = () => (_medida ??= (async () => {
  const a = await verificarRender({ caso: 'salvar-alteracoes-receitas', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.ok(a.extra?.['1280'], '`medir()` não rodou' + relato(a));
  return a.extra['1280'];
})());

test('editar nome e alocação liga o botão e não grava; o Resumo segue o digitado e a faixa, o salvo', opcoes, async () => {
  const x = await medir();
  assert.deepEqual(x.inicio, { botao: 'desligado', vendido: 90 });
  assert.deepEqual(x.digitado, { botao: 'ligado', vendido: 75, faixaParada: true, escritas: [] });
});

test('aplicar as janelas grava só o que é delas, e o pendente continua pendente', opcoes, async () => {
  const { janelas: j } = await medir();
  assert.deepEqual(j.escritas.map(([rota, corpo]: any) => [rota, Object.keys(corpo)]), [['/71', ['fluxo_pagamento']], ['/72', ['absorcao']]]);
  // Sem mexer em nada, o plano volta inteiro: sinal, prazo e componentes, com a taxa vigente do estudo (12% a.a.).
  const { componentes, aplicado } = j.escritas[0][1].fluxo_pagamento;
  assert.equal(aplicado, true);
  assert.deepEqual(componentes, [
    { tipo: 'imediato', participacaoPct: 20, descontoPct: 0 },
    { tipo: 'prazo_fixo', participacaoPct: 80, sinalPct: 5, prazoMeses: 24, defasagemMeses: 1, taxaMensal: Math.pow(1.12, 1 / 12) - 1, jurosNoMesDaContratacao: false },
  ]);
  assert.deepEqual([j.botao, j.unidades, j.nome], ['ligado', 25, 'Torre Aurora']);
});

test('salvar leva unidades de um grupo para outro mesmo quando o que diminui vem depois', opcoes, async () => {
  const { troca } = await medir();
  assert.equal(troca.aviso, 'sucesso: Alterações salvas.');
  assert.deepEqual(troca.escritas, [
    ['/71', { nome: 'Torre Aurora' }],
    ['/71/alocacoes/701', { unidades: 50, preco_m2: 11_500 }], // recusada: a Torre B ainda tinha 40
    ['/72/alocacoes/703', { unidades: 25 }],
    ['/71/alocacoes/701', { unidades: 50, preco_m2: 11_500 }],
  ]);
  assert.deepEqual([troca.botao, troca.vendido], ['desligado', 85]);
});

test('acima do disponível ou vazio: aviso com o motivo, e o digitado fica pendente', opcoes, async () => {
  const x = await medir();
  assert.equal(x.recusado.aviso, 'erro: Não foi salvo: Unidades de Tipo 90 em Torre Aurora (Só restam 40 unidades de Tipo 90).');
  assert.deepEqual([x.recusado.escritas.length, x.recusado.botao, x.recusado.valor], [1, 'ligado', 99]);
  assert.equal(x.desfeito, 'desligado');
  assert.match(x.vazio.aviso, /informe um número inteiro a partir de 0/);
  assert.deepEqual([x.vazio.escritas, x.vazio.botao], [[], 'ligado']);
});

test('digitar durante a gravação, trocar de página e de estudo não perde nem mistura', opcoes, async () => {
  const x = await medir();
  assert.deepEqual(x.durante, {
    escritas: [['/71/alocacoes/702', { unidades: 12 }]], valor: 13, botao: 'ligado', depois: [['/71/alocacoes/702', { unidades: 13 }]],
  });
  assert.deepEqual(x.pagina, { valor: 14, botao: 'ligado' });
  assert.deepEqual(x.outroEstudo, { nome: 'Torre A', unidades: 10, botao: 'desligado' });
});

test('trocar a tipologia leva o preço dela; se ela sai do catálogo, a troca sai com aviso e a alocação fica', opcoes, async () => {
  const { tipologia: t } = await medir();
  assert.deepEqual([t.preco, t.botao], [18_000, 'ligado']);
  assert.deepEqual(t.voltou, { preco: 14_000, botao: 'desligado' });
  assert.deepEqual(t.voltouGravando, {
    botao: 'ligado', aviso: 'sucesso: Alterações salvas.', preco: 14_000, depois: 'desligado', escritas: [
      ['/71/alocacoes/702', { tipologia_id: 3, preco_m2: 18_000 }],
      ['/71/alocacoes/702', { tipologia_id: 2, preco_m2: 14_000 }],
    ],
  });
  assert.match(t.recusa.aviso, /Tipologia não encontrada neste estudo/);
  assert.equal(t.recusa.botao, 'ligado');
  assert.deepEqual(t.removida, {
    aviso: { mensagem: 'Tipo 90: a tipologia escolhida foi removida, e a troca foi descartada.', tipo: 'alerta' },
    preco: 14_000, botao: 'desligado', linhas: true,
  });
  assert.equal(t.destino, 11_000);
  assert.deepEqual(t.precoIgual, {
    aviso: 'sucesso: Alterações salvas.', escritas: [['/71/alocacoes/702', { tipologia_id: 1, preco_m2: 14_000 }]],
    preco: 14_000, botao: 'desligado', servidor: 14_000,
  });
});

test('remover um grupo com mudança pendente leva a mudança junto', opcoes, async () => {
  const { remocao } = await medir();
  assert.deepEqual(remocao, { pendente: 'ligado', botao: 'desligado', escritas: [['/72/remover', undefined]], vendido: 63 });
});

test('Receitas: com saldo livre só no digitado, adicionar tipologia pede para salvar antes', opcoes, async () => {
  const { adicionar } = await medir();
  assert.match(adicionar.aviso, /Salve as alterações antes/);
  assert.deepEqual(adicionar.escritas, []);
  assert.deepEqual(adicionar.depois, [['/71/alocacoes', { tipologia_id: 1, unidades: 0 }]]);
});

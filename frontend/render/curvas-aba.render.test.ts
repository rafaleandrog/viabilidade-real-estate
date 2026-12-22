// Render da aba Curvas do Painel. Ver `casos/curvas-aba.ts` para o cenário.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Curvas: o detalhe é o dos pontos gravados da curva escolhida; soma, uso e Duplicar', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'curvas-aba', larguras: [1280, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const m = a.extra?.['1280'] as any;
  assert.ok(m, 'o caso não devolveu a medida extra — medir() não rodou' + relato(a));

  assert.deepEqual(m.itens, ['Curva S', 'Antecipada com um nome comprido de curva de obra']);
  assert.deepEqual(m.primeira.titulos, ['Curvas de distribuição', 'Curva S'], 'sem escolha, abre a primeira');
  assert.deepEqual(m.primeira.categorias, ['M1', 'M2', 'M3']);
  assert.deepEqual(m.primeira.mensal, [20, 30, 50]);
  assert.deepEqual(m.primeira.acumulado, [20, 50, 100]);
  assert.deepEqual(m.primeira.linhas, [[1, 20, 20], [2, 30, 50], [3, 50, 100]]);
  assert.match(m.primeira.soma, /100,00%/);
  assert.equal(m.primeira.emUso, 'Em uso em 2 estudos');
  assert.equal(m.primeira.aviso, '', 'soma fechada não avisa');

  assert.deepEqual(m.segunda.titulos, ['Curvas de distribuição', 'Antecipada com um nome comprido de curva de obra']);
  assert.deepEqual(m.segunda.mensal, [60, 30]);
  assert.deepEqual(m.segunda.acumulado, [60, 90]);
  assert.match(m.segunda.soma, /90,00%/);
  assert.equal(m.segunda.emUso, 'Sem uso em estudos');
  assert.match(m.segunda.aviso, /90,00%, não 100%/);

  assert.equal(m.janela.titulo, 'Nova curva');
  assert.equal(m.janela.nome, 'Antecipada com um nome comprido de curva de obra (cópia)');
  assert.equal(m.postsAntes, 0, 'cópia com soma errada não grava');
  assert.equal(m.posts.length, 1);
  assert.equal(m.posts[0].rota, '/avancado/curvas');
  assert.deepEqual(m.posts[0].corpo, {
    nome: 'Antecipada com um nome comprido de curva de obra (cópia)', valores: [{ mes: 1, pct: 60 }, { mes: 2, pct: 40 }],
  });
  assert.equal(m.salva.titulos[1], 'Antecipada com um nome comprido de curva de obra (cópia)', 'a curva salva fica aberta à direita');

  assert.equal(m.editar, 'Editar curva');
  assert.equal(m.patches.length, 1);
  assert.equal(m.patches[0].rota, '/avancado/curvas/2');
  assert.equal(m.confirmacao, 'Excluir curva', 'excluir pede confirmação');
  assert.equal(m.exclusoes.length, 1);
  assert.match(m.exclusoes[0], /^\/avancado\/curvas\/2/);
});

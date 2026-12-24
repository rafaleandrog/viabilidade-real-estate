import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('gravação imediata que falha depois da troca de estudo não avisa no outro; dois cliques criam um grupo', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'aviso-outro-estudo', larguras: [900] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], relato(a));
  const m = a.extra?.['900'] as any;
  assert.equal(Object.keys(m.avisos).length, 9);
  for (const [acao, [noEstudo, noOutro]] of Object.entries(m.avisos) as any) {
    assert.deepEqual(noEstudo, ['Sem permissão para editar'], `${acao}: quem ficou no estudo é avisado`);
    assert.deepEqual(noOutro, [], `${acao}: quem trocou não recebe o aviso do estudo anterior`);
  }
  assert.deepEqual(m.cliques, [1, true, false, 2], 'um grupo por pedido, e o botão volta a valer depois da resposta');
});

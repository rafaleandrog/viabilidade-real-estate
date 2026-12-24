import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('estudo: falha do servidor não vira "não encontrado", e dá para tentar de novo', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'estudo-falha-leitura', larguras: [1360, 390] });
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], relato(a));
  assert.deepEqual(naoDeclaradas(a), [], relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], relato(a));
  const FALHA = { mensagem: 'Não foi possível abrir o estudo agora.', tentar: true, titulo: 'Estudo' };
  for (const l of ['1360', '390']) {
    const x = a.extra?.[l] as any;
    assert.deepEqual(x.falhou, FALHA);
    assert.equal(x.abriu.mensagem, null, '"Tentar de novo" não abriu o estudo');
    assert.deepEqual(x.trocou, FALHA, 'o estudo anterior ficou na tela, no endereço de outro');
    assert.deepEqual(x.semAcesso, { mensagem: 'Estudo não encontrado ou sem acesso.', tentar: false, titulo: 'Estudo' });
  }
});

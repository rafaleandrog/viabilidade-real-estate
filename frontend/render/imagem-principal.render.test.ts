// Render da imagem principal e dos Anexos de Informações: o que cada botão grava na lista
// do Data room. Trocar ou remover a imagem no Avançado não apaga o arquivo. No Preliminar,
// que não tem Data room, remover apaga, e trocar deixa o servidor apagar a anterior.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('imagem principal e anexos de Informações gravam na lista do Data room', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'imagem-principal', larguras: [900] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  const m = a.extra?.['900'] as Record<string, any>;
  const nova = 'POST  {"upload_id":900,"categoria":"imagem_principal","nome_arquivo":"nova.png","secao":"projeto","nome":"nova.png"}';
  assert.equal(m.imagem, '/u/1');
  assert.deepEqual(m['avancado-trocar'], [nova], 'a anterior continua no Data room');
  assert.deepEqual(m['avancado-remover'], ['PATCH /1 {"imagem_principal":false}'], 'só tira a marca');
  assert.deepEqual(m['preliminar-trocar'], [nova], 'quem apaga a anterior é o servidor');
  assert.deepEqual(m['preliminar-remover'], ['PATCH /1/remover']);
  assert.equal(m.trocouEstudoComFalha, null, 'a imagem do estudo anterior não fica na tela');
  assert.deepEqual(m.gravouDepoisDeTrocar, { imagem: '/u/1', carregando: false }, 'gravação do estudo anterior não desenha no novo');
  assert.deepEqual(m.infoMostra, { planta: true, link: false }, 'link do Data room não aparece como render nem planta');
  assert.deepEqual(m.anexo, ['POST  {"upload_id":900,"categoria":"render","secao":"projeto","nome":"render.png","nome_arquivo":"render.png"}']);
});

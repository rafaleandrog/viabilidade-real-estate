// Render: falha na leitura de um terreno não grava área parcial. Ver
// `casos/terreno-nucleo-soma-falha.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('terreno: leitura que falha não grava total parcial, avisa e deixa refazer a soma', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'terreno-nucleo-soma-falha', larguras: [900] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  const m = a.extra?.['900'] as any;
  assert.ok(m, 'o caso não devolveu a medida — medir() não rodou' + relato(a));

  assert.deepEqual(m.comFalha.areas, ['300,00\u00a0m²', 'indisponível', '0,00\u00a0m²'], 'falha é indisponível; sem área é zero; o número não se separa da unidade' + relato(a));
  assert.match(m.comFalha.total, /Soma parcial \(incompleta\) ?300,00 m²/, 'a soma não passa por completa' + relato(a));
  assert.match(m.comFalha.aviso, /1 de 3 terreno.*300,00 m²/, 'o aviso diz o que faltou e o que vale' + relato(a));
  assert.equal(m.comFalha.botao, true, 'há como refazer' + relato(a));

  assert.deepEqual(m.refazerFalho.patches, [], 'refazer com falha não grava' + relato(a));
  assert.equal(m.refazerFalho.avisos.at(-1)?.[1], 'alerta', 'e avisa' + relato(a));
  assert.deepEqual(m.refazerOk.patches, [{ area_terreno_nucleo: 500 }], 'grava a soma completa' + relato(a));
  assert.equal(m.refazerOk.recargas, 1, 'o pai recarrega o estudo' + relato(a));

  for (const acao of ['vincular', 'desvincular'] as const) {
    assert.deepEqual(m[acao].patches, [], `${acao}: soma parcial não é gravada` + relato(a));
    assert.equal(m[acao].recargas, 1, `${acao}: o vínculo mudou, o pai recarrega` + relato(a));
    assert.equal(m[acao].avisos.length, 1, `${acao}: um aviso só, sem sucesso à parte` + relato(a));
    assert.match(m[acao].avisos[0][0], /área do terreno não foi atualizada/, `${acao}: diz que a área ficou` + relato(a));
    assert.equal(m[acao].avisos[0][1], 'alerta', `${acao}: não sai como sucesso` + relato(a));
  }

  assert.match(m.pendente.aviso, /300,00 m² no estudo, 500,00 m² no terreno/, 'pendência reaparece depois de recarregar' + relato(a));
  assert.equal(m.pendente.botao, true, 'e é corrigível sem desvincular' + relato(a));
  assert.equal(m.emDia.aviso, '', 'área em dia não avisa' + relato(a));
  assert.equal(m.emDia.botao, false, 'nem oferece o botão' + relato(a));
  assert.match(m.soLeitura.aviso, /1 de 3/, 'só leitura também vê a soma incompleta' + relato(a));
  assert.equal(m.soLeitura.botao, false, 'e não grava' + relato(a));

  assert.deepEqual(m.retratoVelho, [{ area_terreno_nucleo: 250 }], 'a soma parte dos vínculos do servidor, não do retrato da tela' + relato(a));
  assert.deepEqual(m.semLista, [['resolvida', 0, 'alerta'], ['lancada', 0, 'alerta'], ['cortada', 0, 'alerta']], 'sem a lista inteira não grava' + relato(a));
  assert.equal(m.cliqueDuplo, 1, 'clique duplo grava uma vez' + relato(a));
  assert.deepEqual(m.trocaDeEstudo, { rotas: [`/estudos/${m.idEstudo}`], patches: [{ area_terreno_nucleo: 250 }] }, 'a soma vai para o estudo em que começou' + relato(a));
  assert.deepEqual(m.leituraAtrasada, [{ area_terreno_nucleo: 300 }, { area_terreno_nucleo: 350 }], 'a leitura antiga não grava depois da nova' + relato(a));
});

// Render: o terreno real dentro do estudo (#1200). Ver `casos/terreno-real.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('terreno real: dados do cadastro, aviso de mudança, preenchimento e leituras que falham', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'terreno-real', larguras: [390, 900] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  assert.equal(contar(a, 'corte') + contar(a, 'sobreposicaoTexto'), 0, 'texto cortado ou sobreposto' + relato(a));
  const m = a.extra?.['900'] as any;
  assert.ok(m, 'o caso não devolveu a medida' + relato(a));
  const limpo = (s: string) => s.replaceAll('\u00a0', ' ');
  const estudo = `/estudos/${m.idEstudo}`;

  // Em dia: mostra endereço, local e parâmetros, sem aviso.
  assert.deepEqual(m.emDia.detalhes, [['Rua das Acácias, nº 10, quadra 5', 'Setor Leste, Cidade A/DF', 'Coeficiente 1 a 3,5 · Gabarito 12 · UOS CSIIR 2 · Uso Misto']]);
  assert.deepEqual([m.emDia.aviso, m.emDia.faltas, m.emDia.selos], ['', '', []], 'terreno em dia não avisa');
  assert.deepEqual(m.emDia.cidades, ['Cidade A/DF'], 'a cidade vai para Informações');
  assert.ok(m.emDia.consultas.every((c: string) => c === '/lote-parametros?imoveis=1'), 'lê só o cadastro dos vinculados');
  assert.equal(m.atalho, '/terrenos/1');

  // Mudou depois: avisa com os valores, não grava sozinho, e o botão traz tudo por cima do que estava por salvar.
  assert.match(limpo(m.comDigitado), /Área do terreno: 300,00 m² no estudo, 400,00 m² no terreno\. ?Coeficiente máximo: 5 no estudo, 4 no terreno/);
  assert.equal(m.semGravar, 0, 'abrir a página não grava');
  assert.deepEqual(m.atualizado.patches, [[estudo, { area_terreno_nucleo: 400, coef_aproveitamento_maximo: 4 }]]);
  assert.deepEqual(m.atualizado.sobrou, { descricao: 'texto por salvar' }, 'só o campo atualizado sai do rascunho');
  assert.deepEqual([m.atualizado.avisos.at(-1)[1], m.atualizado.depois], ['sucesso', '']);
  assert.deepEqual([m.leitor.aviso, m.leitor.atualizar], ['', false], 'quem não edita não recebe o aviso nem o botão');
  assert.equal(m.fechado.atualizar, true, 'quem edita vê o aviso sem abrir a escolha dos terrenos');

  // O que mudou depois do clique não é trocado: nem o digitado, nem o já salvo.
  assert.deepEqual(m.digitouDepois.patches, [[estudo, { area_terreno_nucleo: 400 }]], 'o digitado depois do clique não vai');
  assert.deepEqual(m.digitouDepois.rascunho, { coef_aproveitamento_maximo: 9 }, 'nem sai do que está por salvar');
  assert.deepEqual(m.digitouDepois.avisos.at(-1), ['Estudo atualizado, menos o que você mudou depois do clique: Coeficiente máximo.', 'alerta']);
  assert.match(m.digitouDepois.aviso, /Coeficiente máximo: 9 no estudo, 4 no terreno/, 'e a diferença segue à vista');
  assert.deepEqual([m.salvouDepois.patches, m.salvouDepois.gravado], [[[estudo, { area_terreno_nucleo: 400 }]], 5], 'o salvo durante a leitura fica');

  // UF.
  assert.match(m.ufDiferente, /UF: GO no estudo, DF no terreno/);
  assert.deepEqual([m.ufAtualizada.patches, m.ufAtualizada.depois], [[[estudo, { area_terreno_nucleo: 300, uf: 'DF' }]], '']);
  assert.match(m.ufVazia, /UF: vazio no estudo, DF no terreno/);

  // Vincular e desvincular gravam a área; o coeficiente fica, e a diferença é dita.
  assert.deepEqual(m.primeiro.patches, [[estudo, { area_terreno_nucleo: 300 }]], 'nem o vazio nem o 3 mudam sozinhos');
  assert.deepEqual(m.primeiro.aviso, ['Lote vinculado.', 'sucesso']);
  assert.match(m.primeiro.depois, /Coeficiente mínimo: vazio no estudo, 1 no terreno\. ?Coeficiente máximo: 3 no estudo, 3,5 no terreno/);
  assert.deepEqual(m.trouxe, [estudo, { area_terreno_nucleo: 300, coef_aproveitamento_basico: 1, coef_aproveitamento_maximo: 3.5 }]);
  assert.deepEqual(m.segundo.patch, [estudo, { area_terreno_nucleo: 400 }]);
  assert.match(m.segundo.depois, /Coeficiente mínimo: 1 no estudo, 1,25 no terreno\. ?Coeficiente máximo: 3,5 no estudo, 3 no terreno/, 'média pela área');
  assert.deepEqual([m.saiu.patch, m.saiu.depois], [[estudo, { area_terreno_nucleo: 300 }], ''], 'sem o segundo, o estudo volta a bater');
  assert.deepEqual(m.porSalvar, { patch: [estudo, { area_terreno_nucleo: 300 }], rascunho: { coef_aproveitamento_basico: 2 } }, 'o digitado por salvar fica');
  assert.deepEqual([m.refez.patches, m.refez.aviso], [[[estudo, { area_terreno_nucleo: 350 }]], ['Área do terreno atualizada.', 'sucesso']], '"Refazer soma" grava só a área');

  // Coeficiente que não sai.
  assert.match(m.semCadastro.faltas, /Coeficiente não vem do terreno: Q5-L2 está sem coeficiente mínimo e máximo/);
  assert.deepEqual(m.semCadastro.detalhes[1], ['Rua das Acácias, nº 10, quadra 5', 'Sem cidade no cadastro']);
  assert.equal(m.semCadastro.atualizar, false, 'sem coeficiente no terreno não há o que atualizar');
  assert.deepEqual(m.aConferir.selos, ['A conferir']);
  assert.match(m.aConferir.faltas, /Q5-L1 está a conferir/);
  assert.equal(m.aConferir.aviso, '', 'o coeficiente de lote a conferir não vira diferença');
  assert.ok(!m.aConferir.detalhes[0].some((d: string) => /Coeficiente/.test(d)), 'nem aparece como dado do lote');

  // Gleba.
  assert.ok(!/Coeficiente/.test(m.gleba.aviso + m.gleba.faltas + m.gleba.detalhes.join()), 'gleba não tem coeficiente');
  assert.deepEqual(m.glebaGravou, [[estudo, { area_terreno_nucleo: 90000 }]]);

  // Leituras que falham: o estudo segue com o gravado.
  assert.match(limpo(m.removido.aviso), /removidos do módulo imobiliário: 1 de 1\..*o estudo segue com 300,00 m²/);
  assert.deepEqual([m.removido.refazer, m.removido.atualizar, m.removido.areas], [false, false, ['removido']], 'refazer não resolveria');
  assert.match(m.recusado.aviso, /Não foi possível ler 1 de 1/);
  assert.equal(m.recusado.refazer, true);
  assert.match(limpo(m.foraDoAr.aviso), /indisponível.*O estudo segue com 300,00 m²/);
  assert.deepEqual(m.foraDoAr.detalhes, [['Setor Leste, Cidade A/DF', 'Coeficiente 1 a 3,5 · Gabarito 12 · UOS CSIIR 2 · Uso Misto']], 'o cadastro é do app e continua à vista');
  assert.deepEqual([m.foraDoAr.cidades, m.foraDoAr.patches], [['Cidade A/DF'], 0]);
  assert.match(m.semLerCadastro.faltas, /não foi possível ler o cadastro/);
  assert.equal(m.semLerCadastro.cidades, null, 'cadastro ilegível não vira "sem cidade"');

  assert.deepEqual(m.troca, [[estudo, { area_terreno_nucleo: 400, coef_aproveitamento_maximo: 4 }]], 'grava no estudo em que o clique aconteceu');
});

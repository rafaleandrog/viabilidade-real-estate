// Situação do terreno no seletor do estudo. Ver `casos/terreno-nucleo-situacao.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Terreno do estudo: situação e outros estudos no vinculado e nos candidatos, sem travar a escolha', { skip: pular ?? false }, async () => {
  const larguras = [1360, 390, 360];
  const a = await verificarRender({ caso: 'terreno-nucleo-situacao', larguras });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  for (const l of larguras) {
    const m = (a.extra as any)[String(l)];
    assert.deepEqual(m.lido, {
      vinculados: ['Em estudo Outros estudos: Residencial Jardim das Acácias (Aprovado), 1 estudo sem acesso para você', 'Em estudo'],
      candidatos: ['L4 Usado Manual', 'L5 Livre'], aviso: '',
    }, 'o estudo aberto não é "outro", e o lote 1 não pega a situação da gleba 1' + relato(a));
    for (const g of m.geometria) assert.deepEqual([g.dentro, g.abaixoDoNome], [true, true], `${l}px: a situação cabe no cartão, sob o nome` + relato(a));
    assert.ok(m.respiros[0].length >= 3, `${l}px: ${JSON.stringify(m.respiros)}`);
    for (const r of m.respiros.flat()) assert.ok(r >= 8, `${l}px: nome, selo e textos têm respiro entre si (${JSON.stringify(m.respiros)})`);
    assert.ok(m.entreTerrenos > Math.max(...m.respiros.flat()), `${l}px: um terreno se separa do outro mais que as linhas dele (${m.entreTerrenos})`);
    assert.equal(m.rolagem, 0, `${l}px: nada rola de lado` + relato(a));
    assert.equal(m.vinculou, 1, 'terreno usado continua escolhível: é aviso' + relato(a));
    assert.equal(m.falha.vinculados, 0);
    assert.deepEqual(m.falha.candidatos, ['L4', 'L5'], 'sem leitura não se diz nada do terreno, muito menos "Livre"' + relato(a));
    assert.match(m.falha.aviso, /Não foi possível ler a situação dos terrenos\. .*Tentar de novo/);
    assert.deepEqual(m.depois, { vinculados: 2, aviso: '' }, '"Tentar de novo" relê' + relato(a));
    assert.deepEqual(m.glebas, ['G1 · Usado (manual)', 'G6 · Comprometido · Bairro Novo (Aprovado)']);
  }
});

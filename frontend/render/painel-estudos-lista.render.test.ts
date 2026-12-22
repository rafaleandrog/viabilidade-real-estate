// Render da lista de Estudos do Painel (R18 · fase 13): busca sem acento e sem maiúscula,
// busca que não acha, estado vazio com dois textos, e a lista de volta ao limpar a busca.
// Ver `casos/painel-estudos-lista.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

type Leitura = { linhas: number | null; vazio: string | null; busca: boolean };
type Medida = { antes: Leitura; rotulos: { cabecalho: string | null; dica: string | null }; semAcento: Leitura; maiuscula: Leitura; semResultado: Leitura; limpa: Leitura };

async function medir(n: number, larguras: number[]) {
  const a = await verificarRender({ caso: `painel-estudos-lista-${n}`, larguras });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop não reproduzida e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  return larguras.map((l) => a.extra?.[String(l)] as Medida);
}

for (const larguras of [[1360], [390]]) {
  test(`painel-estudos: 30 estudos em ${larguras[0]}px — busca e estado vazio`, { skip: pular ?? false }, async () => {
    const [m] = await medir(30, larguras);
    assert.equal(m.antes.busca, true, 'a barra de busca tem de existir');
    assert.equal(m.antes.linhas, 30);
    assert.equal(m.semAcento.linhas, 2, '"agua" acha "Água Branca" e "Parque das Águas"');
    assert.equal(m.maiuscula.linhas, 1, '"CALL" acha "Calliandra"');
    assert.equal(m.semResultado.linhas, null, 'sem resultado a tabela some');
    assert.equal(m.semResultado.vazio, 'Nenhum estudo encontrado');
    assert.equal(m.limpa.linhas, 30, 'limpar a busca devolve a lista');
  });

  test(`painel-estudos: 1 estudo em ${larguras[0]}px`, { skip: pular ?? false }, async () => {
    const [m] = await medir(1, larguras);
    assert.equal(m.antes.linhas, 1);
    assert.equal(m.semResultado.vazio, 'Nenhum estudo encontrado');
    assert.equal(m.limpa.linhas, 1);
  });

  test(`painel-estudos: 0 estudos em ${larguras[0]}px — estado vazio sem busca`, { skip: pular ?? false }, async () => {
    const [m] = await medir(0, larguras);
    assert.equal(m.antes.linhas, null);
    assert.equal(m.rotulos.cabecalho, 'Criar estudo');
    assert.equal(m.rotulos.dica, 'Clique em “Criar estudo” para criar o primeiro.');
    assert.ok(m.antes.vazio && m.antes.vazio !== 'Nenhum estudo encontrado', 'o texto de "nenhum estudo" difere do de "nenhum resultado"');
    assert.equal(m.semResultado.vazio, 'Nenhum estudo encontrado');
  });
}

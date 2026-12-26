import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motivoParaPular, naoDeclaradas, declaracoesOciosas, relato } from './apoio.js';
import { verificarRender } from '../../scripts/render-check.mjs';

const pular = await motivoParaPular();

test('leitura repetida: dois cliques, lotes do Terreno e conta que quebra', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'leitura-repetida', larguras: [1280] });
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  const m = a.extra?.['1280'] as any;
  assert.ok(m, 'o caso não devolveu a medida' + relato(a));

  for (const tela of ['graficos', 'premissas', 'proforma']) {
    const { antes, chamada, leu, atrasada } = m[tela];
    assert.match(antes[0], /^Não foi possível ler os produtos do estudo\. Falha\./, tela);
    assert.equal(chamada, 2, `${tela}: dois cliques, duas leituras`);
    assert.deepEqual(leu, [], `${tela}: a segunda leu`);
    assert.deepEqual(atrasada, [], `${tela}: a falha atrasada da primeira não volta para a tela`);
  }

  const { primeira, maisFalhou, maisVoltou, buscaFalhou, buscaVoltou } = m.lotes;
  assert.deepEqual(primeira, { avisos: [], opcoes: ['L1'] });
  assert.match(maisFalhou.avisos[0], /^Não foi possível ler mais lotes\. Falha\..*Tentar de novo$/);
  assert.deepEqual(maisFalhou.opcoes, ['L1'], 'os já carregados ficam');
  assert.deepEqual(maisVoltou, { avisos: [], opcoes: ['L1', 'L2'] }, 'repete a página que faltou, não a busca');
  assert.match(buscaFalhou.avisos[0], /^Não foi possível ler os lotes\. Falha\./);
  assert.equal(buscaFalhou.lista, false, 'sem a leitura não há "nenhum lote"');
  assert.deepEqual(buscaVoltou, { avisos: [], opcoes: ['L1'] }, 'repete a busca do começo');

  assert.match(m.conta.conta[0], /^Não foi possível calcular/);
  assert.match(m.conta.leitura[0], /^Não foi possível ler as receitas\. Falha\./, 'a leitura que falhou é nomeada');
  assert.deepEqual(m.conta.depois, []);

  assert.ok(m.estudo.abriu);
  assert.equal(m.estudo.falhou.id, m.estudo.abriu, 'o estudo aberto continua na tela');
  assert.match(m.estudo.falhou.avisos[0], /^Não foi possível ler o estudo\. Falha\./);
  assert.deepEqual(m.estudo.depois, []);

  assert.deepEqual(m.regiao.antes, { avisos: [], coleta: ['Coleta da região 1'] });
  assert.match(m.regiao.falhou.avisos[0], /^Não foi possível ler a análise de mercado\. Falha\.Tentar/);
  assert.deepEqual(m.regiao.falhou.coleta, [], 'a coleta da região de antes não fica sob a nova');
  assert.deepEqual(m.regiao.depois, { avisos: [], coleta: ['Coleta da região 2'] });

  assert.equal(m.benchmarks.itens, 1, 'a lista já lida fica');
  assert.equal(m.benchmarks.lidas, 2);
  assert.match(m.benchmarks.avisos[0], /^Não foi possível ler os benchmarks\. Falha\..*última leitura/);
});

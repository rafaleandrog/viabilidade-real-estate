// Render da aba Operações do Funding em cartões — a prova de FIAÇÃO que os
// testes de função pura não dão. Ver o topo de `casos/funding-abas.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  contar, declaracoesOciosas, larguraComOverflowDeDocumento, naoDeclaradas, motivoParaPular, relato,
} from './apoio.js';

const pular = await motivoParaPular();

const LARGURAS = [1280, 900, 600];

test('Funding: página única — avisos, totais, operações em linhas e estrutura de capital, sem abas', { skip: pular ?? false }, async () => {
  // O `exigir` do caso já reprova a lista, a torre e a tabela ausentes ANTES de
  // medir pixel. As asserções abaixo cobrem o resto.
  const a = await verificarRender({ caso: 'funding-pagina', larguras: LARGURAS });

  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'algo estourou a caixa' + relato(a));
  assert.equal(contar(a, 'transbordoDeTexto'), 0, 'texto saltou para fora do quadro' + relato(a));
  assert.equal(contar(a, 'sobreposicao'), 0, 'duas caixas se sobrepuseram' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));

  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px — \`medir()\` não rodou` + relato(a));
    // A ordem dos blocos: aviso, totais, operações, estrutura. Sem abas.
    assert.deepEqual(
      x.blocos, ['urbi-banner.aviso-regulatorio', 'urbi-grid.totais', 'urbi-card.operacoes', 'urbi-card.estrutura'],
      `a ordem dos blocos da página em ${l}px` + relato(a),
    );
    assert.equal(x.abas, 0, 'voltou uma barra de abas interna ao Funding');
    // Dívida (sênior) antes do equity; o Financiamento à produção é a última linha.
    assert.deepEqual(x.ids, ['1', '3', '2:fap'], `linhas fora da ordem de senioridade: ${x.ids}`);
    assert.deepEqual(x.indicadoresPorLinha, [3, 3, 3], 'cada linha publica três números');
    assert.equal(x.detalhesAbertos, 0, 'uma linha nasceu aberta');
    assert.equal(x.totaisKpis, 4, 'os quatro totais no topo');
    assert.ok(x.camadas >= 1, 'a torre não recebeu camadas');
    assert.equal(x.linhasDaTabela, 3, 'a tabela da sequência: o projeto sem funding e um passo por operação ativa (o Financiamento desligado não tem passo)');
    for (const [tema, t] of Object.entries(x.temas) as [string, any][]) {
      assert.ok(t.totais && t.totais.scroll <= t.totais.client, `os totais transbordaram em ${l}px, tema ${tema}: ${JSON.stringify(t.totais)}`);
      for (const c of t.linhas) {
        assert.ok(c.scroll <= c.client, `uma linha transbordou em ${l}px, tema ${tema}: ${JSON.stringify(c)}`);
      }
    }
  }
});

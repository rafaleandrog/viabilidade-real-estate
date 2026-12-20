// Render da leitura por grupo de Viabilidade → Receitas: cada grupo mostra, sem
// abrir janela, a absorção e o pagamento GRAVADOS nele; e nada fica cortado no
// celular. Ver o topo de `casos/receitas-leitura-grupos.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [1280, 900, 390, 360];

test('Receitas: a leitura de cada grupo mostra o que foi gravado nele, e nada corta no celular', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'receitas-leitura-grupos', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.equal(contar(a, 'corte'), 0, 'conteúdo CORTADO por overflow oculto' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));

  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    const [torre, lojas, vazio, antigo] = x.grupos;
    // Dois grupos de parâmetros diferentes: cada um diz o seu.
    assert.deepEqual(torre.faixas,
      ['Pré-lançamento=10,0%', 'Lançamento=25,0%', 'Durante a obra=45,0%', 'Pós-chaves=20,0%'], `${l}px: faixas da Torre`);
    assert.deepEqual(lojas.faixas,
      ['Pré-lançamento=0,0%', 'Lançamento=15,0%', 'Durante a obra=45,0%', 'Pós-chaves=40,0%'], `${l}px: faixas das Lojas`);
    assert.deepEqual(torre.partes,
      ['Entrada=10,0%', 'Parcelamento=30,0%', 'Ao longo da obra=20,0%', 'Saldo de chaves=40,0%'], `${l}px: partes da Torre`);
    assert.deepEqual(lojas.partes, ['Entrada=20,0%', 'Saldo de chaves=80,0%'], `${l}px: partes das Lojas`);
    assert.match(torre.pagamento, /18 parcelas/, `${l}px: o nº de parcelas da Torre`);
    assert.match(torre.pagamento, /juros de tabela 12% a\.a\./, `${l}px: os juros de tabela`);
    // Estados sem dado aplicado.
    assert.match(vazio.absorcao, /Não definida/, `${l}px: absorção não definida`);
    assert.match(vazio.pagamento, /Não definido/, `${l}px: pagamento não definido`);
    assert.deepEqual(vazio.pendentes, ['Absorção não definida', 'Fluxo de pagamento não definido'], `${l}px: pendência no cabeçalho`);
    assert.deepEqual(torre.pendentes, [], `${l}px: grupo completo sem pendência`);
    assert.match(antigo.pagamento, /Plano antigo, reabra e aplique/, `${l}px: plano antigo`);
    assert.equal(antigo.faixas.length, 4, `${l}px: o plano antigo mantém a leitura da absorção`);
    // Editar abre a janela de hoje, do grupo certo.
    assert.equal(x.janelaAbsorcao, 1, `${l}px: Editar da absorção não abriu a janela`);
    assert.equal(x.janelaPagamento, 1, `${l}px: Editar do pagamento não abriu a janela`);
    // Cada leitura tem o seu botão Editar.
    for (const g of x.grupos) assert.equal(g.botoesEditar, 2, `${l}px: botão Editar por leitura`);
  }
});

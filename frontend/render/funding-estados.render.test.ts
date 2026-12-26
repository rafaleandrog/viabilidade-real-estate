// Render do Funding quando a API muda por baixo: troca de estudo, resposta
// atrasada, falha de leitura e desligar com valor digitado. Ver o topo de
// `casos/funding-estados.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, naoDeclaradas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Funding: o que é de um estudo não passa para outro, e falha de leitura não vira estudo sem funding', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'funding-estados', larguras: [900] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const x = a.extra?.['900'] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));

  assert.deepEqual(x.limites.map((l: string) => l?.replace(/\u00a0/g, ' ')), [
    'O principal liberado para em 80,0% da base financiável.',
    'O principal liberado para em 80,0% da base financiável, ou em R$ 40.000.000,00, o teto de crédito gravado nesta operação, o que vier primeiro.',
  ], 'a ajuda só cita o teto de crédito quando a operação tem um');
  assert.deepEqual(x.antes, { nomes: ['Financiamento à produção', 'Do estudo um'], cartao: 'Do estudo um', taxa: 33 });
  assert.deepEqual(x.mesmoEstudo, { cartao: 'Do estudo um', taxa: 33 }, 'o mesmo estudo recarregado perdeu a escolha ou o digitado');
  assert.deepEqual(x.depois, { nomes: ['Financiamento à produção', 'Do estudo dois'], cartao: null, taxa: 12.5 },
    'a escolha ou o valor digitado passou para o outro estudo');
  assert.deepEqual(x.deVolta, { cartao: null, taxa: 33 }, 'a escolha sobreviveu à saída do estudo, ou o digitado dele se perdeu');
  assert.deepEqual(x.escritasNaTroca, [], 'trocar de estudo gravou alguma coisa');
  assert.deepEqual(x.atrasada, ['Financiamento à produção', 'Do estudo dois'], 'a resposta atrasada do outro estudo entrou na tela');

  for (const f of x.falhas) {
    assert.match(f.aviso, /^Não foi possível ler as operações de Funding\..*Tentar de novo$/);
    assert.deepEqual({ ...f, aviso: '' }, {
      aviso: '', tabela: 0, vazia: false, kpis: 0, escritas: 0,
      depois: ['Financiamento à produção', 'Do estudo um'], avisoDepois: false,
    }, 'falha de leitura');
  }

  assert.deepEqual(x.desligado, {
    fapEscolhido: 'Financiamento à produção', abaDoFap: 'financiamento-producao',
    nomes: ['Do estudo um'], cartao: null, taxa: 33, escritas: ['PATCH 1 {"ativo":false}'], serie: [11],
  }, 'desligar tinha de tirar a linha e o cálculo e manter o valor digitado');
  assert.deepEqual(x.religado, { nomes: ['Financiamento à produção', 'Do estudo um'], cartao: null, taxa: 33 },
    'religar tinha de devolver a linha, sem escolhê-la, e o valor digitado');
  assert.deepEqual(x.removidaPorOutro, {
    avisos: ['Financiamento à produção, Taxa: a operação foi removida, e a mudança nela foi descartada.'], taxa: 12.5, pendente: false, escritas: [],
  }, 'operação removida por outra pessoa: o digitado tinha de sair, com o aviso');
});

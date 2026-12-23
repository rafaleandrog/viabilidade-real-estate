import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linhaBenchmark } from './benchmark-linha.js';
import { montarMedidor, varianteFaixa } from './medidor-faixas.js';

const LIMITES = { medidor_min: 0, medidor_faixa1_ate: 12, medidor_faixa2_ate: 20, medidor_max: 40 };
const MARGEM = { regra_comparacao: 'atingir_ou_superar', valor: 18, ...LIMITES };
const CUSTO = { regra_comparacao: 'nao_exceder', valor: 18, ...LIMITES };

test('sem benchmark, ou com benchmark sem meta: "Sem referência", sem barra', () => {
  for (const b of [null, { regra_comparacao: 'atingir_ou_superar', valor: null }]) {
    const l = linhaBenchmark(b, 15);
    assert.equal(l.fracao, null);
    assert.equal(l.limiar, null);
    assert.equal(l.situacao, 'Sem referência');
    assert.equal(l.referencia, '');
  }
});

test('valor que não existe: a referência fica, a barra não', () => {
  const l = linhaBenchmark(MARGEM, null);
  assert.equal(l.fracao, null);
  assert.equal(l.situacao, 'Sem valor para comparar');
  assert.equal(l.referencia, 'Referência: a partir de 20,0%');
});

test('atingir ou superar: dentro, perto e abaixo da referência', () => {
  const [bom, perto, ruim] = [30, 15, 4].map((v) => linhaBenchmark(MARGEM, v));
  assert.deepEqual([bom.situacao, bom.cor, bom.fracao, bom.limiar], ['Dentro da referência', 'sucesso', 0.75, 0.5]);
  assert.deepEqual([perto.situacao, perto.cor], ['Perto da referência', 'alerta']);
  assert.deepEqual([ruim.situacao, ruim.cor, ruim.fracao], ['Abaixo da referência', 'erro', 0.1]);
});

test('não exceder: a região boa é a de baixo, e passar dela é "acima"', () => {
  const [bom, perto, ruim] = [10, 15, 30].map((v) => linhaBenchmark(CUSTO, v));
  assert.equal(bom.referencia, 'Referência: até 12,0%');
  assert.deepEqual([bom.situacao, bom.cor, bom.limiar], ['Dentro da referência', 'sucesso', 0.3]);
  assert.equal(perto.situacao, 'Perto da referência');
  assert.deepEqual([ruim.situacao, ruim.cor], ['Acima da referência', 'erro']);
});

test('fora da escala: a barra para na ponta e o texto diz', () => {
  const acima = linhaBenchmark(MARGEM, 90);
  assert.equal(acima.fracao, 1);
  assert.match(acima.situacao, /fora da escala$/);
  const prejuizo = linhaBenchmark(MARGEM, -30);
  assert.equal(prejuizo.fracao, 0);
  assert.equal(prejuizo.cor, 'erro');
});

test('escala automática (sem os quatro limites): a referência é a meta, e a cor é a dos medidores', () => {
  for (const regra_comparacao of ['atingir_ou_superar', 'nao_exceder']) {
    const b = { regra_comparacao, valor: 20 };
    for (const v of [5, 19.9, 20, 20.1, 60]) {
      const l = linhaBenchmark(b, v);
      assert.equal(l.cor, varianteFaixa(b, v), `${regra_comparacao} ${v}`);
      assert.match(l.referencia, /20,0%$/);
      const m = montarMedidor(b, v)!;
      assert.ok(Math.abs(m.min + l.limiar! * (m.max - m.min) - 20) < 1e-9, 'o marcador não está na meta');
    }
  }
});

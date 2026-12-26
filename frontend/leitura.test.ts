import { test } from 'node:test';
import assert from 'node:assert/strict';
import { falhaDasLeituras, falhaDe, falhaNaConta, semLancar, textoDaFalha } from './leitura.js';

test('resposta sem corpo é leitura que falhou, e a boa passa intacta', async () => {
  const vazia = await semLancar(Promise.resolve(null));
  assert.equal(falhaDasLeituras('tudo', [['os custos', vazia]])?.oQue, 'os custos');
  const boa = { dados: [] };
  assert.equal(await semLancar(Promise.resolve(boa)), boa);
});

test('conta que quebrou não é chamada de leitura', () => {
  assert.match(textoDaFalha(falhaDe('os custos', new Error('Sem rede'))), /^Não foi possível ler os custos\. Sem rede\./);
  assert.match(textoDaFalha(falhaNaConta('o Funding com os dados do estudo')), /^Não foi possível calcular o Funding com os dados do estudo\./);
});

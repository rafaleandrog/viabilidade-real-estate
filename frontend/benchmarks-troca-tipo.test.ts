// Trocar o tipo na aba Benchmark com a lista do tipo anterior ainda a caminho: a
// resposta atrasada não pode entrar, senão a pessoa edita Incorporação com o
// seletor em Loteamento. O mock vai para `globalThis` ANTES do import, como em
// `carregamento-corrida.test.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('troca de tipo: a resposta atrasada do tipo anterior é descartada', async () => {
  const pedidos: { rota: string; resolver: (v: unknown) => void }[] = [];
  (globalThis as any).urbiVerso = {
    api: (rota: string) => new Promise((resolver) => { pedidos.push({ rota, resolver }); }),
    notificar: () => {},
  };
  const { ViabConfigBenchmarks } = await import('./viabilidade-config-benchmarks.js');
  const tela = new ViabConfigBenchmarks() as any;
  const inc = tela._carregar();
  tela._trocarTipo({ stopPropagation() {}, detail: { id: 'loteamento' } });
  assert.deepEqual(pedidos.map((p) => p.rota), [
    '/benchmarks?tipo_empreendimento=incorporacao', '/benchmarks?tipo_empreendimento=loteamento']);
  pedidos[1].resolver({ dados: [{ id: 2, campo: 'velocidade' }] });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(tela.carregando, false);
  pedidos[0].resolver({ dados: [{ id: 1, campo: 'velocidade' }] });
  await inc;
  assert.deepEqual(tela.itens.map((b: any) => b.id), [2]);
});

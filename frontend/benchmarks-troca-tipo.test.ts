// Ordem das respostas na aba Benchmark: resposta atrasada não pode deixar a tela
// com a lista de outro tipo nem com um valor que o servidor não tem. O mock vai
// para `globalThis` ANTES do import, como em `carregamento-corrida.test.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';

type Pedido = { rota: string; corpo?: any; resolver: (v: unknown) => void };
let pedidos: Pedido[] = [];
// O módulo guarda `urbiVerso` ao ser importado: um objeto só, para todos os testes.
(globalThis as any).urbiVerso = {
  api: (rota: string, op?: any) => new Promise((resolver) => {
    pedidos.push({ rota, corpo: op?.body && JSON.parse(op.body), resolver });
  }),
  notificar: () => {},
};
const tique = () => new Promise((r) => setTimeout(r, 0));

async function novaTela() {
  const { ViabConfigBenchmarks } = await import('./viabilidade-config-benchmarks.js');
  pedidos = [];
  return new ViabConfigBenchmarks() as any;
}

test('troca de tipo: a resposta atrasada do tipo anterior é descartada', async () => {
  const tela = await novaTela();
  const inc = tela._carregar();
  tela._trocarTipo({ stopPropagation() {}, detail: { id: 'loteamento' } });
  assert.deepEqual(pedidos.map((p) => p.rota), [
    '/benchmarks?tipo_empreendimento=incorporacao', '/benchmarks?tipo_empreendimento=loteamento']);
  pedidos[1].resolver({ dados: [{ id: 2, campo: 'velocidade' }] });
  await tique();
  assert.equal(tela.carregando, false);
  pedidos[0].resolver({ dados: [{ id: 1, campo: 'velocidade' }] });
  await inc;
  assert.deepEqual(tela.itens.map((b: any) => b.id), [2]);
});

/** Tela com a linha 1 gravada em 18; cada gravação fica pendente até o teste responder. */
async function telaComMeta18() {
  const tela = await novaTela();
  tela._semeadoTentado = true;
  const carga = tela._carregar();
  pedidos[0].resolver({ dados: [{ id: 1, campo: 'roi', valor: 18 }] });
  await carga;
  pedidos = [];
  return { tela, meta: () => tela.itens[0]?.valor };
}

test('gravações da mesma coluna saem uma por vez, e a tela termina no valor do servidor', async () => {
  const { tela, meta } = await telaComMeta18();
  tela._patch(1, { valor: 2 });
  const fim = tela._patch(1, { valor: 25 });
  await tique();
  assert.deepEqual(pedidos.map((p) => p.corpo), [{ valor: 2 }], 'a segunda espera a resposta da primeira');
  assert.equal(meta(), 25, 'a tela não espera');
  pedidos[0].resolver({ id: 1 });
  await tique();
  assert.deepEqual(pedidos[1].corpo, { valor: 25 });
  pedidos[1].resolver({ erro: true });
  await fim;
  assert.equal(meta(), 2, 'recusada a última, volta ao que o servidor tem');
  assert.equal(tela._fila.size, 0);
});

test('recusa de uma edição que já foi substituída não mexe na tela', async () => {
  const { tela, meta } = await telaComMeta18();
  tela._patch(1, { valor: 2 });
  tela._patch(1, { valor: 25 });
  const fim = tela._patch(1, { valor: 2 });
  await tique();
  pedidos[0].resolver({ erro: true });
  await tique();
  assert.equal(meta(), 2);
  pedidos[1].resolver({ id: 1 });
  await tique();
  pedidos[2].resolver({ id: 1 });
  await fim;
  assert.equal(meta(), 2);
});

test('recarregar a lista espera a gravação pendente', async () => {
  const { tela } = await telaComMeta18();
  tela._patch(1, { valor: 20 });
  const carga = tela._carregar();
  await tique();
  assert.equal(pedidos.length, 1, 'a leitura saiu antes de a gravação terminar');
  pedidos[0].resolver({ id: 1 });
  await tique();
  assert.match(pedidos[1].rota, /tipo_empreendimento=/);
  pedidos[1].resolver({ dados: [] });
  await carga;
});

test('ida e volta de tipo: só a carga mais recente entra', async () => {
  const { tela } = await telaComMeta18();
  const ir = (id: string) => tela._trocarTipo({ stopPropagation() {}, detail: { id } });
  ir('loteamento');
  assert.deepEqual(tela.itens, [], 'a lista do outro tipo não fica na tela se a carga falhar');
  ir('incorporacao');
  ir('loteamento');
  pedidos[2].resolver({ dados: [{ id: 7, campo: 'roi' }] });
  await tique();
  pedidos[0].resolver({ dados: [{ id: 6, campo: 'roi' }] });
  await tique();
  assert.deepEqual(tela.itens.map((b: any) => b.id), [7]);
});

test('carga descartada não gasta a semeadura do indicador que falta', async () => {
  const tela = await novaTela();
  tela._carregar();
  tela._trocarTipo({ stopPropagation() {}, detail: { id: 'loteamento' } });
  pedidos[0].resolver({ dados: [{ id: 1, campo: 'velocidade' }] });
  await tique();
  pedidos[1].resolver({ dados: [{ id: 2, campo: 'roi' }] });
  await tique();
  assert.equal(pedidos.length, 3, 'a semeadura não saiu');
  assert.doesNotMatch(pedidos[2].rota, /tipo_empreendimento/);
});

test('trocar de tipo durante a semeadura: a carga nova espera, e a antiga não entra', async () => {
  const tela = await novaTela();
  tela._carregar();
  pedidos[0].resolver({ dados: [] });
  await tique();
  assert.equal(pedidos.length, 2, 'a semeadura saiu');
  tela._trocarTipo({ stopPropagation() {}, detail: { id: 'loteamento' } });
  await tique();
  assert.equal(pedidos.length, 2, 'a leitura saiu antes de a semeadura terminar');
  pedidos[1].resolver({ criados: 1 });
  await tique();
  const [inc, lot] = ['incorporacao', 'loteamento'].map((t) => pedidos.slice(2).find((p) => p.rota.endsWith(t))!);
  lot.resolver({ dados: [{ id: 2, campo: 'velocidade' }] });
  await tique();
  inc.resolver({ dados: [{ id: 1, campo: 'velocidade' }] });
  await tique();
  assert.deepEqual(tela.itens.map((b: any) => b.id), [2]);
  assert.equal(tela.carregando, false);
});

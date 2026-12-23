// Lista de Estudos lida de novo com a leitura anterior em voo: a resposta atrasada, da
// lista ou de um cálculo do Avançado, não pode escrever por cima da nova. O mock vai para
// `globalThis` ANTES do import, como em `benchmarks-troca-tipo.test.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';

type Pedido = { rota: string; resolver: (v: unknown) => void; rejeitar: (e: unknown) => void };
let pedidos: Pedido[] = [];
(globalThis as any).urbiVerso = {
  api: (rota: string) => new Promise((resolver, rejeitar) => { pedidos.push({ rota, resolver, rejeitar }); }),
  notificar: () => {},
};
const tique = () => new Promise((r) => setTimeout(r, 0));
const { ViabTelaDashboard } = await import('./tela-dashboard.js');
const lista = (...ids: number[]) => ({ dados: ids.map((id) => ({ id, nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' })) });
const tirar = () => pedidos.splice(0);

test('releitura: a lista atrasada, com dado ou com erro, é descartada', async () => {
  for (const atrasada of [(p: Pedido) => p.resolver(lista(1)), (p: Pedido) => p.rejeitar(new Error('caiu'))]) {
    pedidos = [];
    const tela = new ViabTelaDashboard() as any;
    const antiga = tela._carregar(); const nova = tela._carregar();
    const [a, b] = tirar();
    b.resolver({ dados: [] }); await nova;
    atrasada(a); await antiga;
    assert.deepEqual(tela.estudos, []);
    assert.equal(tela.estudosIlegiveis, false);
  }
});

test('releitura: o cálculo atrasado da carga anterior não vira o número nem a falha da nova', async () => {
  for (const termina of [(p: Pedido) => p.resolver({ dados: [] }), (p: Pedido) => p.rejeitar(new Error('caiu'))]) {
    pedidos = [];
    const tela = new ViabTelaDashboard() as any;
    const carregar = async () => {
      const c = tela._carregar();
      tirar()[0].resolver(lista(7)); await c;
      tirar()[0].resolver({ dados: [] }); await tique(); // curvas
      return tirar(); // as cinco leituras do estudo
    };
    const antigas = await carregar(); const novas = await carregar();
    assert.equal(antigas.length, 5); assert.equal(novas.length, 5);
    antigas.forEach(termina); await tique();
    assert.equal(tela.calculosAvancado[7], undefined, 'segue calculando');
    novas.forEach((p) => p.resolver({ dados: [] })); await tique();
    assert.ok(tela.calculosAvancado[7], 'a carga vigente publica');
  }
});

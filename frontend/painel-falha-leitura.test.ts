// O Painel com leitura que falha: estudo Avançado sem número, nunca com número
// errado. Exercita `_calcularAvancados`, que é quem lê as curvas uma vez para a
// página, pelo mesmo caminho da tela (a API LANÇA em erro).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostasEstudoAvancado } from './fixtures/estudo-avancado-respostas.js';

let falha = '';
let comCurva = true;
const base: any = respostasEstudoAvancado(true);
(globalThis as any).window ??= globalThis;
(globalThis as any).urbiVerso = (globalThis as any).window.urbiVerso = {
  api: async (rota: string) => {
    const fim = rota.split('?')[0].split('/').pop()!;
    if (fim === falha) throw Object.assign(new Error('fora do ar'), { status: 503 });
    const r = structuredClone(base[fim === 'funding' ? 'operacoesFunding' : fim]);
    assert.ok(r, `leitura não prevista: ${rota}`);
    if (fim === 'custos') r.dados.forEach((c: any) => { c.curva_id = comCurva ? 1 : null; });
    return r;
  },
  contexto: () => ({}), notificar() {},
};
const { ViabTelaDashboard } = await import('./tela-dashboard.js') as any;

async function calcular(): Promise<any> {
  const P = ViabTelaDashboard.prototype;
  const tela: any = { _carga: 1, calculosAvancado: {}, _falhaDeCalculo: new Set(), estudos: [{ ...base.estudo, nivel_analise: 'avancado' }], _calcularUmAvancado: P._calcularUmAvancado };
  const erro = console.error;
  console.error = () => {};
  try { await P._calcularAvancados.call(tela, 1); } finally { console.error = erro; }
  assert.equal(tela._falhaDeCalculo.size, 0, 'falha de leitura não é falha de cálculo');
  return tela.calculosAvancado[base.estudo.id];
}

test('curvas ilegíveis: o estudo que usa curva fica indisponível, em vez de calculado sem ela', async () => {
  comCurva = true; falha = '';
  assert.equal(typeof (await calcular()).vgv, 'number');
  falha = 'curvas';
  assert.equal(await calcular(), 'indisponivel');
});

test('curvas ilegíveis: o estudo que não usa curva mantém o mesmo número', async () => {
  comCurva = false; falha = '';
  const certo = await calcular();
  assert.ok(certo.vgv > 0);
  falha = 'curvas';
  assert.deepEqual(await calcular(), certo);
});

for (const leitura of ['receitas', 'custos', 'cronograma', 'parametros', 'funding']) {
  test(`leitura de ${leitura} falhando: o estudo fica indisponível`, async () => {
    comCurva = false; falha = leitura;
    assert.equal(await calcular(), 'indisponivel');
  });
}

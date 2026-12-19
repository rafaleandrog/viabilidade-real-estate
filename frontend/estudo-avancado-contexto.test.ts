// O contexto do estudo Avançado (Rodada 18, fase 3): carga preguiçosa, uma
// carga inteira na primeira inscrição, recarga só das partes que mudaram, e o
// evento `viab:estudo-alterado` escutado no hospedeiro.
//
// Os leitores são falsos e contam as chamadas; o hospedeiro é um EventTarget
// com o mínimo de ReactiveControllerHost. A ligação com a tela de verdade
// (`viab-tela-avancado` + uma tela que grava) é o caso de render
// `contexto-estudo-alterado`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EstudoAvancadoContexto, LEITURAS_DA_PARTE, type Leitores, type Leitura, type EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import { avisarSeGravou, PARTES_ESTUDO } from './estudo-alterado.js';
import { MOTIVO_FUNDING_ILEGIVEL } from './indicadores-ao-vivo.js';

class HospedeiroFalso extends EventTarget {
  controladores: any[] = [];
  addController(c: any) { this.controladores.push(c); }
  removeController() {}
  requestUpdate() {}
  get updateComplete() { return Promise.resolve(true); }
  conectar() { for (const c of this.controladores) c.hostConnected?.(); }
  desconectar() { for (const c of this.controladores) c.hostDisconnected?.(); }
}

function leitoresFalsos(respostas: Partial<Record<Leitura, () => any>> = {}) {
  const chamadas: Leitura[] = [];
  const padrao: Record<Leitura, () => any> = {
    estudo: () => ({ id: 1, nome: 'do servidor' }),
    receitas: () => ({ dados: [] }),
    custos: () => ({ dados: [] }),
    curvas: () => ({ dados: [] }),
    cronograma: () => ({ dados: [] }),
    parametros: () => ({ data_inicio_projeto: 'jan/2027', taxa_desconto_aa: 12 }),
    benchmarks: () => ({ dados: [] }),
    operacoesFunding: () => ({ dados: [] }),
    tipologias: () => ({ dados: [] }),
  };
  const leitores = Object.fromEntries((Object.keys(padrao) as Leitura[]).map((l) => [l, async () => {
    chamadas.push(l);
    return (respostas[l] ?? padrao[l])();
  }])) as unknown as Leitores;
  return { leitores, chamadas };
}

const CARGA = ['receitas', 'custos', 'curvas', 'cronograma', 'parametros', 'benchmarks', 'operacoesFunding', 'tipologias'];

async function montar(respostas?: Partial<Record<Leitura, () => any>>) {
  const host = new HospedeiroFalso();
  const { leitores, chamadas } = leitoresFalsos(respostas);
  const ctx = new EstudoAvancadoContexto(host as any, leitores);
  host.conectar();
  ctx.definirEstudo({ id: 1, tipo_empreendimento: 'incorporacao' });
  return { host, ctx, chamadas };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

test('sem inscrito o contexto não busca nada — nem na criação, nem depois de uma gravação', async () => {
  const { host, chamadas } = await montar();
  avisarSeGravou(host, ['custos'], { id: 1 });
  await esperar();
  assert.deepEqual(chamadas, []);
});

test('a primeira inscrição faz a carga inteira, uma vez, e entrega o estado com os indicadores', async () => {
  const { ctx, chamadas } = await montar();
  const recebidos: EstadoEstudoAvancado[] = [];
  ctx.inscrever((e) => recebidos.push(e));
  ctx.inscrever(() => {});
  await esperar(); await esperar();
  assert.deepEqual([...chamadas].sort(), [...CARGA].sort(), 'uma leitura de cada, a linha do estudo vem do hospedeiro');
  assert.equal(recebidos.length, 1);
  assert.equal(recebidos[0].estudoId, 1);
  assert.equal(recebidos[0].versao, 1);
  assert.deepEqual(recebidos[0].indicadores.motivos, []);
  assert.equal(recebidos[0].indicadores.resultado, 0);
});

test('gravação de uma parte recarrega só as leituras dela e refaz o cálculo uma vez', async () => {
  const { host, ctx, chamadas } = await montar();
  const recebidos: EstadoEstudoAvancado[] = [];
  ctx.inscrever((e) => recebidos.push(e));
  await esperar(); await esperar();
  chamadas.length = 0;
  avisarSeGravou(host, ['tipologias'], { id: 3 });
  await ctx.recarregar([]); // espera a fila
  await esperar();
  assert.deepEqual([...chamadas].sort(), ['receitas', 'tipologias'], 'tipologia vence as receitas (o servidor as monta com o catálogo)');
  assert.equal(recebidos.length, 2);
  assert.equal(recebidos[1].versao, 2);
});

test('gravação recusada não chega ao contexto', async () => {
  const { host, ctx, chamadas } = await montar();
  ctx.inscrever(() => {});
  await esperar(); await esperar();
  chamadas.length = 0;
  avisarSeGravou(host, ['custos'], { erro: 'X' });
  await esperar();
  assert.deepEqual(chamadas, []);
});

test('a parte `estudo` relê a linha do estudo no servidor (o que foi gravado, não o rascunho)', async () => {
  const { host, ctx } = await montar();
  let ultimo = null as EstadoEstudoAvancado | null;
  ctx.inscrever((e) => { ultimo = e; });
  await esperar(); await esperar();
  avisarSeGravou(host, ['estudo'], {});
  await esperar(); await esperar();
  assert.equal(ultimo!.dados.estudo.nome, 'do servidor');
});

test('gravação sem inscrito só marca a parte como vencida; a inscrição seguinte a busca', async () => {
  const { host, ctx, chamadas } = await montar();
  const cancelar = ctx.inscrever(() => {});
  await esperar(); await esperar();
  cancelar();
  chamadas.length = 0;
  avisarSeGravou(host, ['funding'], { id: 1 });
  await esperar();
  assert.deepEqual(chamadas, [], 'sem inscrito, nada é buscado');
  ctx.inscrever(() => {});
  await esperar(); await esperar();
  assert.deepEqual(chamadas, ['operacoesFunding']);
});

test('hospedeiro desconectado não escuta mais o evento', async () => {
  const { host, ctx, chamadas } = await montar();
  ctx.inscrever(() => {});
  await esperar(); await esperar();
  host.desconectar();
  chamadas.length = 0;
  avisarSeGravou(host, ['custos'], {});
  await esperar();
  assert.deepEqual(chamadas, []);
});

test('falha de uma leitura não zera o estado: o indicador sai null e o motivo vai junto', async () => {
  let falhar = false;
  const { host, ctx } = await montar({
    operacoesFunding: () => (falhar ? { erro: 'FALHA', mensagem: 'x' } : { dados: [] }),
  });
  let ultimo = null as EstadoEstudoAvancado | null;
  ctx.inscrever((e) => { ultimo = e; });
  await esperar(); await esperar();
  assert.equal(ultimo!.indicadores.resultado, 0);
  falhar = true;
  avisarSeGravou(host, ['funding'], {});
  await esperar(); await esperar();
  assert.equal(ultimo!.indicadores.resultado, null);
  assert.equal(ultimo!.indicadores.vgv, 0, 'o VGV não depende do funding');
  assert.deepEqual(ultimo!.indicadores.motivos, [MOTIVO_FUNDING_ILEGIVEL]);
  assert.deepEqual(ultimo!.dados.receitas, { dados: [] }, 'as outras leituras ficaram');
});

test('leitor que lança vira leitura com erro, não carga perdida', async () => {
  const { ctx } = await montar({ custos: () => { throw new Error('rede'); } });
  let ultimo = null as EstadoEstudoAvancado | null;
  ctx.inscrever((e) => { ultimo = e; });
  await esperar(); await esperar();
  assert.ok(ultimo, 'o estado chegou');
  assert.equal(ultimo!.indicadores.resultado, null);
  assert.equal(ultimo!.indicadores.motivos.length, 1);
});

test('trocar de estudo descarta o estado e recarrega inteiro; resposta do estudo anterior é descartada', async () => {
  let liberar!: () => void;
  const segura = new Promise<void>((r) => { liberar = r; });
  const { ctx, chamadas } = await montar({ receitas: () => segura.then(() => ({ dados: [] })) });
  const recebidos: EstadoEstudoAvancado[] = [];
  ctx.inscrever((e) => recebidos.push(e));
  await esperar();
  ctx.definirEstudo({ id: 2 });
  liberar();
  await esperar(); await esperar(); await esperar();
  assert.equal(recebidos.every((e) => e.estudoId === 2), true, 'nenhum estado do estudo 1 chegou depois da troca');
  assert.equal(recebidos.length, 1);
  assert.equal(chamadas.filter((c) => c === 'receitas').length, 2);
});

test('toda parte do evento tem leituras no contexto', () => {
  for (const p of PARTES_ESTUDO) assert.ok(LEITURAS_DA_PARTE[p].length > 0, p);
});

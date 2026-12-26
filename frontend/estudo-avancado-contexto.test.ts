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
import { EstudoAvancadoContexto, RECARGA, type Leitores, type Leitura, type EstadoEstudoAvancado } from './estudo-avancado-contexto.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { MOTIVO_FUNDING_ILEGIVEL, MOTIVO_SEM_CALCULO } from './indicadores-ao-vivo.js';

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

const CARGA = ['estudo', 'receitas', 'custos', 'curvas', 'cronograma', 'parametros', 'benchmarks', 'operacoesFunding', 'tipologias'];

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
  assert.deepEqual([...chamadas].sort(), [...CARGA].sort(), 'uma leitura de cada, inclusive a linha do estudo no servidor');
  assert.equal(recebidos.length, 1);
  assert.equal(recebidos[0].estudoId, 1);
  assert.equal(recebidos[0].versao, 1);
  assert.deepEqual(recebidos[0].indicadores.motivos, []);
  assert.equal(recebidos[0].indicadores.resultado, 0);
});

test('uma gravação relê TUDO do estudo (o servidor muda mais do que a parte avisada) e refaz o cálculo uma vez', async () => {
  const { host, ctx, chamadas } = await montar();
  const recebidos: EstadoEstudoAvancado[] = [];
  ctx.inscrever((e) => recebidos.push(e));
  await esperar(); await esperar();
  chamadas.length = 0;
  // Gravar o cronograma reancora as linhas de custo no servidor: os custos
  // têm de ser relidos também (achado do App do Codex na revisão).
  avisarSeGravou(host, ['cronograma'], { id: 3 });
  await esperar(); await esperar();
  assert.deepEqual([...chamadas].sort(), [...RECARGA].sort());
  assert.ok(chamadas.includes('custos'));
  assert.ok(!chamadas.includes('curvas'), 'curva é cadastro global, nenhuma tela do estudo a grava');
  assert.equal(recebidos.length, 2);
  assert.equal(recebidos[1].versao, 2);
});

test('gravação durante a PRIMEIRA carga não se perde: outra carga vem depois dela', async () => {
  let liberar!: () => void;
  const segura = new Promise<void>((r) => { liberar = r; });
  let custos = 1;
  const { host, ctx } = await montar({
    // O valor é lido na CHAMADA do leitor: a primeira carga pede os custos
    // antes da gravação e recebe o 1, mesmo respondendo depois.
    custos: () => { const lido = custos; return segura.then(() => ({ dados: [{ id: lido }] })); },
  });
  const recebidos: EstadoEstudoAvancado[] = [];
  ctx.inscrever((e) => recebidos.push(e));
  await esperar();
  // A primeira carga leu (ou vai ler) os custos de antes; a gravação chega no meio.
  avisarSeGravou(host, ['custos'], { id: 1 });
  custos = 2;
  liberar();
  for (let i = 0; i < 6; i++) await esperar();
  assert.equal(recebidos.length, 2, 'a gravação no meio da primeira carga gerou uma segunda carga');
  assert.deepEqual(recebidos[0].dados.custos, { dados: [{ id: 1 }] }, 'a primeira carga leu antes da gravação');
  assert.deepEqual(recebidos[1].dados.custos, { dados: [{ id: 2 }] }, 'a segunda leu depois');
  // Sem um terceiro caminho escondido: nada mais pendente.
  assert.equal(recebidos[recebidos.length - 1].versao, 2);
});

test('uma rajada de gravações com uma carga ainda na fila vira uma carga só', async () => {
  const { host, ctx, chamadas } = await montar();
  const recebidos: EstadoEstudoAvancado[] = [];
  ctx.inscrever((e) => recebidos.push(e));
  await esperar(); await esperar();
  chamadas.length = 0;
  for (let i = 0; i < 4; i++) avisarSeGravou(host, ['funding'], { id: i });
  await esperar(); await esperar(); await esperar();
  assert.equal(chamadas.filter((c) => c === 'operacoesFunding').length, 1);
  assert.equal(recebidos.length, 2);
});

test('carga que falha fora dos leitores deixa o estado vencido: a próxima inscrição relê', async () => {
  let quebrar = false;
  const { host, ctx, chamadas } = await montar({
    // Uma resposta que faz o cálculo lançar (receitas não iteráveis).
    receitas: () => (quebrar ? { dados: 42 } : { dados: [] }),
  });
  const erros = console.error;
  console.error = () => {};
  try {
    const cancelar = ctx.inscrever(() => {});
    await esperar(); await esperar();
    quebrar = true;
    avisarSeGravou(host, ['receitas'], {});
    await esperar(); await esperar(); await esperar();
    quebrar = false;
    cancelar();
    chamadas.length = 0;
    ctx.inscrever(() => {});
    await esperar(); await esperar();
    assert.deepEqual([...chamadas].sort(), [...RECARGA].sort(), 'a falha deixou o estado vencido e a inscrição releu');
  } finally {
    console.error = erros;
  }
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

test('gravação ANTES da primeira inscrição: a primeira carga usa a linha do estudo do servidor, não a do hospedeiro', async () => {
  // Informações grava a área do terreno sem devolvê-la ao hospedeiro: o
  // objeto que ele passou ao contexto continua com a área antiga.
  const { host, ctx } = await montar({ estudo: () => ({ id: 1, terreno_manual_area: 200 }) });
  ctx.definirEstudo({ id: 1, tipo_empreendimento: 'incorporacao', terreno_manual_area: 100 });
  avisarSeGravou(host, ['estudo'], {});
  let ultimo = null as EstadoEstudoAvancado | null;
  ctx.inscrever((e) => { ultimo = e; });
  await esperar(); await esperar();
  assert.equal(ultimo!.dados.estudo.terreno_manual_area, 200);
});

test('primeira carga com a leitura do estudo falhando usa o objeto do hospedeiro', async () => {
  const { ctx } = await montar({ estudo: () => ({ erro: 'FALHA' }) });
  let ultimo = null as EstadoEstudoAvancado | null;
  ctx.inscrever((e) => { ultimo = e; });
  await esperar(); await esperar();
  assert.equal(ultimo!.dados.estudo.tipo_empreendimento, 'incorporacao');
});

test('gravação aceita e releitura do estudo falhando: o indicador sai null com o motivo, não o número anterior', async () => {
  let ilegivel = false;
  const { host, ctx } = await montar({ estudo: () => (ilegivel ? { erro: 'FALHA', mensagem: 'indisponível' } : { id: 1 }) });
  const estados: any[] = [];
  ctx.inscrever((e) => estados.push(e));
  await esperar();
  assert.deepEqual(estados.at(-1).indicadores.motivos, []);
  ilegivel = true;
  host.dispatchEvent(new CustomEvent('viab:estudo-alterado', { detail: { partes: ['estudo'] } }));
  await esperar();
  assert.equal(estados.at(-1).indicadores.resultado, null);
  assert.match(estados.at(-1).indicadores.motivos.join(' '), /os dados/);
  // A leitura voltou: o motivo some.
  ilegivel = false;
  host.dispatchEvent(new CustomEvent('viab:estudo-alterado', { detail: { partes: ['estudo'] } }));
  await esperar();
  assert.deepEqual(estados.at(-1).indicadores.motivos, []);
});

test('gravar custos com a releitura da linha do estudo falhando não apaga os indicadores: a linha não mudou', async () => {
  let ilegivel = false;
  const { host, ctx } = await montar({ estudo: () => (ilegivel ? { erro: 'FALHA' } : { id: 1 }) });
  const estados: any[] = [];
  ctx.inscrever((e) => estados.push(e));
  await esperar();
  ilegivel = true;
  avisarSeGravou(host, ['custos'], {});
  await esperar();
  assert.equal(estados.length, 2);
  assert.deepEqual(estados.at(-1).indicadores.motivos, []);
  assert.equal(estados.at(-1).indicadores.resultado, 0);
});

for (const [quando, antes] of [['antes', true], ['depois', false]] as const) {
  test(`linha gravada que o hospedeiro recebe ${quando} da releitura falhar é a usada pelos indicadores`, async () => {
    let ilegivel = false;
    const { host, ctx } = await montar({ estudo: () => (ilegivel ? { erro: 'FALHA' } : { id: 1, terreno_manual_area: 100 }) });
    const estados: any[] = [];
    ctx.inscrever((e) => estados.push(e));
    await esperar();
    ilegivel = true;
    const nova = { id: 1, terreno_manual_area: 200 };
    if (antes) ctx.definirEstudo(nova);
    avisarSeGravou(host, ['estudo'], {});
    await esperar();
    if (!antes) {
      assert.match(estados.at(-1).indicadores.motivos.join(' '), /os dados/);
      ctx.definirEstudo(nova);
      await esperar();
    }
    assert.equal(estados.at(-1).dados.estudo.terreno_manual_area, 200);
    assert.deepEqual(estados.at(-1).indicadores.motivos, []);
    // A linha seguinte foi gravada por quem não a devolve ao hospedeiro: a dele já é velha.
    avisarSeGravou(host, ['estudo'], {});
    await esperar();
    assert.match(estados.at(-1).indicadores.motivos.join(' '), /os dados/);
    // Gravar outra parte não resolve a dúvida sobre a linha.
    avisarSeGravou(host, ['custos'], {});
    await esperar();
    assert.match(estados.at(-1).indicadores.motivos.join(' '), /os dados/);
  });
}

test('gravação sem inscrito só marca o estado como vencido; a inscrição seguinte relê', async () => {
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
  assert.deepEqual([...chamadas].sort(), [...RECARGA].sort());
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

test('conta que quebra vira estado com motivo, e não "Calculando…" para sempre; a próxima inscrição relê', async () => {
  const erros = console.error;
  console.error = () => {};
  let quebra = true;
  try {
    // Uma linha nula na lista derruba o cálculo, e não a leitura.
    const { ctx, chamadas } = await montar({ receitas: () => ({ dados: quebra ? [null] : [] }) });
    const vistos: EstadoEstudoAvancado[] = [];
    const sair = ctx.inscrever((e) => vistos.push(e));
    await esperar(); await esperar();
    assert.equal(vistos.length, 1, 'quem espera o estado o recebe');
    assert.equal(vistos[0].indicadores.resultado, null);
    assert.equal(vistos[0].indicadores.motivos.join(), MOTIVO_SEM_CALCULO);
    sair();
    quebra = false;
    chamadas.length = 0;
    ctx.inscrever((e) => vistos.push(e));
    await esperar(); await esperar();
    assert.ok(chamadas.includes('receitas'), 'o estado quebrado ficou vencido');
    assert.ok(!vistos.at(-1)!.indicadores.motivos.includes(MOTIVO_SEM_CALCULO));
  } finally { console.error = erros; }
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

test('leitura que falhou é refeita na recarga, mesmo a que a recarga normalmente pula (curvas)', async () => {
  let falhar = true;
  const { host, ctx, chamadas } = await montar({
    curvas: () => (falhar ? { erro: 'FALHA' } : { dados: [] }),
  });
  let ultimo = null as EstadoEstudoAvancado | null;
  ctx.inscrever((e) => { ultimo = e; });
  await esperar(); await esperar();
  assert.equal(ultimo!.indicadores.resultado, null, 'curvas ilegíveis: sem indicador');
  falhar = false;
  chamadas.length = 0;
  avisarSeGravou(host, ['custos'], {});
  await esperar(); await esperar();
  assert.ok(chamadas.includes('curvas'), 'as curvas que falharam foram relidas');
  assert.equal(ultimo!.indicadores.resultado, 0);
  assert.deepEqual(ultimo!.indicadores.motivos, []);
  // E, de volta ao normal, a recarga seguinte pula as curvas de novo.
  chamadas.length = 0;
  avisarSeGravou(host, ['custos'], {});
  await esperar(); await esperar();
  assert.ok(!chamadas.includes('curvas'));
});

test('evento sem parte conhecida não recarrega nada', async () => {
  const { host, ctx, chamadas } = await montar();
  ctx.inscrever(() => {});
  await esperar(); await esperar();
  chamadas.length = 0;
  host.dispatchEvent(new CustomEvent('viab:estudo-alterado', { detail: { partes: ['qualquer'] } }));
  await esperar();
  assert.deepEqual(chamadas, []);
});

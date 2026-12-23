import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RascunhoEstudo, algumRascunhoPendente, avisarSaidaSeNaoSalvo, mesmoValor, rascunhoDoEstudo, type EventoRascunho,
} from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';

// O rascunho do estudo, sem DOM. A prova de que as telas o usam são os casos de
// render `salvar-alteracoes-*`; a da gravação, `rascunho-gravacao.test.ts`.

const ESTUDO = { tipo: 'estudo', id: 0, rotulo: 'Premissas' } as const;
const fase = (id: number, rotulo = `Fase ${id}`) => ({ tipo: 'fase', id, rotulo }) as const;

test('mesmoValor: vazio é um só, e zero e false não são vazio', () => {
  for (const [a, b] of [['', null], [undefined, null], ['', undefined]]) assert.equal(mesmoValor(a, b), true);
  for (const v of ['', null, undefined]) {
    assert.equal(mesmoValor(0, v), false, `0 contra ${String(v)}`);
    assert.equal(mesmoValor(false, v), false, `false contra ${String(v)}`);
  }
});

test('mesmoValor: campo numérico compara como número; texto, como texto', () => {
  assert.equal(mesmoValor(4, '4.00'), true);
  assert.equal(mesmoValor(4.5, '4.00'), false);
  assert.equal(mesmoValor('10.0', '10'), false, 'nome de texto com cara de número');
  assert.equal(mesmoValor('0123', '123'), false, 'matrícula com zero à esquerda');
  assert.equal(mesmoValor(true, false), false);
});

test('guarda só o campo mudado, e aplica por cima da linha salva', () => {
  const r = new RascunhoEstudo(7);
  const salvo = { id: 7, a: '10.00', b: 'x' };
  assert.equal(r.aplicar('estudo', salvo), salvo, 'sem mudança devolve a própria linha');
  r.mudar(ESTUDO, 'a', 12, salvo.a);
  assert.deepEqual(r.dados('estudo'), { a: 12 });
  assert.deepEqual(r.aplicar('estudo', salvo), { id: 7, a: 12, b: 'x' });
  assert.deepEqual(salvo, { id: 7, a: '10.00', b: 'x' }, 'a linha salva não é tocada');
});

test('voltar ao valor salvo apaga a mudança: nada pendente', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, '10.00');
  r.mudar(ESTUDO, 'b', '', 'texto');
  assert.equal(r.pendente, true);
  r.mudar(ESTUDO, 'a', 10, '10.00');
  assert.equal(r.pendente, true, 'o outro campo continua');
  r.mudar(ESTUDO, 'b', 'texto', 'texto');
  assert.equal(r.pendente, false);
  assert.deepEqual(r.pendentes(), []);
});

test('zero, vazio e nulo: apagar um número é mudança, e zerar também, com valores diferentes', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', null, '10.00');
  assert.deepEqual(r.dados('estudo'), { a: null });
  r.mudar(ESTUDO, 'a', 0, '10.00');
  assert.deepEqual(r.dados('estudo'), { a: 0 });
  r.mudar(ESTUDO, 'b', 0, null);
  assert.equal(r.dados('estudo').b, 0, 'zero num campo que nunca teve valor é mudança');
  r.mudar(ESTUDO, 'b', null, null);
  assert.equal('b' in r.dados('estudo'), false);
});

test('pendentes: sai na ordem de dependência, e é uma foto', () => {
  const r = new RascunhoEstudo(7);
  r.mudar({ tipo: 'custo', id: 3, rotulo: 'c' }, 'x', 1, 0);
  r.mudar({ tipo: 'receita', id: 2, rotulo: 'r' }, 'x', 1, 0);
  r.mudar({ tipo: 'tipologia', id: 1, rotulo: 't' }, 'x', 1, 0);
  r.mudar(fase(9), 'x', 1, 0);
  r.mudar(fase(4), 'x', 1, 0);
  r.mudar({ tipo: 'cronograma', id: 0, rotulo: 'k' }, 'x', 1, 0);
  r.mudar(ESTUDO, 'x', 1, 0);
  const foto = r.pendentes();
  assert.deepEqual(foto.map((p) => `${p.tipo}:${p.id}`),
    ['estudo:0', 'cronograma:0', 'fase:4', 'fase:9', 'tipologia:1', 'receita:2', 'custo:3']);
  r.mudar(ESTUDO, 'x', 2, 0);
  assert.equal(foto[0].dados.x, 1);
});

test('editar durante a gravação: o digitado depois do clique fica pendente', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, 10);
  r.mudar(ESTUDO, 'b', 5, 1);
  r.marcarEnvio('estudo', 0, { a: 12, b: 5 });
  r.mudar(ESTUDO, 'a', 13, 10);
  r.mudar(ESTUDO, 'c', 9, null);
  r.confirmar('estudo', 0, { a: 12, b: 5 });
  assert.deepEqual(r.dados('estudo'), { a: 13, c: 9 });
  r.mudar(ESTUDO, 'a', 12, 12);
  assert.deepEqual(r.dados('estudo'), { c: 9 }, 'agora o salvo é 12');
});

test('voltar ao valor antigo DURANTE a gravação é uma edição, porque o salvo está mudando', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, 10);
  r.marcarEnvio('estudo', 0, { a: 12 });
  r.mudar(ESTUDO, 'a', 10, 10);
  assert.equal(r.pendente, true);
  r.confirmar('estudo', 0, { a: 12 });
  assert.deepEqual(r.dados('estudo'), { a: 10 }, 'o servidor ficou com 12 e a pessoa quer 10');
});

test('voltar ao valor antigo durante uma gravação que FALHOU não deixa mudança', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, 10);
  r.marcarEnvio('estudo', 0, { a: 12 });
  r.mudar(ESTUDO, 'a', 10, 10);
  r.falhar('estudo', 0, 'erro');
  assert.equal(r.pendente, false);
});

test('falhar mantém o digitado e diz o motivo a quem assina', () => {
  const r = new RascunhoEstudo(7);
  const eventos: EventoRascunho[] = [];
  r.mudar(ESTUDO, 'a', 12, 10);
  const cancelar = r.assinar((e) => eventos.push(e));
  r.marcarEnvio('estudo', 0, { a: 12 });
  r.falhar('estudo', 0, 'erro 500', { a: 'x' });
  assert.deepEqual(r.dados('estudo'), { a: 12 });
  assert.deepEqual(eventos, [{ tipo: 'falhou', registro: { tipo: 'estudo', id: 0 }, motivo: 'erro 500', campos: { a: 'x' } }]);
  cancelar();
  r.mudar(ESTUDO, 'a', 13, 10);
  assert.equal(eventos.length, 1, 'cancelada a assinatura, não chega mais nada');
});

test('conciliar: a leitura nova não apaga o digitado, e tira o que já está gravado', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, 10);
  r.mudar(ESTUDO, 'b', 5, 1);
  r.conciliar('estudo', { a: '12.00', b: 3 });
  assert.deepEqual(r.dados('estudo'), { b: 5 });
  r.conciliar('estudo', {});
  assert.deepEqual(r.dados('estudo'), { b: 5 }, 'coluna que não veio na leitura não decide nada');
});

test('conciliar: o campo que está viajando num pedido não é decidido por uma leitura', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, 10);
  r.marcarEnvio('estudo', 0, { a: 12 });
  r.conciliar('estudo', { a: 12 });
  assert.equal(r.tem('estudo', 0), true);
});

test('conciliarLista: linha removida por outra pessoa leva a mudança junto e devolve o nome dela', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(fase(1, 'Fase Obra 2'), 'inicio_mes', 3, 0);
  r.mudar(fase(2), 'inicio_mes', 3, 0);
  assert.deepEqual(r.conciliarLista('fase', [{ id: 2, inicio_mes: 0 }]), ['Fase Obra 2']);
  assert.equal(r.tem('fase', 1), false);
  assert.equal(r.tem('fase', 2), true);
});

test('esquecer: removida a linha durante o próprio pedido, nada dela sobra', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(fase(1), 'inicio_mes', 3, 0);
  r.marcarEnvio('fase', 1, { inicio_mes: 3 });
  r.esquecer('fase', 1);
  assert.equal(r.pendente, false);
  r.confirmar('fase', 1, { inicio_mes: 3 });
  assert.equal(r.pendente, false);
});

test('gravadosDesde: a leitura que começou antes da gravação recupera o que foi gravado', () => {
  const r = new RascunhoEstudo(7);
  r.mudar(ESTUDO, 'a', 12, 10);
  const desde = r.versao;
  r.confirmar('estudo', 0, { a: 12 }, { id: 7 });
  assert.equal(r.gravadosDesde(desde).length, 1);
  assert.deepEqual(r.gravadosDesde(r.versao), []);
});

test('rascunhoDoEstudo: um por estudo e por pessoa; o de um nunca aparece no outro', () => {
  const a = rascunhoDoEstudo(101, 1);
  a.mudar(ESTUDO, 'a', 12, 10);
  const b = rascunhoDoEstudo(102, 1);
  assert.notEqual(a, b);
  assert.equal(b.pendente, false);
  assert.equal(rascunhoDoEstudo(101, 1), a, 'voltar ao estudo reencontra o rascunho');
  assert.equal(rascunhoDoEstudo(101, 2).pendente, false, 'outra pessoa na mesma página não o herda');
  assert.equal(algumRascunhoPendente(), true);
  a.descartarTudo();
  assert.equal(algumRascunhoPendente(), false);
});

test('avisarSaidaSeNaoSalvo: cancela a saída só com rascunho', () => {
  const evento = () => ({ prevenido: false, returnValue: undefined as any, preventDefault() { this.prevenido = true; } });
  const com = evento();
  assert.equal(avisarSaidaSeNaoSalvo(com, true), true);
  assert.equal(com.prevenido, true);
  assert.equal(com.returnValue, '');
  const sem = evento();
  assert.equal(avisarSaidaSeNaoSalvo(sem, false), false);
  assert.equal(sem.prevenido, false);
  assert.equal(sem.returnValue, undefined);
});

test('aplicarLista: cada linha recebe o digitado dela, e a lista sem mudança volta como veio', () => {
  const r = new RascunhoEstudo(7);
  const salvas = [{ id: 1, nome: 'A', meses: 3 }, { id: 2, nome: 'B', meses: 4 }];
  assert.equal(r.aplicarLista('fase', salvas), salvas);
  r.mudar(fase(2), 'meses', 9, 4);
  assert.deepEqual(r.aplicarLista('fase', salvas), [{ id: 1, nome: 'A', meses: 3 }, { id: 2, nome: 'B', meses: 9 }]);
  assert.equal(salvas[1].meses, 4, 'a linha salva não é tocada');
});

test('LigacaoRascunho: trocado o estudo, o evento do anterior não chega à tela nem antes de ela redesenhar', () => {
  const a = new RascunhoEstudo(1);
  const b = new RascunhoEstudo(2);
  let atual = a;
  const vistos: string[] = [];
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const l = new LigacaoRascunho(host, () => atual, (e) => vistos.push(e.tipo));
  l.hostConnected();
  a.mudar(ESTUDO, 'x', 1, 0);
  atual = b;
  a.confirmar('estudo', 0, { x: 1 });
  assert.deepEqual(vistos, ['mudou']);
  l.hostUpdate();
  b.mudar(ESTUDO, 'x', 1, 0);
  assert.deepEqual(vistos, ['mudou', 'mudou']);
});

test('campo preso a outro vai junto enquanto o outro for mudança, e sai com ele', () => {
  const aloc = { tipo: 'alocacao', id: 1, pai: 9, rotulo: 'Alocação' } as const;
  const preco = (r: RascunhoEstudo, v: any, salvo: any) => r.mudar(aloc, 'preco_m2', v, salvo, 'tipologia_id');
  // A troca 1 → 2 viaja, a pessoa volta para a 1, e o preço da 1 é igual ao que foi mandado com a 2.
  const voando = (precoAntes = false) => {
    const r = new RascunhoEstudo(7);
    if (precoAntes) preco(r, 12, '10.00');
    r.mudar(aloc, 'tipologia_id', 2, 1);
    preco(r, 10, '10.00');
    assert.deepEqual(r.dados('alocacao', 1), { tipologia_id: 2, preco_m2: 10 }, 'igual ao salvo, mas preso à troca');
    r.marcarEnvio('alocacao', 1, r.dados('alocacao', 1));
    r.mudar(aloc, 'tipologia_id', 1, 1);
    preco(r, 10, '10.00');
    return r;
  };
  const desfez = new RascunhoEstudo(7);
  desfez.mudar(aloc, 'tipologia_id', 2, 1);
  preco(desfez, 10, '10.00');
  desfez.mudar(aloc, 'tipologia_id', 1, 1);
  assert.equal(desfez.pendente, false, 'desfeita a troca, o preço igual ao salvo sai com ela');
  for (const precoAntes of [false, true]) {
    const gravou = voando(precoAntes);
    gravou.confirmar('alocacao', 1, { tipologia_id: 2, preco_m2: 10 });
    assert.deepEqual(gravou.dados('alocacao', 1), { tipologia_id: 1, preco_m2: 10 }, 'a volta leva o preço');
    gravou.confirmar('alocacao', 1, { tipologia_id: 1, preco_m2: 10 });
    assert.equal(gravou.pendente, false);

    const falhou = voando(precoAntes);
    falhou.falhar('alocacao', 1, 'recusado');
    assert.equal(falhou.pendente, false, 'a troca não foi gravada e a pessoa já tinha voltado');

    const lido = voando(precoAntes);
    lido.confirmar('alocacao', 1, { tipologia_id: 2, preco_m2: 10 });
    lido.conciliar('alocacao', { tipologia_id: 2, preco_m2: '10.00' }, 1);
    assert.deepEqual(lido.dados('alocacao', 1), { tipologia_id: 1, preco_m2: 10 });
    lido.conciliar('alocacao', { tipologia_id: 1, preco_m2: '10.00' }, 1);
    assert.equal(lido.pendente, false);
  }
});

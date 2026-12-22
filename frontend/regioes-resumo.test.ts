import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataColeta, resumoRegioes, situacaoColeta, coletasRecentes, curvaColetas } from './regioes-resumo.js';

test('resumo das regiões: conta, soma e escolhe a coleta mais recente', () => {
  const r = resumoRegioes([
    { ativa: true, ultima_coleta_em: '2026-12-20T09:10:00.000Z', ultima_coleta_itens: 7 },
    { ativa: false, ultima_coleta_em: '2026-12-21T09:10:00.000Z', ultima_coleta_itens: 5 },
    { ativa: null, ultima_coleta_em: null, ultima_coleta_itens: null },
  ]);
  assert.deepEqual(r, {
    total: 3, naColetaDiaria: 1, ultimaColeta: '2026-12-21T09:10:00.000Z', itensUltimasColetas: 12,
  });
});

test('resumo das regiões: sem nenhuma coleta não há data', () => {
  assert.equal(resumoRegioes([{ ativa: true }]).ultimaColeta, null);
  assert.equal(dataColeta(null), '—');
  assert.equal(dataColeta('lixo'), '—');
  assert.match(dataColeta('2026-12-21T12:00:00.000Z'), /^21\/12\/2026/);
  assert.match(dataColeta('2026-12-21T12:00:00.000Z', true), /^21\/12, \d\d:\d\d$/);
});

test('situação da coleta: rótulo e cor por status', () => {
  assert.deepEqual(situacaoColeta('ok'), { rotulo: 'ok', cor: 'sucesso' });
  assert.deepEqual(situacaoColeta('sem_fonte_externa'), { rotulo: 'sem fonte externa', cor: 'alerta' });
  assert.deepEqual(situacaoColeta('sem_ia'), { rotulo: 'IA indisponível', cor: 'alerta' });
  assert.deepEqual(situacaoColeta('erro'), { rotulo: 'erro', cor: 'erro' });
  assert.deepEqual(situacaoColeta(null), { rotulo: 'ainda não coletada', cor: 'padrao' });
});

test('coletasRecentes: soma só as regiões listadas; sem leitura é null, não zero', () => {
  const series = [{ regiao_id: 1, coletas: 3, serie: [] }, { regiao_id: 9, coletas: 5, serie: [] }];
  assert.equal(coletasRecentes([{ id: 1 }, { id: 2 }], series), 3);
  assert.equal(coletasRecentes([{ id: 1 }], []), 0);
  assert.equal(coletasRecentes([{ id: 1 }], null), null);
});

test('curvaColetas: eixo de um dia por posição, lacuna (null) no dia sem registro', () => {
  const janela = { desde: '2026-12-08', ate: '2026-12-13' };
  const series = [
    { regiao_id: 1, coletas: 7, serie: [{ data: '2026-12-08', itens: 3 }, { data: '2026-12-12', itens: 4 }] },
    { regiao_id: 2, coletas: 1, serie: [{ data: '2026-12-09', itens: 1 }] },
  ];
  assert.deepEqual(curvaColetas(1, series, janela), {
    categorias: ['08/12', '09/12', '10/12', '11/12', '12/12', '13/12'],
    series: [{ rotulo: 'Itens', valores: [3, null, null, null, 4, null] }],
  });
  assert.equal(curvaColetas(2, series, janela), null, 'um dia só não é evolução');
  assert.equal(curvaColetas(3, series, janela), null);
  assert.equal(curvaColetas(1, null, janela), null);
  assert.equal(curvaColetas(1, series, null), null);
  assert.equal(curvaColetas(1, series, { desde: '2026-12-13', ate: '2026-12-08' }), null, 'pontas invertidas');
  assert.equal(curvaColetas(1, series, { desde: 'x', ate: '2026-12-13' }), null, 'ponta ilegível');
});

test('curvaColetas: a janela de 30 dias atravessa a virada do ano', () => {
  const series = [{ regiao_id: 1, coletas: 2, serie: [{ data: '2026-12-31', itens: 1 }, { data: '2027-01-02', itens: 1 }] }];
  const c = curvaColetas(1, series, { desde: '2026-12-10', ate: '2027-01-08' })!;
  assert.equal(c.categorias.length, 30);
  assert.deepEqual(c.series[0].valores.flatMap((v, i) => (v === null ? [] : [c.categorias[i]])), ['31/12', '02/01']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { payloadApeloConcluido, payloadEstudoCriado, payloadStatusAlterado } from './eventos-viabilidade.js';

const evento = JSON.parse(readFileSync(new URL('../manifesto.json', import.meta.url), 'utf8'))
  .eventos.apelo_comercial_concluido;
const estudo = { id: 7, nome: 'Estudo A' };

test('evento do Apelo: nota válida vai convertida para 0 a 100, e a gravada continua', () => {
  for (const [gravada, exibida] of [[1, 0], [4.2, 80], [5, 100]]) {
    const p = payloadApeloConcluido(estudo, gravada);
    assert.equal(p.nota_geral, exibida);
    assert.equal(p.score_geral, gravada);
  }
});

test('evento do Apelo: nota fora de 1 a 5 não vira número', () => {
  for (const gravada of [0, 0.9, 5.1, NaN]) {
    assert.equal(payloadApeloConcluido(estudo, gravada).nota_geral, '—', String(gravada));
  }
});

// O shell recusa a publicação quando o payload e os `campos` não batem (e a rota só loga).
test('evento do Apelo: payload e manifesto declaram os mesmos campos, e o texto usa a nota nova', () => {
  assert.deepEqual(Object.keys(payloadApeloConcluido(estudo, 4.2)).sort(), [...evento.campos].sort());
  const usados = [...evento.conteudo.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  assert.deepEqual(usados, ['nome_estudo', 'nota_geral']);
});

test('#1160: os três eventos levam só o nome do estudo, nunca o rótulo montado', () => {
  const antigo = { id: 7, nome: 'Residencial X', nome_exibicao: 'INC - Residencial X - DF - 002', tipo_empreendimento: 'incorporacao' };
  for (const p of [
    payloadEstudoCriado(antigo, 'Ana'),
    payloadStatusAlterado(antigo, 'rascunho', 'em_analise', 'Ana'),
    payloadApeloConcluido(antigo, 4),
  ]) {
    assert.equal(p.nome_estudo, 'Residencial X');
  }
});

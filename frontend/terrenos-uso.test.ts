import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  indexarUso, chaveUso, situacaoUso, resumoUso, estudosDoUso, estudosSemAcesso, usoPorOutrosEstudos,
} from './terrenos-uso.js';

const DADOS = [
  { tipo_imovel: 'gleba', imovel_nucleo_id: 7, em_estudo: 1, aprovados: 1, estudos: [
    { id: 2, nome: 'B', status: 'rascunho' }, { id: 1, nome: 'A', status: 'aprovado' },
  ] },
  { tipo_imovel: 'lote', imovel_nucleo_id: 7, em_estudo: 2, aprovados: 0, estudos: [] },
  { tipo_imovel: 'casa', imovel_nucleo_id: 9, em_estudo: 1, aprovados: 0, estudos: [] },
];

test('indexarUso: chave é tipo + id; tipo desconhecido e resposta que não é lista ficam de fora', () => {
  const m = indexarUso(DADOS);
  assert.deepEqual([...m.keys()].sort(), ['gleba:7', 'lote:7']);
  assert.equal(indexarUso({ erro: true }).size, 0);
});

test('situacaoUso e resumoUso: aprovado prevalece; sem registro é livre', () => {
  const m = indexarUso(DADOS);
  assert.equal(situacaoUso(m.get(chaveUso('gleba', 7))), 'aprovado');
  assert.equal(situacaoUso(m.get(chaveUso('lote', '7'))), 'em_estudo');
  assert.equal(situacaoUso(m.get(chaveUso('lote', 8))), 'livre');
  assert.equal(resumoUso(m.get('gleba:7')), 'Aprovado (1) · Em estudo (1)');
  assert.equal(resumoUso(m.get('lote:7')), 'Em estudo (2)');
  assert.equal(resumoUso(undefined), 'Livre');
});

test('estudosDoUso lista aprovados primeiro; estudosSemAcesso conta os que não vieram', () => {
  const m = indexarUso(DADOS);
  assert.deepEqual(estudosDoUso(m.get('gleba:7')).map((e) => `${e.nome}:${e.rotuloStatus}`), ['A:Aprovado', 'B:Rascunho']);
  assert.equal(estudosSemAcesso(m.get('gleba:7')), 0);
  assert.equal(estudosSemAcesso(m.get('lote:7')), 2);
});

test('usoPorOutrosEstudos desconta o estudo aberto e devolve null quando só ele usa o imóvel', () => {
  const m = indexarUso(DADOS);
  const outros = usoPorOutrosEstudos(m.get('gleba:7'), { id: 2, status: 'rascunho' });
  assert.deepEqual([outros?.aprovados, outros?.em_estudo, outros?.estudos.map((e) => e.id)], [1, 0, [1]]);
  const so = indexarUso([{ tipo_imovel: 'lote', imovel_nucleo_id: 3, em_estudo: 1, aprovados: 0, estudos: [{ id: 5, nome: 'X', status: 'rascunho' }] }]);
  assert.equal(usoPorOutrosEstudos(so.get('lote:3'), { id: 5, status: 'rascunho' }), null);
  assert.equal(usoPorOutrosEstudos(undefined, { id: 5, status: 'rascunho' }), null);
});

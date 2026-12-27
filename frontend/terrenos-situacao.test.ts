import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoDoAutor, indexarSituacoes, situacaoDe, textoDosOutros } from './terrenos-situacao.js';

const t = (tipo_imovel: string, imovel_nucleo_id: unknown, situacao: unknown, extra = {}) => ({ tipo_imovel, imovel_nucleo_id, situacao, ...extra });

test('gleba e lote de mesmo id não se confundem, e o id vale como número ou texto', () => {
  const s = indexarSituacoes({ dados: [t('gleba', '7', 'usado'), t('lote', 7, 'em_estudo')] });
  assert.equal(situacaoDe(s, 'gleba', 7)?.situacao, 'usado');
  assert.equal(situacaoDe(s, 'lote', '7')?.situacao, 'em_estudo');
});

test('ausente da lista lida é livre; não lida é null', () => {
  assert.equal(situacaoDe(indexarSituacoes({ dados: [] }), 'lote', 1)?.situacao, 'livre');
  assert.equal(situacaoDe(null, 'lote', 1), null);
});

test('resposta que não é a lista, ou situação desconhecida, é falha de leitura', () => {
  for (const r of [undefined, null, {}, { ok: true }, { erro: true, mensagem: 'sem acesso', dados: [] }, { dados: {} }, { dados: [t('lote', 1, 'vendido')] }]) {
    assert.throws(() => indexarSituacoes(r), JSON.stringify(r));
  }
});

test('os outros estudos: aprovados primeiro, sem o estudo aberto, e os que a pessoa não pode abrir', () => {
  const s = situacaoDe(indexarSituacoes({ dados: [t('lote', 1, 'em_estudo', {
    estudos: [{ id: 1, nome: 'Aberto', status: 'rascunho' }, { id: 2, nome: 'Beta', status: 'rascunho' }, { id: 3, nome: 'Zeta', status: 'aprovado' }],
    estudos_sem_acesso: 2,
  })] }), 'lote', 1);
  assert.equal(textoDosOutros(s, '1'), 'Zeta (Aprovado), Beta (Rascunho), 2 estudos sem acesso para você');
  assert.equal(textoDosOutros(null, 1), '');
});

test('de quem é a marcação: cala só quando é da própria pessoa', () => {
  const de = (extra: any) => situacaoDe(indexarSituacoes({ dados: [t('lote', 1, 'usado', extra)] }), 'lote', 1);
  const marca = { origem: 'manual', autor_id: '9', autor_nome: 'Marina' };
  assert.equal(avisoDoAutor(de(marca), 9), '');
  assert.equal(avisoDoAutor(de(marca), 1), 'Quem marcou foi Marina.');
  assert.equal(avisoDoAutor(de(marca), undefined), 'Quem marcou foi Marina.');
  assert.equal(avisoDoAutor(de({ origem: 'manual', autor_id: null, autor_nome: null }), 0), 'A marcação pode ser de outra pessoa.');
  assert.equal(avisoDoAutor(de({ origem: 'automatica' }), 1), '');
  assert.equal(avisoDoAutor(null, 1), '');
});

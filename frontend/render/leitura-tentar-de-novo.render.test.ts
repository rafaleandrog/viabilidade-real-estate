import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motivoParaPular, naoDeclaradas, declaracoesOciosas, relato } from './apoio.js';
import { verificarRender } from '../../scripts/render-check.mjs';

const pular = await motivoParaPular();

test('"Tentar de novo" no meio do trabalho: rascunho, membros, cenários e coletas', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'leitura-tentar-de-novo', larguras: [1280] });
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  const m = a.extra?.['1280'] as any;
  assert.ok(m, 'o caso não devolveu a medida' + relato(a));

  for (const [tela, valor] of [['custos', 6], ['cronograma', 30]] as const) {
    const { falhou, depois } = m.rascunho[tela];
    assert.match(falhou.avisos.at(-1), /^Não foi possível ler .*Servidor fora do ar\..*Tentar de novo$/, tela);
    assert.deepEqual([falhou.valor, falhou.botao], [valor, 'ligado'], `${tela}: a falha não leva o digitado`);
    assert.deepEqual(depois, { avisos: [], valor, botao: 'ligado' }, `${tela}: reler não leva o digitado`);
  }
  assert.equal(m.gravou, 0, 'reler não grava');

  const { semUsuarios, comUsuarios, semMembros, depois } = m.membros;
  assert.match(semUsuarios.avisos[0], /^Não foi possível ler a lista de usuários do app\. Servidor fora do ar\. Sem ela não dá para adicionar membros\./);
  assert.equal(semUsuarios.adicionar, false, 'sem a lista não há formulário vazio');
  assert.deepEqual(comUsuarios, { avisos: [], adicionar: true });
  assert.match(semMembros.avisos[0], /^Não foi possível ler os membros do estudo\./);
  assert.deepEqual(semMembros.nomes, ['Pessoa Um'], 'a lista de antes fica');
  assert.deepEqual(depois, { avisos: [], nomes: ['Pessoa Sete'] });

  const c = m.cenarios;
  assert.match(c.semLista.avisos.at(-1), /^Não foi possível ler os cenários salvos\. Servidor fora do ar\. Salvar um cenário fica disponível depois da leitura\./);
  assert.equal(c.semLista.desligado, true);
  assert.equal(c.gravouSemLista, 0, 'nada é gravado sobre uma lista que não foi lida');
  assert.deepEqual(c.comLista, { avisos: [], desligado: false });
  assert.match(c.depoisDeGravar.avisos[0], /pode estar desatualizada/);
  assert.deepEqual(c.depoisDeGravar.nomes, ['Otimista']);
  assert.deepEqual(c.depoisDeGravar.aviso, { mensagem: 'Cenário salvo.', tipo: 'sucesso' }, 'a gravação deu certo: a falha é só da releitura');

  assert.match(m.mercado.primeira[0], /^Não foi possível ler as regiões monitoradas\..*Escolher a região fica disponível depois da leitura\./);
  assert.match(m.mercado.depois[0], /^Não foi possível ler as regiões monitoradas\..*da última leitura\./);

  assert.match(m.recentes.falhou[0], /^Não foi possível ler as coletas dos últimos 30 dias\./);
  assert.deepEqual(m.recentes.depois, []);
  assert.deepEqual(m.atrasada, ['Coleta da região 2'], 'a resposta atrasada da outra região não entra');
});

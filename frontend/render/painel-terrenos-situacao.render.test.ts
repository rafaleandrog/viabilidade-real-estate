// Situação do terreno na aba Terrenos do Painel. Ver `casos/painel-terrenos-situacao.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();
const TAGS_FIEIS = ['urbi-tabela', 'urbi-input', 'urbi-select', 'urbi-botao', 'urbi-badge', 'urbi-icone'];

async function medida(caso: string, larguras = [1360]) {
  const a = await verificarRender({ caso, larguras, semStubDe: TAGS_FIEIS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  return larguras.map((l) => (a.extra as any)[String(l)]);
}

test('Terrenos: as quatro situações, os estudos com link, o filtro e a falha que não vira "Livre"', { skip: pular ?? false }, async () => {
  const [m] = await medida('painel-terrenos-situacao');
  assert.deepEqual(m.lida, {
    'GLEBA-A': 'Usado Manual', 'GLEBA-B': 'Livre',
    'LOTE-COM-SETOR': 'Livre Reprovado',
    'LOTE-NORMAL': 'Em estudo Residencial Jardim das Acácias 2 estudos sem acesso para você',
    'LOTE-SEM-PARCELAMENTO': 'Comprometido Zênite Alameda',
  }, 'gleba 7 e lote 7, lote 3 e gleba 3: cada um com a sua');
  assert.deepEqual(m.links, [['Reprovado', '#/detalhe/16'], ['Residencial Jardim das Acácias', '#/detalhe/12'], ['Zênite', '#/detalhe/15'], ['Alameda', '#/detalhe/14']]);
  assert.equal(m.subiu, 0, 'o clique no link não seleciona a linha');
  assert.deepEqual(m.opcoes, ['Todas as situações', 'Livre', 'Em estudo', 'Comprometido', 'Usado']);
  assert.deepEqual(m.filtro, {
    livre: ['GLEBA-B', 'LOTE-COM-SETOR'], em_estudo: ['LOTE-NORMAL'], comprometido: ['LOTE-SEM-PARCELAMENTO'], usado: ['GLEBA-A'],
    '': ['GLEBA-A', 'GLEBA-B', 'LOTE-COM-SETOR', 'LOTE-NORMAL', 'LOTE-SEM-PARCELAMENTO'],
  });
  assert.deepEqual([...new Set(Object.values(m.falha.coluna))], ['—'], 'sem leitura, nenhum terreno tem situação');
  assert.equal(Object.keys(m.falha.coluna).length, 5, 'o filtro que estava ligado não esconde terreno sem situação lida');
  assert.match(m.falha.aviso, /Não foi possível ler a situação dos terrenos\. Sem acesso\. .*Tentar de novo/);
  assert.deepEqual([m.falha.temFiltro, m.falha.botao], [false, false]);
  assert.match(m.falha.detalhe, /Situação —/);
  assert.deepEqual(m.depois, { aviso: '', linhas: ['GLEBA-B', 'LOTE-COM-SETOR'] }, '"Tentar de novo" relê e o filtro volta');
  assert.equal(m.relidaNaVolta, 1, 'a situação é relida a cada entrada na aba');
  assert.match(m.depoisDaCorrida, /^Comprometido/, 'a leitura atrasada não sobrescreve a mais nova');
  assert.equal(m.semLista.livres, 0, 'resposta sem a lista não é "tudo livre"');
  assert.match(m.semLista.aviso, /Não foi possível ler a situação/);
});

test('Terrenos: marcar à mão, voltar ao automático, e o leitor sem os controles', { skip: pular ?? false }, async () => {
  const [m] = await medida('painel-terrenos-situacao-marcar');
  const observacao = 'Vendido em 2025 para a incorporadora vizinha, com escritura já registrada no cartório.';
  assert.deepEqual(m.manual, { observacao, botoes: ['Editar marcação', 'Voltar ao automático'], selo: 'Usado Manual' });
  assert.deepEqual(m.abreCom, ['Situação de GLEBA-A', 'usado', observacao, ['Comprometido', 'Usado']]);
  assert.equal(m.cancelou, true);
  assert.deepEqual(m.automatico, ['Marcar situação'], 'sem marca não há o que desfazer');
  assert.deepEqual(m.falhou, { erro: 'O módulo imobiliário não respondeu; nada foi gravado', digitado: ['usado', 'Reservado'], avisos: [], releu: 1 },
    'a gravação que falhou relê: a resposta pode ter se perdido depois de gravar');
  assert.deepEqual(m.marcou, {
    fechou: true,
    chamadas: [['PUT', '/imoveis/situacao/lote/3', { situacao: 'usado', observacao: 'Reservado' }], ['GET', '/imoveis/situacao', null]],
    selo: 'Usado Manual', gleba: 'Usado Manual', avisos: [['Situação marcada.', 'sucesso']],
  });
  assert.deepEqual(m.naoVoltou, { selo: 'Usado Manual', avisos: [['Outra gravação aconteceu ao mesmo tempo. Tente de novo.', 'erro']] });
  assert.deepEqual(m.voltou, {
    chamadas: [['PATCH', '/imoveis/situacao/lote/3/remover', null], ['GET', '/imoveis/situacao', null]],
    selo: 'Livre', botoes: ['Marcar situação'], avisos: [['A situação voltou a seguir os estudos.', 'sucesso']],
  });
  assert.deepEqual(m.leitor, { observacao, botoes: [] }, 'o leitor vê a marca, e não os botões');
});

test('Terrenos: com a coluna Situação a tabela cabe em meia tela, e no celular a célula cabe no bloco', { skip: pular ?? false }, async () => {
  const larguras = [1360, 1440, 1920, 390, 360];
  const medidas = await medida('painel-terrenos-situacao-geometria', larguras);
  medidas.forEach((m, i) => {
    if (larguras[i] > 600) assert.ok(m.tabela <= m.caixa, `${larguras[i]}px: a tabela rola de lado (${m.tabela} em ${m.caixa})`);
    else {
      assert.deepEqual([m.responsivo, m.ladoALado], ['multiline', []], `${larguras[i]}px: toda coluna empilha, senão o nome do imóvel sai cortado`);
      assert.ok(m.maiorConteudo <= m.larguraCelular, `${larguras[i]}px: a célula passa da borda (${m.maiorConteudo})`);
    }
  });
});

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
  assert.deepEqual(m.semConfirmar, {
    deOutro: {
      aviso: 'A marcação de GLEBA-A e a observação serão apagadas, e a situação volta a seguir os estudos.',
      autor: 'Quem marcou foi Marina Duarte de Albuquerque.',
    },
    cancelada: true, fechada: true, chamadas: [], selo: 'Usado Manual', avisos: [],
  }, 'sem a confirmação, nada chega ao servidor');
  assert.deepEqual(m.minha, { aviso: 'A marcação de LOTE-NORMAL e a observação serão apagadas, e a situação volta a seguir os estudos.', autor: '' },
    'a marca é de quem clica: não há autor a citar');
  assert.deepEqual(m.naoVoltou, { erro: 'Outra gravação aconteceu ao mesmo tempo. Tente de novo.', selo: 'Usado Manual', avisos: [] });
  assert.deepEqual(m.respostaPerdida, { fechou: true, selo: 'Livre', avisos: [['A situação voltou a seguir os estudos.', 'sucesso']] });
  assert.deepEqual(m.voltou, {
    fechou: true,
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

test('Terrenos: botões do detalhe na largura toda, links no selo, células na mesma borda e "Importar" na linha dos campos', { skip: pular ?? false }, async () => {
  const larguras = [1360, 390, 360];
  const medidas = await medida('painel-terrenos-alinhamento', larguras);
  medidas.forEach((m, i) => {
    const l = larguras[i];
    assert.deepEqual([m.larguras['GLEBA-A'].length, m.larguras['LOTE-NORMAL'].length], [4, 3], `${l}px: com marca, dois botões de situação; sem marca, um`);
    for (const [nome, ls] of Object.entries(m.larguras) as [string, number[]][]) {
      assert.equal(new Set(ls).size, 1, `${l}px, ${nome}: todos os botões do detalhe têm a mesma largura (${ls})`);
    }
    assert.equal(m.links.length, 4);
    for (const d of m.links) assert.ok(Math.abs(d) <= 1, `${l}px: o nome do estudo começa no selo (${d}px)`);
    const estreita = l <= 600;
    for (const c of m.celulas) {
      for (const id of ['nome', 'situacao', ...(estreita ? ['area', 'coef_maximo', 'vinculo'] : [])]) {
        assert.ok(Math.abs(c[id][0]) <= 4, `${l}px: ${id} encosta na borda esquerda (${c[id]})`);
      }
      if (!estreita) for (const id of ['area', 'coef_maximo']) assert.ok(Math.abs(c[id][1]) <= 1, `${l}px: ${id} segue à direita (${c[id]})`);
    }
    const [computador, celular] = [[null, 'direita', 'direita', null, 'centro'], [null, null, null, null, null]];
    assert.deepEqual([m.antes, m.depois], estreita ? [celular, computador] : [computador, celular], `${l}px: o alinhamento acompanha a largura`);
    assert.equal(m.fundos.length, 4);
    if (!estreita) assert.ok(Math.max(...m.fundos) - Math.min(...m.fundos) <= 1, `${l}px: campos e botão terminam na mesma linha (${m.fundos})`);
  });
});

test('Terrenos: o aviso de visibilidade e a confirmação cabem na tela, no computador e no celular', { skip: pular ?? false }, async () => {
  const larguras = [1360, 390, 360];
  const medidas = await medida('painel-terrenos-situacao-janelas', larguras);
  medidas.forEach((m, i) => {
    const l = larguras[i];
    assert.equal(m.marcar.texto, 'A observação é visível a todos que usam o app, inclusive quem não tem acesso aos estudos deste terreno.');
    assert.equal(m.marcar.distancia, 4, `${l}px: o aviso fica logo embaixo do campo de observação`);
    assert.equal(m.volta.texto, 'Quem marcou foi Marina Duarte de Albuquerque.');
    for (const [nome, j] of Object.entries({ marcar: m.marcar, volta: m.volta }) as [string, any][]) {
      assert.ok(j.altura > 0 && j.esquerda >= 0 && j.direita <= l, `${l}px, ${nome}: passa da borda (${j.esquerda} a ${j.direita})`);
      assert.deepEqual(j.cortados, [], `${l}px, ${nome}: conteúdo cortado`);
    }
  });
});

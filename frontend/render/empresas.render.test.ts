// Render da aba Empresas e do campo Empresa do estudo. Ver `casos/empresas-lista.ts`,
// `casos/empresas-vazio.ts` e `casos/estudo-empresa.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [1360, 390, 360];

async function medir(caso: string, larguras = LARGURAS) {
  const a = await verificarRender({ caso, larguras });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop não reproduzida e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  return a;
}

test('aba Empresas: cartões, criar, editar e excluir', { skip: pular ?? false }, async () => {
  // 880px: a lista mais estreita ainda lado a lado, onde os números quase não cabem junto dos botões.
  const larguras = [...LARGURAS, 880];
  const a = await medir('empresas-lista', larguras);
  for (const l of larguras) {
    const m = a.extra?.[String(l)] as any;
    const [g0] = m.geometria;
    for (const g of m.geometria) {
      assert.deepEqual([g.foto, g.estudos, g.aprovados], [g0.foto, g0.estudos, g0.aprovados], `${l}px: números na mesma coluna`);
      assert.equal(g.menuDentro, true, `${l}px: o menu fica dentro do cartão`);
      assert.equal(g.nomeAltura, g0.nomeAltura, `${l}px: o nome longo fica em uma linha`);
      assert.equal(g.empilhado, l < 880, `${l}px: números abaixo do nome só no celular`);
      assert.ok(g.nomeLargura >= 200, `${l}px: sobra largura para o nome (${g.nomeLargura}px)`);
      // O desenho do cartão de estudo: à direita e juntos no computador; em três colunas, a partir da foto, no celular.
      if (l >= 880) {
        assert.ok(g.sobras.every((s: number) => Math.abs(s) <= 1), `${l}px: número e rótulo encostam à direita (${g.sobras})`);
        assert.ok(g.inicioDosNumeros > 0.7, `${l}px: os números ficam no fim do cartão (${g.inicioDosNumeros})`);
      } else assert.ok(Math.abs(g.passo - (g.larguraDoBloco + 8) / 3) <= 1, `${l}px: cada número ocupa um terço (${g.passo} de ${g.larguraDoBloco})`);
    }
    assert.ok(g0.estudos < g0.aprovados);
    if (l < 880) assert.equal(g0.estudos, g0.foto, `${l}px: os números começam na linha da foto`);
  }
  const m = a.extra?.['1360'] as any;
  assert.deepEqual(m.textos, [['120', '48'], ['1', '0'], ['0', '0']]);
  assert.deepEqual(m.links, [true, true, true], 'o cartão abre a página da Empresa, e a seta é o caminho do teclado');
  assert.deepEqual(m.destinos, [`/empresas/${m.ids[1]}`, `/empresas/${m.ids[2]}`], 'cartão e seta abrem uma vez cada; o menu não abre');
  assert.deepEqual(m.itens, ['editar', 'sep-excluir', 'excluir']);
  assert.deepEqual(m.criou, [['POST', '/empresas', { nome: 'Leste', descricao: 'Nova' }]]);
  assert.deepEqual(m.editou, [['PATCH', '/empresas/2', { nome: 'Sul II', descricao: '' }]]);
  assert.match(m.confirmacao, /^Excluir Incorporadora .*\? 120 estudos ficarão sem Empresa\./);
  assert.deepEqual(m.antesDeConfirmar, [], 'nada sai antes da confirmação');
  assert.deepEqual(m.excluiu, [['PATCH', '/empresas/1/remover', null]]);
  assert.deepEqual(m.avisos, ['Empresa criada.', 'Empresa salva.', 'Empresa excluída. 120 estudos ficaram sem Empresa.']);
  assert.equal(m.leitor, 0, 'quem só lê não vê criar, editar nem excluir');
});

test('aba Empresas: vazia explica o que é; falha de leitura não convida a criar', { skip: pular ?? false }, async () => {
  const m = (await medir('empresas-vazio')).extra?.['1360'] as any;
  assert.equal(m.vazio[0], 'Nenhuma Empresa ainda');
  assert.match(m.vazio[1], /agrupa os estudos.*“Nova Empresa”/);
  assert.match(m.falha, /^Não foi possível ler as Empresas\. O servidor não respondeu\./);
  assert.equal(m.convite, false);
  assert.equal(m.releu, true, '"Tentar de novo" relê');
  assert.deepEqual(m.nivel, [[true, false], [false, true], [false, false]], '[carregando, Nova Empresa]: sem o nível, com escrita, com leitura');
});

test('estudo: escolher, trocar e tirar a Empresa grava na hora', { skip: pular ?? false }, async () => {
  const a = await medir('estudo-empresa');
  for (const l of LARGURAS) assert.equal((a.extra?.[String(l)] as any).dentro, true, `${l}px: campo e botão dentro da janela`);
  for (const l of LARGURAS) assert.equal((a.extra?.[String(l)] as any).botaoDentro, true, `${l}px: o botão Empresa do cabeçalho cabe na tela`);
  const m = a.extra?.['1360'] as any;
  assert.deepEqual(m.opcoes, ['Sem Empresa', 'Norte', 'Sul']);
  assert.doesNotMatch(m.antes.sub, /Empresa/, 'sem Empresa, o subtítulo não fala dela');
  assert.deepEqual([m.antes.aviso, m.antes.desabilitado], [null, true]);
  assert.match(m.escolhido.aviso, /só entra no consolidado depois de aprovado/);
  assert.equal(m.escolhido.desabilitado, false);
  assert.deepEqual(m.alocado.puts, [['PUT', '/estudos/833/empresa', { empresa_id: 7 }]]);
  assert.match(m.alocado.sub, / · Empresa: Norte$/);
  assert.equal(m.alocado.janela, false);
  assert.equal(m.aprovado.aviso, null, 'aprovado já entra no consolidado');
  assert.deepEqual(m.tirado.puts, [['PUT', '/estudos/833/empresa', { empresa_id: null }]]);
  assert.doesNotMatch(m.tirado.sub, /Empresa/);
  assert.match(m.longo.sub, / · Empresa: Incorporadora Parque das Nações Unidas…$/, 'o nome longo sai com reticências');
  assert.equal(m.longo.dica, 'Empresa: Incorporadora Parque das Nações Unidas do Setor Noroeste · Escolher, trocar ou tirar a Empresa do estudo');
  assert.match(m.leitor.sub, / · Empresa: Sul$/);
  assert.equal(m.leitor.botao, false, 'quem só lê não vê o controle de edição');
  assert.match(m.falha.texto, /^Não foi possível ler as Empresas\./);
  assert.equal(m.falha.campo, false);
  assert.equal(m.voltou, true);
  assert.deepEqual(m.incerta, [true, false], 'Salvar: sem mudança fica parado; com a gravação incerta, libera');
});

test('rota /empresas abre a aba, e a aba leva à rota', { skip: pular ?? false }, async () => {
  const m = (await medir('empresas-rota')).extra?.['1360'] as any;
  assert.deepEqual(m, { aberta: 'empresas', tela: true, navegou: ['/empresas'], pelaRota: ['estudos', 'empresas'] });
});

test('tela de Estudos: a Empresa no cartão e no filtro', { skip: pular ?? false }, async () => {
  const a = await medir('painel-estudos-empresa');
  for (const l of LARGURAS) {
    const f = (a.extra?.[String(l)] as any).longa.caixa;
    assert.ok(f.largura > 0 && f.esquerda >= 0 && f.direita <= l + 0.5, `${l}px: o filtro com nome longo cabe na tela (${JSON.stringify(f)})`);
    assert.equal(f.linhas, 1, `${l}px: o rótulo do filtro fica em uma linha`);
  }
  const m = a.extra?.['1360'] as any;
  assert.deepEqual(m.nomes, ['Empresa Incorporadora Parque das Águas Claras P…', 'Empresa Sul', null]);
  assert.equal(m.itens.length, 4);
  assert.deepEqual(m.itens.slice(0, 2), ['Todas as Empresas', 'Sem Empresa']);
  assert.deepEqual(m.longa.cartoes, ['1']);
  assert.equal(m.longa.rotulo, 'Empresa: Incorporadora Parque das…');
  assert.match(m.longa.title, /Empreendimentos S\.A\.$/, 'o nome inteiro na dica');
  assert.deepEqual([m.sem.cartoes, m.sem.rotulo], [['3'], 'Empresa: Sem Empresa']);
  assert.deepEqual([m.todas.cartoes, m.todas.rotulo], [['1', '2', '3'], 'Empresa']);
  assert.match(m.falha.texto, /^Não foi possível ler as Empresas\..*última leitura\./);
  assert.equal(m.falha.cartoes, 3, 'a lista de estudos segue na tela');
  assert.equal(m.voltou, true);
});

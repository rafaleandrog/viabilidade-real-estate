// Render da sub-aba Data room de Empreendimento no Avançado. Prova a fiação até a tela:
// a sub-aba monta o painel com a permissão, cada seção lista os seus itens e cada botão
// chama a rota certa. Nenhum teste de função pura alcança isto.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, motivoParaPular, relato } from './apoio.js';
import type { MedidaDataRoom } from './casos/data-room.js';

const pular = await motivoParaPular();
const DOCS = '/estudos/1/empreendimento/documentos';

test('Data room: lista, janela, imagem principal, remoção, leitor e vazio', { skip: pular ?? false }, async (t) => {
  const a = await verificarRender({ caso: 'data-room', larguras: [900] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  const { inicio, passos: p } = a.extra?.['900'] as MedidaDataRoom;
  const item = (l: typeof inicio, nome: string) => l.itens.find((i) => i.nome === nome)!;

  await t.test('cinco seções, todas com Adicionar; Outros só aparece com fonte do Apelo', () => {
    assert.equal(inicio.ativa, true);
    assert.deepEqual(inicio.secoes, ['terreno', 'juridico', 'projeto', 'comercial', 'financeiro']);
    assert.deepEqual(inicio.comAdicionar, inicio.secoes);
    assert.deepEqual(inicio.vazios, ['Nenhum arquivo ou link nesta seção.']);
  });

  await t.test('documento antigo em Projeto, com o nome do arquivo, e a imagem principal certa', () => {
    const capa = item(inicio, 'capa.png');
    assert.deepEqual([capa.secao, capa.tipo, capa.data], ['projeto', 'Imagem Imagem principal', '02/11/2026']);
    assert.equal(item(inicio, 'planta-tipo.pdf').secao, 'projeto');
    assert.deepEqual(inicio.checklist, ['✓ Imagem principal', '✓ Documento de projeto']);
  });

  await t.test('abrir e baixar: aba nova, sem dar acesso a quem abriu', () => {
    const planta = item(inicio, 'planta-tipo.pdf');
    assert.deepEqual(planta.links, [
      'Abrir | Abrir planta-tipo.pdf | /u/2?token=t | _blank | noopener,noreferrer',
      'Baixar | Baixar planta-tipo.pdf | /u/2?token=t&download=true | _blank | noopener,noreferrer',
    ]);
    assert.deepEqual(item(inicio, 'mercado.pdf').links, [
      'Abrir | Abrir mercado.pdf | /u/7?token=t | _blank | noopener,noreferrer',
      'Baixar | Baixar mercado.pdf | /u/7?token=t&download=true | _blank | noopener,noreferrer',
    ], 'a fonte do Apelo abre como os outros');
    const vencido = item(inicio, 'Laudo vencido');
    assert.deepEqual([vencido.links, vencido.indisponivel], [[], true], 'arquivo que venceu não oferece endereço morto');
  });

  await t.test('nome é texto, nunca HTML; link tem ícone de link e não se oferece como imagem', () => {
    const link = item(inicio, '<img src=x onerror=alert(1)>');
    assert.ok(link, 'o nome aparece como foi escrito');
    assert.equal(link.html, 0);
    assert.match(link.icone, /fa-link/);
    assert.deepEqual(link.links, ['Abrir | Abrir <img src=x onerror=alert(1)> | https://exemplo.com/processo | _blank | noopener,noreferrer']);
    assert.ok(!link.acoes.some((x) => /imagem principal/.test(x)));
    assert.ok(item(inicio, 'Fachada').acoes.some((x) => /imagem principal/.test(x)));
    assert.ok(!item(inicio, 'planta-tipo.pdf').acoes.some((x) => /imagem principal/.test(x)));
  });

  await t.test('lápis e lixeira são sempre os dois últimos, no grupo da ponta direita', () => {
    const doEstudo = inicio.itens.filter((i) => i.secao !== 'comercial');
    assert.equal(doEstudo.length, 5);
    for (const i of doEstudo) {
      assert.equal(i.pontas, 'entre', i.nome);
      assert.deepEqual(i.acoes.slice(-2), [`Editar ${i.nome}`, `Remover ${i.nome}`], i.nome);
    }
  });

  await t.test('fontes do Apelo em Comercial, só para leitura', () => {
    const apelo = inicio.itens.filter((i) => i.secao === 'comercial');
    assert.deepEqual(apelo.map((i) => [i.nome, i.tipo, i.acoes]), [
      ['mercado.pdf', 'Apelo Comercial · Mercado', []],
      ['Texto: Anúncios coletados na região', 'Apelo Comercial · Anúncios', []],
    ]);
    assert.ok(!inicio.checklist.some((x) => /Anúncios|População|Mercado/.test(x)));
  });

  await t.test('adicionar link', () => {
    assert.equal(p.titulo, 'Adicionar em Jurídico');
    assert.equal(p.linkVazio.erros.length, 2, 'nome e endereço');
    assert.deepEqual(p.linkVazio.escritas, []);
    assert.equal(p.linkRuim.erros.length, 1);
    assert.deepEqual(p.linkRuim.escritas, []);
    assert.deepEqual(p.linkRecusado, { erros: ['Recusado pelo servidor'], nome: 'Processo' }, 'recusa mantém a janela e o digitado');
    assert.deepEqual(p.linkBom, {
      aberta: false, naTela: true, avisos: ['sucesso: Link adicionado.'],
      escritas: [{ metodo: 'POST', rota: DOCS, corpo: { secao: 'juridico', nome: 'Processo', link: 'https://exemplo.com/p' } }],
    });
  });

  await t.test('adicionar arquivo; upload que falha não registra nada', () => {
    assert.equal(p.tipoRuim.erros.length, 1);
    assert.equal(p.tipoRuim.uploads, 0, 'tipo não aceito nem chega a subir');
    assert.equal(p.nomeSugerido, 'fluxo.xlsx');
    assert.deepEqual(p.uploadRecusado, { erros: ['Arquivo muito grande'], escritas: [] });
    assert.deepEqual(p.arquivoBom, {
      aberta: false, avisos: ['sucesso: Arquivo adicionado.'],
      uploads: [{ nome: 'fluxo.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }],
      escritas: [{ metodo: 'POST', rota: DOCS, corpo: { secao: 'financeiro', nome: 'fluxo.xlsx', upload_id: 900, nome_arquivo: 'fluxo.xlsx' } }],
    });
  });

  await t.test('editar, trocar a imagem principal e remover com confirmação', () => {
    assert.deepEqual(p.editar, {
      aberta: false, avisos: ['sucesso: Alterações salvas.'],
      escritas: [{ metodo: 'PATCH', rota: `${DOCS}/2`, corpo: { nome: 'Planta tipo', secao: 'terreno' } }],
    });
    assert.deepEqual(p.principal, {
      escritas: [{ metodo: 'PATCH', rota: `${DOCS}/5`, corpo: { imagem_principal: true } }],
      avisos: ['sucesso: Imagem principal atualizada.'], marcados: ['Fachada'],
    });
    assert.deepEqual(p.removerNao, { perguntas: 1, escritas: [] });
    assert.deepEqual(p.removerSim, {
      perguntas: 2, escritas: [{ metodo: 'PATCH', rota: `${DOCS}/5/remover`, corpo: null }],
      avisos: ['sucesso: Arquivo removido.'], naTela: false,
    });
  });

  await t.test('voltar a Informações mostra a imagem e os anexos que o Data room mudou', () => {
    assert.deepEqual(p.informacoesOculta, ['capa.png (principal)', 'Fachada'], 'oculta, ela não relê');
    assert.deepEqual(p.informacoesVisivel, ['Fachada (principal)', 'capa.png']);
    assert.deepEqual(p.informacoesSemImagem, ['capa.png'], 'removida lá, some daqui, e nenhuma fica marcada');
  });

  await t.test('leitor e estudo Aprovado: sem Adicionar nem ação que grava, com abrir e baixar', () => {
    for (const quem of ['leitor', 'aprovado']) {
      const l = p.leitores[quem] as typeof inicio;
      assert.deepEqual(l.comAdicionar, [], quem);
      assert.deepEqual(l.itens.flatMap((i) => i.acoes), [], quem);
      assert.equal(item(l, 'planta-tipo.pdf').links.length, 2, quem);
      const depois = p.leitores[`${quem} que passou a editar`] as typeof inicio;
      assert.deepEqual(depois.comAdicionar, inicio.comAdicionar, `${quem} que passou a editar`);
    }
  });

  await t.test('sem documento do estudo: uma linha por seção vazia, e Projeto pendente', () => {
    const v = p.vazio as typeof inicio;
    assert.equal(v.vazios.length, 4, 'Comercial tem as fontes do Apelo');
    assert.deepEqual(v.checklist, ['○ Imagem principal — pendente', '○ Documento de projeto — pendente']);
  });
});

test('Data room: rota do Apelo falha -> Comercial e Outros avisam, e o resto segue', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'data-room-falha', larguras: [900] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const m = a.extra?.['900'] as MedidaDataRoom['inicio'];
  assert.deepEqual(m.secoes, ['terreno', 'juridico', 'projeto', 'comercial', 'financeiro', 'outros']);
  assert.equal(m.vazios.filter((t) => t === 'Não foi possível carregar estes documentos.').length, 2);
  assert.deepEqual(m.checklist, ['✓ Imagem principal', '✓ Documento de projeto']);
  assert.ok(!m.comAdicionar.includes('outros'), 'em Outros não se adiciona');
});

// Render do Empreendimento no estudo Avançado (Rodada 18, fase 7): Informações
// em `urbi-grid` e Cronograma com o Gantt acima das fases. As duas provas são
// de FIAÇÃO — a ordem e o contêiner que a tela de verdade desenha — e não de
// função pura; apagar a mudança na tela deixa estes casos vermelhos.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Empreendimento › Informações: os quatro cartões numa grade responsiva', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'empreendimento-informacoes', larguras: [1360, 390] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  assert.equal(contar(a, 'corte'), 0, 'conteúdo cortado por overflow oculto' + relato(a));
  for (const l of [1360, 390]) {
    const m = a.extra?.[String(l)] as
      | { titulos: string[]; filhosDaGrade: string[]; min: string | null; botaoDepoisDaGrade: boolean; botaoDentroDaGrade: boolean }
      | undefined;
    assert.ok(m, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(m!.titulos,
      ['Informações do empreendimento', 'Imagem principal', 'Dados do terreno', 'Anexos'],
      `os quatro cartões, na ordem de sempre, em ${l}px` + relato(a));
    assert.deepEqual(m!.filhosDaGrade, Array(4).fill('urbi-card'), 'a grade só leva os cartões' + relato(a));
    // 440px: duas colunas cabem na coluna do centro do desktop (com o painel ao vivo aberto) e
    // nenhuma cabe em 390px, onde a grade vira uma coluna. O número de colunas em si é do
    // primitivo real: conferido pelo smoke de `scripts/celular`, não pelo stub do harness.
    assert.equal(m!.min, 'max(440px, 100% / 3)', 'largura mínima da célula da grade' + relato(a));
    assert.equal(m!.botaoDentroDaGrade, false, 'o botão de salvar não entra na grade' + relato(a));
    assert.equal(m!.botaoDepoisDaGrade, true, `"Salvar informações" fica depois da grade em ${l}px` + relato(a));
  }
});

test('Empreendimento › Cronograma: o Gantt fica entre a data de início e as fases, e redesenha com o rascunho', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'empreendimento-cronograma', larguras: [1360, 390] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of [1360, 390]) {
    const m = a.extra?.[String(l)] as
      | { ordem: string[]; ganttAntesDaTabela: boolean; ganttAntes: string; ganttDepois: string; ganttDepoisFase: string }
      | undefined;
    assert.ok(m, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(m!.ordem, ['params', 'gantt', 'acoes', 'fases', 'adicionar'],
      `ordem do cartão em ${l}px: data e Pré-lançamento, Gantt, ações, fases` + relato(a));
    assert.equal(m!.ganttAntesDaTabela, true, 'o Gantt vem antes das fases' + relato(a));
    assert.ok(m!.ganttAntes.length > 0, 'o Gantt foi desenhado' + relato(a));
    assert.notEqual(m!.ganttAntes, m!.ganttDepois,
      `o Gantt não redesenhou ao mudar uma duração no rascunho, em ${l}px` + relato(a));
    assert.notEqual(m!.ganttDepois, m!.ganttDepoisFase,
      `o Gantt não redesenhou ao mudar a duração de uma fase customizada no rascunho, em ${l}px` + relato(a));
  }
});

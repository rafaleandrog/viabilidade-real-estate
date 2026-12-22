// Render da falha de leitura. Ver `casos/falha-leitura.ts` para os cenários.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Falha de leitura: cada tela diz que não leu, sem estado vazio nem escrita', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'falha-leitura', larguras: [1280] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const medida = a.extra?.['1280'] as Record<string, { avisos: string[]; vazios: string[]; botoes: string[]; escritas: string[] }>;
  assert.ok(medida, 'o caso não devolveu a medida extra — medir() não rodou' + relato(a));

  const { extras, ...telas } = medida as any;
  assert.deepEqual(extras.janela, ['Não foi possível ler as coletas desta região. Recarregue a página para tentar de novo.']);
  assert.equal(extras.dossie.montado, false, 'o Dossiê não sai sem o catálogo');
  assert.equal(extras.dossie.fechada, true);
  assert.match(extras.dossie.avisados.join(), /Não foi possível ler os dados do estudo/);

  assert.equal(extras.semeado.leituras, 2, 'a semeadura releu a lista');
  assert.equal(extras.semeado.avisos.length, 1, 'releitura que falhou depois de semear não é lista vazia');
  assert.deepEqual(extras.semeado.vazios, []);
  const problemas: string[] = [];
  for (const [chave, r] of Object.entries(telas as typeof medida)) {
    if (chave.endsWith('| sem falha')) {
      if (r.avisos.length) problemas.push(`${chave}: aviso sem falha nenhuma`);
      continue;
    }
    if (r.avisos.length !== 1 || !/^Não foi possível ler .+\. Recarregue a página/.test(r.avisos[0] ?? '')) {
      problemas.push(`${chave}: aviso = ${JSON.stringify(r.avisos)}`);
    }
    if (r.vazios.length) problemas.push(`${chave}: estado vazio ${JSON.stringify(r.vazios)}`);
    if (r.escritas.length) problemas.push(`${chave}: escreveu sem ter lido ${JSON.stringify(r.escritas)}`);
  }
  assert.deepEqual(problemas, [], relato(a));
  // O convite a cadastrar some junto: era o dano do achado.
  assert.ok(!medida['Curvas | /avancado/curvas?com_uso=1 | lança'].botoes.includes('Nova curva'));
  assert.ok(medida['Curvas | sem falha'].botoes.includes('Nova curva'));
  assert.ok(!medida['Painel | /estudos | lança'].botoes.includes('Criar estudo'));
  assert.ok(medida['Painel | sem falha'].botoes.includes('Criar estudo'), 'o controle tem o botão');
});

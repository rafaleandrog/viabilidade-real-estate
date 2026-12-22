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
  assert.match(extras.dossie.avisados.join(), /Não foi possível ler os produtos/);

  assert.deepEqual([extras.inexistente.avisos, extras.inexistente.vazios.length], [[], 0]);
  const problemas: string[] = [];
  for (const [chave, r] of Object.entries(telas as typeof medida)) {
    if (chave.endsWith('| sem falha')) {
      if (r.avisos.length) problemas.push(`${chave}: aviso sem falha nenhuma`);
      continue;
    }
    if (r.avisos.length !== 1 || !/^Não foi possível ler .+\. Recarregue a página/.test(r.avisos[0] ?? '')) {
      problemas.push(`${chave}: aviso = ${JSON.stringify(r.avisos)}`);
    }
    // A falha do apelo troca só o bloco (o resto da página continua). O texto do preço sugerido
    // das Premissas é sobre o benchmark, lido à parte.
    // Com o apelo lido, o "nenhuma análise de apelo" do Mercado é verdade.
    const vazios = r.vazios.filter((v) => !/preço sugerido|análise de apelo/.test(v));
    if (!/apelo/.test(chave) && vazios.length) problemas.push(`${chave}: estado vazio ${JSON.stringify(vazios)}`);
    if (r.escritas.length) problemas.push(`${chave}: escreveu sem ter lido ${JSON.stringify(r.escritas)}`);
  }
  assert.deepEqual(problemas, [], relato(a));
  assert.ok(!medida['Mercado (Preliminar) | /apelo-comercial'].vazios.some((v) => /análise de apelo/.test(v)));
  // O convite a cadastrar some junto: era o dano do achado.
  assert.ok(!medida['Premissas | /preliminar/produtos'].botoes.includes('Adicionar produto'));
  assert.ok(medida['Premissas | sem falha'].botoes.some((b) => /produto/i.test(b)), 'o controle tem o botão');
  assert.ok(!medida['Curvas | /avancado/curvas?com_uso=1'].botoes.includes('Nova curva'));
  assert.ok(medida['Curvas | sem falha'].botoes.includes('Nova curva'));
});

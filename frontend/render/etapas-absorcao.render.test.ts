// Render: a barra de etapas acende Viabilidade com o grupo sem Absorção
// aplicada, e apaga essa pendência quando a Absorção é gravada, sem recarregar
// a página. Ver o topo de `casos/etapas-absorcao.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Barra de etapas: grupo sem Absorção acende Viabilidade, e gravar a Absorção apaga o sinal sem recarregar', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'etapas-absorcao', larguras: [1360] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const m = a.extra?.['1360'] as any;
  assert.ok(m, 'o caso não devolveu a medida' + relato(a));
  assert.equal(m.antes.dot, 'aviso', `Viabilidade não acendeu: ${JSON.stringify(m.antes)}`);
  assert.equal(m.antes.icone, 'fa-solid fa-circle-exclamation');
  assert.match(m.antes.label, /^Viabilidade · \d+ pendências?$/);
  assert.ok(m.pendenciasAntes.includes('ABSORCAO_NAO_APLICADA'), `sem a pendência da Absorção: ${m.pendenciasAntes}`);
  assert.ok(!m.pendenciasDepois.includes('ABSORCAO_NAO_APLICADA'), `a pendência da Absorção ficou: ${m.pendenciasDepois}`);
  assert.notEqual(m.depois.label, m.antes.label, 'a barra não mudou depois da gravação');
  assert.equal(m.mesmaPagina, true, 'a página foi remontada — o sinal veio de uma recarga, não do canal');
});

// O painel "Resultado ao vivo" na casca do estudo Avançado, em Chromium
// (Rodada 18, fase 5): aparece nas quatro páginas de preenchimento e em
// nenhuma outra; recolher vale para todas e sobrevive a recarregar; gravar um
// preço muda o Resultado sem trocar de página, com o mesmo texto que o Resumo
// mostra em seguida; "Ver resultados" leva à etapa Resultados. Ver
// `casos/painel-ao-vivo-casca.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('painel ao vivo na casca: só nas quatro páginas, recolhido lembrado, número igual ao do Resumo', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'painel-ao-vivo-casca', larguras: [1360] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const x = a.extra?.['1360'] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));
  // 1. D2 e D3.
  assert.deepEqual(x.comPainel, ['empreendimento', 'obra', 'viabilidade', 'funding']);
  // 2. Recolher vale para as quatro e sobrevive a recarregar.
  assert.equal(x.abertoAntes, true, 'sem registro, o painel abre');
  assert.deepEqual(x.depoisDeAlheios, { estado: false, guardado: null },
    'evento de um urbi-3-colunas aninhado, ou da coluna esquerda, recolheu ou gravou o painel');
  assert.equal(x.recolhidoEmCustos, true, 'recolher em Viabilidade não valeu em Custos');
  assert.equal(x.guardado, 'recolhido');
  assert.equal(x.recolhidoAoRecarregar, true, 'o estado recolhido não sobreviveu a recarregar');
  assert.equal(x.guardadoReaberto, 'aberto');
  // 3. Gravar um preço muda o painel sem trocar de página; o Resumo mostra o mesmo.
  assert.ok(x.antes, 'o painel não mostrou o Resultado antes da gravação');
  assert.notEqual(x.depois, x.antes, 'o Resultado do painel não mudou depois de gravar o preço');
  assert.equal(x.mesmaPagina, true, 'a página de Receitas foi recarregada');
  assert.equal(x.noResumo, x.depois, 'o Resumo mostra outro Resultado');
  // As pendências do painel são as da barra de etapas, e aparecem no banner.
  assert.ok(x.pendenciasDaBarra.length > 0, 'pré-condição: a fixture precisa ter pendência');
  assert.deepEqual([...x.pendenciasDoPainel].sort(), [...x.pendenciasDaBarra].sort());
  assert.match(x.banner ?? '', /^\d+ pendências?: /);
  // 4. "Ver resultados" pede a etapa Resultados.
  assert.deepEqual(x.pedidos, ['resultados']);
});

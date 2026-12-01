// Render da #1036: KPIs do Fluxo, cascata do resultado e gráficos do Resumo
// legíveis no celular. Ver o topo de `casos/leitura-celular.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('KPIs do Fluxo no celular: duas colunas e faixa curta', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'leitura-celular-kpis', larguras: [390] });
  assert.deepEqual(a.erroConsole, [], relato(a));
  const x = a.extra?.['390'] as any;
  assert.equal(x.colunas, 2, `os KPIs saem em ${x.colunas} coluna(s)`);
  assert.ok(x.alturaFaixa <= 420, `a faixa de KPIs tem ${x.alturaFaixa}px de altura`);
});

test('Cascata no celular: deitada, Resultado à vista, linha expansível clicável; no desktop, em colunas', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'leitura-celular-cascata', larguras: [1280, 390] });
  assert.deepEqual(a.erroConsole, [], relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  assert.equal((a.extra?.['1280'] as any).colunasVisiveis, true, 'o desktop perdeu as colunas');
  assert.equal((a.extra?.['1280'] as any).linhas, 0, 'o desktop mostra também as linhas deitadas');
  const x = a.extra?.['390'] as any;
  assert.equal(x.colunasVisiveis, false, 'no celular as colunas continuam');
  assert.ok(x.linhas >= 5, `no celular só ${x.linhas} linhas deitadas`);
  assert.equal(x.ultimaDentro, true, 'a última etapa (Resultado) não está à vista sem rolar');
  assert.ok(x.cliqueEmitido, 'clicar na linha expansível deitada não emite viab:cascata-linha-click');
  // O rodapé descreve o eixo do desenho à vista.
  const d = a.extra?.['1280'] as any;
  assert.match(d.rodape, /altura total|abaixo dela/, `o rodapé do desktop não descreve o eixo vertical: ${d.rodape}`);
  assert.doesNotMatch(x.rodape, /altura|abaixo|passar o mouse/, `o rodapé do celular descreve o eixo errado: ${x.rodape}`);
  assert.match(x.rodape, /largura total|à esquerda/, `o rodapé do celular não descreve o eixo deitado: ${x.rodape}`);
});

test('Gráficos do Resumo no celular: rótulos de eixo com ~10px', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'leitura-celular-graficos', larguras: [390] });
  assert.deepEqual(a.erroConsole, [], relato(a));
  const x = a.extra?.['390'] as any;
  assert.ok(x.svgs >= 2, `o caso não montou os gráficos (${x.svgs})`);
  assert.ok(x.menorTexto >= 9.5, `o menor rótulo de eixo tem ${x.menorTexto.toFixed(1)}px`);
});

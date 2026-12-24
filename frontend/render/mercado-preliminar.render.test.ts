// Render da aba "Análise de Mercado" do Preliminar (Rodada 18, fase 15, D10).
// Ver o topo de `casos/mercado-preliminar.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Preliminar: a aba Análise de Mercado mostra a página nova, sem chamar rotas do Avançado', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'mercado-preliminar', larguras: [1360, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of [1360, 390]) {
    const m = a.extra?.[String(l)] as any;
    assert.ok(m, `o caso não devolveu a medida em ${l}px` + relato(a));
    assert.equal(m.abaAtiva, 'apelo', `${l}px: a barra marca ${m.abaAtiva}`);
    assert.equal(m.pagina, true, `${l}px: a página de Análise de mercado não foi montada`);
    assert.equal(m.seletorLargura, '100%', `${l}px: região de nome longo alarga o seletor além da tela`);
    assert.equal(m.apeloAntigo, false, `${l}px: a tela antiga do Apelo voltou`);
    assert.equal(m.cartao, true, `${l}px: o cartão Projeto × mercado não apareceu`);
    assert.match(m.texto, /Preço de venda \(R\$\/m²\)/, `${l}px: ${m.texto}`);
    assert.match(m.texto, /R\$\s?\d/, `${l}px: o preço do projeto não veio do cálculo do Preliminar: ${m.texto}`);
    assert.match(m.texto, /Menor preço coletado R\$\s?150,00/, `${l}px: a faixa da região não chegou ao Preliminar: ${m.texto}`);
    assert.match(m.texto, /Preço acima da faixa coletada/, `${l}px: o preço fora da faixa ficou sem aviso: ${m.texto}`);
    assert.deepEqual(m.rotas.filter((r: string) => r.includes('/avancado/')), [],
      `${l}px: o Preliminar chamou rota do Avançado (422 NIVEL_INVALIDO): ${m.rotas}`);
  }
});

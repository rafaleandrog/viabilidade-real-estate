// Número e título sempre inteiros em todas as tabelas de edição (#1165, #1159).
// Ver o topo de `casos/larguras-colunas.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

const LARGURAS = [1360, 1440, 1920];

// Repetido do caso de propósito: o teste não importa o módulo de navegador.
const TAGS_FIEIS = ['urbi-tabela', 'urbi-input', 'urbi-select', 'urbi-botao', 'urbi-badge', 'urbi-icone'];

/** Tabela → número de colunas. Uma que suma daqui deixou de ser medida. */
const TABELAS: Record<string, number> = {
  'tipologias-incorporacao.tip': 8,
  'tipologias-loteamento.tip': 5,
  'cronograma.crono': 5,
  'custos-terreno': 9,
  'custos-obra': 8,
  'custos-diretos': 8,
  'custos-indireto': 8,
  'custos-financeiro': 8,
  'receitas.aloc': 9,
  'receitas.abs': 2,
  'terreno-incorporacao.areas': 6,
  'produtos-incorporacao.prod': 10,
  'terreno-loteamento.areas': 6,
  'produtos-loteamento.prod': 10,
};

test('tabelas de edição: nenhum título ou valor cortado em 1360, 1440 e 1920', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'larguras-colunas', larguras: LARGURAS, semStubDe: TAGS_FIEIS });

  assert.deepEqual(a.erroConsole, [], 'a tela lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `sem medida em ${l}px` + relato(a));
    const tabelas = x.tabelas as { tabela: string; colunas: { titulo: string; largura: number; problemas: string[]; linhasDoTitulo: number }[] }[];
    assert.deepEqual(
      Object.fromEntries(tabelas.map((t) => [t.tabela, t.colunas.length])), TABELAS,
      `as tabelas medidas em ${l}px`,
    );
    const cortes = tabelas.flatMap((t) => t.colunas.flatMap((c) => c.problemas.map((p) => `${t.tabela} · ${c.titulo || '(sem título)'} (${c.largura}px): ${p}`)));
    assert.deepEqual(cortes, [], `corte em ${l}px`);

    // Início e Duração: a mesma largura na linha digitada e na derivada (cada
    // grupo é uma tabela; Obra é a derivada), com o título em uma linha.
    for (const t of tabelas.filter((t) => t.tabela.startsWith('custos-'))) {
      for (const titulo of ['Início', 'Duração']) {
        const c = t.colunas.find((c) => c.titulo === titulo)!;
        assert.equal(c.largura, x.larguraMes, `${t.tabela} · ${titulo} em ${l}px`);
        assert.equal(c.linhasDoTitulo, 1, `${t.tabela} · ${titulo}: título em uma linha (${l}px)`);
      }
    }
  }
});

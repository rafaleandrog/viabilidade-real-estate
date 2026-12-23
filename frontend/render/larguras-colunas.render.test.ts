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

/**
 * Onde o nome de 40 caracteres aparece inteiro em 1360px. Em Produtos, com dez
 * colunas, ele fica parcial ali (o `title` traz o resto) e cresce com a tela.
 */
const NOME_INTEIRO = [
  'tipologias-incorporacao.tip', 'tipologias-loteamento.tip', 'cronograma.crono', 'receitas.aloc',
];

/** px livres na célula mais apertada: o Chromium do CI não é o de quem mediu. */
const FOLGA_MINIMA = 3;

interface Coluna {
  titulo: string; largura: number; problemas: string[]; linhasDoTitulo: number;
  folga: number; maisApertado: string; parciais: { texto: string; title: string }[];
}
interface Tabela { tabela: string; colunas: Coluna[]; largura: number; conteiner: number }

const porColuna = (tabelas: Tabela[], f: (c: Coluna, t: Tabela) => string[]): string[] =>
  tabelas.flatMap((t) => t.colunas.flatMap((c) => f(c, t).map((p) => `${t.tabela} · ${c.titulo || '(sem título)'} (${c.largura}px): ${p}`)));

test('tabelas de edição: nada cortado e a tabela inteira na tela em 1360, 1440 e 1920', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'larguras-colunas', larguras: LARGURAS, semStubDe: TAGS_FIEIS });

  assert.deepEqual(a.erroConsole, [], 'a tela lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));

  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `sem medida em ${l}px` + relato(a));
    const tabelas = x.tabelas as Tabela[];
    assert.deepEqual(
      Object.fromEntries(tabelas.map((t) => [t.tabela, t.colunas.length])), TABELAS,
      `as tabelas medidas em ${l}px`,
    );
    assert.deepEqual(porColuna(tabelas, (c) => c.problemas), [], `corte em ${l}px`);

    // Coluna atrás de rolagem é o mesmo defeito que coluna cortada.
    assert.deepEqual(
      tabelas.filter((t) => t.largura > t.conteiner).map((t) => `${t.tabela}: ${t.largura} > ${t.conteiner}`), [],
      `tabela que não cabe em ${l}px`,
    );
    assert.deepEqual(
      porColuna(tabelas, (c) => (c.folga < FOLGA_MINIMA ? [`folga ${c.folga} "${c.maisApertado}"`] : [])), [],
      `coluna sem folga em ${l}px`,
    );

    // Nome parcial só nas colunas declaradas no caso (EXCECOES_DE_CORTE), com o
    // nome inteiro no `title`.
    assert.deepEqual(
      porColuna(tabelas, (c) => c.parciais.filter((p) => p.title !== p.texto).map((p) => `sem title "${p.texto}"`)), [],
      `nome parcial sem title em ${l}px`,
    );
    assert.deepEqual(
      porColuna(tabelas.filter((t) => NOME_INTEIRO.includes(t.tabela)), (c) => c.parciais.map((p) => p.texto)), [],
      `nome de 40 caracteres cortado em ${l}px`,
    );
    // Nos Custos, só o nome de curva muito longo fica parcial; os comuns cabem.
    assert.deepEqual(
      porColuna(tabelas.filter((t) => t.tabela.startsWith('custos-')), (c) => c.parciais.filter((p) => p.texto.length < 40).map((p) => p.texto)), [],
      `nome de curva comum cortado em ${l}px`,
    );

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

test('tabelas de edição no celular: o Nome deixa ver a coluna seguinte', { skip: pular ?? false }, async () => {
  const larguras = [390, 360];
  const a = await verificarRender({ caso: 'larguras-colunas', larguras, semStubDe: TAGS_FIEIS });
  assert.deepEqual(a.erroConsole, [], 'a tela lançou erro durante a montagem' + relato(a));
  for (const l of larguras) {
    const tabelas = (a.extra?.[String(l)] as any).tabelas as Tabela[];
    const de = (nome: string) => tabelas.find((t) => t.tabela === nome)!;
    for (const nome of NOME_INTEIRO) {
      const [col, seguinte] = de(nome).colunas;
      assert.ok(col.largura >= 110, `${nome} em ${l}px: Nome com ${col.largura}px, menos que o mínimo legível`);
      const visivel = Math.min(seguinte.largura, de(nome).conteiner - col.largura) / seguinte.largura;
      assert.ok(visivel >= 0.7, `${nome} em ${l}px: Nome com ${col.largura}px, ${Math.round(visivel * 100)}% da coluna seguinte à vista`);
    }
    assert.deepEqual(
      porColuna(tabelas, (c) => c.parciais.filter((p) => p.title !== p.texto).map((p) => `sem title "${p.texto}"`)), [],
      `nome parcial sem title em ${l}px`,
    );
    // Áreas e Produtos viram bloco por linha: sem rolagem e sem corte.
    const blocos = tabelas.filter((t) => /^(terreno|produtos)-/.test(t.tabela));
    assert.equal(blocos.length, 4);
    assert.deepEqual(blocos.filter((t) => t.largura > t.conteiner).map((t) => `${t.tabela}: ${t.largura} > ${t.conteiner}`), [], `bloco que rola em ${l}px`);
    assert.deepEqual(porColuna(blocos, (c) => c.problemas.filter((p) => /^(campo|seletor) corta/.test(p))), [], `campo cortado em ${l}px`);
  }
});

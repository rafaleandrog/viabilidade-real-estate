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
  'tipologias-leitura.tip': 7,
  'cronograma.crono': 5,
  'cronograma-leitura.crono': 4,
  'custos-terreno': 9,
  'custos-terreno-leitura': 8,
  'custos-terreno-bilhao': 9,
  'custos-obra': 8,
  'custos-diretos': 8,
  'custos-indireto': 8,
  'custos-financeiro': 8,
  'receitas.aloc': 9,
  'receitas.abs': 2,
  'receitas-leitura.aloc': 8,
  'receitas-bilhao.aloc': 9,
  'terreno-incorporacao.areas': 6,
  'produtos-incorporacao.prod': 10,
  'terreno-loteamento.areas': 6,
  'produtos-loteamento.prod': 10,
  'produtos-bilhao.prod': 10,
  'produtos-leitura.prod': 9,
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

/** O Nome é flexível e pode ficar parcial: nele a folga é acaso da janela, não garantia. */
const semFolga = (c: Coluna): string[] =>
  (c.titulo !== 'Nome' && c.folga < FOLGA_MINIMA ? [`folga ${c.folga} "${c.maisApertado}"`] : []);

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
      porColuna(tabelas, semFolga), [], `coluna sem folga em ${l}px`,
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
    // Em Custos e Produtos, só o nome muito longo fica parcial; os comuns cabem. A
    // exceção é Produtos da Incorporação em 1360px, onde faltam cerca de 5px a "Apartamento 2 quartos".
    const comNomeComum = tabelas.filter((t) => /^(custos|produtos)-/.test(t.tabela) && !(l === 1360 && t.tabela === 'produtos-incorporacao.prod'));
    assert.deepEqual(
      porColuna(comNomeComum, (c) => c.parciais.filter((p) => p.texto.length < 40).map((p) => p.texto)), [],
      `nome comum cortado em ${l}px`,
    );
    // No loteamento o Tipo é mais curto, e a diferença vai para o Nome.
    for (const [nome, minimo] of [['produtos-incorporacao.prod', 189], ['produtos-loteamento.prod', 221]] as const) {
      const c = tabelas.find((t) => t.tabela === nome)!.colunas[0];
      assert.ok(c.largura >= minimo, `${nome} em ${l}px: Nome com ${c.largura}px`);
    }
    // Sem isto, um valor de exemplo abaixo de um bilhão deixaria os tipos largos sem medida.
    for (const [nome, comum, titulo] of [
      ['produtos-bilhao.prod', 'produtos-incorporacao.prod', 'VGV'],
      ['receitas-bilhao.aloc', 'receitas.aloc', 'VGV'],
      ['custos-terreno-bilhao', 'custos-obra', 'Resultado'],
    ] as const) {
      const largura = (t: string) => tabelas.find((x) => x.tabela === t)!.colunas.find((c) => c.titulo === titulo)!.largura;
      assert.ok(largura(nome) > largura(comum), `${nome} em ${l}px: ${titulo} com ${largura(nome)}px, igual à do valor comum`);
    }
    assert.deepEqual(x.permuta, { linhas: 1, sobrepoe: false }, `Receitas: a nota "em permuta" em ${l}px`);
    assert.equal(x.focoMantido, true, `a célula de seletor derrubou o foco do campo em ${l}px`);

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

// Entre o celular e 1360px a tabela pode rolar; com todas as colunas no mínimo,
// é aqui que se vê se o mínimo de cada tipo segura o conteúdo sem cortar.
test('tabelas de edição em 900px: pode rolar, não pode cortar', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'larguras-colunas', larguras: [900], semStubDe: TAGS_FIEIS });
  const tabelas = (a.extra?.['900'] as any).tabelas as Tabela[];
  assert.ok(tabelas.some((t) => t.largura > t.conteiner), 'nenhuma tabela no mínimo: a medida perdeu o sentido');
  // O Tipo do Loteamento é mais curto: o mínimo da tabela é o dela, e não o da Incorporação.
  const minimoDe = (nome: string) => tabelas.find((t) => t.tabela === nome)!.largura;
  assert.ok(minimoDe('produtos-loteamento.prod') < minimoDe('produtos-incorporacao.prod'), 'Produtos do Loteamento rola com o mínimo da Incorporação');
  assert.deepEqual(porColuna(tabelas, (c) => c.problemas), [], 'corte em 900px');
  assert.deepEqual(
    porColuna(tabelas, semFolga), [], 'coluna sem folga em 900px',
  );
  assert.deepEqual(
    porColuna(tabelas, (c) => c.parciais.filter((p) => p.title !== p.texto).map((p) => `sem title "${p.texto}"`)), [],
    'nome parcial sem title em 900px',
  );
});

test('tabelas de edição no celular: o Nome deixa ver a coluna seguinte', { skip: pular ?? false }, async () => {
  const larguras = [390, 360];
  const a = await verificarRender({ caso: 'larguras-colunas', larguras, semStubDe: TAGS_FIEIS });
  assert.deepEqual(a.erroConsole, [], 'a tela lançou erro durante a montagem' + relato(a));
  for (const l of larguras) {
    const tabelas = (a.extra?.[String(l)] as any).tabelas as Tabela[];
    const de = (nome: string) => tabelas.find((t) => t.tabela === nome)!;
    // As que seguem em colunas no celular; Custos, Áreas e Produtos viram bloco.
    const emColunas = tabelas.filter((t) => /\.(tip|crono|aloc)$/.test(t.tabela));
    assert.equal(emColunas.length, 8, `tabelas em colunas medidas em ${l}px`);
    assert.deepEqual(porColuna(emColunas, (c) => c.problemas), [], `corte em ${l}px`);
    for (const nome of NOME_INTEIRO) {
      const [col, seguinte] = de(nome).colunas;
      assert.ok(col.largura >= 110, `${nome} em ${l}px: Nome com ${col.largura}px, menos que o mínimo legível`);
      const visivel = Math.min(seguinte.largura, de(nome).conteiner - col.largura) / seguinte.largura;
      assert.ok(visivel >= 0.7, `${nome} em ${l}px: Nome com ${col.largura}px, ${Math.round(visivel * 100)}% da coluna seguinte à vista`);
    }
    // Custos vira bloco por linha no `urbi-tabela` real, que o primitivo fiel não
    // imita: dali só conta o nome longo, que é parcial em qualquer largura.
    assert.deepEqual(
      porColuna(tabelas, (c, t) => c.parciais.filter((p) => p.title !== p.texto && (p.texto.length >= 40 || !t.tabela.startsWith('custos-'))).map((p) => `sem title "${p.texto}"`)), [],
      `nome parcial sem title em ${l}px`,
    );
    // Áreas e Produtos viram bloco por linha: sem rolagem e sem corte.
    const blocos = tabelas.filter((t) => /^(terreno|produtos)-/.test(t.tabela));
    assert.equal(blocos.length, 6);
    assert.deepEqual(blocos.filter((t) => t.largura > t.conteiner).map((t) => `${t.tabela}: ${t.largura} > ${t.conteiner}`), [], `bloco que rola em ${l}px`);
    assert.deepEqual(porColuna(blocos, (c) => c.problemas.filter((p) => /^(campo|seletor) corta/.test(p))), [], `campo cortado em ${l}px`);
  }
});

// Viabilidade → Receitas: os dois botões de cada grupo com a bolinha, o que cada
// janela diz do gravado, o Resumo das vendas, e nada cortado no celular. Ver o topo
// de `casos/receitas-leitura-grupos.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const opcoes = { skip: pular ?? false };
const LARGURAS = [1280, 900, 390, 360];

let _medida: Promise<any> | undefined;
const medir = () => (_medida ??= verificarRender({ caso: 'receitas-leitura-grupos', larguras: LARGURAS }));

const pct = (rotulo: string): number => Number(rotulo.match(/([\d,]+)%/)?.[1].replace(',', '.') ?? NaN);
const soma = (xs: number[]): number => Math.round(xs.reduce((a, b) => a + b, 0) * 10) / 10;
const nome = (rotulo: string): string => rotulo.split(' · ')[0];

test('Receitas: nada cortado em nenhuma largura', opcoes, async () => {
  const a = await medir();
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.equal(contar(a, 'corte'), 0, 'conteúdo CORTADO por overflow oculto' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
});

test('cada grupo tem os dois botões no topo, com a bolinha e o estado em texto', opcoes, async () => {
  for (const l of LARGURAS) {
    const { grupos } = (await medir()).extra[l];
    const abs = (ok: boolean) => `Absorção de Vendas | Absorção de Vendas: ${ok ? 'aplicada | verde' : 'ainda não aplicada | vermelha'}`;
    const pag = (ok: boolean) => `Fluxo de Pagamento | Fluxo de Pagamento: ${ok ? 'aplicado | verde' : 'ainda não aplicado | vermelha'}`;
    assert.deepEqual(grupos.map((g: any) => g.botoes),
      [[abs(true), pag(true)], [abs(true), pag(true)], [abs(false), pag(false)], [abs(true), pag(true)]], `${l}px`);
  }
});

test('o que os blocos do grupo mostravam está nas janelas dele', opcoes, async () => {
  const [torre, lojas, vazio, antigo] = (await medir()).extra['1280'].grupos;
  for (const g of [torre, lojas, vazio, antigo]) {
    assert.equal(g.absorcao.titulo, 'Absorção de vendas');
    assert.match(g.pagamento.titulo, /pagamento/i);
    assert.ok(g.absorcao.fechou && g.pagamento.fechou && g.absorcao.aplicar && g.pagamento.aplicar);
  }
  assert.match(torre.absorcao.texto, /Vendas a partir de \S+, por \d+ meses/);
  assert.ok(torre.absorcao.grafico > 12, 'o gráfico de vendas por mês');
  assert.match(torre.pagamento.texto, /Plano gravado Entrada 10,0%.*Parcelamento 30,0%.*18 parcelas.*juros de tabela 12% a\.a\..*Ao longo da obra 20,0%.*Saldo de chaves 40,0%/);
  assert.match(vazio.absorcao.texto, /ainda não foi aplicada/);
  assert.match(vazio.pagamento.texto, /ainda não foi aplicado/);
  assert.doesNotMatch(torre.absorcao.texto + torre.pagamento.texto, /ainda não foi/);
});

test('a leitura do plano gravado só aparece quando diz o que os campos não dizem', opcoes, async () => {
  const x = (await medir()).extra['1280'];
  for (const [torre, lojas, vazio, antigo] of [x.grupos, x.leitura]) {
    assert.match(torre.pagamento.texto, /Plano gravado.*a primeira 6 meses depois da venda.*20% em parcelas gravadas como semestrais/,
      'gravado só como componentes: os campos não o mostram');
    assert.doesNotMatch(lojas.pagamento.texto, /Plano gravado/, 'os campos já mostram o plano inteiro');
    assert.doesNotMatch(vazio.pagamento.texto, /Plano gravado/);
    assert.match(antigo.pagamento.texto, /Plano gravado 30% em parcelas gravadas como trimestrais/);
  }
});

test('quem só lê abre as duas janelas, sem Aplicar e sem gravar', opcoes, async () => {
  const x = (await medir()).extra['1280'];
  for (const g of x.leitura) {
    for (const j of [g.absorcao, g.pagamento]) {
      assert.ok(j.titulo && j.fechou, 'a janela não abriu ou não fechou');
      assert.equal(j.aplicar, false, 'quem só lê viu o Aplicar');
      assert.doesNotMatch(j.texto, /clique em Aplicar/);
    }
  }
  assert.deepEqual(x.api, [], 'abrir janela fez pedido ao servidor');
});

test('Resumo das vendas: depois do último grupo, as partes fecham com o total', opcoes, async () => {
  for (const l of LARGURAS) {
    const { resumo, ordem } = (await medir()).extra[l];
    assert.equal(ordem, true, 'o resumo não é o último cartão');
    assert.equal(resumo.vao, '16px', 'as seções do resumo não têm o espaço entre si');
    const periodos = resumo.periodos.slice(0, 4) as [string, number][];
    assert.deepEqual(periodos.map(([r]) => nome(r)), ['Pré-lançamento', 'Lançamento', 'Obra', 'Pós-obra']);
    assert.deepEqual(resumo.periodos.slice(4), [['Total vendido', 160], ['Sem alocar', 40]]);
    assert.equal(soma(periodos.map(([, u]) => u)), 160);
    assert.equal(soma(periodos.map(([r]) => pct(r))), 100);
    assert.deepEqual(resumo.pagamento.map(([r]: [string]) => nome(r)), ['Sinal e entrada', 'Parcelas', 'Reforços', 'Repasse']);
    assert.equal(soma(resumo.pagamento.map(([r]: [string]) => pct(r))), 100);
    for (const [, v] of resumo.pagamento) assert.match(v, /^R\$\s[\d.]+$/);
    assert.equal(resumo.ultimo, 160, 'o último ponto do gráfico não é o total');
    assert.ok(resumo.larguraGrafico >= 80, `o gráfico ocupa ${resumo.larguraGrafico}% da tela em ${l}px`);
    assert.match(resumo.texto, /ainda não foi salvo/);
    assert.match(resumo.texto, /Um Grupo entra com os valores iniciais/);
  }
});

test('Resumo das vendas: sem grupo, um grupo, loteamento, sem Pré-lançamento e com permuta', opcoes, async () => {
  const { variantes: v } = (await medir()).extra['1280'];
  assert.deepEqual([v.semGrupo.texto, v.semGrupo.meses], ['', 0], 'sem grupo não há resumo');
  assert.equal(v.um.ultimo, 40);
  assert.deepEqual(v.um.periodos.slice(-2), [['Total vendido', 40], ['Sem alocar', 160]]);
  assert.match(v.loteamento.texto, /Lotes vendidos por período/);
  assert.deepEqual(v.semPre.periodos.slice(0, 3).map(([r]: [string]) => nome(r)), ['Lançamento', 'Obra', 'Pós-obra']);
  assert.equal(soma(v.semPre.periodos.slice(0, 3).map(([, u]: [string, number]) => u)), v.semPre.ultimo);
  assert.equal(v.permuta.ultimo, 135, 'a unidade permutada contou como vendida');
  assert.match(v.permuta.texto, /Fora das vendas: 25 unidades em permuta física/);
});

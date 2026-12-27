// Render da página da Empresa. Ver `casos/empresa-pagina.ts` e `casos/empresa-falha.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [1360, 390, 360];

async function medir(caso: string, larguras = LARGURAS) {
  const a = await verificarRender({ caso, larguras });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop não reproduzida e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  return a;
}

test('página da Empresa: linha do tempo, gráfico e tabela cabem no computador, em 390 e em 360px', { skip: pular ?? false }, async () => {
  const a = await medir('empresa-pagina');
  for (const l of LARGURAS) {
    const m = a.extra?.[String(l)] as any;
    const celular = l < 900;
    assert.equal(m.tempo.length, 3);
    for (const t of m.tempo) {
      assert.ok(t.inicioErro < 0.005 && t.larguraErro < 0.005, `${l}px: a barra não está na proporção do calendário (${JSON.stringify(t)})`);
      assert.equal(t.dentro && t.nomeInteiro && t.datasInteiras, true, `${l}px: linha do tempo cortada (${JSON.stringify(t)})`);
      assert.ok(t.trilho >= (celular ? 250 : 600), `${l}px: o trilho ficou com ${t.trilho}px`);
    }
    assert.deepEqual(m.kpisCabem, [], `${l}px: rótulo ou valor de cartão cortado`);
    assert.equal(m.grafico.eixosInteiros, true, `${l}px: número do eixo cortado na borda do desenho`);
    assert.equal(m.grafico.dentro, true, `${l}px: o gráfico passa da tela`);
    assert.equal(m.grafico.desenho > m.grafico.visivel, celular, `${l}px: o gráfico rola por dentro só no celular (${JSON.stringify(m.grafico)})`);
    assert.deepEqual([m.grafico.cores, m.grafico.legenda], [3, 5], 'uma cor por estudo, e o acumulado e a exposição na legenda');
    assert.equal(m.legenda.at(-1), 'Exposição máxima do conjunto');
    assert.ok(m.grafico.pontos[0] === m.grafico.pontos[1] && !/, 0\)$/.test(m.grafico.pontos[0]), `${l}px: o ponto da legenda não tem a cor do ponto do gráfico (${m.grafico.pontos})`);
    assert.ok(m.vaos.length >= 6 && m.vaos.every((v: number) => v === 16), `${l}px: vãos entre os blocos ${m.vaos}`);
    assert.equal(m.nomeNaBorda, 0, `${l}px: o nome do estudo começa fora da borda da célula`);
    for (const xs of m.quebra) assert.equal(new Set(xs).size, 1, `${l}px: a linha que quebra volta para baixo da seta (${xs})`);
    if (celular) assert.ok(m.quebra.some((xs: number[]) => xs.length > 1), `${l}px: nenhum nome quebra, a medida não vale`);
    assert.deepEqual(m.tabela.presas, celular ? ['c1'] : ['c1', 'c4'], `${l}px: colunas presas`);
    assert.equal(m.tabela.c1Fixa && m.tabela.ultimoVisivel && m.tabela.dentro && m.tabela.cabe && m.tabela.totalAlinhado, true, `${l}px: ${JSON.stringify(m.tabela)}`);
    assert.ok(m.tabela.presasOcupam < 0.5, `${l}px: as colunas presas ocupam ${m.tabela.presasOcupam}`);
  }
  const m = a.extra?.['1360'] as any;
  assert.deepEqual(m.kpis.map((k: string[]) => k[0]), ['VGV', 'Custo', 'Resultado', 'Exposição máxima', 'Mês da exposição', 'Aprovados']);
  assert.equal(m.kpis[5][1], '4 de 5', 'há um aprovado sem acesso');
  for (const [rotulo, valor] of m.kpis.slice(0, 4)) assert.match(valor, /^-?R\$\s[\d.]+$/, `${rotulo} sem centavos`);

  const avisos = Object.fromEntries(m.avisos);
  assert.deepEqual(Object.keys(avisos), ['preliminares', 'sem-acesso', 'terreno-repetido']);
  assert.match(avisos.preliminares, /“Preliminar Sul”/);
  assert.match(avisos['sem-acesso'], /^1 estudo desta Empresa não entra na sua visão/);
  assert.match(avisos['terreno-repetido'], /^O terreno QD 305 LT 71 .*“Gama” e “Residencial Parque.*”/);

  assert.deepEqual(m.fechadas, ['receita', 'custo', 'fluxoLivre', 'acumulado', 'fluxoAposFunding', 'acumuladoAposFunding']);
  assert.equal(m.abertas.length, 9, 'abrir a Receita mostra os três estudos');
  assert.equal(m.daTela.length, 4);
  assert.deepEqual(m.daTela, m.doCsv, 'a Receita da tela e a do CSV são as mesmas células');
  assert.ok(m.daTela.flat().some(Boolean) && m.daTela.flat().every((c: string) => /^(\d{1,3}(\.\d{3})*)?$/.test(c)), 'em reais inteiros');

  const por = Object.fromEntries(m.estudos.map((e: any) => [e.nome.texto, e]));
  assert.equal(m.estudos.length, 5, 'o estudo de outra Empresa não aparece');
  assert.equal(por.Beta.nome.href, '/viabilidade/detalhe/2');
  assert.deepEqual([por.Beta.tipo, por.Beta.status, por.Beta.soma], ['Incorporação · Avançado', 'Aprovado', 'Soma']);
  assert.match(por.Beta.terreno, /^QD 305 LT 72/);
  assert.equal(por['Preliminar Sul'].soma, 'Só nos totais');
  assert.deepEqual([por['Rascunho Leste'].status, por['Rascunho Leste'].soma], ['Rascunho', 'Não soma']);
  assert.deepEqual(m.navegou, ['/empresas']);
  assert.deepEqual(m.avisosToast, ['CSV do fluxo consolidado exportado.']);
});

test('página da Empresa: um estudo fora do ar deixa tudo parcial, e a rota e o cartão levam a ela', { skip: pular ?? false }, async () => {
  const m = (await medir('empresa-falha')).extra?.['1360'] as any;
  assert.match(m.falhou.aviso, /^Não foi possível ler o estudo “Beta”\..*são parciais\./);
  assert.deepEqual(m.falhou.rotulos, ['VGV (parcial)', 'Custo (parcial)', 'Resultado (parcial)', 'Exposição (parcial)', 'Mês (parcial)', 'Aprovados']);
  assert.ok(m.falhou.titulos.includes('Fluxo de caixa consolidado (parcial)'));
  assert.deepEqual(m.falhou.barras, ['3', '1'], 'os outros seguem');
  assert.equal(m.semCsv.length, 1);
  assert.match(m.semCsv[0], /sairia sem “Beta”/);
  assert.equal(m.releu.aviso, '');
  assert.deepEqual(m.releu.barras, ['2', '3', '1']);
  assert.ok(m.releu.rotulos.every((r: string) => !/parcial/.test(r)));
  assert.deepEqual(m.pelaRota, [7, 'Incorporadora Norte']);
  assert.deepEqual(m.peloCartao, ['/empresas/7', '/empresas/7'], 'o cartão e a seta');
});

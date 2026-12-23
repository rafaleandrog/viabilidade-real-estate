// A faixa de indicadores do estudo, em Chromium: presente em todas as páginas dos
// dois níveis, com cartões iguais, parada no computador e rolando junto até 900px;
// mostra o que está salvo e muda ao gravar, sem recarregar; nunca mostra número de
// outro estudo. Ver o topo de `casos/faixa-*.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { larguraComOverflowDeDocumento, motivoParaPular, relato } from './apoio.js';
import { PAGINAS_AVANCADO } from './casos/paginas-celular.js';
import { DICA_CALCULANDO, DICA_SEM_PRODUTO, MOTIVO_PRODUTOS } from '../faixa-indicadores.js';

const pular = await motivoParaPular();
const LARGURAS = [1360, 900, 390];

async function medir(caso: string, larguras = LARGURAS) {
  const a = await verificarRender({ caso, larguras });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  return (l: number) => {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida em ${l}px` + relato(a));
    return x;
  };
}

function conferirPaginas(l: number, paginas: any[], esperadas: readonly string[], rotulos: string[]) {
  assert.deepEqual(paginas.map((p) => p.pagina), [...esperadas], `${l}px: páginas medidas`);
  for (const p of paginas) {
    const onde = `${l}px, ${p.pagina}`;
    assert.deepEqual(p.rotulos, rotulos, `${onde}: cartões da faixa`);
    for (const [largura, altura] of p.tamanhos) {
      assert.ok(largura > 100 && altura > 20, `${onde}: cartão sem tamanho (${largura} × ${altura})`);
      assert.deepEqual([largura, altura], p.tamanhos[0], `${onde}: cartões de tamanhos diferentes: ${JSON.stringify(p.tamanhos)}`);
    }
    assert.equal(p.naPrimeiraLinha, l <= 480 ? 2 : rotulos.length, `${onde}: cartões na primeira linha`);
    assert.equal(p.acimaDaBarra, true, `${onde}: a faixa não está acima da barra de etapas`);
    assert.ok(p.vao > 0, `${onde}: cartões colados`);
    assert.equal(p.respiroAteABarra, p.vao, `${onde}: o respiro até a barra não é o vão entre os cartões`);
    // Um respiro só em volta do conteúdo, e o mesmo da faixa.
    assert.deepEqual(p.bordasDoConteudo, [p.bordasDaFaixa], `${onde}: a faixa e o conteúdo não têm as mesmas bordas`);
    assert.equal(p.rolou, 1000, `${onde}: a medida não rolou 1.000px`);
    assert.equal(p.conteudoAndou, 1000, `${onde}: o conteúdo andou ${p.conteudoAndou}px, e não 1.000 (rolagem dupla?)`);
    assert.equal(p.andou, l > 900 ? 0 : 1000, `${onde}: a faixa andou ${p.andou}px ao rolar 1.000`);
  }
}

test('Avançado: a faixa está nas 8 páginas, com quatro cartões iguais, e não sai do lugar ao rolar', { skip: pular ?? false }, async () => {
  const em = await medir('faixa-paginas-avancado');
  for (const l of LARGURAS) {
    const x = em(l);
    conferirPaginas(l, x.paginas, PAGINAS_AVANCADO, ['Resultado final', 'Margem líquida', 'TIR', 'Exposição máxima']);
    for (const p of x.paginas) {
      assert.deepEqual(p.valores, x.esperado, `${l}px, ${p.pagina}: a faixa não mostra os indicadores do estudo`);
      for (const v of Object.values(p.valores)) assert.match(String(v), /\d/, `${l}px, ${p.pagina}: cartão sem número`);
    }
  }
});

test('Preliminar: a faixa está nas 4 páginas, com dois cartões iguais, e não sai do lugar ao rolar', { skip: pular ?? false }, async () => {
  const em = await medir('faixa-paginas-preliminar');
  for (const l of LARGURAS) conferirPaginas(l, em(l).paginas, ['premissas', 'proforma', 'graficos', 'apelo'], ['Resultado', 'Margem']);
});

test('Preliminar: a faixa mostra o salvo, muda ao gravar e diz por que ficou sem número', { skip: pular ?? false }, async () => {
  const x = (await medir('faixa-paginas-preliminar', [1360]))(1360);
  assert.equal(x.rascunhoChegou, true, 'pré-condição: o rascunho não chegou à tela do estudo');
  assert.deepEqual(x.digitado, x.antes, 'a faixa mudou com o que ainda não foi salvo');
  assert.notEqual(x.salvo.valores.resultado, x.antes.valores.resultado, 'salvar Premissas não mudou o Resultado');
  assert.notEqual(x.salvo.valores.margem, x.antes.valores.margem, 'salvar Premissas não mudou a Margem');
  assert.notEqual(x.produtoNovo.valores.resultado, x.salvo.valores.resultado, 'gravar um produto não mudou a faixa');
  assert.equal(x.mesmaCasca, true, 'a tela foi remontada para a faixa mudar');
  const vazio = { resultado: '—', margem: '—' };
  assert.deepEqual(x.catalogoVazio.valores, vazio);
  assert.deepEqual(x.catalogoVazio.dicas, { resultado: DICA_SEM_PRODUTO, margem: DICA_SEM_PRODUTO });
  assert.deepEqual(x.leituraFalhou.valores, vazio, 'leitura que falhou mostrou número');
  assert.deepEqual(x.leituraFalhou.dicas, { resultado: MOTIVO_PRODUTOS, margem: MOTIVO_PRODUTOS });
  assert.match(x.recuperou.valores.resultado, /\d/, 'a leitura voltou e a faixa continuou sem número');
});

test('Avançado: trocar de estudo, sair e voltar não deixa número do anterior nem inscrição solta', { skip: pular ?? false }, async () => {
  const x = (await medir('faixa-troca-estudo', [1360]))(1360);
  assert.match(x.primeiro.valores.resultado, /\d/);
  assert.deepEqual(Object.values(x.esperando.valores), ['—', '—', '—', '—'], 'a faixa mostrou número do estudo anterior');
  assert.deepEqual(Object.values(x.esperando.dicas), Array(4).fill(DICA_CALCULANDO));
  assert.match(x.segundo.valores.resultado, /\d/);
  assert.notEqual(x.segundo.valores.resultado, x.primeiro.valores.resultado);
  assert.equal(x.inscritosFora, x.inscritosDentro - 2, 'a faixa ou o Resumo continuou inscrito fora da árvore');
  assert.equal(x.inscritosFora, 0);
  assert.equal(x.buscasFora, 0, 'a tela fora da árvore buscou dados');
  assert.equal(x.inscritosDeVolta, x.inscritosDentro);
  assert.notEqual(x.deVolta.valores.resultado, x.segundo.valores.resultado, 'a gravação depois de voltar não chegou à faixa');
});

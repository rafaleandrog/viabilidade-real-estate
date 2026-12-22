// O painel "Resultado ao vivo" sozinho, em Chromium (Rodada 18, fase 5): o que
// ele desenha com os números do contexto, o "—" com o motivo quando o funding
// não foi lido, o banner só com pendência, o redesenho quando o contexto
// publica um estado novo e o evento do botão. Ver
// `casos/painel-ao-vivo.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const L = [320];

async function medir(caso: string) {
  const a = await verificarRender({ caso, larguras: L });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  const x = a.extra?.[String(L[0])] as any;
  assert.ok(x, '`medir()` não rodou' + relato(a));
  return x;
}

const ROTULOS = ['VGV potencial', 'TIR', 'VPL', 'Payback', 'Exposição máxima'];
const sem = (s: string) => String(s).replace(/\s/g, ' ');

test('painel ao vivo: os cinco blocos, com os números do contexto', { skip: pular ?? false }, async () => {
  const x = await medir('painel-ao-vivo');
  const a = x.antes;
  // 1. Resultado em destaque, sem casas (cartão de KPI), e a margem.
  assert.match(sem(a.resultado), /^-?R\$ [\d.]+$/, `resultado: ${a.resultado}`);
  // A cor do cartão segue o sinal do Resultado (a ligação `variante=`, não só a função pura).
  assert.equal(a.variante, sem(a.resultado).startsWith('-') ? 'erro' : 'sucesso');
  assert.ok(a.dicas.some((d: string) => /^Margem de caixa \d+,\d%/.test(d)), `margem: ${a.dicas}`);
  // 2. A curva do acumulado, um ponto por mês, pequena.
  assert.ok(a.curva, 'a curva do acumulado não foi desenhada');
  assert.equal(a.curva.pontos, x.indicadores.acumulado.length);
  assert.equal(a.curva.categorias, a.curva.pontos);
  assert.equal(a.curva.altura, '150px');
  // Em milhões, e o título diz isso: em reais cheios o eixo cortava o rótulo (e o "-").
  assert.equal(a.curva.titulo, 'Fluxo de caixa acumulado (R$ milhões)');
  assert.equal(a.curva.formato, 'numero');
  assert.deepEqual(a.curva.valores, x.indicadores.acumulado.map((v: number) => v / 1e6));
  // 3. Os cinco termos, nessa ordem, nenhum vazio nem "—" (todas as leituras deram certo).
  assert.deepEqual(a.termos.map((t: string[]) => t[0]), ROTULOS);
  for (const [rotulo, valor] of a.termos) {
    assert.ok(valor && valor !== '—', `${rotulo} sem valor: "${valor}"`);
  }
  assert.match(a.termos[1][1], /^-?[\d.]+,\d% a\.a\.$/);
  // 4. As pendências resumidas num banner de alerta.
  assert.equal(a.banners.length, 1);
  assert.equal(a.banners[0].variante, 'alerta');
  assert.match(a.banners[0].texto, /^2 pendências: Absorção não aplicada no grupo Torre A; Operação além/);
  assert.deepEqual(a.erros, []);
  // 5. O botão leva a Resultados.
  assert.equal(a.botao, 'Ver resultados');
  assert.equal(x.eventos, 1, 'o botão não emitiu viab:painel-ver-resultados');
});

test('painel ao vivo: o contexto publica um estado novo e o painel redesenha', { skip: pular ?? false }, async () => {
  const x = await medir('painel-ao-vivo');
  assert.notEqual(x.antes.resultado, x.depois.resultado);
  assert.equal(sem(x.depois.resultado), 'R$ 1.234.567');
  assert.equal(x.depois.variante, 'sucesso');
  assert.equal(x.inscritosDepoisDeRemover, 0, 'o painel continuou inscrito depois de sair da árvore');
  assert.equal(x.inscritosDepoisDeVoltar, 1, 'o painel não se reinscreveu ao voltar à árvore');
  assert.equal(sem(x.aposVoltar.resultado), 'R$ 1.234.567');
});

test('painel ao vivo: sem pendência, nenhum banner', { skip: pular ?? false }, async () => {
  const x = await medir('painel-ao-vivo-sem-pendencia');
  assert.deepEqual(x.antes.banners, []);
  assert.equal(x.antes.termos.length, ROTULOS.length);
});

test('painel ao vivo: funding ilegível mostra "—" e o motivo, nunca zero', { skip: pular ?? false }, async () => {
  const x = await medir('painel-ao-vivo-funding-falhou');
  const a = x.antes;
  assert.equal(a.resultado, '—');
  assert.equal(a.variante, '', 'sem Resultado, o cartão não ganha cor de sucesso nem de erro');
  assert.ok(a.dicas.includes('Margem de caixa —'), `margem: ${a.dicas}`);
  const porRotulo = Object.fromEntries(a.termos);
  assert.notEqual(porRotulo['VGV potencial'], '—', 'o VGV não depende do funding');
  for (const r of ['TIR', 'VPL', 'Payback', 'Exposição máxima']) assert.equal(porRotulo[r], '—', r);
  assert.equal(a.curva, null, 'sem fluxo depois do funding, não há curva');
  assert.equal(a.erros.length, 1);
  assert.match(a.erros[0], /operações de Funding/);
  // Nenhum zero publicado como resultado.
  for (const v of [a.resultado, ...a.termos.map((t: string[]) => t[1])]) assert.doesNotMatch(sem(v), /^R\$ 0$/);
});

test('painel ao vivo: antes do primeiro estado, só o aviso de cálculo e o botão', { skip: pular ?? false }, async () => {
  const x = await medir('painel-ao-vivo-carregando');
  assert.equal(x.antes.resultado, null);
  assert.deepEqual(x.antes.termos, []);
  assert.ok(x.antes.dicas.some((d: string) => d.startsWith('Calculando')));
  assert.equal(x.antes.botao, 'Ver resultados');
  // Quando o estado chega, o painel se preenche.
  assert.equal(x.depois.termos.length, ROTULOS.length);
});

// Render da aba Cenários. Ver o topo de `casos/cenarios-efeito.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  declaracoesOciosas, motivoParaPular, naoDeclaradas, relato, contar, larguraComOverflowDeDocumento,
} from './apoio.js';
import type { MedidaEfeito } from './casos/cenarios-efeito.js';

const pular = await motivoParaPular();

const INDICADORES = ['resultado', 'margem', 'tir', 'vpl', 'exposicao', 'payback'];

test('Cenários: controles ao lado do gráfico, indicadores só na tabela e cada controle chega à simulação e ao gráfico', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'cenarios-efeito', larguras: [1360, 900, 390] });

  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));

  for (const w of ['1360', '900', '390']) {
    const m = a.extra?.[w] as MedidaEfeito | undefined;
    assert.ok(m, `sem medida extra a ${w}px — medir() não rodou` + relato(a));
    const { controles, grafico } = m!.caixas;
    if (w === '1360') {
      assert.ok(Math.abs(controles.topo - grafico.topo) < 0.5, `topos: ${controles.topo} × ${grafico.topo}`);
      assert.ok(Math.abs(controles.altura - grafico.altura) < 0.5, `alturas: ${controles.altura} × ${grafico.altura}`);
      assert.ok(grafico.esquerda >= controles.esquerda + controles.largura, 'o gráfico não está à direita dos controles');
      assert.ok(grafico.largura > controles.largura, 'o gráfico ficou mais estreito que os controles');
    } else {
      assert.ok(grafico.topo >= controles.topo + controles.altura, `a ${w}px o gráfico não empilhou abaixo dos controles`);
      assert.ok(Math.abs(grafico.largura - controles.largura) < 0.5, `a ${w}px os cartões não têm a mesma largura`);
    }
    // Mesmos limites das faixas do caso (preço −20..10, obra −5..8, vendas −30..25), passo 1, valor da tela.
    assert.deepEqual(m!.sliders, [
      { label: 'Preço de venda (R$/m²)', min: -20, max: 10, valor: 5, step: 1, sufixo: '%' },
      { label: 'Custo de obra (R$/m²)', min: -5, max: 8, valor: -3, step: 1, sufixo: '%' },
      { label: 'Velocidade de vendas', min: -30, max: 25, valor: 10, step: 1, sufixo: '%' },
    ], relato(a));

    assert.deepEqual(m!.expandir, [true, true], 'sem `expandir` o cartão real não preenche a altura da linha');
    assert.deepEqual(m!.acoes.nomes, ['Carregar Pessimista nos controles', 'Excluir Pessimista']);
    assert.deepEqual(m!.acoes.textos, ['Carregar', ''], 'o botão de carregar diz o que faz; o de excluir é só ícone');
    assert.deepEqual(m!.acoes.dicas, ['Usar os ajustes de Pessimista nos controles', 'Excluir Pessimista']);
    assert.deepEqual(m!.cartaoSalvos, { titulo: 'Cenários salvos', tabela: true }, 'a tabela de cenários saiu do cartão');
    assert.deepEqual(m!.blocos, { gap: '16px', filhos: ['topo', 'Cenários salvos', 'Fluxo de caixa do cenário'] }, 'os blocos da página não têm o mesmo espaço entre si');
    assert.match(m!.dicas.margem ?? '', /relativa.*não em pontos percentuais/, 'a dica não diz que a variação é relativa');
    assert.ok(m!.acoes.slidersAposCarregar.some((v) => v !== 0), 'o botão de carregar não levou o cenário aos controles');
    assert.equal(m!.acoes.confirmacao, 1, 'o botão de excluir não abriu a confirmação');
    assert.equal(m!.kpis, 0, 'sobrou cartão de indicador fora da tabela');
    assert.ok(!/Payback|Exposição/.test(m!.marcos), `indicador repetido nos marcos: ${m!.marcos}`);
    assert.deepEqual(m!.colunas, ['Cenário', 'Preço', 'Obra', 'Vendas', 'Resultado', 'Margem', 'TIR', 'VPL', 'Exposição', 'Payback', 'Ações']);
    assert.deepEqual(m!.linhas.map((l) => l.nome), ['Cenário real', 'Simulação atual', 'Pessimista']);
    const [real, simulacao] = m!.linhas;
    for (const c of INDICADORES) assert.match(real.celulas[c], /\d|—/, `Cenário real sem ${c}`);
    assert.deepEqual(real.dif, {}, 'o cenário real não tem diferença contra si');
    assert.deepEqual([simulacao.celulas.preco, simulacao.celulas.custo, simulacao.celulas.velocidade], ['+5%', '-3%', '+10%']);
    for (const c of ['resultado', 'margem', 'vpl']) assert.match(simulacao.dif[c] ?? '', /^[+-]\d/, `simulação sem a diferença de ${c}`);

    // Preço −10%, obra +8%, vendas −30%, um por vez a partir do zero.
    const fora = ['-10%', '+8%', '-30%'];
    m!.porControle.forEach((p, i) => {
      const nome = ['preço', 'obra', 'vendas'][i];
      assert.equal(p.simulacao.celulas[['preco', 'custo', 'velocidade'][i]], fora[i], `${nome}: a linha não seguiu o controle`);
      assert.notEqual(p.simulacao.celulas.vpl, real.celulas.vpl, `${nome}: o VPL da simulação não mudou`);
      assert.ok(p.simulacao.dif.vpl, `${nome}: sem a diferença contra o real`);
      // Velocidade redistribui no tempo: o fim do acumulado pode coincidir com o real.
      if (i < 2) assert.ok(Math.abs(p.fimSimulado - p.fimReal) > 0.001, `${nome}: o gráfico não mudou`);
    });

    assert.equal(m!.graficoLinhas, 1, relato(a));
    assert.equal(m!.tabelasAntes, 0, 'o fluxo do cenário devia nascer fechado' + relato(a));
    assert.equal(m!.tabelasDepois, 1, 'o clique não abriu o fluxo do cenário' + relato(a));
    assert.equal(m!.alternarDepois, 'Recolher o fluxo', relato(a));
    assert.deepEqual(m!.slidersAposZerar, [0, 0, 0], '"Zerar" não levou os controles a 0' + relato(a));
    assert.deepEqual(m!.linhasAposZerar[1].dif, {}, 'diferença sobrou depois do Zerar');
    assert.deepEqual(
      INDICADORES.map((c) => m!.linhasAposZerar[1].celulas[c]), INDICADORES.map((c) => m!.linhasAposZerar[0].celulas[c]),
      'simulação zerada difere do cenário real',
    );
  }
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'caixa transbordou' + relato(a));
});

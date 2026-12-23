// Render das #1030 e #1031: no celular, as tabelas e listas que saíam cortadas
// sem rolagem ficam contidas — na largura da tela ou num scroller declarado.
//
// Quatro superfícies, cada uma com o seu caso:
//   · Tipologias (tabela editável de ~900px)          — `tipologias-celular`
//   · Receitas, tabela de alocação do Grupo (~970px)  — `grupo-badge-legado`
//   · Reconciliação com códigos longos                — `reconciliacao-celular`
//   · Faixas de cenários do Preliminar                — `cenarios-faixas`
// A medida é a lente de transbordo de CAIXA do harness: filho maior que o pai
// fora de um scroller declarado. O seletor de regime do imposto (`urbi-select`)
// não entra: o stub não reproduz a largura da opção mais longa, que é o que o
// alargava — fica declarado no corpo do PR como conferência na instância.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const LARGURAS = [390, 360];

for (const caso of ['tipologias-celular', 'grupo-badge-legado', 'reconciliacao-celular', 'cenarios-faixas']) {
  test(`celular (${caso}): nada sai da caixa fora de um scroller declarado`, { skip: pular ?? false }, async () => {
    const a = await verificarRender({ caso, larguras: LARGURAS });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
    assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
    assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
    assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
    assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
    assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
    if (caso === 'reconciliacao-celular') {
      for (const l of LARGURAS) {
        const f = (a.extra?.[String(l)] as any)?.fontes as string[];
        assert.equal(new Set(f).size, 1, `em ${l}px erro e alerta saem em corpos de texto diferentes: ${f}`);
      }
    }
  });
}

// Regiões monitoradas: a tabela passava da tela e a coluna de ações saía
// cortada. Hoje é um cartão por região, com a fileira de KPIs por cima.
test('celular (regioes-celular): KPIs e cartões das regiões cabem na tela', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'regioes-celular', larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'alguma caixa saiu do pai sem scroller' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of LARGURAS) {
    const m = a.extra?.[String(l)] as any;
    assert.deepEqual(m?.kpis.map((k: string) => k.replace(/^Última coleta=.*/, 'Última coleta')), [
      'Regiões monitoradas=2', 'Na coleta diária=1', 'Itens coletados em 30 dias=7', 'Última coleta', 'Itens nas últimas coletas=42',
    ], `em ${l}px a fileira de KPIs não chegou à tela`);
    assert.match(m?.kpis[3] ?? '', /=21\/12, \d\d:\d\d$/);
    assert.deepEqual(
      m?.cartoes.map((c: any) => [c.titulo, c.ativa, c.situacao, c.botoes]),
      [
        ['Plano Piloto e Sudoeste/DF', 'Ativa', 'ok', 3],
        ['Goiânia Setor Marista/GO', 'Pausada', 'sem fonte externa', 3],
      ],
      `em ${l}px os cartões das regiões não saíram como esperado`,
    );
    assert.match(m?.cartoes[0].data ?? '', /21\/12\/2026.*42 item/);
    assert.match(m?.cartoes[1].data ?? '', /^—/);
    // Curva só na região com série; a outra não desenha gráfico vazio. O eixo é a janela
    // inteira do servidor (07 a 22/12), com lacuna nos dias sem registro.
    const CURVA = `${Array.from({ length: 16 }, (_, i) => `${String(7 + i).padStart(2, '0')}/12`).join(',')}`
      + `=${Array.from({ length: 16 }, (_, i) => ({ 1: 3, 14: 4 } as Record<number, number>)[i] ?? 'lacuna').join(',')}`;
    assert.deepEqual(m?.cartoes.map((c: any) => c.curva), [[CURVA], []], `em ${l}px a curva`);
    assert.equal(m?.editarMarcado, false, `em ${l}px a edição abriu marcada numa região pausada`);
  }
});

// #984: a coluna Área aberta saiu. O caso guarda o valor nas duas tipologias (8 e 12 m²),
// para provar que a tela o ignora; colgroup, título, linha e total têm de concordar.
test('Tipologias: sem a coluna Área aberta, e a tabela continua alinhada', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'tipologias-celular', larguras: [1280, 390] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  for (const l of [1280, 390]) {
    const m = a.extra?.[String(l)] as any;
    assert.deepEqual(m?.titulos, ['Nome', 'Tipo', 'Área privativa', 'Dormitórios', 'Vagas', 'Unidades', 'Área total', ''], `em ${l}px`);
    assert.equal(m.colunas, 8, `em ${l}px o colgroup não acompanhou os títulos`);
    assert.deepEqual(m.celulas, [8, 8, 8], `em ${l}px alguma linha tem célula a mais ou a menos`);
    assert.deepEqual(m.valores, [[72, 2, 1, 80], [98, 3, 2, 30], []], `em ${l}px os campos editáveis`);
  }
});

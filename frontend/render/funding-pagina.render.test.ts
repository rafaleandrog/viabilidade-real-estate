// Render da página Funding nas três abas — a prova de FIAÇÃO que os testes de
// função pura não dão. Ver o topo de `casos/funding-pagina.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  contar, declaracoesOciosas, larguraComOverflowDeDocumento, naoDeclaradas, motivoParaPular, relato,
} from './apoio.js';

const pular = await motivoParaPular();

const LARGURAS = [1280, 900, 600];

test('Funding: três abas, com a tabela de operações, os KPIs e a estrutura de capital, em 0, 1 e 4 operações', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'funding-pagina', larguras: LARGURAS });

  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'algo estourou a caixa' + relato(a));
  assert.equal(contar(a, 'transbordoDeTexto'), 0, 'texto saltou para fora do quadro' + relato(a));
  assert.equal(contar(a, 'sobreposicao'), 0, 'duas caixas se sobrepuseram' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));

  for (const l of LARGURAS) {
    const x = a.extra?.[String(l)] as any;
    assert.ok(x, `o caso não devolveu a medida extra em ${l}px — \`medir()\` não rodou` + relato(a));
    const o = x.operacoes;
    // Aviso de saldo em aberto só quando a operação não quita; aqui a dívida de nove dígitos não quita.
    assert.deepEqual(o.blocos.filter((b: string) => b !== 'urbi-banner.saldo-em-aberto'),
      ['urbi-grid.kpis-funding', 'urbi-card.operacoes', 'urbi-prosa.aviso-regulatorio'], `a ordem dos blocos em ${l}px`);
    assert.deepEqual(o.kpis.map((k: string[]) => k[0]),
      ['Dívida total', 'Equity de terceiros', 'Dívida ÷ capital total', 'Exposição máxima (depois do funding)']);
    // Cartão de KPI: reais inteiros; percentual com uma casa.
    for (const i of [0, 1, 3]) assert.match(o.kpis[i][1], /^R\$ [\d.]+$/, o.kpis[i].join(': '));
    assert.match(o.kpis[2][1], /^\d{1,3},\d%$/);
    // Senioridade: dívida, antecipação, equity; o Financiamento à produção à parte.
    assert.deepEqual(o.linhas.map((r: any) => r.nome), ['Capital de giro', 'Cessão', 'Investidor com um nome bem comprido para testar a quebra']);
    assert.deepEqual(o.linhas[0], { tipo: 'Dívida / Capital de giro', nome: 'Capital de giro', valor: 'R$ 123.456.789,50', inicio: 'Mês específico · jan/27', taxa: '20,00% a.a.' });
    assert.deepEqual([o.linhas[1].valor, o.linhas[2].taxa], ['50,00% da carteira', '15,00%']);
    assert.deepEqual(o.fap, [{ tipo: 'Financiamento à produção', nome: 'Plano empresário', valor: '80,00% do custo', inicio: 'Obra (Cronograma)', taxa: '12,50% a.a.' }]);
    assert.equal(o.colunasIguais, true, 'a linha do Financiamento à produção não alinha com a tabela');
    assert.deepEqual(o.abas, ['Operações', 'Financiamento à produção', 'Estrutura de capital'], 'a barra de abas do Funding');
    assert.equal(o.escolhida, false, 'uma operação nasceu escolhida');
    for (const [tema, medidas] of Object.entries(x.temas) as [string, any[]][]) {
      for (const m of medidas) assert.ok(m.scroll <= m.client, `transbordo em ${l}px, tema ${tema}: ${JSON.stringify(m)}`);
    }

    assert.deepEqual(x.avisos, ['financiamento-producao', 'estrutura', 'operacoes'], 'a troca de aba não avisou quem navega');
    assert.deepEqual(x.abas['financiamento-producao'].paineis, ['financiamento-producao']);
    assert.equal(x.abas['financiamento-producao'].cards[0], 'financiamento');
    assert.deepEqual(x.abas.estrutura, { paineis: ['estrutura'], cards: ['estrutura', 'camadas'] });
    assert.deepEqual(x.abas.operacoes, { paineis: ['operacoes'], cards: ['operacoes'] });

    assert.deepEqual(x.gaps, {
      'financiamento-producao': ['16px'], estrutura: ['16px'], operacoes: ['16px'],
      contrato: ['Nome', 'Taxa', 'Exposição mín. p/ liberação', '% do custo financiado'],
    }, 'um bloco perdeu o vão de 16px, ou o Nome saiu da fileira dos campos do contrato');

    assert.deepEqual(x.estudos.zero, {
      linhas: [], fap: false, vazia: 'Nenhuma operação de funding. O Fluxo de Caixa é igual ao Livre.',
      kpis: ['R$ 0', 'R$ 0', '0,0%', x.estudos.zero.kpis[3]],
      camadas: 1, partes: ['Incorporador — resíduo de caixa'], campos: x.estudos.zero.campos,
    });
    assert.ok(x.estudos.zero.campos >= 3, 'desligado, os campos do Financiamento à produção somem');
    assert.deepEqual(x.estudos.uma.linhas, ['1']);
    assert.equal(x.estudos.uma.fap, false, 'desligado, o Financiamento à produção não tem linha');
    assert.equal(x.estudos.uma.camadas, 2);
    assert.deepEqual(x.estudos.uma.partes, ['Incorporador — resíduo de caixa (depois do funding)', 'Capital de giro (Dívida)']);
    assert.deepEqual(x.antigos, ['operacoes', 'operacoes'], 'endereço antigo não abriu Operações');
  }
});

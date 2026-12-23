// "Salvar alterações" em Custos e em Tipologias (#1167): nada sai antes do clique, o
// clique grava só o que mudou, e os totais da tela seguem o digitado enquanto a faixa
// mostra o que está salvo. Os roteiros moram em `casos/custos-tipologias-salvar.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const SALVAS = 'sucesso: Alterações salvas.';
const OUTRAS = ' As outras alterações foram salvas.';

test('Custos e Tipologias gravam pelo "Salvar alterações"', { skip: pular ?? false }, async (t) => {
  const a = await verificarRender({ caso: 'custos-tipologias-salvar', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], relato(a));
  const m = a.extra?.['1280'] as any;
  const roteiros: Record<string, (x: any) => void> = {
    cincoCampos(x) {
      assert.deepEqual([x.aoAbrir.escritas, x.aoAbrir.botao], [0, 'desligado']);
      assert.deepEqual([x.digitado.escritas, x.digitado.botao], [0, 'ligado'], 'digitar gravou, ou o botão não ligou');
      assert.deepEqual(x.salvo, { aviso: SALVAS, gravados: [
        'custos/3 {"orcamento_valor":350000.5,"orcamento_valor_canonico":350000.5,"curva_id":21}',
        'custos/4 {"orcamento_valor":4.5,"orcamento_valor_canonico":2271060}',
        'custos/7 {"inicio_mes":6,"duracao_meses":8}',
      ] });
      // 300.000 + 5% viram 350.000,50 + 4,5% de 50.468.000.
      assert.equal(x.antes.total, 'R$ 2.823.400,00');
      assert.equal(x.digitado.total, 'R$ 2.621.060,50');
      assert.match(x.antes.consolidado.join(), /R\$\/m² privativo R\$ 569,23/);
      assert.match(x.digitado.consolidado.join(), /R\$\/m² privativo R\$ 528,44/);
      assert.equal(x.digitado.faixa, x.aoAbrir.faixa, 'a faixa mostra o salvo');
      assert.notEqual(x.depois.faixa, x.aoAbrir.faixa);
      assert.deepEqual([x.depois.botao, x.depois.total], ['desligado', x.digitado.total]);
      assert.deepEqual(x.eventos, [['custos']]);
    },
    comFoco(x) {
      assert.equal(x.focado, 'INPUT');
      assert.deepEqual(x.salvo, { gravados: ['tipologias/2 {"area_privativa_m2":65.45}'], aviso: SALVAS });
      assert.equal(x.botao, 'desligado');
    },
    recusa(x) {
      const pedido = 'custos/3 {"orcamento_valor":777000,"orcamento_valor_canonico":777000}';
      assert.deepEqual(x.recusado, { gravados: [pedido, 'custos/7 {"inicio_mes":6}'],
        aviso: 'erro: Não foi salvo: Marketing & Publicidade (Diretos) (Orçamento fora do limite).' + OUTRAS });
      assert.deepEqual(x.depois, { botao: 'ligado', naTela: 777000, outra: false,
        pendente: { orcamento_valor: 777000, orcamento_valor_canonico: 777000 } });
      assert.deepEqual(x.aceito, { gravados: [pedido], aviso: SALVAS });
      assert.equal(x.botao, 'desligado');
    },
    mesInvalido(x) {
      const motivo = 'Outro, Seguro (Indiretos) (informe um número inteiro a partir de 1).';
      assert.deepEqual(x.vazia, { gravados: ['custos/7 {"inicio_mes":0}'], aviso: 'erro: Não foi salvo: ' + motivo + OUTRAS });
      assert.deepEqual(x.resta, { duracao_meses: null });
      assert.deepEqual(x.zero, { gravados: [], aviso: 'erro: Não foi salvo: ' + motivo });
      assert.deepEqual(x.semQuantidade.gravados, ['tipologias/1 {"area_privativa_m2":33.25}']);
      assert.match(x.semQuantidade.aviso, /Tipologia Studio \(informe a quantidade de unidades\)/);
    },
    criadaEEditada(x) {
      assert.deepEqual(x.criou, { escritas: ['POST'], avisos: ['sucesso: Custo adicionado.'], botao: 'desligado' });
      assert.deepEqual(x.salvo.gravados, ['custos/900 {"categoria":"Stand de vendas","orcamento_valor":90000,"orcamento_valor_canonico":90000}']);
      assert.deepEqual(x.tipologia.gravados, ['tipologias/901 {"nome":"Cobertura","quantidade":4}']);
      assert.ok(x.avisos.includes('sucesso: Tipologia adicionada.'));
    },
    removidaComMudanca(x) {
      assert.deepEqual(x.custo, { antes: 'ligado', depois: 'desligado', naTela: false, escritas: ['/estudos/4242/avancado/custos/8/remover'] });
      assert.deepEqual(x.tipologia, { botao: 'desligado', linhas: 1 });
      assert.deepEqual(x.avisos, ['sucesso: Custo removido.', 'sucesso: Tipologia removida.']);
      assert.deepEqual(x.jaRemovida, { naTela: false, aviso: 'sucesso: Custo removido.' });
    },
    removidaPorOutraPessoa(x) {
      const perdida = ': a linha foi removida, e a mudança nela foi descartada.';
      assert.equal(x.custo.aoSalvar.aviso, 'alerta: Outro, Topografia (Terreno)' + perdida);
      assert.equal(x.custo.botao, 'desligado');
      // As cinco sub-abas releem; o aviso é um só.
      assert.deepEqual(x.aoReler, { avisos: ['alerta: Preço, Permuta financeira (Terreno)' + perdida], botao: 'desligado' });
      assert.equal(x.tipologia.aviso, 'alerta: Tipologia 2 dorms' + perdida);
      assert.equal(x.botao, 'desligado');
    },
    custoComTipologiaMudada(x) {
      // A tipologia vai antes: a quantidade nova já existe quando a permuta é conferida.
      assert.deepEqual(x.juntas, { aviso: SALVAS,
        gravados: ['tipologias/2 {"quantidade":90}', 'custos/5 {"permuta_tipologia_id":2,"permuta_quantidade":85}'] });
      assert.match(x.removida.aviso, /Preço, Permuta física \(Terreno\) \(A tipologia da permuta não existe neste estudo\)/);
      assert.deepEqual(x.resta, { permuta_tipologia_id: 1 });
    },
    durante(x) {
      assert.deepEqual(x.primeiro.gravados, ['custos/7 {"inicio_mes":6}']);
      assert.deepEqual(x.depois, { salvoNaTela: 6, naTela: 9, botao: 'ligado' });
      assert.deepEqual(x.segundo.gravados, ['custos/7 {"inicio_mes":9}']);
      assert.equal(x.botao, 'desligado');
    },
    semReleitura(x) {
      assert.deepEqual(x, { custos: ['fev/28 24 meses', 'desligado'], tipologias: [91, 'desligado'] });
    },
    criadaDuranteALeitura(x) {
      assert.deepEqual(x, { naTela: true, pendente: { orcamento_valor: 5, orcamento_valor_canonico: 5 }, avisos: ['sucesso: Custo adicionado.'] });
    },
    trocarDePagina(x) {
      assert.deepEqual([x.custos, x.nome, x.escritas, x.botao], [3.75, 'Studio garden', 0, 'ligado']);
      assert.deepEqual(x.salvo.gravados, ['tipologias/1 {"nome":"Studio garden"}', 'custos/4 {"orcamento_valor":3.75,"orcamento_valor_canonico":1892550}']);
    },
    impostoECustos(x) {
      // 1% da receita: o RET digitado (4% para 10%) já muda a base na tela.
      assert.deepEqual([x.antes, x.comImposto], ['R$ 484.492,80', 'R$ 454.212,00']);
      assert.deepEqual(x.salvo, { aviso: SALVAS, gravados: ['parametros {"ret_pct":10}', 'custos/10 {"orcamento_valor":2,"orcamento_valor_canonico":908424}'] });
    },
    totaisDasTipologias(x) {
      assert.equal(x.antes.rodape, 'Total 80 120 6.040 m²');
      assert.deepEqual([x.digitado.rodape, x.digitado.linha, x.digitado.faixaIgual], ['Total 80 130 6.465 m²', '1.625 m²', true]);
      assert.match(x.digitado.aviso, /Studio: 50 de 50/);
      assert.deepEqual([x.devolta, x.escritas], [{ rodape: x.antes.rodape, botao: 'desligado' }, 0]);
    },
    voltarAtras(x) {
      assert.deepEqual(x.unidade, { trocada: true, devolta: false }, 'voltar à unidade e ao valor gravados deixou mudança pendente');
      assert.deepEqual(x.ancorada, { inicio: 'fev/28', duracao: '24 meses', pendente: { cronograma_evento: 'obra' } });
      assert.deepEqual(x.naFase, { inicio: 'mar/28', duracao: '10 meses' });
      assert.deepEqual(x.solta, { inicio: 3, pendente: false });
      assert.deepEqual(x.trava, { antes: 'obra', depois: 'Obra' }, 'a Construção na Obra trava só depois de salva');
      assert.deepEqual(x.permuta, { pendente: false, valor: 9_000_000 });
    },
    semBase(x) {
      assert.deepEqual(x.pendente, [{ orcamento_valor: 7 }, { orcamento_valor: 6 }], 'o digitado sumiu porque a base é zero');
      assert.equal(x.devolta, false);
      assert.deepEqual(x.salvo, { aviso: SALVAS, gravados: ['custos/12 {"orcamento_valor":7}'] });
    },
    criadaAntesDaTroca(x) {
      assert.deepEqual(x, [false, false], 'a linha criada num estudo entrou na lista de outro');
    },
    grupoCriadoAntesDaTroca(x) {
      assert.match(x.semTroca.gravado, /\/fases\/950 .*"componentes"/);
      assert.equal(x.comTroca.gravado, x.semTroca.gravado, 'o plano do Grupo saiu com o cronograma ou os juros de outro estudo');
      assert.deepEqual([x.semTroca.entrou, x.comTroca.entrou], [true, false]);
    },
    loteamento(x) {
      assert.deepEqual(x.salvo.gravados, ['tipologias/1 {"area_privativa_m2":250.75,"quantidade":41}', 'custos/1 {"orcamento_valor":0,"orcamento_valor_canonico":0}']);
      assert.equal(x.botao, 'desligado');
    },
    soLeitura(x) {
      assert.deepEqual(x, { habilitados: [], lidos: 18, escritas: 0, pendente: false });
    },
    trocarDeEstudo(x) {
      assert.deepEqual(x, { custo: 9_000_000, unidades: 40, pendenteNoPrimeiro: true, noSegundo: false });
    },
  };
  assert.deepEqual(Object.keys(m).sort(), Object.keys(roteiros).sort());
  for (const [nome, conferir] of Object.entries(roteiros)) {
    await t.test(nome, () => { assert.equal(m[nome].erro, undefined); conferir(m[nome]); });
  }
});

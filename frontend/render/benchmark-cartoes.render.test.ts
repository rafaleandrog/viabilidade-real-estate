// Render da aba Benchmark (R18 · fase 14.2). Ver `casos/benchmark-cartoes.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import {
  contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato, textosInvisiveis, tokensSemValor,
} from './apoio.js';
import { montarMedidor } from '../medidor-faixas.js';

const pular = await motivoParaPular();
const LARGURAS = [1360, 900, 390];

async function medir(caso: string) {
  const a = await verificarRender({ caso, larguras: LARGURAS });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop não reproduzida e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa' + relato(a));
  assert.equal(contar(a, 'transbordoDeCaixa'), 0, 'caixa filha passou do pai' + relato(a));
  assert.equal(contar(a, 'sobreposicao'), 0, 'caixas sobrepostas' + relato(a));
  assert.equal(contar(a, 'corte'), 0, 'conteúdo cortado' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  // `--urbi-abas-aba-cor-ativa` é token do próprio `urbi-abas`, fora do espelho.
  assert.deepEqual(tokensSemValor(a).filter((t) => !JSON.stringify(t).includes('--urbi-abas-aba-cor-ativa')), [], relato(a));
  assert.deepEqual(textosInvisiveis(a), [], relato(a));
  return a.extra?.['1360'] as any;
}

const COR = { erro: 'var(--cor-erro)', alerta: 'var(--cor-alerta)', sucesso: 'var(--cor-sucesso)' };

test('Benchmark: um cartão por meta, com o medidor nas faixas gravadas e a agulha na meta', { skip: pular ?? false }, async () => {
  const m = await medir('benchmark-cartoes');
  assert.deepEqual(m.inicial.map((c: any) => c.titulo), ['Margem líquida', 'Custo obras / VGV', 'ROI', 'Resultado final']);
  assert.deepEqual(m.inicial[0].medidor, {
    rotulo: 'Meta: 18%', min: 0, max: 40, valor: 18, formato: 'porcentagem',
    faixas: [{ ate: 12, cor: COR.erro }, { ate: 20, cor: COR.alerta }, { ate: 40, cor: COR.sucesso }],
  });
  // O desenho é o de `montarMedidor`, a função que o Resumo chama.
  const doResumo = montarMedidor({ regra_comparacao: 'nao_exceder', valor: 35, medidor_min: 0, medidor_faixa1_ate: 30, medidor_faixa2_ate: 45, medidor_max: 60 }, 35)!;
  assert.deepEqual(m.inicial[1].medidor.faixas, doResumo.faixas);
  assert.deepEqual(m.inicial.map((c: any) => c.aviso), [null, null, 'Meta fora da escala', null]);
  assert.equal(m.inicial[3].medidor, null, 'sem os quatro limites não há medidor');
  assert.match(m.inicial[3].texto, /Sem medidor/);
  assert.deepEqual(m.linhasSensibilidade, ['preco', 'permuta_fisica', 'permuta_financeira', 'custo_obras', 'velocidade']);

  // Redesenha com a gravação pendente; fora de ordem some; recusada, volta ao gravado.
  assert.deepEqual(m.antesDeSalvar.faixas.map((f: any) => f.ate), [15, 20, 40]);
  assert.equal(m.foraDeOrdem, null);
  assert.deepEqual(m.depoisDaRecusa.faixas.map((f: any) => f.ate), [15, 20, 40]);

  // Cada campo grava só a própria coluna, com o nome de sempre.
  assert.deepEqual(m.gravacoes, [
    { rota: '/benchmarks/1', corpo: { medidor_faixa1_ate: 15 } },
    { rota: '/benchmarks/1', corpo: { medidor_faixa1_ate: 99 } },
    { rota: '/benchmarks/2', corpo: { valor: 1 } },
    { rota: '/benchmarks/2', corpo: { medidor_min: 2 } },
    { rota: '/benchmarks/2', corpo: { medidor_faixa2_ate: 3 } },
    { rota: '/benchmarks/2', corpo: { medidor_max: null } },
    { rota: '/benchmarks/2', corpo: { regra_comparacao: 'atingir_ou_superar' } },
  ]);

  assert.equal(m.troca.leituras[0], '/benchmarks?tipo_empreendimento=incorporacao');
  assert.ok(m.troca.leituras.includes('/benchmarks?tipo_empreendimento=loteamento'));
  assert.equal(m.troca.vazou, false, 'o evento do seletor chegou ao urbi-abas do Painel');
  assert.equal(m.troca.cartoes, 0);
  assert.equal(m.troca.vazio, true);
});

test('Benchmark em leitura: números e medidores, nenhum campo nem botão', { skip: pular ?? false }, async () => {
  const m = await medir('benchmark-cartoes-leitura');
  assert.deepEqual(m.escrita, { campos: 0, botoes: 0 });
  assert.equal(m.inicial[0].medidor.rotulo, 'Meta: 18%');
  assert.match(m.inicial[1].texto, /Regra não exceder Mín 0% Faixa 1 até 30% Faixa 2 até 45% Máx 60%/);
  assert.match(m.inicial[3].texto, /Mín —/);
});

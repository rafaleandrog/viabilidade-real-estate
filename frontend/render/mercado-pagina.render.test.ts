// Render da página Análise de mercado com o Apelo dentro (Rodada 18, fase 12).
// Prova a fiação até a tela, o que `frontend/mercado-leitura.test.ts` (função
// pura) não alcança: a página monta os dois blocos do Apelo com o que está
// gravado, e os botões de escrita só existem para quem edita.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

interface Medida {
  local?: string; falhas: string[];
  apelo: Record<'antes' | 'depois', { falha: string; vazio: boolean; botoes: string[] }[]>;
  frase: string | null; notaGeral: number | null; escala: { min: number; max: number; faixas: string[] } | null; fatores: string[]; vazioApelo: boolean;
  botoesApelo: string[]; botoesFontes: string[]; botoesPagina: string[]; fontes: string[]; abrir: string[];
  macro: string[]; coletas: number[];
  medidorPreco: { rotulo: string; min: number; max: number; valor: number; faixas: number } | null; textoPreco: string;
  coletar: { antes: string; depois: string; carregando: boolean; solto: boolean; pedidos: string[]; avisos: string[] };
}

async function medir(caso: string): Promise<{ m: Medida; a: any }> {
  const a = await verificarRender({ caso, larguras: [900] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const m = a.extra?.['900'] as Medida | undefined;
  assert.ok(m, 'o caso não devolveu a medida extra' + relato(a));
  return { m: m!, a };
}

test('Mercado: estudo com Apelo mostra a nota, os fatores e as fontes gravadas', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina');
  assert.equal(m.notaGeral, 80, 'a nota geral gravada (4,2), de 0 a 100' + relato(a));
  assert.deepEqual(m.fatores, ['Localização=90 de 100', 'Concorrência=53 de 100 (alerta)', 'Demanda=—'],
    'um KPI por fator; nota ausente é "—", nunca zero' + relato(a));
  assert.deepEqual(m.escala, { min: 0, max: 100, faixas: ['38 var(--cor-erro)', '63 var(--cor-alerta)', '100 var(--cor-sucesso)'] },
    'o medidor e as faixas de cor na escala de 0 a 100' + relato(a));
  assert.deepEqual(m.fontes, ['estudo.pdf|Mercado|estudo.pdf', 'Anúncios da região|Anúncios|Só texto',
    'base.xlsx|Mercado|base.xlsx', 'venceu.pdf|Mercado|venceu.pdf', 'falhou.pdf|Mercado|falhou.pdf'],
    'as fontes anexadas, a de só texto incluída' + relato(a));
  assert.deepEqual(m.abrir, [
    'Abrir > /u/7?token=t _blank noopener,noreferrer', 'Só texto',
    'Baixar > /u/9?token=t&download=true _blank noopener,noreferrer',
    'Arquivo indisponível', 'Não abriu agora',
  ], 'cada fonte abre, ou diz por que não, sem repetir o nome que a coluna Fonte já traz' + relato(a));
  assert.ok(m.frase?.includes('apelo comercial de 80 de 100'), 'a frase de leitura cita o apelo' + relato(a));
  assert.ok(m.frase?.includes('acima'), 'a frase compara com o preço de mercado gravado' + relato(a));
  assert.deepEqual(m.macro, ['IPCA (12m)=4,5%', 'Selic=—', 'INCC (12m)=—', 'Focus · IPCA=—', 'Focus · Selic=—'],
    'macro com valor e fonte aparece; o resto é "—"' + relato(a));
  assert.deepEqual(m.coletas, [2], 'a tabela de coletas tem as linhas' + relato(a));
});

test('Mercado: quem edita vê Recalcular e Adicionar fonte', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina');
  assert.deepEqual(m.botoesApelo, ['Recalcular'], a && relato(a));
  assert.ok(m.botoesFontes.includes('Adicionar fonte'), 'Adicionar fonte' + relato(a));
  assert.ok(m.botoesPagina.some((t) => t.includes('Refazer')), 'Refazer análise' + relato(a));
});

test('Mercado: quem só lê vê tudo e nenhum botão de escrita', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina-leitura');
  assert.equal(m.notaGeral, 80, 'a nota aparece' + relato(a));
  assert.equal(m.fontes.length, 5, 'as fontes aparecem' + relato(a));
  assert.deepEqual(m.botoesApelo, [], 'sem Recalcular' + relato(a));
  assert.deepEqual(m.botoesFontes, [], 'sem Adicionar fonte nem Remover' + relato(a));
  assert.deepEqual(m.botoesPagina, [], 'sem Analisar nem Coletar' + relato(a));
});

test('Mercado: estudo sem Apelo e sem análise mostra o estado vazio, sem zero', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina-vazio');
  assert.equal(m.vazioApelo, true, 'estado vazio do Apelo' + relato(a));
  assert.equal(m.local, 'Setor Leste, Cidade A/DF', 'sem análise nem região, a localidade do terreno' + relato(a));
  assert.equal(m.notaGeral, null, 'nenhuma nota inventada' + relato(a));
  assert.deepEqual(m.fatores, [], 'nenhum fator' + relato(a));
  assert.deepEqual(m.fontes, [], 'nenhuma fonte' + relato(a));
  assert.ok(m.macro.every((t) => t.endsWith('=—')), 'macro só com "—"' + relato(a));
  assert.match(m.textoPreco, /Vincule o estudo a uma região monitorada para ver a faixa/, m.textoPreco);
  assert.doesNotMatch(m.textoPreco, /amostra insuficiente/, 'sem região não há amostra para julgar');
});

test('Mercado: medidor de preço com a faixa coletada na região', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina');
  assert.deepEqual([m.medidorPreco?.min, m.medidorPreco?.max, m.medidorPreco?.faixas], [6150, 9980, 1], 'o arco vai do menor ao maior' + relato(a));
  assert.ok((m.medidorPreco?.valor ?? 0) > 0, 'a agulha é o preço do projeto' + relato(a));
  assert.match(m.textoPreco, /Menor preço coletado R\$\s?6\.150,00/, m.textoPreco);
  assert.match(m.textoPreco, /Maior preço coletado R\$\s?9\.980,00/, m.textoPreco);
  assert.match(m.textoPreco, /5 itens com preço/, m.textoPreco);
  assert.equal(m.medidorPreco?.rotulo, 'Preço do projeto na faixa da região (R$/m²)');
  assert.match(m.textoPreco, /Preço acima da faixa coletada/, m.textoPreco);
  assert.doesNotMatch(m.textoPreco, /amostra insuficiente/, m.textoPreco);
});

test('Mercado: com menos de três itens com preço o medidor sai sem faixa e diz por quê', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina-sem-faixa');
  assert.deepEqual([m.medidorPreco?.min, m.medidorPreco?.faixas], [0, 0], 'arco neutro' + relato(a));
  assert.ok((m.medidorPreco?.valor ?? 0) > 0, 'a agulha continua no preço do projeto' + relato(a));
  assert.match(m.textoPreco, /amostra insuficiente/, m.textoPreco);
  assert.equal(m.medidorPreco?.rotulo, 'Preço do projeto (R$/m²)');
  assert.doesNotMatch(m.textoPreco, /preço coletado/, m.textoPreco);
});

test('Mercado: falha ao ler a análise não vira "amostra insuficiente" nem convite a vincular', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina-erro');
  assert.deepEqual(m.falhas, ['Não foi possível ler a análise de mercado. Falha.Tentar de novo'], relato(a));
  assert.doesNotMatch(m.textoPreco, /amostra insuficiente|Vincule o estudo/, m.textoPreco);
});

test('Mercado: "Coletar agora" pede uma coleta, mostra o resultado e relê lista, data e faixa', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina-coletar');
  assert.ok(m.botoesPagina.includes('Coletar agora'), relato(a));
  assert.equal(m.coletar.antes, 'Esta região ainda não foi coletada.');
  assert.deepEqual(m.coletar.pedidos, ['POST /estudos/1/analise-mercado/coletar'], 'o segundo clique não pede outra coleta');
  assert.deepEqual([m.coletar.carregando, m.coletar.solto], [true, true], 'carregando durante, solto depois');
  assert.deepEqual(m.coletar.avisos, ['sucesso: 1 item coletado']);
  assert.match(m.coletar.depois, /^Última coleta: 22\/12\/2026, \d{2}:\d{2} · 1 item coletado$/);
  assert.deepEqual(m.coletas, [3], 'a lista foi relida' + relato(a));
  assert.equal(m.medidorPreco?.min, 5000, 'a faixa de preço foi relida' + relato(a));
});

test('Mercado: coleta sem fonte externa mostra o motivo, não sucesso', { skip: pular ?? false }, async () => {
  const { m } = await medir('mercado-pagina');
  assert.deepEqual(m.coletar.avisos, ['erro: Sem fonte de busca configurada.']);
});

test('Mercado: região com a coleta desligada não oferece "Coletar agora"', { skip: pular ?? false }, async () => {
  const { m } = await medir('mercado-pagina-pausada');
  assert.ok(!m.botoesPagina.includes('Coletar agora'));
  assert.match(m.coletar.antes, /A coleta desta região está desligada/);
});

test('Mercado: falha ao ler o Apelo não vira "nenhuma fonte", e "Tentar de novo" relê', { skip: pular ?? false }, async () => {
  const { m, a } = await medir('mercado-pagina-apelo-ilegivel');
  assert.equal(m.apelo.antes.length, 2, relato(a));
  for (const bloco of m.apelo.antes) {
    assert.match(bloco.falha, /^Não foi possível ler/, relato(a));
    assert.equal(bloco.vazio, false, 'nem estado vazio nem tabela vazia' + relato(a));
    assert.deepEqual(bloco.botoes, ['Tentar de novo'], 'sem Recalcular nem Adicionar fonte sobre o que não foi lido');
  }
  assert.deepEqual(m.apelo.depois.map((b) => b.falha), ['', ''], 'a releitura tira o aviso');
  assert.equal(m.notaGeral, 80, 'a nota gravada apareceu' + relato(a));
  assert.equal(m.fontes.length, 5, 'as fontes gravadas apareceram' + relato(a));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fraseDeLeitura, fatoresDoApelo, linhasDeFontes, linhasDeColetas, dataCurta, numeroOuNulo,
  medidorDePreco, resultadoDaColeta, ultimaColeta, notaApeloExibida, notaApeloFmt, NOTA_CRITICA_APELO, NOTA_ALERTA_APELO, NOTA_MAXIMA_APELO,
} from './mercado-leitura.js';

const texto = (t: { texto: string }[] | null) => t?.map((x) => x.texto).join('') ?? null;

test('frase de leitura: só com o que está gravado', () => {
  assert.equal(fraseDeLeitura(null, null, null), null, 'sem dado a frase não aparece');
  assert.equal(fraseDeLeitura(null, 8000, null), null);
  const completa = texto(fraseDeLeitura(8108, 7640, 4.2))!;
  assert.match(completa, /^O projeto está a R\$.*8\.108,00\/m², 6,1% acima do preço médio de mercado da região, com apelo comercial de 80 de 100\.$/);
  assert.match(texto(fraseDeLeitura(7000, 7640, null))!, /abaixo/);
  assert.equal(texto(fraseDeLeitura(8000, null, null))!.includes('mercado'), false, 'sem mercado, sem comparação');
  assert.equal(texto(fraseDeLeitura(null, null, 3))!, 'O apelo comercial do projeto é de 50 de 100.');
  assert.equal(texto(fraseDeLeitura(null, null, 1))!, 'O apelo comercial do projeto é de 0 de 100.', 'a pior nota é zero, e zero aparece');
});

test('nota do apelo: gravada de 1 a 5, exibida de 0 a 100', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(notaApeloExibida), [0, 25, 50, 75, 100]);
  assert.deepEqual([4.2, '4.2', 4.6, 3.1].map(notaApeloExibida), [80, 80, 90, 53], 'texto do banco vale como número');
  assert.deepEqual([null, undefined, '', 'ótimo', NaN].map(notaApeloExibida), [null, null, null, null, null],
    'ausente é ausente, nunca zero');
  assert.deepEqual([0, 0.9, 5.1, 9, -1, Infinity].map(notaApeloExibida), [null, null, null, null, null, null],
    'fora de 1 a 5 não vira 0 nem 100');
  assert.equal(notaApeloFmt(0), '—');
  assert.equal(fraseDeLeitura(null, null, 9), null, 'nota inválida não entra na frase');
  assert.equal(texto(fraseDeLeitura(8000, null, 0))!.includes('apelo'), false);
  assert.deepEqual(fatoresDoApelo({ resultado: { fatores: [{ nome: 'A', nota_consolidada: 0 }] } }),
    [{ nome: 'A', nota: '—', alerta: false }], 'nota inválida não acende o alerta');
  assert.equal(notaApeloFmt(4.2), '80 de 100');
  assert.equal(notaApeloFmt(null), '—');
});

test('nota do apelo: a faixa de cor de cada nota não muda com a escala', () => {
  assert.deepEqual([NOTA_CRITICA_APELO, NOTA_ALERTA_APELO, NOTA_MAXIMA_APELO], [38, 63, 100]);
  const faixa = (v: number, cortes: number[]) => cortes.findIndex((c) => v <= c);
  let anterior = -1;
  for (let d = 10; d <= 50; d++) {
    const exibida = notaApeloExibida(d / 10)!;
    assert.ok(exibida > anterior, `${d / 10}: notas gravadas diferentes saem diferentes, na mesma ordem`);
    anterior = exibida;
    assert.equal(faixa(exibida, [NOTA_CRITICA_APELO, NOTA_ALERTA_APELO, NOTA_MAXIMA_APELO]), faixa(d / 10, [2.5, 3.5, 5]), `${d / 10}`);
    const [f] = fatoresDoApelo({ resultado: { fatores: [{ nome: 'A', nota_consolidada: d / 10 }] } });
    assert.equal(f.alerta, d / 10 < 3.5, `alerta em ${d / 10}`);
  }
});

test('fatores do apelo: nota ausente é null, não zero', () => {
  const f = fatoresDoApelo({ resultado: { fatores: [
    { nome: 'A', nota_consolidada: 4.6 }, { nome: 'B', nota_consolidada: 3.1 }, { nome: 'C', nota_consolidada: null },
    { nome: 'D', nota_consolidada: '' },
  ] } });
  assert.deepEqual(f.map((x) => [x.nota, x.alerta]), [['90 de 100', false], ['53 de 100', true], ['—', false], ['—', false]]);
  assert.deepEqual(fatoresDoApelo(null), []);
});

test('fontes do apelo: nome, tipo e arquivo', () => {
  const l = linhasDeFontes([
    { id: 1, tipo_dado: 'mercado', nome_arquivo: 'e.pdf', documento: 'd' },
    { id: 2, tipo_dado: 'anuncios', texto_adicional: 'Anúncios da região', documento: null },
    null,
  ]);
  assert.deepEqual(l.map((x) => [x.fonte, x.tipo, x.arquivo]),
    [['e.pdf', 'Mercado', 'e.pdf'], ['Anúncios da região', 'Anúncios', 'Só texto']]);
  assert.deepEqual(linhasDeFontes(undefined), []);
});

test('coletas: preço por m² ausente é null; data curta', () => {
  const l = linhasDeColetas([
    { titulo: 'A', tipo: 'anuncio', data_coleta: '2026-12-10', preco_m2: 7900 },
    { titulo: 'B', tipo: 'noticia', data_coleta: '2026-12-09' },
    { titulo: 'C', tipo: 'anuncio', bruto: { preco_m2: '' } },
  ]);
  assert.deepEqual(l.map((x) => [x.tipo, x.precoM2, x.coleta]),
    [['Anúncio', 7900, '10/12/2026'], ['Notícia', null, '09/12/2026'], ['Anúncio', null, '']]);
  assert.equal(dataCurta('hoje'), 'hoje');
  assert.equal(numeroOuNulo(''), null);
  assert.equal(numeroOuNulo(0), 0);
});

test('medidor de preço: arco do menor ao maior preço da região, agulha no projeto', () => {
  const faixa = { menor: 6150, maior: 9980, itens: 5 };
  const m = medidorDePreco(8108, faixa);
  assert.deepEqual([m.min, m.max, m.valor, m.fora], [6150, 9980, 8108, null]);
  assert.deepEqual(m.faixas, [{ ate: 9980, cor: 'var(--cor-info)' }]);
  assert.deepEqual(m.faixa, faixa);
  assert.equal(medidorDePreco(8107.996, faixa).valor, 8108, 'o centro do medidor sai em centavos, como o texto');
  assert.equal(medidorDePreco(12000, faixa).fora, 'acima');
  assert.equal(medidorDePreco(5000, faixa).fora, 'abaixo');
});

test('medidor de preço: sem faixa o arco é neutro; sem preço não há marcador', () => {
  for (const f of [null, undefined, {}, { menor: null, maior: null, itens: 2 }, { menor: 7000, maior: null }]) {
    const m = medidorDePreco(8108, f);
    assert.deepEqual([m.min, m.max, m.faixas, m.faixa, m.fora], [0, 16216, [], null, null]);
  }
  assert.equal(medidorDePreco(null, { menor: 6150, maior: 9980, itens: 5 }).valor, null);
  const iguais = medidorDePreco(8108, { menor: 8000, maior: 8000, itens: 3 });
  assert.ok(iguais.min < iguais.max, 'o primitivo recusa min >= max');
  assert.deepEqual([iguais.faixa?.menor, iguais.fora], [8000, 'acima'], 'a faixa de um preço só continua dita');
});

test('#1120 resultado da coleta: itens, motivo gravado ou falha sem motivo', () => {
  assert.deepEqual(resultadoDaColeta('ok', 1, ''), { texto: '1 item coletado', ok: true });
  assert.deepEqual(resultadoDaColeta('ok', '7', ''), { texto: '7 itens coletados', ok: true });
  assert.deepEqual(resultadoDaColeta('ok', 0, 'Nada novo'), { texto: 'Nada novo', ok: true });
  assert.deepEqual(resultadoDaColeta('sem_fonte_externa', 0, 'Sem fonte'), { texto: 'Sem fonte', ok: false });
  assert.deepEqual(resultadoDaColeta('erro', 0, null), { texto: 'A coleta não foi concluída', ok: false });
});

test('#1120 última coleta: só com data legível', () => {
  assert.equal(ultimaColeta(null), null);
  assert.equal(ultimaColeta({ ultima_coleta_em: null }), null);
  const u = ultimaColeta({ ultima_coleta_em: '2026-12-22T12:00:00Z', ultima_coleta_status: 'ok', ultima_coleta_itens: 2 });
  assert.match(u!.quando, /^22\/12\/2026, \d{2}:\d{2}$/);
  assert.equal(u!.resultado, '2 itens coletados');
});

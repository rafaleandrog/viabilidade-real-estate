import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fraseDeLeitura, fatoresDoApelo, linhasDeFontes, linhasDeColetas, dataCurta, numeroOuNulo,
} from './mercado-leitura.js';

const texto = (t: { texto: string }[] | null) => t?.map((x) => x.texto).join('') ?? null;

test('frase de leitura: só com o que está gravado', () => {
  assert.equal(fraseDeLeitura(null, null, null), null, 'sem dado a frase não aparece');
  assert.equal(fraseDeLeitura(null, 8000, null), null);
  const completa = texto(fraseDeLeitura(8108, 7640, 4.2))!;
  assert.match(completa, /^O projeto está a R\$.*8\.108,00\/m², 6,1% acima do preço médio de mercado da região, com apelo comercial de 4,2 de 5\.$/);
  assert.match(texto(fraseDeLeitura(7000, 7640, null))!, /abaixo/);
  assert.equal(texto(fraseDeLeitura(8000, null, null))!.includes('mercado'), false, 'sem mercado, sem comparação');
  assert.equal(texto(fraseDeLeitura(null, null, 3))!, 'O apelo comercial do projeto é de 3 de 5.');
  assert.equal(texto(fraseDeLeitura(null, null, 0))!, 'O apelo comercial do projeto é de 0 de 5.', 'zero gravado é zero');
});

test('fatores do apelo: nota ausente é null, não zero', () => {
  const f = fatoresDoApelo({ resultado: { fatores: [
    { nome: 'A', nota_consolidada: 4.6 }, { nome: 'B', nota_consolidada: 3.1 }, { nome: 'C', nota_consolidada: null },
    { nome: 'D', nota_consolidada: '' },
  ] } });
  assert.deepEqual(f.map((x) => [x.nota, x.alerta]), [[4.6, false], [3.1, true], [null, false], [null, false]]);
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarIndicador, normalizarAnalise, normalizarItemColeta,
  precoM2DaColeta, faixaPrecoColetas, itensNovos, umAnoAntes,
  termosBusca, montarContextoAnalise, EIXOS_RELEVANCIA, CAMPOS_INDICADOR,
} from './mercado-ia.js';

// ── A trava anti-invenção (#200: "um preço inventado vira decisão de milhões") ──

test('#200 indicador com valor e origem concreta é aceito', () => {
  const r = normalizarIndicador({ valor: 12500.5, origem: 'Secovi-DF, jul/2026', confianca: 'alta' });
  assert.equal(r.valor, 12500.5);
  assert.equal(r.confianca, 'alta');
  assert.equal(r.origem, 'Secovi-DF, jul/2026');
});

test('#200 número SEM origem é descartado — não aparece na tela sem procedência', () => {
  const r = normalizarIndicador({ valor: 12500, origem: '', confianca: 'alta' });
  assert.equal(r.valor, null);
  assert.equal(r.confianca, 'sem_dado');
});

test('#200 número com confianca sem_dado é contradição e cai fora', () => {
  const r = normalizarIndicador({ valor: 9000, origem: 'algum lugar', confianca: 'sem_dado' });
  assert.equal(r.valor, null);
});

test('#200 valor não-numérico, negativo ou ausente vira sem_dado', () => {
  for (const bruto of [
    { valor: 'muito caro', origem: 'x', confianca: 'alta' },
    { valor: -100, origem: 'x', confianca: 'alta' },
    { valor: null, origem: 'x', confianca: 'alta' },
    null,
    undefined,
  ]) {
    const r = normalizarIndicador(bruto);
    assert.equal(r.valor, null, `deveria descartar: ${JSON.stringify(bruto)}`);
    assert.equal(r.confianca, 'sem_dado');
  }
});

test('#200 confiança fora do enum não passa como válida', () => {
  const r = normalizarIndicador({ valor: 100, origem: 'x', confianca: 'certeza_absoluta' });
  assert.equal(r.valor, null);
  assert.equal(r.confianca, 'sem_dado');
});

// ── Normalização da resposta inteira ──

test('#200 normalizarAnalise devolve TODOS os indicadores, mesmo os ausentes', () => {
  const r = normalizarAnalise({ abrangencia: 'municipio', localidade: 'Brasília/DF', riscos: [], limitacoes: '' });
  for (const campo of CAMPOS_INDICADOR) {
    assert.ok(campo in r.indicadores, `faltou ${campo}`);
    assert.equal(r.indicadores[campo].valor, null);
  }
});

test('#200 abrangência inválida cai para nacional (o menos específico), não para municipio', () => {
  assert.equal(normalizarAnalise({ abrangencia: 'galaxia' }).abrangencia, 'nacional');
  assert.equal(normalizarAnalise({}).abrangencia, 'nacional');
  assert.equal(normalizarAnalise({ abrangencia: 'uf' }).abrangencia, 'uf');
});

test('#200 riscos: eixo inválido é saneado e risco vazio é descartado', () => {
  const r = normalizarAnalise({
    riscos: [
      { eixo: 'inventado', severidade: 'critica', titulo: 'Estoque alto', descricao: 'Muita oferta' },
      { eixo: 'demanda', severidade: 'alta', titulo: '', descricao: '' },
      { eixo: 'concorrencia', severidade: 'media', titulo: 'Concorrente novo', descricao: 'Lançamento vizinho' },
    ],
  });
  assert.equal(r.riscos.length, 2, 'risco sem título e sem descrição deve sumir');
  assert.ok(EIXOS_RELEVANCIA.some((e) => e.chave === r.riscos[0].eixo));
  assert.equal(r.riscos[0].severidade, 'baixa', 'severidade fora do enum vira baixa');
  assert.equal(r.riscos[1].eixo, 'concorrencia');
});

// ── Triagem diária ──

test('#200 item de coleta sem título ou irrelevante é descartado', () => {
  assert.equal(normalizarItemColeta({ titulo: '', relevancia: 5 }), null);
  assert.equal(normalizarItemColeta({ titulo: 'Nota fiscal', relevancia: 0 }), null);
  assert.equal(normalizarItemColeta(null), null);
});

test('#200 URL não-http é descartada (nada de javascript: chegando num href)', () => {
  const mau = normalizarItemColeta({ titulo: 'X', relevancia: 3, url: 'javascript:alert(1)' });
  assert.equal(mau?.url, '');
  const bom = normalizarItemColeta({ titulo: 'X', relevancia: 3, url: 'https://exemplo.com/n/1' });
  assert.equal(bom?.url, 'https://exemplo.com/n/1');
});

test('#200 relevância é limitada a 0..5 e tipo desconhecido vira noticia', () => {
  const r = normalizarItemColeta({ titulo: 'X', relevancia: 99, tipo: 'panfleto' });
  assert.equal(r?.relevancia, 5);
  assert.equal(r?.tipo, 'noticia');
  assert.equal(normalizarItemColeta({ titulo: 'Y', relevancia: 4, tipo: 'anuncio' })?.tipo, 'anuncio');
});

// ── Preço por m² da coleta ──

test('#1121 preço por m²: o que veio pronto, ou preço ÷ área do item', () => {
  assert.equal(precoM2DaColeta({ preco_m2: 9100 }), 9100);
  assert.equal(precoM2DaColeta({ preco: 850000, area_m2: 88 }), 9659.09, 'duas casas, as da coluna');
  assert.equal(precoM2DaColeta({ preco: 850000, area_m2: 88, preco_m2: 9500 }), 9500, 'o pronto vence');
  assert.equal(precoM2DaColeta({ preco: 850000, area_m2: 100, preco_m2: null }), 8500);
  assert.equal(normalizarItemColeta({ titulo: 'X', relevancia: 3, preco: 500000, area_m2: 50 })?.preco_m2, 10000);
});

test('#1121 preço por m²: sem o dado fica vazio, nada é estimado', () => {
  for (const b of [null, undefined, {}, { preco: 850000 }, { area_m2: 88 }, { preco: 850000, area_m2: null }]) {
    assert.equal(precoM2DaColeta(b), null, JSON.stringify(b));
  }
  assert.equal(normalizarItemColeta({ titulo: 'X', relevancia: 3 })?.preco_m2, null, 'o item entra, sem preço');
});

test('#1121 preço por m²: entrada suja não vira número plausível', () => {
  const sujos = ['', ' ', '7.900', '7900', 'R$ 7.900', '1e3', '0x10', 0, -7900, NaN, Infinity, true, [7900], { v: 1 }];
  for (const s of sujos) {
    assert.equal(precoM2DaColeta({ preco_m2: s }), null, `preco_m2 = ${JSON.stringify(s)}`);
    assert.equal(precoM2DaColeta({ preco: s, area_m2: 88 }), null, `preco = ${JSON.stringify(s)}`);
    assert.equal(precoM2DaColeta({ preco: 850000, area_m2: s }), null, `area_m2 = ${JSON.stringify(s)}`);
  }
  assert.equal(precoM2DaColeta({ preco_m2: 1e10 }), null, 'não cabe em decimal(12,2): derrubaria a gravação da região');
  assert.equal(precoM2DaColeta({ preco_m2: 0.001 }), null, 'arredonda a zero');
});

test('#1121 faixa: menor e maior dos últimos 12 meses, com ao menos três itens', () => {
  const c = (id: number, preco_m2: unknown, data_coleta = '2026-12-10', url = `https://x.test/${id}`) => ({ id, preco_m2, data_coleta, url });
  const desde = umAnoAntes('2026-12-22');
  assert.equal(desde, '2025-12-22');
  assert.deepEqual(faixaPrecoColetas([c(1, '9100.00'), c(2, 7200), c(3, '8000.50')], desde),
    { menor: 7200, maior: 9100, itens: 3 }, 'o decimal do banco chega como texto');
  assert.deepEqual(faixaPrecoColetas([c(1, 9100), c(2, 7200)], desde), { menor: null, maior: null, itens: 2 });
  assert.deepEqual(faixaPrecoColetas([c(1, 9100), c(2, 7200), c(3, null), c(4, ''), c(5, 0), c(6, 1, '2025-12-21')], desde),
    { menor: null, maior: null, itens: 2 }, 'sem preço, preço inválido e item antigo não contam');
});

test('#1121 faixa: o mesmo anúncio coletado em vários dias conta uma vez, com o preço mais recente', () => {
  const dia = (id: number, data_coleta: string, preco_m2: number, url: string, titulo = 'T') => ({ id, data_coleta, preco_m2, url, titulo });
  const a = [dia(1, '2026-12-01', 5000, 'https://x.test/a'), dia(2, '2026-12-03', 8000, 'https://x.test/a'), dia(3, '2026-12-02', 6000, 'https://x.test/a')];
  assert.deepEqual(faixaPrecoColetas(a, '2025-12-22'), { menor: null, maior: null, itens: 1 });
  const b = [...a, dia(4, '2026-12-01', 9000, '', 'Lote A'), dia(5, '2026-12-02', 9000, '', 'LOTE A'), dia(6, '2026-12-01', 7000, '', 'Lote B')];
  assert.deepEqual(faixaPrecoColetas(b, '2025-12-22'), { menor: 7000, maior: 9000, itens: 3 });
  // Vale o mais recente, não o maior: o anúncio que baixou de 8000 para 6500 leva a faixa junto. No mesmo dia, o último gravado.
  const baixou = [...b, dia(7, '2026-12-04', 6400, 'https://x.test/a'), dia(8, '2026-12-04', 6500, 'https://x.test/a')];
  for (const ordem of [baixou, [...baixou].reverse()]) {
    assert.deepEqual(faixaPrecoColetas(ordem, '2025-12-22'), { menor: 6500, maior: 9000, itens: 3 });
  }
});

test('#1121 faixa: URLs que só diferem na caixa são anúncios diferentes', () => {
  const c = (id: number, preco_m2: number, url: string) => ({ id, preco_m2, data_coleta: '2026-12-10', url });
  assert.deepEqual(faixaPrecoColetas([c(1, 7000, 'https://x.test/AbC'), c(2, 8000, 'https://x.test/abc'), c(3, 9000, 'https://x.test/z')], '2025-12-22'),
    { menor: 7000, maior: 9000, itens: 3 });
});

// ── Termos de busca ──

test('#200 termos de busca combinam região+UF com as palavras-chave do usuário', () => {
  const t = termosBusca({ nome: 'Ceilândia', uf: 'DF', palavras_chave: 'lançamento\napartamento, obras' });
  assert.deepEqual(t, ['Ceilândia DF lançamento', 'Ceilândia DF apartamento', 'Ceilândia DF obras']);
});

test('#200 região sem palavras-chave ainda coleta algo útil (fallback)', () => {
  const t = termosBusca({ nome: 'Águas Claras', uf: 'DF' });
  assert.ok(t.length > 0);
  assert.ok(t.every((x) => x.startsWith('Águas Claras DF')));
});

test('#200 região sem nome não gera busca', () => {
  assert.deepEqual(termosBusca({ nome: '', uf: 'DF' }), []);
  assert.deepEqual(termosBusca({}), []);
});

// ── Contexto da análise ──

test('#200 contexto sem coleta instrui explicitamente a não supor', () => {
  const ctx = montarContextoAnalise({
    localidade: 'Ceilândia/DF', tipoEmpreendimento: 'incorporacao',
    areaPrivativaTotal: 900, unidades: 12,
    precoMedioM2Projeto: 10_000, custoObraM2Projeto: 5_000, vsoProjetoPct: 3,
    coletas: [],
  });
  assert.ok(ctx.includes('nenhum'));
  assert.ok(ctx.includes('Não preencha indicadores por suposição'));
  assert.ok(ctx.includes('Ceilândia/DF'));
});

test('#200 contexto lista as coletas com fonte e data', () => {
  const ctx = montarContextoAnalise({
    localidade: 'Ceilândia/DF', tipoEmpreendimento: 'incorporacao',
    areaPrivativaTotal: 0, unidades: 0,
    precoMedioM2Projeto: null, custoObraM2Projeto: null, vsoProjetoPct: null,
    coletas: [{ titulo: 'Nova via', resumo: 'Obra iniciada', fonte: 'Agência Brasília', publicado_em: '2026-07-20', tipo: 'noticia' }],
  });
  assert.ok(ctx.includes('Nova via'));
  assert.ok(ctx.includes('Agência Brasília'));
  assert.ok(ctx.includes('1 itens'));
  // Sem dado do projeto, as linhas correspondentes não aparecem inventadas.
  assert.ok(!ctx.includes('Preço praticado'));
});

test('#1120 itens novos do dia: compara com o ÚLTIMO preço guardado do anúncio', () => {
  const a = (preco_m2: number | null) => ({ url: 'https://exemplo.test/a', titulo: 'A', fonte: 'f', preco_m2 });
  const g = (id: number, preco_m2: string | null) => ({ id, url: 'https://exemplo.test/a', titulo: 'A', fonte: 'f', preco_m2 });
  const precos = (itens: any[], guardados: any[]) => itensNovos(itens, guardados).map((i) => i.preco_m2);
  assert.deepEqual(precos([a(8000)], []), [8000]);
  assert.deepEqual(precos([a(8000)], [g(1, '8000.00')]), [], 'decimal do banco chega como texto');
  // Fora de ordem de propósito: quem diz qual é o último é o id.
  assert.deepEqual(precos([a(8000)], [g(2, '7500.00'), g(1, '8000.00')]), [8000], 'o preço que voltou entra');
  assert.deepEqual(precos([a(8000)], [g(1, null)]), [8000], 'o preço que apareceu entra');
  assert.deepEqual(precos([a(null)], [g(1, '8000.00')]), [], 'voltar sem preço não é novidade');
});

test('#1120 itens novos do dia: página de lista tem vários anúncios na mesma URL', () => {
  const url = 'https://exemplo.test/lista';
  const i = (titulo: string, preco_m2: number | null) => ({ url, titulo, fonte: 'f', preco_m2 });
  const resumo = (itens: any[], guardados: any[]) => itensNovos(itens, guardados).map((x) => `${x.titulo}:${x.preco_m2}`);
  assert.deepEqual(resumo([i('A', 8000), i('B', 9000), i('A', 8000)], []), ['A:8000', 'B:9000'], 'repetido no lote entra uma vez');
  const g = [{ id: 1, ...i('A', 8000) }, { id: 2, ...i('B', 9000) }, { id: 3, ...i('Notícia', null) }];
  assert.deepEqual(resumo([i('A', 8000), i('B', 9000)], g), [], 'repetir a página não duplica');
  assert.deepEqual(resumo([i('A', 8000)], g), [], 'B saiu do ar: A continua conhecido');
  assert.deepEqual(resumo([i('A', null), i('A', 8000)], g), [], 'com e sem preço na mesma coleta');
  assert.deepEqual(resumo([i('A', null), i('A', 7500)], g), ['A:7500'], 'fica o que tem preço');
  assert.deepEqual(resumo([i('A', 9000)], g), ['A:9000'], 'o preço de B não veta o preço novo de A');
  assert.deepEqual(resumo([i('C', 9000)], g), ['C:9000'], 'anúncio novo com o mesmo preço de outro');
  assert.deepEqual(resumo([i('Notícia 1', null), i('Notícia 2', null)], []), ['Notícia 1:null', 'Notícia 2:null'], 'sem preço, o título distingue');
});

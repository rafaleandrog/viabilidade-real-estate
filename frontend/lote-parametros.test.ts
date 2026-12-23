import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  areaDiverge, normalizarTexto, chaveRuaNumero, carimboDoLote, statusVinculo, registrosOrfaos, numeroPlanilha, lerCsv,
  casarPlanilha, itensDaImportacao, formDoRegistro, corpoDoForm, corpoDoCadastro, localizacaoVazia, UFS, validarForm, indexarParametros, usoDaUos, UOS_CATALOGO, areaMaxConstruida,
  type LoteNucleo,
} from './lote-parametros.js';

const LOTE: LoteNucleo = { id: 781, id_legivel: 'QD CJ RUA Amsterdam LT 4910', rua: 'Amsterdam', numero_lote: '4910', quadra: null, conjunto: null, area: '1464.91', parcelamento_id: 12 };

test('normalizarTexto: sem acento, caixa e espaços; chave só existe com rua E número', () => {
  assert.equal(normalizarTexto('  Florianópolis '), 'florianopolis');
  assert.equal(normalizarTexto('Barcelona '), normalizarTexto('BARCELONA'));
  assert.equal(chaveRuaNumero('Amsterdam', 4910), 'amsterdam|4910');
  assert.equal(chaveRuaNumero('', 4910), '');
  assert.equal(chaveRuaNumero('Amsterdam', null), '');
});

test('carimboDoLote vem dos campos-fonte (não do id_legivel); área vira número', () => {
  assert.deepEqual(carimboDoLote(LOTE), { parcelamento_id: 12, rua: 'Amsterdam', numero_lote: '4910', quadra: null, conjunto: null, area_m2: 1464.91 });
});

test('statusVinculo: ok, área alerta, identificação/parcelamento invalida, removido, sem dados', () => {
  const reg = { ...carimboDoLote(LOTE), imovel_nucleo_id: 781 };
  assert.equal(statusVinculo(null, LOTE), 'sem-dados');
  assert.equal(statusVinculo(reg, LOTE), 'ok');
  assert.equal(statusVinculo({ ...reg, area_m2: '1464.91' }, LOTE), 'ok', 'decimal do banco vem como string');
  assert.equal(statusVinculo(reg, { ...LOTE, area: 1500 }), 'area', 'só a área mudou: alerta, não invalida');
  assert.equal(statusVinculo(reg, { ...LOTE, numero_lote: '4911' }), 'identificacao');
  assert.equal(statusVinculo(reg, { ...LOTE, rua: 'Barcelona' }), 'identificacao');
  assert.equal(statusVinculo(reg, { ...LOTE, parcelamento_id: 13 }), 'identificacao');
  assert.equal(statusVinculo(reg, { ...LOTE, rua: 'AMSTERDAM ' }), 'ok', 'caixa e espaço não contam');
  assert.equal(statusVinculo(reg, null), 'removido');
  assert.equal(statusVinculo(reg, { ...LOTE, removido_em: '2026-10-01' }), 'removido');
});

test('statusVinculo: parcelamento null é um VALOR — ganhar ou perder parcelamento muda a identidade', () => {
  const sem: LoteNucleo = { ...LOTE, parcelamento_id: null };
  const regSem = { ...carimboDoLote(sem), imovel_nucleo_id: 781 };
  assert.equal(statusVinculo(regSem, sem), 'ok', 'lote sem parcelamento tem registro conferido');
  assert.equal(statusVinculo(regSem, LOTE), 'identificacao', 'ganhou parcelamento');
  assert.equal(statusVinculo({ ...carimboDoLote(LOTE), imovel_nucleo_id: 781 }, sem), 'identificacao', 'perdeu o parcelamento');
});

test('registrosOrfaos: registro cujo lote saiu da lista completa (ou foi removido)', () => {
  const regs = [{ imovel_nucleo_id: 781 }, { imovel_nucleo_id: 999 }, { imovel_nucleo_id: 5 }];
  const lotes = [LOTE, { ...LOTE, id: 5, removido_em: '2026-01-01' }];
  assert.deepEqual(registrosOrfaos(regs, lotes).map((r) => r.imovel_nucleo_id), [999, 5]);
  assert.equal(indexarParametros(regs).size, 3);
});

test('registrosOrfaos: gleba com cadastro não é órfã quando a lista a traz', () => {
  assert.deepEqual(registrosOrfaos([{ imovel_nucleo_id: 7 }, { imovel_nucleo_id: 8 }], [LOTE, { id: 7 }]).map((r) => r.imovel_nucleo_id), [8]);
});

test('registro só com localização: sem dados de vínculo, e a planilha o trata como cadastro (leva o carimbo)', () => {
  const reg = { imovel_nucleo_id: 781, cidade: 'Goiânia', uf: 'GO' };
  assert.equal(statusVinculo(reg, LOTE), 'sem-dados');
  assert.equal(statusVinculo(reg, null), 'removido');
  const regs = indexarParametros([reg]);
  const { linhas } = lerCsv('rua;numero;cmax\nAmsterdam;4910;3,5');
  const [item] = itensDaImportacao(casarPlanilha(linhas, [LOTE], regs), 'q.csv', regs);
  assert.deepEqual(item, { imovel_nucleo_id: 781, ...carimboDoLote(LOTE), coef_maximo: 3.5, origem: 'q.csv' });
});

test('corpoDoCadastro: cada grupo só vai quando muda; o carimbo só com parâmetros novos ou ao reconfirmar', () => {
  // UOS em outra grafia: gravar só a localização não a reescreve.
  const reg = { ...carimboDoLote(LOTE), coef_maximo: '3.50', uos: 'csiir 2', cidade: 'Goiânia', uf: 'GO', localizacao: null };
  const f = formDoRegistro(reg);
  const chaves = (o: any) => Object.keys(o).sort();
  const local = corpoDoCadastro({ ...f, cidade: '' }, LOTE, reg);
  assert.deepEqual(local, { cidade: null, uf: 'GO', localizacao: null, base: { cidade: 'Goiânia', uf: 'GO', localizacao: null } });
  assert.deepEqual(chaves(corpoDoCadastro({ ...f, coef_maximo: 4 }, LOTE, reg)), ['base', 'coef_maximo', 'coef_minimo', 'gabarito_maximo', 'uos', 'uso']);
  const os2 = corpoDoCadastro({ ...f, coef_maximo: 4, cidade: 'Anápolis' }, LOTE, reg);
  assert.deepEqual([os2.coef_maximo, os2.cidade, os2.base.coef_maximo, os2.base.cidade, 'rua' in os2], [4, 'Anápolis', '3.50', 'Goiânia', false]);
  const travado = corpoDoCadastro({ ...f, coef_maximo: 4 }, LOTE, reg, { soLocalizacao: true });
  assert.ok(!('coef_maximo' in travado), 'gleba e vínculo a conferir nunca mandam parâmetro');
  const reconf = corpoDoCadastro({ ...f, cidade: 'Anápolis' }, LOTE, reg, { reconfirmar: true });
  assert.deepEqual([reconf.rua, reconf.coef_maximo, reconf.cidade], ['Amsterdam', 3.5, 'Anápolis'], 'reconfirmar leva o digitado');
  const soLocal = { cidade: 'Goiânia', uf: 'GO' };
  const primeiro = corpoDoCadastro({ ...formDoRegistro(soLocal), coef_maximo: 2 }, LOTE, soLocal);
  assert.deepEqual([primeiro.numero_lote, primeiro.ausente, primeiro.base.numero_lote], ['4910', undefined, null]);
  assert.equal(corpoDoCadastro({ ...formDoRegistro(null), coef_maximo: 2 }, LOTE, null).ausente, true);
  assert.match(validarForm({ ...f, localizacao: 'x'.repeat(201) }), /bairro, setor ou endereço aceita até 200/);
  assert.ok(localizacaoVazia({ cidade: ' ', uf: '' }) && !localizacaoVazia(f));
});

test('listarLoteParametros: sem ids lê tudo; com ids, só os desses imóveis', async () => {
  const anterior = (globalThis as any).urbiVerso; const rotas: string[] = [];
  (globalThis as any).urbiVerso = { api: async (r: string) => { rotas.push(r); return { dados: [] }; } };
  try {
    const { listarLoteParametros } = await import('./viabilidade-api.js');
    await listarLoteParametros(); await listarLoteParametros([3, 7]);
  } finally { (globalThis as any).urbiVerso = anterior; }
  assert.deepEqual(rotas, ['/lote-parametros', '/lote-parametros?imoveis=3,7']);
});

test('limites e siglas da localização são os mesmos no servidor', () => {
  const rota = readFileSync(new URL('../backend/rotas/lote-parametros.ts', import.meta.url), 'utf8');
  assert.match(rota, /cidade: 100, uf: 2, localizacao: 200,/);
  const lista = (t: string) => /UFS = \[([^\]]+)\]/.exec(t)![1].match(/[A-Z]{2}/g);
  assert.deepEqual(lista(rota), UFS);
  assert.equal(UFS.length, 27);
});

test('lerCsv/casarPlanilha: texto que não é número NÃO vira célula vazia (a linha não entra)', () => {
  const r = lerCsv('rua;numero;area_m2;cmax;cmin\nAmsterdam;4910;abc;3.5;\nBarcelona;4915;2397.61;3x;1\nGenebra;5180;3823.76;0;\n');
  assert.deepEqual(r.linhas.map((l) => l.invalidos ?? []), [['area'], ['coef_maximo'], []]);
  const res = casarPlanilha(r.linhas, [
    { id: 1, rua: 'Amsterdam', numero_lote: '4910', area: 1464.91, parcelamento_id: 12 },
    { id: 2, rua: 'Barcelona', numero_lote: '4915', area: 2397.61, parcelamento_id: 12 },
    { id: 3, rua: 'Genebra', numero_lote: '5180', area: 3823.76, parcelamento_id: 12 },
  ]);
  assert.deepEqual(res.map((x) => x.status), ['celula-invalida', 'celula-invalida', 'casado']);
});

test('numeroPlanilha: ponto, vírgula, milhar; lixo é null', () => {
  assert.equal(numeroPlanilha('3.5'), 3.5);
  assert.equal(numeroPlanilha('3,5'), 3.5);
  assert.equal(numeroPlanilha('1.234,56'), 1234.56);
  assert.equal(numeroPlanilha('1,234.56'), 1234.56);
  assert.equal(numeroPlanilha('0'), 0);
  for (const v of ['', 'abc', '1e3', '0x10', null]) assert.equal(numeroPlanilha(v), null);
});

const CSV = `logradouro;numero;area_m2;cmax;uos;uso;projeto
Amsterdam;4910;1464.91;3.5;CSIIR 2;Misto;
Barcelona ;4915;2397.61;3.5;CSIIR 2;Misto;Pátio
Genebra;5180;3823.76;0.0;Inst. EP;EPC;
Sem Lote;1;10;3;X;Y;
`;

test('lerCsv: a linha do erro é a do ARQUIVO (linhas em branco contam) e coluna vazia não apaga a preenchida', () => {
  const r = lerCsv('rua;numero;lote;cmax\nA;1;;3\n\n\nB;;;2\n');
  assert.equal(r.linhas.length, 1);
  assert.equal(r.linhas[0].numero, '1', 'duas colunas para o número: a vazia ("lote") não sobrescreve a preenchida');
  assert.deepEqual(r.erros, ['Linha 5: sem rua ou sem número.']);
});

test('lerCsv: cabeçalho por apelido, separador detectado, BOM, vírgula decimal, erro de linha', () => {
  const r = lerCsv(CSV);
  assert.equal(r.linhas.length, 4);
  assert.deepEqual([r.linhas[0].rua, r.linhas[0].numero, r.linhas[0].area, r.linhas[0].coef_maximo, r.linhas[0].uos], ['Amsterdam', '4910', 1464.91, 3.5, 'CSIIR 2']);
  assert.equal(lerCsv('﻿rua,numero,cmax\nA,1,"3,5"\n').linhas[0].coef_maximo, 3.5);
  assert.ok(lerCsv('foo;bar\n1;2\n').erros[0].includes('logradouro'));
  assert.ok(lerCsv('rua;numero\n;5\n').erros.some((e) => /sem rua/.test(e)));
  assert.ok(lerCsv('so cabecalho').erros.length > 0);
});

const LOTES: LoteNucleo[] = [
  LOTE,
  { id: 772, rua: 'Barcelona', numero_lote: '4915', area: 2397.61, parcelamento_id: 12 },
  { id: 700, rua: 'Genebra', numero_lote: '5180', area: 3823.76, parcelamento_id: 12 },
  { id: 701, rua: 'Dublin', numero_lote: '1', area: 10, parcelamento_id: 12 },
  { id: 702, rua: 'dublin', numero_lote: '1', area: 10, parcelamento_id: 13 },
];

const L = (rua: string, numero: string, area: number | null, cmax: number | null, extra: Record<string, any> = {}) =>
  ({ linha: 2, rua, numero, area, coef_maximo: cmax, coef_minimo: null, gabarito_maximo: null, uos: 'U', uso: 'M', ...extra });

test('casarPlanilha: casado, sem lote, área diverge e ambíguo; só casado importa', () => {
  const r = casarPlanilha([
    L('Amsterdam', '4910', 1464.91, 3.5),
    L('Barcelona ', '4915', 2397.61, 3.5),
    L('Genebra', '5180', 3000, 0),
    L('Nada', '9', 5, 3),
    L('Dublin', '1', 10, 3),
  ], LOTES);
  assert.deepEqual(r.map((x) => x.status), ['casado', 'casado', 'area-diverge', 'sem-lote', 'ambiguo']);
  const itens = itensDaImportacao(r, 'Quadro de Áreas v05');
  assert.deepEqual(itens.map((i) => i.imovel_nucleo_id), [781, 772]);
  assert.equal(itens[0].area_m2, 1464.91, 'cadastro novo leva o carimbo');
  assert.equal(itens[0].origem, 'Quadro de Áreas v05');
  assert.equal(itens[0].coef_maximo, 3.5);
});

test('casarPlanilha: rua + número repetidos na planilha — NENHUMA das ocorrências entra', () => {
  const r = casarPlanilha([
    L('Amsterdam', '4910', 1464.91, 3.5), L('Barcelona', '4915', 2397.61, 3.5), L('amsterdam ', '4910', 1464.91, 3),
  ], LOTES);
  assert.deepEqual(r.map((x) => x.status), ['duplicada', 'casado', 'duplicada']);
  assert.deepEqual(itensDaImportacao(r, '').map((i) => i.imovel_nucleo_id), [772]);
});

test('importação: só vai o que a planilha traz; o carimbo só no cadastro; registro com vínculo mudado não entra', () => {
  const lotes: LoteNucleo[] = [LOTE, { ...LOTE, id: 780, numero_lote: '4915', area: 1271.72 }, { ...LOTE, id: 779, numero_lote: '4940', area: 800.69 }];
  const registros = new Map<number, any>([
    [781, { ...carimboDoLote(LOTE), imovel_nucleo_id: 781, coef_minimo: '1.00' }],            // existe e confere
    [780, { ...carimboDoLote(LOTE), imovel_nucleo_id: 780, numero_lote: '9999' }],           // existe, mas o lote mudou
  ]);
  const r = casarPlanilha([
    L('Amsterdam', '4910', 1464.91, 3.5, { uos: '', uso: '' }),
    L('Amsterdam', '4915', 1271.72, 3.5),
    L('Amsterdam', '4940', 800.69, 3.0, { coef_minimo: 1.5, gabarito_maximo: 12 }),
  ], lotes, registros);
  assert.deepEqual(r.map((x) => x.status), ['casado', 'vinculo-mudou', 'casado']);
  const [existente, novo] = itensDaImportacao(r, 'q.csv', registros);
  const { carimbo_esperado: esperado, ...semEsperado } = existente;
  assert.deepEqual(semEsperado, { imovel_nucleo_id: 781, coef_maximo: 3.5, origem: 'q.csv' },
    'registro existente: sem carimbo, sem null — não apaga o coef_minimo editado à mão');
  assert.deepEqual(esperado, carimboDoLote(LOTE), 'registro existente leva o carimbo que a tela viu, como precondição');
  assert.ok('parcelamento_id' in novo && novo.coef_minimo === 1.5 && novo.gabarito_maximo === 12, 'cadastro novo leva carimbo e os valores que vieram');
  assert.ok(!('uos' in existente) && !('coef_minimo' in existente));
});

test('casarPlanilha: coeficiente zero (EPC) é valor válido e importa; sem nenhum valor não', () => {
  const base = { linha: 2, rua: 'Genebra', numero: '5180', area: 3823.76, coef_minimo: null, gabarito_maximo: null, uos: '', uso: '' };
  assert.equal(casarPlanilha([{ ...base, coef_maximo: 0 }], LOTES)[0].status, 'casado');
  assert.equal(casarPlanilha([{ ...base, coef_maximo: null }], LOTES)[0].status, 'sem-valor');
});

test('formulário: ida e volta; cadastro leva o carimbo, atualização não; validações', () => {
  const f = formDoRegistro({ coef_maximo: '3.50', coef_minimo: null, uos: 'CSIIR 2' });
  assert.deepEqual([f.coef_maximo, f.coef_minimo, f.uos, f.uso], [3.5, null, 'CSIIR 2', 'Misto']);
  const novo = corpoDoForm({ ...f, coef_minimo: 0 }, LOTE, false);
  assert.equal(novo.parcelamento_id, 12);
  assert.equal(novo.coef_minimo, 0, '0 não vira null');
  assert.equal(novo.uso, 'Misto', 'o uso derivado da UOS vai no corpo');
  assert.equal(novo.ausente, true, 'cadastro declara que o modal abriu sem registro');
  const reg = { ...carimboDoLote(LOTE), coef_maximo: '3.50', uos: 'CSIIR 2' };
  const upd = corpoDoForm(f, LOTE, true, reg);
  assert.ok(!('parcelamento_id' in upd), 'atualizar não reescreve o carimbo');
  assert.deepEqual(Object.keys(upd).sort(), ['base', 'coef_maximo', 'coef_minimo', 'gabarito_maximo', 'uos', 'uso']);
  assert.equal(upd.base.parcelamento_id, 12, 'leva o carimbo que o modal viu como precondição');
  assert.equal(upd.base.coef_maximo, '3.50', 'e o valor que o modal viu');
  assert.match(validarForm({ ...f, coef_minimo: 4, coef_maximo: 3 }), /mínimo/);
  assert.match(validarForm({ ...f, gabarito_maximo: -1 }), /negativos/);
  assert.equal(validarForm(f), '');
});

// ── O arquivo de dados da etapa 1 que o administrador importa pela tela ─────

import { readFileSync } from 'node:fs';

test('referencia/dados/urbita-etapa-1-coeficientes.csv: 63 lotes, chave única, valores legíveis', () => {
  const texto = readFileSync(new URL('../referencia/dados/urbita-etapa-1-coeficientes.csv', import.meta.url), 'utf8');
  const { linhas, erros } = lerCsv(texto);
  assert.deepEqual(erros, []);
  assert.equal(linhas.length, 63);
  const chaves = new Set(linhas.map((l) => chaveRuaNumero(l.rua, l.numero)));
  assert.equal(chaves.size, 63, 'rua + número não se repete');
  for (const l of linhas) {
    assert.ok(l.coef_maximo != null && l.coef_maximo >= 0, `${l.rua} ${l.numero}: coeficiente máximo legível`);
    assert.ok(l.area != null && l.area > 0, `${l.rua} ${l.numero}: área legível`);
    assert.ok(l.uos, `${l.rua} ${l.numero}: UOS preenchida`);
  }
  // A planilha de origem traz "Barcelona " com espaço no fim; o arquivo não pode ter carregado isso.
  assert.ok(linhas.every((l) => l.rua === l.rua.trim()));
  // Os EPC (equipamento público) têm coeficiente 0 e continuam importáveis.
  assert.equal(linhas.filter((l) => l.coef_maximo === 0).length, 2);
});

test('areaDiverge: a tolerância de 0,01 m² vale em centésimos, sem erro de ponto flutuante', () => {
  assert.equal(100.01 - 100 > 0.01, true, 'a conta crua estoura o limite — é o defeito que a função evita');
  assert.equal(areaDiverge(100, 100.01), false);
  assert.equal(areaDiverge(1464.91, 1464.9), false);
  assert.equal(areaDiverge(100, 100.02), true);
  assert.equal(statusVinculo({ ...carimboDoLote(LOTE), area_m2: 100 }, { ...LOTE, area: 100.01 }), 'ok');
  assert.equal(statusVinculo({ ...carimboDoLote(LOTE), area_m2: 100 }, { ...LOTE, area: 100.02 }), 'area');
  const r = casarPlanilha([{ linha: 2, rua: 'Amsterdam', numero: '4910', area: 100.01, coef_maximo: 3, coef_minimo: null, gabarito_maximo: null, uos: '', uso: '' }],
    [{ ...LOTE, area: 100 }]);
  assert.equal(r[0].status, 'casado');
});

test('UOS do catálogo define o uso; fora do catálogo não há uso derivado', () => {
  assert.equal(usoDaUos('CSIIR 2'), 'Misto');
  assert.equal(usoDaUos(' csiir  2 '), 'Misto');
  assert.equal(usoDaUos('RE 1'), 'Residencial');
  assert.equal(usoDaUos('RO 2'), 'Residencial');
  assert.equal(usoDaUos('CSII 1'), 'Comercial');
  assert.equal(usoDaUos('CSIInd 3'), 'Comercial');
  assert.equal(usoDaUos('ZZZ'), null);
  assert.equal(usoDaUos(''), null);
  for (const c of UOS_CATALOGO) assert.ok(['Residencial', 'Comercial', 'Misto'].includes(c.uso));
});

test('importação: UOS do catálogo grava o uso dela por cima do da planilha; fora do catálogo vale a planilha', () => {
  const lote = { id: 7, rua: 'Amsterdam', numero_lote: '4910', area: '1464.91', parcelamento_id: 1 };
  const linha = (uos: string, uso: string) => ({ linha: 2, rua: 'Amsterdam', numero: '4910', area: null,
    coef_maximo: 3, coef_minimo: null, gabarito_maximo: null, uos, uso });
  const [a] = itensDaImportacao([{ linha: linha('csiir 2', 'Residencial'), lote, status: 'casado' }], '');
  assert.deepEqual([a.uos, a.uso], ['CSIIR 2', 'Misto']);
  const [b] = itensDaImportacao([{ linha: linha('XPTO 9', 'Residencial'), lote, status: 'casado' }], '');
  assert.deepEqual([b.uos, b.uso], ['XPTO 9', 'Residencial']);
  const [c] = itensDaImportacao([{ linha: linha('', 'Misto'), lote, status: 'casado' }], '');
  assert.deepEqual([c.uos, c.uso], [undefined, 'Misto']);
});

test('areaMaxConstruida: área do lote × coef. máximo, em 2 casas; null sem um dos dois', () => {
  assert.equal(areaMaxConstruida('1464.91', '3.00'), 4394.73);
  assert.equal(areaMaxConstruida(300, 3.5), 1050);
  assert.equal(areaMaxConstruida(null, 3), null);
  assert.equal(areaMaxConstruida(300, null), null);
});

test('formDoRegistro: UOS do catálogo em outra grafia ou com uso divergente chega coerente; fora do catálogo mantém o uso', () => {
  const a = formDoRegistro({ uos: 'csiir  2', uso: 'Residencial' });
  assert.deepEqual([a.uos, a.uso], ['CSIIR 2', 'Misto']);
  const b = formDoRegistro({ uos: 'XPTO 9', uso: 'Residencial' });
  assert.deepEqual([b.uos, b.uso], ['XPTO 9', 'Residencial']);
  const c = formDoRegistro({ uos: null, uso: 'Comercial' });
  assert.deepEqual([c.uos, c.uso], ['', 'Comercial']);
});

test('importação: linha sem UOS não troca o uso de um registro cuja UOS gravada é do catálogo', () => {
  const lote = { id: 7, rua: 'Amsterdam', numero_lote: '4910', area: '1464.91', parcelamento_id: 1 };
  const linha = { linha: 2, rua: 'Amsterdam', numero: '4910', area: null, coef_maximo: 3, coef_minimo: null, gabarito_maximo: null, uos: '', uso: 'Residencial' };
  const reg = (uos: string | null) => new Map([[7, { ...carimboDoLote(lote), uos, uso: 'Misto' }]]);
  const [a] = itensDaImportacao([{ linha, lote, status: 'casado' }], '', reg('CSIIR 2'));
  assert.ok(!('uso' in a) && !('uos' in a), 'a UOS do catálogo gravada manda no uso');
  assert.equal(a.coef_maximo, 3, 'o resto da linha entra');
  const [b] = itensDaImportacao([{ linha, lote, status: 'casado' }], '', reg('XPTO 9'));
  assert.equal(b.uso, 'Residencial', 'UOS gravada fora do catálogo: o uso da planilha entra');
});

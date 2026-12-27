// A página da Empresa contra o backend de verdade (rotas do app sobre um banco em memória): carga,
// cálculo de cada estudo, soma, avisos, tabela e CSV. O mock de `urbiVerso` vai para `globalThis`
// ANTES do import, como em `empresas.test.ts`. O desenho é medido em `render/empresa-pagina.render.test.ts`.
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { rotas } from '../backend/rotas.js';
import { anosDoEixo, eixosComMesmoZero, empilhar, faixaPct } from './empresa-graficos.js';
import { celulaConsolidada, csvEmpresa, linhasDaEmpresa } from './empresa-tabela.js';
import { fluxoAoVivo, indicadoresAoVivo } from './indicadores-ao-vivo.js';
import { areaPrivativaTotalLinhas } from './fluxo-shared.js';
import { proformaAvancado } from './proforma-avancado.js';
import { fmtR$Kpi } from './viab-format.js';

let base = '';
let pedidos: string[] = [];
let avisos: string[] = [];
/** Rotas que falham, como a plataforma: LANÇA com a mensagem. */
let quebrar: RegExp | null = null;
(globalThis as any).urbiVerso = {
  api: async (rota: string, op: any = {}) => {
    pedidos.push(rota);
    if (quebrar?.test(rota)) throw Object.assign(new Error('Banco fora do ar'), { status: 500 });
    const r = await fetch(base + rota, { ...op, headers: { 'content-type': 'application/json' } });
    const j = await r.json() as any;
    if (!r.ok) throw Object.assign(new Error(j?.erro?.mensagem ?? j?.mensagem ?? ''), { status: r.status, codigo: j?.erro?.codigo ?? j?.codigo });
    return j;
  },
  notificar: (m: string) => { avisos.push(m); },
  contexto: () => ({ nivel: 'admin', roles: [] }),
  usuario: () => ({ id: 1, nome: 'Ana' }),
  navegarSub: () => {}, href: (s: string) => s,
};
const { ViabTelaEmpresa } = await import('./tela-empresa.js');
const { carregarEmpresa, comLimite, entradaDoConsolidado, ESTUDOS_POR_VEZ } = await import('./empresa-carga.js');
const { consolidarEmpresa } = await import('./empresa-consolidado.js');
const { LEITORES_API } = await import('./estudo-avancado-contexto.js');

const { criarDados } = await import('../scripts/celular/dados-mem.mjs' as string);
let dados: any;
let servidor: Server;
/** Quem está logado: o leitor não vê estudo em rascunho de outra pessoa. */
let quem = { nivelApp: 'admin', usuario: { id: 1, nome: 'Ana' } };
before(async () => {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = dados;
    req.contexto = quem;
    req.parametros = { obter: async (k: string) => (k === 'aliquota_ret_pct' ? 4 : 30) };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {} };
    next();
  }, rotas);
  servidor = app.listen(0, '127.0.0.1');
  await new Promise<void>((ok) => servidor.once('listening', () => ok()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
after(() => { servidor.close(); });
beforeEach(() => { dados = criarDados(); pedidos = []; avisos = []; quebrar = null; quem = { nivelApp: 'admin', usuario: { id: 1, nome: 'Ana' } }; });

/** Um Avançado com receita, terreno e obra: o suficiente para o motor ter exposição e resultado. */
async function avancado(empresa: number, nome: string, inicio: string | null, extra: Record<string, unknown> = {}) {
  const e = await dados.criar('estudos', {
    nome, status: 'aprovado', tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado', autor_id: 1, empresa_id: empresa,
    data_inicio_projeto: inicio, terreno_manual_nome: `Lote ${nome}`, terreno_manual_area: 4800, taxa_desconto_aa: 12, considerar_ret: true, ret_pct: 4, ...extra,
  });
  const tip = await dados.criar('avancado_tipologias', { estudo_id: e.id, nome: 'Torre', quantidade: 80, area_privativa_m2: 62, preco_m2: 11_000, ordem: 0 });
  const fase = await dados.criar('avancado_fases', {
    estudo_id: e.id, tipo: 'receita', nome: 'Torre', fase_label: 'lancamento', ordem: 0, absorcao: { modo: 'linear' },
    fluxo_pagamento: {
      entrada: [{ pct: 20, parcelas: 3, descontoPct: 0 }], parcelas: [{ pct: 50, parcelas: 24, periodicidade: 'mensal' }],
      repasse: [{ pct: 30, mesesAposObra: 3 }],
    },
  });
  await dados.criar('avancado_alocacoes', { estudo_id: e.id, fase_id: fase.id, tipologia_id: tip.id, unidades: 80, preco_m2: 11_000, ordem: 0 });
  for (const c of [
    { grupo: 'terreno', categoria: 'Preço', subcategoria: 'À vista', orcamento_valor: 9_000_000.37, inicio_mes: 0, duracao_meses: 1 },
    { grupo: 'obra', categoria: 'Construção', orcamento_valor: 28_000_000, inicio_mes: 13, duracao_meses: 24 },
  ]) await dados.criar('avancado_linhas_custo', { estudo_id: e.id, orcamento_unidade: 'rs', ordem: 0, ...c });
  return e;
}

const divida = (estudo: number) => dados.criar('avancado_funding_operacoes', {
  estudo_id: estudo, tipo: 'divida', nome: 'CCB', valor: 5_000_000, ativo: true, ordem: 0, cronograma_evento: 'customizado',
  inicio_mes: 2, taxa_anual: 18, periodo_amortizacao_meses: 30, periodo_carencia_meses: 12, taxa_estruturacao_pct: 2,
});

async function preliminar(empresa: number, nome: string, extra: Record<string, unknown> = {}) {
  const e = await dados.criar('estudos', {
    nome, status: 'aprovado', tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar', autor_id: 1, empresa_id: empresa,
    terreno_manual_area: 1000, custo_terreno_m2: 500, considerar_custo_terreno: true, imposto_percentual: 4, ...extra,
  });
  await dados.criar('preliminar_produtos', { estudo_id: e.id, nome: 'Apto', ordem: 0, tipo: 'residencial', area_media_m2: 50, preco_venda_m2: 10_000, unidades: 10 });
  return e;
}

const novaEmpresa = async (nome = 'Norte') => (await dados.criar('empresas', { nome, autor_id: 1 })).id as number;

async function pagina(id: number) {
  const tela = new ViabTelaEmpresa() as any;
  tela.empresaId = id;
  await tela._carregar();
  return tela;
}
const kpi = (tela: any, chave: string) => tela._kpis(tela.consolidado).find((k: any) => k.chave === chave);

/** O texto de um template do Lit, com os valores no lugar: basta para ler um aviso sem navegador. */
function texto(t: any): string {
  if (t === null || t === undefined || typeof t === 'symbol' || typeof t === 'function') return '';
  if (Array.isArray(t)) return t.map(texto).join('');
  if (t.strings) return t.strings.map((s: string, i: number) => s + (i < t.values.length ? texto(t.values[i]) : '')).join('');
  return String(t);
}

/** Os números da faixa do estudo, pelas leituras que a tela dele faz. */
async function daTelaDoEstudo(estudo: any) {
  const pares = await Promise.all(Object.entries(LEITORES_API).map(async ([k, ler]) => [k, await ler(estudo)]));
  const lidos = Object.fromEntries(pares) as any;
  const { livre } = fluxoAoVivo(lidos, lidos.operacoesFunding.dados);
  return { ...indicadoresAoVivo(lidos), custo: proformaAvancado(livre, areaPrivativaTotalLinhas(lidos.receitas.dados)).investimentoTotal };
}

test('um estudo só: os números são os da tela do próprio estudo', async () => {
  const id = await novaEmpresa();
  const e = await avancado(id, 'A', 'jan/2027');
  await divida(e.id);
  const tela = await pagina(id);
  const doEstudo = await daTelaDoEstudo(e);
  assert.ok(doEstudo.vgv! > 0 && doEstudo.resultado! > 0 && doEstudo.exposicaoMaxima! < 0, 'a fixture precisa ter VGV, resultado e exposição');
  assert.equal(kpi(tela, 'resultado').valor, fmtR$Kpi(doEstudo.resultado!));
  assert.ok(doEstudo.custo > 0 && doEstudo.custo !== doEstudo.vgv);
  assert.equal(kpi(tela, 'custo').valor, fmtR$Kpi(doEstudo.custo));
  assert.equal(kpi(tela, 'exposicao').valor, fmtR$Kpi(Math.abs(doEstudo.exposicaoMaxima!)));
  assert.equal(kpi(tela, 'vgv').valor, fmtR$Kpi(doEstudo.vgv!), 'sem permuta física, o VGV é o potencial');
  assert.deepEqual(tela.consolidado.mensal.total.acumulado, doEstudo.acumulado.map((v) => v + 0));
  assert.ok(tela.consolidado.mensal.total.receita.some((v: number) => v > 0));
});

test('dois aprovados de datas diferentes: cada um no seu mês, e o total é a soma', async () => {
  const id = await novaEmpresa();
  const a = await avancado(id, 'A', 'jan/2027');
  const b = await avancado(id, 'B', 'jul/2028');
  const outra = await novaEmpresa('Sul');
  await avancado(outra, 'De fora', 'jan/2026');
  const tela = await pagina(id);
  assert.equal(pedidos.filter((p) => p.startsWith('/avancado/curvas')).length, 1, 'as curvas são do app: uma leitura para todos');
  assert.ok(!pedidos.some((p) => /config/.test(p)), 'sem Preliminar aprovado, a configuração não é lida');
  const r = tela.consolidado;
  assert.equal(r.dataInicio, 'jan/2027');
  assert.deepEqual(r.estudosNoFluxo.map((e: any) => [e.nome, e.inicio]), [['A', 0], ['B', 18]]);
  const [ia, ib] = [await daTelaDoEstudo(a), await daTelaDoEstudo(b)];
  assert.equal(kpi(tela, 'resultado').valor, fmtR$Kpi(ia.resultado! + ib.resultado!));
  assert.ok(Math.abs(r.totais.exposicaoMaxima.valor) < Math.abs(ia.exposicaoMaxima!) + Math.abs(ib.exposicaoMaxima!),
    'a exposição é a do caixa somado, não a soma das exposições');
  assert.equal(kpi(tela, 'aprovados').valor, '2');
  assert.equal(kpi(tela, 'exposicao-mes').valor, r.totais.exposicaoMaxima.data);
});

test('falha na leitura de um estudo: os outros somam, tudo sai como parcial e o CSV não sai', async () => {
  const id = await novaEmpresa();
  await avancado(id, 'A', 'jan/2027');
  const b = await avancado(id, 'B', 'jul/2028');
  quebrar = new RegExp(`^/estudos/${b.id}/avancado/custos`);
  const tela = await pagina(id);
  assert.deepEqual(tela.consolidado.estudosNoFluxo.map((e: any) => e.nome), ['A']);
  for (const chave of ['vgv', 'custo', 'resultado', 'exposicao']) {
    assert.match(kpi(tela, chave).rotulo, /\(parcial\)$/, chave);
    assert.match(kpi(tela, chave).title, /Parcial: sem B\.$/, chave);
  }
  assert.match(texto(tela._renderSemNumeros(() => {})), /Não foi possível ler o estudo “B”\..*são parciais/s);
  let baixou = false;
  (globalThis as any).document = { createElement: () => { baixou = true; return { click() {} }; } };
  tela._csv();
  delete (globalThis as any).document;
  assert.equal(baixou, false);
  assert.match(avisos.at(-1)!, /O arquivo sairia sem “B”/);

  quebrar = null;
  await tela._carregar();
  assert.equal(tela._semNumeros.length, 0);
  assert.equal(kpi(tela, 'vgv').rotulo, 'VGV');
  assert.deepEqual(tela.consolidado.estudosNoFluxo.map((e: any) => e.nome), ['A', 'B']);
});

test('o único aprovado falhou: os totais são "—", nunca zero', async () => {
  const id = await novaEmpresa();
  await avancado(id, 'A', 'jan/2027');
  quebrar = /avancado\/receitas/;
  const tela = await pagina(id);
  assert.deepEqual(['vgv', 'custo', 'resultado', 'exposicao', 'exposicao-mes'].map((c) => kpi(tela, c).valor), ['—', '—', '—', '—', '—']);
  assert.match(kpi(tela, 'vgv').title, /não puderam ser calculados/);
});

test('falha da Empresa, da lista de estudos e Empresa que não existe', async () => {
  const id = await novaEmpresa();
  quebrar = /^\/empresas/;
  let tela = await pagina(id);
  assert.match(texto(tela.render()), /ler a Empresa/);
  quebrar = /^\/estudos/;
  tela = await pagina(id);
  assert.match(texto(tela.render()), /ler os estudos da Empresa/);
  quebrar = null;
  tela = await pagina(999);
  assert.match(texto(tela.render()), /Empresa não encontrada/);
  // Pelo histórico do navegador, o mesmo elemento passa para uma Empresa que existe.
  tela.empresaId = id;
  tela.willUpdate(new Map([['empresaId', 999]]));
  assert.doesNotMatch(texto(tela.render()), /não encontrada/);
});

test('Preliminar aprovado entra só nos totais; sem data de início e sem aprovação ficam de fora, com aviso', async () => {
  const id = await novaEmpresa();
  const a = await avancado(id, 'A', 'jan/2027');
  await preliminar(id, 'P');
  await avancado(id, 'Sem data', null);
  await avancado(id, 'Rascunho', 'jan/2025', { status: 'rascunho' });
  const tela = await pagina(id);
  const r = tela.consolidado;
  assert.deepEqual(r.foraDoFluxoMensal.map((e: any) => e.nome), ['P']);
  // O VGV da Proforma do Avançado arredonda mês a mês: difere em centavos do potencial.
  assert.ok(Math.abs(r.totais.vgv - (await daTelaDoEstudo(a)).vgv! - 5_000_000) < 1, 'o VGV do Preliminar soma');
  assert.ok(pedidos.some((p) => /config/.test(p)));
  assert.equal(r.dataInicio, 'jan/2027', 'o rascunho não puxa o calendário');
  const t = texto(tela._renderAvisos(r));
  assert.match(t, /Só nos totais: “P”\. É Preliminar/);
  assert.match(t, /Fora da soma: “Sem data”\. Está aprovado, mas sem a data de início/);
  assert.ok(!/Rascunho/.test(t));
  assert.equal(kpi(tela, 'aprovados').valor, '3');
  const rascunho = (await dados.varrerTudo('estudos')).find((e: any) => e.nome === 'Rascunho');
  assert.ok(!pedidos.some((p) => p.startsWith(`/estudos/${rascunho.id}/`)), 'quem não soma não é calculado');
});

test('estudo que a pessoa não acessa: a página diz quantos ficaram de fora', async () => {
  const id = await novaEmpresa();
  await avancado(id, 'A', 'jan/2027');
  await avancado(id, 'De outro', 'jan/2027', { status: 'rascunho' });
  for (const e of await dados.varrerTudo('estudos')) await dados.criar('estudo_membros', { estudo_id: e.id, usuario_id: 9, funcao: 'leitor' });
  quem = { nivelApp: 'leitura', usuario: { id: 9, nome: 'Bia' } };
  const tela = await pagina(id);
  assert.deepEqual(tela.dados.estudos.map((e: any) => e.estudo.nome), ['A']);
  assert.equal(tela.dados.semAcesso, 1);
  assert.match(texto(tela._renderAvisos(tela.consolidado)), /1 estudo desta Empresa não entra na sua visão/);
});

test('terreno citado por mais de um aprovado é avisado, com o nome dos estudos', async () => {
  const id = await novaEmpresa();
  const noLote77 = async (nome: string) => {
    const e = await avancado(id, nome, 'jan/2027', { origem_terreno: 'nucleo' });
    await dados.criar('estudo_imoveis', { estudo_id: e.id, imovel_nucleo_id: 77, tipo_imovel: 'lote' });
  };
  await noLote77('A'); await noLote77('B');
  const tela = await pagina(id);
  assert.equal(tela.consolidado.terrenosRepetidos.length, 1);
  assert.match(texto(tela._renderAvisos(tela.consolidado)), /O terreno lote nº 77 é citado por mais de um estudo aprovado: “A” e “B”.*a soma conta os dois\./);
  await noLote77('C');
  const comTres = await pagina(id);
  assert.match(texto(comTres._renderAvisos(comTres.consolidado)), /“A”, “B” e “C”.*a soma conta todos\./);
});

test('nomes iguais levam o número, e a resposta velha não entra', async () => {
  const id = await novaEmpresa();
  const a = await avancado(id, 'Igual', 'jan/2027');
  const b = await avancado(id, 'Igual', 'jan/2027');
  const tela = await pagina(id);
  assert.deepEqual(tela.dados.estudos.map((e: any) => e.estudo.nome), [`Igual (nº ${a.id})`, `Igual (nº ${b.id})`]);
  const vazia = await novaEmpresa('Vazia');
  const lenta = tela._carregar();
  tela.empresaId = vazia;
  await Promise.all([lenta, tela._carregar()]);
  assert.equal(tela.dados.empresa.id, vazia);
  assert.equal(kpi(tela, 'vgv').valor, '—');
});

test('tabela e CSV têm os mesmos valores, na visão mensal e na anual', async () => {
  const id = await novaEmpresa();
  const a = await avancado(id, 'A', 'jan/2027');
  await avancado(id, '=B', 'jul/2028');
  await divida(a.id);
  const r = consolidarEmpresa(entradaDoConsolidado(await carregarEmpresa(id) as any));
  for (const visao of ['mensal', 'anual'] as const) {
    const linhas = linhasDaEmpresa(r, visao);
    assert.equal(linhas.length, 6 * 3, 'seis linhas, cada uma com os dois estudos');
    const csv = csvEmpresa(r, visao, { empresa: 'Norte', semAcesso: 2, saldoEmAberto: 10.5 }).split('\n');
    const cab = csv.findIndex((l) => l.startsWith('Linha;'));
    assert.deepEqual(csv[cab].split(';').slice(2), r[visao].rotulos);
    linhas.forEach((l, i) => {
      // O CSV troca os parênteses pelo sinal de menos; o número é o mesmo.
      const naTela = [l.total, ...l.valores].map((v) => celulaConsolidada(v, l.tipo, true).replace(/^\((.*)\)$/, '-$1'));
      assert.deepEqual(csv[cab + 1 + i].split(';').slice(1), naTela, `${visao} ${l.chave}`);
    });
    assert.ok(csv.includes('Estudos sem acesso, fora da soma;2'));
    // O rodapé segue o do CSV de Resultados: inteiros, e o valor somado não muda.
    assert.ok(csv.includes('Saldo devedor em aberto;11'));
    assert.ok(csv.includes(`VGV;${fmtR$Kpi(r.totais.vgv).replace(/^R\$\s/, '')}`));
    assert.ok(!csv.slice(cab).some((l) => /,\d\d(;|$)/.test(l)), 'nenhum valor com centavos');
    assert.ok(linhas.some((l) => l.valores.some((v) => v !== Math.round(v))), 'as séries seguem com centavos');
    assert.ok(!csvEmpresa(r, visao, { empresa: 'Norte', semAcesso: 0, saldoEmAberto: 0.4 }).includes('Saldo devedor'), 'dívida que publica zero não sai');
    assert.ok(!csv.some((l) => /(^|;)\s*=B/.test(l)), 'nome que começa com "=" não vira fórmula na planilha');
  }
});

test('saldo devedor em aberto: só o dos estudos que entram no fluxo', async () => {
  const id = await novaEmpresa();
  const a = await avancado(id, 'A', 'jan/2027');
  const semData = await avancado(id, 'Sem data', null);
  await divida(a.id); await divida(semData.id);
  const tela = await pagina(id);
  for (const e of tela.dados.estudos) e.saldoEmAberto = 100;
  assert.equal(tela._saldoEmAberto, 100);
  assert.match(texto(tela._renderAvisos(tela.consolidado)), /o conjunto dos estudos termina devendo/);
});

test('sem funding em nenhum estudo, as linhas de depois do funding não aparecem', async () => {
  const id = await novaEmpresa();
  await avancado(id, 'A', 'jan/2027');
  const r = consolidarEmpresa(entradaDoConsolidado(await carregarEmpresa(id) as any));
  assert.deepEqual(linhasDaEmpresa(r, 'anual').filter((l) => !l.pai).map((l) => l.chave), ['receita', 'custo', 'fluxoLivre', 'acumulado']);
});

test('célula: em inteiros, custo e negativo entre parênteses, e o que arredonda a zero vazio', () => {
  assert.equal(celulaConsolidada(1234.5, 'receita', true), '1.235');
  assert.equal(celulaConsolidada(1234.5, 'custo', true), '(1.235)');
  assert.equal(celulaConsolidada(1234.5, 'custo', false), '-1.235');
  assert.equal(celulaConsolidada(-1234.5, 'custo', true), '1.235', 'estorno de custo é entrada');
  assert.equal(celulaConsolidada(-1234.5, 'fluxo', false), '-1.235');
  for (const tipo of ['receita', 'custo', 'fluxo', 'acumulado'] as const) for (const v of [-0.49, 0, 0.49]) assert.equal(celulaConsolidada(v, tipo, true), '');
  assert.equal(celulaConsolidada(null, 'acumulado', true), '');
});

test('comLimite: nunca passa do limite e mantém a ordem', async () => {
  let agora = 0; let pico = 0;
  const r = await comLimite([5, 1, 3, 2, 4, 6, 0], ESTUDOS_POR_VEZ, async (n) => {
    pico = Math.max(pico, ++agora);
    await new Promise((ok) => setTimeout(ok, n));
    agora--;
    return n * 10;
  });
  assert.deepEqual(r, [50, 10, 30, 20, 40, 60, 0]);
  assert.equal(pico, ESTUDOS_POR_VEZ);
});

test('desenho: posições no calendário, pilha e eixos com o mesmo zero', () => {
  assert.deepEqual(faixaPct(12, 23, 48), { esquerda: 25, largura: 25 });
  assert.deepEqual(empilhar([3, -2, 4, 0, -1]), [{ i: 0, de: 0, ate: 3 }, { i: 1, de: 0, ate: -2 }, { i: 2, de: 3, ate: 7 }, { i: 4, de: -2, ate: -3 }]);
  const zero = ([min, max]: [number, number]) => max / (max - min);
  for (const [a, b] of [[[-3, 7], [-90, 20]], [[0, 5], [-10, 0]], [[0, 0], [0, 0]]] as [number, number][][]) {
    const e = eixosComMesmoZero(a, b);
    assert.ok(Math.abs(zero(e.a) - zero(e.b)) < 1e-9, 'o zero cai na mesma altura');
    for (const [faixa, eixo] of [[a, e.a], [b, e.b]]) assert.ok(eixo[0] <= faixa[0] + 1e-9 && eixo[1] >= faixa[1] - 1e-9, 'tudo cabe');
  }
  assert.deepEqual(anosDoEixo('nov/2026', 60).map((a) => a.rotulo), ['2026', '2028', '2029', '2030', '2031'], 'rótulo que cairia sobre o anterior não sai');
});

test('tabela: a cor segue o número publicado, e célula vazia não tem cor', async () => {
  const id = await novaEmpresa();
  await avancado(id, 'A', 'jan/2027');
  const tela = await pagina(id);
  tela.consolidado.anual.total.fluxoLivre.splice(0, 4, -0.3, 0.3, -0.5, 7.2);
  const linha = texto(tela._renderTabela(tela.consolidado)).split('data-linha=fluxoLivre')[1];
  const celulas = [...linha.matchAll(/<td class="num ([^"]*)">([^<]*)</g)].slice(0, 4).map((m) => [m[1], m[2]]);
  assert.deepEqual(celulas, [['', ''], ['', ''], ['neg', '(1)'], ['pos', '7']]);
});

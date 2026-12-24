// O que falta em cada etapa (Rodada 18, fase 2) — módulo puro.
//
// Prova, na ordem dos critérios da issue: um caso de cada estado que a etapa
// admite (o Resumo é sempre concluído; Cenários nunca fica pendente);
// o inventário dos códigos de `fluxo-invariantes.ts` contra o mapa; o estudo
// limpo (montado e conferido pelas invariantes de verdade) devolvendo as oito
// etapas sem pendência; e, para cada pendência da tabela da rodada, um caso
// que a acende e outro que a apaga. São testes do módulo puro: não provam
// fiação em tela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIAS_DATA_ROOM, CHECKLIST_DATA_ROOM } from './data-room.js';
import {
  ETAPAS, MAPA_DIVERGENCIAS, SO_ERRO_DEIXA_PENDENTE, estadoDasEtapas,
  type ChecklistDataRoom, type EntradaEtapas, type EtapaId,
} from './etapas-estado.js';
import { calcularFluxo, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import {
  type Divergencia, validarContratacao, validarCustosDuplicados, validarFluxoCalc, validarImposto,
  validarPermutaFisica, validarProduto, validarReconciliacaoCamadas, validarSafrasReceita,
} from './fluxo-invariantes.js';
import { CRONO, CUSTOS, DATA_INICIO } from './render/casos/dados.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// ── Fixture: um estudo limpo ────────────────────────────────────────────────

const TIPOLOGIAS = [{ id: 1, nome: 'Tipo 2Q', quantidade: 80, area_privativa_m2: 62, tipo_unidade: 'apartamento' }];
const GRUPO = {
  id: 1,
  nome: 'Torre A',
  fase_label: 'lancamento',
  tipologias: [{ id: 1, tipologia_id: 1, quantidade: 80, area_privativa_m2: 62, preco_m2: 11_000 }],
  absorcao: { modo: 'linear', aplicado: true },
  fluxo_pagamento: {
    componentes: [{ tipo: 'imediato', participacaoPct: 100, descontoPct: 0 }],
    aplicado: true,
  },
};
const ESTUDO = { id: 1, nivel_analise: 'avancado', data_inicio_projeto: DATA_INICIO, taxa_desconto_aa: 12 };
const IMPOSTO = { ativo: true, pct: 4 };

const checklistCompleto = (): ChecklistDataRoom => ({
  terreno: [], juridico: [], financeiro: [], outros: [],
  projeto: ['Imagem principal', 'Documento de projeto'].map((rotulo) => ({ rotulo, estado: 'presente' as const })),
  comercial: ['Anúncios', 'População', 'Mercado'].map((rotulo) => ({ rotulo, estado: 'presente' as const })),
});

/** O fluxo e as divergências do estudo, como a Reconciliação do Fluxo de Caixa os monta. */
function calcularLimpo(): { fluxo: FluxoCalc; divergencias: Divergencia[] } {
  const config = {
    dataInicio: DATA_INICIO, taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, cronograma: CRONO,
    linhasReceita: [GRUPO], linhasCusto: CUSTOS, curvas: [], areaTerreno: 4_800, ret: IMPOSTO,
  } as FluxoConfig;
  const fluxo = calcularFluxo(config);
  const divergencias = [
    ...validarProduto([GRUPO], CUSTOS, TIPOLOGIAS, CRONO, fluxo.prazo),
    ...validarPermutaFisica(CUSTOS, TIPOLOGIAS),
    ...validarCustosDuplicados(CUSTOS),
    ...validarContratacao([GRUPO], CRONO, fluxo.prazo, fluxo.vendaBrutaContratada, 0.01, CUSTOS),
    ...validarSafrasReceita([GRUPO], CRONO, fluxo.prazo, 0.01, CUSTOS, 0),
    ...validarFluxoCalc(fluxo),
    ...validarImposto(IMPOSTO),
    ...validarReconciliacaoCamadas(ESTUDO, CUSTOS, TIPOLOGIAS),
  ];
  return { fluxo, divergencias };
}

const LIMPO = calcularLimpo();

/** A entrada de um estudo em que nada falta. Cada teste muda uma coisa só. */
function limpa(muda: Partial<EntradaEtapas> = {}): EntradaEtapas {
  return {
    estudo: { ...ESTUDO },
    cronograma: CRONO,
    tipologias: TIPOLOGIAS,
    custos: CUSTOS,
    gruposReceita: [GRUPO],
    operacoesFunding: [],
    fluxo: LIMPO.fluxo,
    divergencias: LIMPO.divergencias,
    checklistDataRoom: checklistCompleto(),
    analiseMercado: { analise: { id: 1 }, regiao: { id: 7 } },
    cenariosSalvos: [{ id: 1, nome: 'Pessimista' }],
    ...muda,
  };
}

const div = (codigo: string, severidade: 'erro' | 'alerta', extra: Partial<Divergencia> = {}): Divergencia => ({
  codigo, severidade, esperado: 0, encontrado: 0, diferenca: 0, mensagem: 'texto técnico do validador', ...extra,
});

const estado = (e: EntradaEtapas, etapa: EtapaId) => estadoDasEtapas(e)[etapa];
const codigos = (e: EntradaEtapas, etapa: EtapaId) => estado(e, etapa).pendencias.map((p) => p.codigo);

// ── Estudo limpo ───────────────────────────────────────────────────────────

test('a fixture é limpa de verdade: as invariantes do app não acusam nada nela', () => {
  assert.deepEqual(LIMPO.divergencias, []);
});

test('estudo limpo: as oito etapas concluídas, sem pendência', () => {
  const r = estadoDasEtapas(limpa());
  assert.deepEqual(Object.keys(r), ETAPAS.map((e) => e.id));
  for (const { id } of ETAPAS) {
    assert.deepEqual(r[id], { estado: 'concluida', pendencias: [] }, id);
  }
});

test('as etapas são as oito da decisão D1, na ordem, e apontam para as páginas internas', () => {
  assert.deepEqual(ETAPAS.map((e) => e.rotulo), [
    'Resumo', 'Empreendimento', 'Custos', 'Viabilidade', 'Funding', 'Resultados', 'Cenários', 'Análise de mercado',
  ]);
  const fonte = readFileSync(join(RAIZ, 'frontend/tela-avancado.ts'), 'utf8');
  for (const { pagina } of ETAPAS) {
    assert.match(fonte, new RegExp(`\\{ id: '${pagina}',\\s+label:`), `página ${pagina} existe em tela-avancado.ts`);
  }
});

// ── Invariantes do resultado ───────────────────────────────────────────────

test('pendente ⟺ há pendência; e toda pendência é da própria etapa', () => {
  const entradas: EntradaEtapas[] = [
    limpa(), {}, limpa({ estudo: { ...ESTUDO, data_inicio_projeto: null } }),
    limpa({ divergencias: Object.keys(MAPA_DIVERGENCIAS).map((c) => div(c, 'erro')) }),
  ];
  for (const e of entradas) {
    for (const [id, s] of Object.entries(estadoDasEtapas(e))) {
      assert.equal(s.estado === 'pendente', s.pendencias.length > 0, id);
      for (const p of s.pendencias) assert.equal(p.etapa, id);
    }
  }
});

test('nada carregado: nenhuma etapa que lê dado sai concluída', () => {
  const r = estadoDasEtapas({});
  assert.equal(r.resumo.estado, 'concluida'); // é leitura, não tem o que faltar
  for (const id of ['empreendimento', 'custos', 'viabilidade', 'funding', 'resultados', 'cenarios', 'mercado'] as const) {
    assert.equal(r[id].estado, 'a_fazer', id);
  }
});

test('cada pedaço de dado não lido impede de concluir a etapa que o lê', () => {
  const casos: [keyof EntradaEtapas, EtapaId[]][] = [
    ['estudo', ['empreendimento', 'viabilidade']],
    ['cronograma', ['empreendimento']],
    ['tipologias', ['empreendimento', 'viabilidade']],
    ['checklistDataRoom', ['empreendimento', 'mercado']],
    ['custos', ['custos']],
    ['divergencias', ['custos', 'viabilidade', 'resultados']],
    ['gruposReceita', ['viabilidade']],
    ['operacoesFunding', ['funding']],
    ['fluxo', ['resultados']],
    ['analiseMercado', ['mercado']],
    ['cenariosSalvos', ['cenarios']],
  ];
  for (const [campo, etapas] of casos) {
    const r = estadoDasEtapas(limpa({ [campo]: undefined }));
    for (const { id } of ETAPAS) {
      const esperado = etapas.includes(id) ? 'a_fazer' : 'concluida';
      assert.equal(r[id].estado, esperado, `${String(campo)} ausente → ${id}`);
    }
  }
});

// ── Inventário: todo código das invariantes tem etapa ──────────────────────

/** Os códigos que `fluxo-invariantes.ts` emite, lidos do FONTE VERSIONADO. */
function codigosDasInvariantes(): string[] {
  const arquivo = 'frontend/fluxo-invariantes.ts';
  const versionados = execFileSync('git', ['ls-files', arquivo], { cwd: RAIZ, encoding: 'utf8' })
    .split('\n').filter(Boolean);
  assert.deepEqual(versionados, [arquivo], 'fluxo-invariantes.ts precisa estar versionado');
  const fonte = readFileSync(join(RAIZ, arquivo), 'utf8');
  // Todo `codigo:` do arquivo, menos a declaração do tipo, tem de ser um
  // literal que o padrão lê: código montado por constante ou template sumiria
  // do inventário em silêncio, e aqui ele reprova.
  const usos = [...fonte.matchAll(/\bcodigo:\s*([^,\n}]*)/g)].map((m) => m[1].trim())
    .filter((v) => v !== 'string;' && v !== 'string');
  const literais = usos.map((v) => /^['"]([A-Z0-9_]+)['"]$/.exec(v));
  assert.deepEqual(usos.filter((_, i) => !literais[i]), [], 'código emitido que não é literal: o inventário não o lê');
  return [...new Set(literais.map((m) => m![1]))].sort();
}

test('inventário: todo código emitido por fluxo-invariantes.ts está no mapa', () => {
  const emitidos = codigosDasInvariantes();
  // Rede da própria leitura: se o padrão deixasse de casar, a lista sairia
  // vazia e o teste passaria sem conferir nada.
  assert.ok(emitidos.length >= 30, `poucos códigos lidos (${emitidos.length})`);
  const semEtapa = emitidos.filter((c) => !(c in MAPA_DIVERGENCIAS));
  assert.deepEqual(semEtapa, [], 'código novo sem etapa: acrescente-o a MAPA_DIVERGENCIAS');
});

test('inventário: o mapa não guarda código que as invariantes não emitem mais', () => {
  const emitidos = new Set(codigosDasInvariantes());
  const mortos = Object.keys(MAPA_DIVERGENCIAS).filter((c) => !emitidos.has(c));
  assert.deepEqual(mortos, []);
});

test('mapa: a divisão proposta na issue (estoque, produto, contratação, safras e carteira → Viabilidade; …)', () => {
  const por = (etapa: EtapaId) => Object.entries(MAPA_DIVERGENCIAS)
    .filter(([, r]) => r.etapa === etapa).map(([c]) => c).sort();
  assert.deepEqual(por('custos'), [
    'CATEGORIA_CUSTO_DUPLICADA', 'IMPOSTO_ZERO', 'PERMUTA_FISICA_EXCEDE_ESTOQUE', 'PERMUTA_FISICA_INCOMPLETA',
  ]);
  assert.deepEqual(por('funding'), [
    'CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', 'DIVIDA_FINAL_NAO_ZERA', 'DIVIDA_NEGATIVA', 'EQUITY_SEM_APORTE',
    'HORIZONTE_TRUNCA_FUNDING', 'RETORNO_EQUITY_EXCEDE_RECEITA', 'RETORNO_EQUITY_NEGATIVO',
  ]);
  assert.deepEqual(por('resultados'), [
    'CAMADAS_DIVERGEM_PERMUTA_FISICA', 'FLUXO_FUNDING_NAO_RECONCILIA', 'RECEITA_BRUTA_NAO_CONSERVA',
    'RECEITA_MENSAL_NAO_RECONCILIA', 'RECEITA_TOTAL_NAO_RECONCILIA',
  ]);
  for (const c of Object.keys(MAPA_DIVERGENCIAS)) {
    assert.ok(['custos', 'funding', 'resultados', 'viabilidade'].includes(MAPA_DIVERGENCIAS[c].etapa), c);
  }
});

test('mensagens: curtas, em português de usuário, sem código técnico', () => {
  const todas = Object.keys(MAPA_DIVERGENCIAS).map((c) => div(c, 'erro', { linha: 'Torre A', mes: 4 }));
  const r = estadoDasEtapas(limpa({ divergencias: todas }));
  const pendencias = Object.values(r).flatMap((s) => s.pendencias);
  assert.ok(pendencias.length > 0);
  for (const p of pendencias) {
    assert.doesNotMatch(p.mensagem, /[A-Z]{3,}_[A-Z_]+/, `código técnico em "${p.mensagem}"`);
    assert.doesNotMatch(p.mensagem, /#\d+|undefined|NaN|null/, p.mensagem);
    assert.ok(p.mensagem.length <= 100, `longa demais: "${p.mensagem}"`);
    assert.notEqual(p.mensagem, 'texto técnico do validador');
  }
});

test('código sem regra não some: cai em Resultados, onde a Reconciliação o mostra, mesmo sendo alerta', () => {
  for (const sev of ['erro', 'alerta'] as const) {
    const e = limpa({ divergencias: [div('CODIGO_QUE_NAO_EXISTE', sev)] });
    assert.equal(estado(e, 'resultados').estado, 'pendente', sev);
    assert.equal(estado(e, 'resultados').pendencias[0].subAba, undefined, sev);
  }
});

test('mensagens: o texto de cada etapa de destino diz o que falta, com nome e mês', () => {
  const m = (etapa: EtapaId, d: Divergencia) =>
    estado(limpa({ divergencias: [d], operacoesFunding: [{ id: 1 }] }), etapa).pendencias[0].mensagem;
  assert.equal(m('funding', div('DIVIDA_NEGATIVA', 'erro', { linha: 'CRI', mes: 7 })),
    'CRI: o saldo fica negativo no mês 8');
  assert.equal(m('funding', div('CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', 'alerta', { mes: 0 })),
    'O caixa acumulado fica negativo no mês 1, depois do funding');
  assert.equal(m('viabilidade', div('CARTEIRA_NEGATIVA', 'erro', { mes: 11 })),
    'A carteira de clientes fica negativa no mês 12');
  assert.equal(m('viabilidade', div('CARTEIRA_NAO_ZERA', 'erro', { linha: 'Torre A / Parcelas' })),
    'Fluxo de pagamento de Torre A / Parcelas: a carteira não zera no último vencimento');
  assert.equal(m('custos', div('CATEGORIA_CUSTO_DUPLICADA', 'alerta', { linha: 'Construção' })),
    'Construção aparece em mais de uma linha do mesmo grupo de custos');
});

// ── Severidade ─────────────────────────────────────────────────────────────

test('Resultados: erro de reconciliação deixa pendente; alerta não', () => {
  assert.equal(SO_ERRO_DEIXA_PENDENTE.resultados, true);
  const erro = limpa({ divergencias: [div('RECEITA_TOTAL_NAO_RECONCILIA', 'erro')] });
  assert.equal(estado(erro, 'resultados').estado, 'pendente');
  const alerta = limpa({ divergencias: [div('CAMADAS_DIVERGEM_PERMUTA_FISICA', 'alerta', { linha: 'Permuta física residencial' })] });
  assert.deepEqual(estado(alerta, 'resultados'), { estado: 'concluida', pendencias: [] });
});

test('nas outras etapas o alerta que a tabela lista deixa pendente', () => {
  for (const [codigo, etapa] of [
    ['CATEGORIA_CUSTO_DUPLICADA', 'custos'], ['IMPOSTO_ZERO', 'custos'], ['PERMUTA_FISICA_INCOMPLETA', 'custos'],
    ['EQUITY_SEM_APORTE', 'funding'], ['CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', 'funding'],
  ] as const) {
    const e = limpa({ divergencias: [div(codigo, 'alerta')], operacoesFunding: [{ id: 1 }] });
    assert.deepEqual(codigos(e, etapa), [codigo], codigo);
  }
});

// ── Resumo ────────────────────────────────────────────────────────────────

test('Resumo: sempre concluído (é leitura)', () => {
  for (const e of [{}, limpa(), limpa({ divergencias: [div('RECEITA_TOTAL_NAO_RECONCILIA', 'erro')] })]) {
    assert.deepEqual(estado(e, 'resumo'), { estado: 'concluida', pendencias: [] });
  }
});

// ── Empreendimento ─────────────────────────────────────────────────────────

test('Empreendimento: a fazer sem tipologia, concluído com ela', () => {
  assert.equal(estado(limpa({ tipologias: [] }), 'empreendimento').estado, 'a_fazer');
  assert.equal(estado(limpa(), 'empreendimento').estado, 'concluida');
});

test('Empreendimento: data de início ausente acende; preenchida apaga', () => {
  for (const vazio of [null, undefined, '']) {
    const e = limpa({ estudo: { ...ESTUDO, data_inicio_projeto: vazio } });
    assert.deepEqual(estado(e, 'empreendimento').pendencias, [{
      etapa: 'empreendimento', codigo: 'DATA_INICIO_AUSENTE', subAba: 'cronograma',
      mensagem: 'Falta a data de início do projeto',
    }], String(vazio));
  }
  assert.deepEqual(codigos(limpa(), 'empreendimento'), []);
});

test('Empreendimento: data de início inválida acende; válida apaga', () => {
  const e = limpa({ estudo: { ...ESTUDO, data_inicio_projeto: '2027-01' } });
  assert.deepEqual(codigos(e, 'empreendimento'), ['DATA_INICIO_INVALIDA']);
  // Só espaços: a tela testa o valor sem aparar e mostra o banner de inválida.
  assert.deepEqual(codigos(limpa({ estudo: { ...ESTUDO, data_inicio_projeto: '   ' } }), 'empreendimento'),
    ['DATA_INICIO_INVALIDA']);
  assert.equal(estado(e, 'empreendimento').estado, 'pendente');
  assert.deepEqual(codigos(limpa({ estudo: { ...ESTUDO, data_inicio_projeto: 'Mar/2028' } }), 'empreendimento'), []);
});

test('Empreendimento: Lançamento que alcança o fim da Obra acende; janela coerente apaga', () => {
  const ruim = CRONO.map((ev) => (ev.evento === 'lancamento' ? { ...ev, duracao_meses: 30 } : ev));
  const e = limpa({ cronograma: ruim });
  assert.deepEqual(codigos(e, 'empreendimento'), ['JANELA_OBRA_VAZIA']);
  assert.equal(estado(e, 'empreendimento').pendencias[0].subAba, 'cronograma');
  assert.deepEqual(codigos(limpa({ cronograma: [] }), 'empreendimento'), []);
});

test('data room (decisão do dono): itens do Empreendimento em Empreendimento, os do Apelo em Análise de mercado', () => {
  const pendente = checklistCompleto();
  pendente.projeto[1] = { rotulo: 'Documento de projeto', estado: 'pendente' };
  pendente.comercial[0] = { rotulo: 'Anúncios', estado: 'pendente' };
  const r = estadoDasEtapas(limpa({ checklistDataRoom: pendente }));
  assert.deepEqual(r.empreendimento.pendencias.map((p) => [p.codigo, p.subAba, p.mensagem]), [
    ['DATA_ROOM_PENDENTE', 'data-room', 'Falta anexar ao data room: Documento de projeto'],
  ]);
  assert.deepEqual(r.mercado.pendencias, [
    { etapa: 'mercado', codigo: 'FONTE_APELO_PENDENTE', mensagem: 'Falta a fonte do apelo: Anúncios' },
  ]);
  // A origem vem de CHECKLIST_DATA_ROOM, não da categoria pelo nome.
  for (const { id } of CATEGORIAS_DATA_ROOM) {
    for (const item of CHECKLIST_DATA_ROOM[id]) {
      assert.ok(['empreendimento', 'apelo'].includes(item.origem), `${id}/${item.tipo}`);
    }
  }
});

test('data room: item indisponível não conclui só a etapa da origem dele', () => {
  const doApelo = checklistCompleto();
  doApelo.comercial[2] = { rotulo: 'Mercado', estado: 'indisponivel' };
  const r1 = estadoDasEtapas(limpa({ checklistDataRoom: doApelo }));
  assert.equal(r1.empreendimento.estado, 'concluida');
  assert.deepEqual(r1.mercado, { estado: 'a_fazer', pendencias: [] });
  const doEmpreendimento = checklistCompleto();
  doEmpreendimento.projeto[0] = { rotulo: 'Imagem principal', estado: 'indisponivel' };
  const r2 = estadoDasEtapas(limpa({ checklistDataRoom: doEmpreendimento }));
  assert.deepEqual(r2.empreendimento, { estado: 'a_fazer', pendencias: [] });
  assert.equal(r2.mercado.estado, 'concluida');
});

test('Análise de mercado: fonte do apelo faltando não aparece enquanto a análise nunca rodou', () => {
  const pendente = checklistCompleto();
  pendente.comercial[1] = { rotulo: 'População', estado: 'pendente' };
  assert.deepEqual(estado(limpa({ checklistDataRoom: pendente, analiseMercado: null }), 'mercado'),
    { estado: 'a_fazer', pendencias: [] });
});

// ── Custos ────────────────────────────────────────────────────────────────

test('Custos: a fazer sem linha com valor; concluído com uma', () => {
  assert.equal(estado(limpa({ custos: [] }), 'custos').estado, 'a_fazer');
  const zeradas = [{ id: 1, grupo: 'obra', categoria: 'Construção', orcamento_valor: 0, orcamento_unidade: 'rs' },
    { id: 2, grupo: 'terreno', categoria: 'Preço', orcamento_valor: null }];
  assert.equal(estado(limpa({ custos: zeradas }), 'custos').estado, 'a_fazer');
  const canonica = [{ id: 1, grupo: 'obra', categoria: 'Construção', orcamento_valor: 0, orcamento_valor_canonico: 1000 }];
  assert.equal(estado(limpa({ custos: canonica }), 'custos').estado, 'concluida');
});

test('Custos: cada divergência da tabela acende e o estudo limpo a apaga', () => {
  const casos: [string, 'erro' | 'alerta', Partial<Divergencia>, string | undefined][] = [
    ['CATEGORIA_CUSTO_DUPLICADA', 'alerta', { linha: 'Construção' }, undefined],
    ['IMPOSTO_ZERO', 'alerta', { linha: 'Imposto padrão' }, 'financeiro'],
    ['PERMUTA_FISICA_INCOMPLETA', 'alerta', { linha: 'Permuta física' }, 'terreno'],
    ['PERMUTA_FISICA_EXCEDE_ESTOQUE', 'erro', { linha: 'Tipo 2Q' }, 'terreno'],
  ];
  for (const [codigo, sev, extra, subAba] of casos) {
    const s = estado(limpa({ divergencias: [div(codigo, sev, extra)] }), 'custos');
    assert.equal(s.estado, 'pendente', codigo);
    assert.equal(s.pendencias[0].subAba, subAba, codigo);
  }
  assert.equal(estado(limpa(), 'custos').estado, 'concluida');
});

test('Custos: as mensagens do imposto e da permuta incompleta seguem o caso', () => {
  const m = (d: Divergencia) => estado(limpa({ divergencias: [d] }), 'custos').pendencias[0].mensagem;
  assert.equal(m(div('IMPOSTO_ZERO', 'alerta', { linha: 'RET' })), 'O RET está com alíquota zero');
  assert.equal(m(div('IMPOSTO_ZERO', 'alerta', { linha: 'Imposto padrão' })), 'O estudo não tem alíquota de imposto');
  assert.equal(m(div('PERMUTA_FISICA_INCOMPLETA', 'alerta', { linha: 'Permuta física' })), 'Há uma permuta física sem tipologia');
  assert.equal(m(div('PERMUTA_FISICA_INCOMPLETA', 'alerta', { linha: 'Tipo 2Q' })), 'Tipo 2Q: a permuta física está sem quantidade');
});

test('Custos: divergências reais das invariantes acendem (custo duplicado, imposto zerado, permuta)', () => {
  const duplicado = [...CUSTOS, { ...CUSTOS[1], id: 99 }];
  const permuta = [...CUSTOS, { id: 98, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física', permuta_tipologia_id: null }];
  const divergencias = [
    ...validarCustosDuplicados(duplicado),
    ...validarImposto({ ativo: false, pct: 0 } as any),
    ...validarPermutaFisica(permuta, TIPOLOGIAS),
  ];
  assert.deepEqual(codigos(limpa({ divergencias }), 'custos').sort(), [
    'CATEGORIA_CUSTO_DUPLICADA', 'IMPOSTO_ZERO', 'PERMUTA_FISICA_INCOMPLETA',
  ]);
});

// ── Viabilidade ───────────────────────────────────────────────────────────

const grupo = (muda: Record<string, any>) => ({ ...GRUPO, ...muda });

test('Viabilidade: a fazer sem grupo; concluído com o grupo limpo', () => {
  assert.equal(estado(limpa({ gruposReceita: [] }), 'viabilidade').estado, 'a_fazer');
  assert.equal(estado(limpa(), 'viabilidade').estado, 'concluida');
});

test('Viabilidade: Absorção não aplicada acende; aplicada apaga', () => {
  const e = limpa({ gruposReceita: [grupo({ absorcao: { modo: 'linear' } })] });
  assert.deepEqual(estado(e, 'viabilidade').pendencias, [{
    etapa: 'viabilidade', codigo: 'ABSORCAO_NAO_APLICADA', subAba: 'receitas',
    mensagem: 'Falta aplicar a Absorção de vendas do grupo Torre A',
  }]);
  assert.equal(estado(limpa({ gruposReceita: [grupo({ absorcao: null })] }), 'viabilidade').pendencias.length, 1);
});

test('Viabilidade: Fluxo de pagamento não aplicado acende; aplicado apaga', () => {
  const naoAplicado = grupo({ fluxo_pagamento: { componentes: GRUPO.fluxo_pagamento.componentes } });
  assert.deepEqual(codigos(limpa({ gruposReceita: [naoAplicado] }), 'viabilidade'), ['PAGAMENTO_NAO_APLICADO']);
  assert.deepEqual(codigos(limpa(), 'viabilidade'), []);
});

test('Viabilidade: plano no formato antigo acende (uma pendência só); migrado apaga', () => {
  const legado = grupo({ fluxo_pagamento: { entrada: [{ pct: 100, parcelas: 1 }], aplicado: false } });
  assert.deepEqual(codigos(limpa({ gruposReceita: [legado] }), 'viabilidade'), ['PLANO_NAO_MIGRADO']);
  const legadoAplicado = grupo({ fluxo_pagamento: { entrada: [{ pct: 100, parcelas: 1 }], aplicado: true } });
  assert.deepEqual(codigos(limpa({ gruposReceita: [legadoAplicado] }), 'viabilidade'), ['PLANO_NAO_MIGRADO']);
  assert.deepEqual(codigos(limpa({ gruposReceita: [grupo({ fluxo_pagamento: null })] }), 'viabilidade'), ['PLANO_NAO_MIGRADO']);
});

test('Viabilidade: unidades do catálogo sem alocar acendem; alocadas apagam — e contam uma vez com a invariante', () => {
  const parcial = grupo({ tipologias: [{ ...GRUPO.tipologias[0], quantidade: 70 }] });
  const s = estado(limpa({ gruposReceita: [parcial] }), 'viabilidade');
  assert.deepEqual(s.pendencias.map((p) => [p.codigo, p.mensagem]), [
    ['UNIDADES_NAO_ALOCADAS', 'Tipo 2Q: 10 unidades ainda sem grupo de vendas'],
  ]);
  // A mesma sobra vista por `validarProduto` (PRODUTO_SUBALOCADO) não vira
  // segunda pendência.
  const sub = validarProduto([parcial], CUSTOS, TIPOLOGIAS, CRONO, LIMPO.fluxo.prazo)
    .filter((d) => d.codigo === 'PRODUTO_SUBALOCADO');
  assert.equal(sub.length, 1);
  const comInvariante = estado(limpa({ gruposReceita: [parcial], divergencias: sub }), 'viabilidade');
  assert.equal(comInvariante.pendencias.length, 1);
  // Uma unidade: singular.
  const uma = grupo({ tipologias: [{ ...GRUPO.tipologias[0], quantidade: 79 }] });
  assert.equal(estado(limpa({ gruposReceita: [uma] }), 'viabilidade').pendencias[0].mensagem,
    'Tipo 2Q: 1 unidade ainda sem grupo de vendas');
  assert.deepEqual(codigos(limpa(), 'viabilidade'), []);
});

test('Viabilidade: dois grupos com o mesmo nome são duas pendências, não uma', () => {
  const semAbsorcao = grupo({ absorcao: { modo: 'linear' } });
  const s = estado(limpa({ gruposReceita: [semAbsorcao, { ...semAbsorcao, id: 2 }] }), 'viabilidade');
  assert.deepEqual(s.pendencias.map((p) => p.codigo), ['ABSORCAO_NAO_APLICADA', 'ABSORCAO_NAO_APLICADA']);
  // O mesmo vale para dois componentes do mesmo plano com o mesmo defeito.
  const dois = [div('CARTEIRA_NAO_ZERA', 'erro', { linha: 'Torre A / Parcelas', safra: 3 }),
    div('CARTEIRA_NAO_ZERA', 'erro', { linha: 'Torre A / Parcelas', safra: 9 })];
  assert.equal(estado(limpa({ divergencias: dois }), 'viabilidade').pendencias.length, 2);
});

test('Viabilidade: taxa de desconto vazia acende; preenchida (inclusive 0) apaga', () => {
  for (const vazia of [null, undefined, '', '  ', 'abc']) {
    const e = limpa({ estudo: { ...ESTUDO, taxa_desconto_aa: vazia } });
    assert.deepEqual(estado(e, 'viabilidade').pendencias, [{
      etapa: 'viabilidade', codigo: 'TAXA_DESCONTO_VAZIA', subAba: 'financeiro',
      mensagem: 'Falta a taxa de desconto do estudo',
    }], String(vazia));
  }
  for (const cheia of [0, 12, '10.5']) {
    assert.deepEqual(codigos(limpa({ estudo: { ...ESTUDO, taxa_desconto_aa: cheia } }), 'viabilidade'), [], String(cheia));
  }
});

test('Viabilidade: divergências de estoque, produto, contratação, safras e carteira acendem', () => {
  const daViabilidade = Object.entries(MAPA_DIVERGENCIAS).filter(([, r]) => r.etapa === 'viabilidade').map(([c]) => c);
  for (const codigo of daViabilidade) {
    const s = estado(limpa({ divergencias: [div(codigo, 'alerta', { linha: 'Tipo 2Q', mes: 2 })] }), 'viabilidade');
    assert.equal(s.estado, 'pendente', codigo);
    assert.equal(s.pendencias[0].subAba, 'receitas', codigo);
  }
});

test('Viabilidade: a mesma violação em unidades e em m² conta uma pendência', () => {
  const e = limpa({ divergencias: [
    div('ESTOQUE_MENSAL_NEGATIVO', 'erro', { linha: 'Tipo 2Q', mes: 5 }),
    div('ESTOQUE_M2_MENSAL_NEGATIVO', 'alerta', { linha: 'Tipo 2Q', mes: 5 }),
    div('ESTOQUE_FINAL_NAO_ZERA', 'erro', { linha: 'Tipo 2Q', mes: 40 }),
    div('ESTOQUE_M2_FINAL_NAO_ZERA', 'alerta', { linha: 'Tipo 2Q', mes: 40 }),
  ] });
  assert.deepEqual(estado(e, 'viabilidade').pendencias.map((p) => p.mensagem), [
    'Tipo 2Q: o estoque fica negativo no mês 6',
    'Tipo 2Q: o estoque não zera ao fim das vendas',
  ]);
});

test('Viabilidade: a Absorção que não fecha, vinda da invariante real, acende', () => {
  const curta = grupo({ absorcao: { modo: 'personalizado', meses: [{ mes: 12, pct: 50 }], aplicado: true } });
  const divergencias = validarProduto([curta], CUSTOS, TIPOLOGIAS, CRONO, LIMPO.fluxo.prazo);
  assert.ok(divergencias.some((d) => d.codigo === 'ABSORCAO_NAO_FECHA'));
  const s = estado(limpa({ gruposReceita: [curta], divergencias }), 'viabilidade');
  assert.ok(s.pendencias.some((p) => p.mensagem === 'A Absorção de vendas do grupo Torre A não fecha 100%'));
});

// ── Funding ───────────────────────────────────────────────────────────────

test('Funding: sem operação, concluído (é opcional); com operação e sem divergência, concluído', () => {
  assert.equal(estado(limpa({ operacoesFunding: [] }), 'funding').estado, 'concluida');
  assert.equal(estado(limpa({ operacoesFunding: [], divergencias: undefined }), 'funding').estado, 'concluida');
  assert.equal(estado(limpa({ operacoesFunding: [{ id: 1 }] }), 'funding').estado, 'concluida');
});

test('Funding: cada divergência de funding acende; sem ela, apaga; não lida, não conclui', () => {
  const doFunding = Object.entries(MAPA_DIVERGENCIAS).filter(([, r]) => r.etapa === 'funding').map(([c]) => c);
  for (const codigo of doFunding) {
    const s = estado(limpa({ operacoesFunding: [{ id: 1 }], divergencias: [div(codigo, 'erro', { linha: 'CRI' })] }), 'funding');
    assert.equal(s.estado, 'pendente', codigo);
    assert.equal(s.pendencias[0].subAba, 'operacoes', codigo);
  }
  assert.equal(estado(limpa({ operacoesFunding: [{ id: 1 }], divergencias: undefined }), 'funding').estado, 'a_fazer');
});

// ── Resultados ────────────────────────────────────────────────────────────

test('Resultados: erro de reconciliação acende; sem ele apaga; sem fluxo, a fazer', () => {
  const s = estado(limpa({ divergencias: [div('RECEITA_MENSAL_NAO_RECONCILIA', 'erro', { mes: 3 })] }), 'resultados');
  assert.deepEqual(s.pendencias, [{
    etapa: 'resultados', codigo: 'RECEITA_MENSAL_NAO_RECONCILIA',
    mensagem: 'A receita bruta não bate com principal mais juros no mês 4',
  }]);
  assert.equal(estado(limpa(), 'resultados').estado, 'concluida');
  assert.equal(estado(limpa({ fluxo: null }), 'resultados').estado, 'a_fazer');
});

test('Resultados: todo código de reconciliação leva o clique à página, que é o Fluxo de Caixa', () => {
  const deResultados = Object.entries(MAPA_DIVERGENCIAS).filter(([, r]) => r.etapa === 'resultados').map(([c]) => c);
  assert.equal(deResultados.length, 5);
  for (const codigo of deResultados) {
    const [p] = estado(limpa({ divergencias: [div(codigo, 'erro', { linha: 'Linha', mes: 0 })] }), 'resultados').pendencias;
    assert.deepEqual([p.etapa, p.subAba], ['resultados', undefined], codigo);
  }
});

test('Resultados: divergência de outra etapa não acende Resultados', () => {
  const e = limpa({ divergencias: [div('ESTOQUE_MENSAL_NEGATIVO', 'erro', { linha: 'Tipo 2Q', mes: 1 })] });
  assert.equal(estado(e, 'resultados').estado, 'concluida');
  assert.equal(estado(e, 'viabilidade').estado, 'pendente');
});

// ── Cenários ──────────────────────────────────────────────────────────────

test('Cenários: a fazer sem cenário salvo; concluído com um; nunca pendente', () => {
  assert.equal(estado(limpa({ cenariosSalvos: [] }), 'cenarios').estado, 'a_fazer');
  assert.equal(estado(limpa(), 'cenarios').estado, 'concluida');
});

// ── Análise de mercado ────────────────────────────────────────────────────

test('Análise de mercado: a fazer se nunca rodou; pendente sem região; concluída com as duas', () => {
  assert.equal(estado(limpa({ analiseMercado: null }), 'mercado').estado, 'a_fazer');
  assert.equal(estado(limpa({ analiseMercado: { analise: null, regiao: { id: 7 } } }), 'mercado').estado, 'a_fazer');
  assert.equal(estado(limpa({ analiseMercado: { analise: null, regiao: null } }), 'mercado').estado, 'a_fazer');
  assert.deepEqual(estado(limpa({ analiseMercado: { analise: { id: 1 }, regiao: null } }), 'mercado'), {
    estado: 'pendente',
    pendencias: [{ etapa: 'mercado', codigo: 'REGIAO_NAO_ESCOLHIDA', mensagem: 'Falta escolher a região monitorada do estudo' }],
  });
  assert.equal(estado(limpa(), 'mercado').estado, 'concluida');
});

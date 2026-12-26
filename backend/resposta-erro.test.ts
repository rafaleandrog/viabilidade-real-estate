import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import express from 'express';
import ts from 'typescript';
import { rotas } from './rotas.js';
import { importarParametros } from './rotas/lote-parametros.js';
import { Recusa, daIA, erroInesperado, registrarErro, textoDaFalha } from './rotas/resposta-erro.js';

// O erro que a rota não previu tem um lugar só para ser respondido (`rotas/resposta-erro.ts`):
// a pessoa lê uma frase em português, e o texto interno vai só para o log.

const SEGREDO = 'SEGREDO_INTERNO_7f3a';
const lancar = (campos: Record<string, unknown> = {}) => Object.assign(new Error(`falha ${SEGREDO}`), campos);

/** Todo método chamado rejeita com o erro da vez. */
let falha: unknown = lancar();
const quebrado: any = new Proxy({}, { get: (_t, p) => (p === 'then' ? undefined : async () => { throw falha; }) });

let dados = quebrado;
let ia = quebrado;

const app = express();
app.use(express.json({ strict: false }));
app.use((req: any, _res, next) => {
  // O leitor de corpo do Express 4 troca a ausência por `{}`; aqui ela chega à rota como ausência.
  if (!req.headers['content-type']) req.body = undefined;
  req.contexto = { nivelApp: 'admin', usuario: { id: 1, nome: 'Teste' } };
  req.dados = dados;
  req.ia = ia;
  for (const helper of ['arquivos', 'parametros', 'eventos']) req[helper] = quebrado;
  req.modulos = { imobiliario: quebrado };
  next();
});
app.get('/causa/:id', (req, res) => erroInesperado(req, res, falha));
app.post('/causa/:id', (req, res) => erroInesperado(req, res, falha));
app.post('/ia/:id', async (req, res) => {
  try { await daIA(() => quebrado.consultar()); } catch (e) { erroInesperado(req, res, e); }
});
app.use(rotas);

let base = '';
let servidor: ReturnType<typeof app.listen>;
const logs: string[] = [];
const original = { error: console.error, warn: console.warn };
before(async () => {
  const guardar = (...a: unknown[]) => { logs.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); };
  console.error = guardar;
  console.warn = guardar;
  await new Promise<void>((ok) => { servidor = app.listen(0, '127.0.0.1', () => ok()); });
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
after(async () => {
  Object.assign(console, original);
  await new Promise((ok) => servidor.close(ok));
});

/** `corpo` é o texto cru do JSON; sem ele, o pedido vai sem corpo nenhum. */
async function pedir(metodo: string, caminho: string, corpo?: string) {
  logs.length = 0;
  const r = await fetch(base + caminho, {
    method: metodo, body: corpo, headers: corpo === undefined ? {} : { 'content-type': 'application/json' },
  });
  const texto = await r.text();
  return { status: r.status, texto, json: JSON.parse(texto), log: logs.join('\n') };
}

type Rota = { metodo: string; caminho: string };
function rotasDoRouter(router: any): Rota[] {
  return router.stack.flatMap((c: any) => (c.route
    ? Object.keys(c.route.methods).map((m) => ({ metodo: m.toUpperCase(), caminho: c.route.path }))
    : c.handle?.stack ? rotasDoRouter(c.handle) : []));
}
const TODAS = rotasDoRouter(rotas);
const nome = (r: Rota) => `${r.metodo} ${r.caminho}`;
const comIds = (r: Rota) => r.caminho.replace(':tipo', 'lote').replace(/:\w+/g, '1');

// ── Todas as rotas ──

/** O corpo que leva a rota até o banco, onde `{}` seria recusado antes. */
const CORPOS: Record<string, unknown> = {
  'POST /estudos': { nome: 'A', tipo_empreendimento: 'loteamento' },
  'POST /estudos/:id/status': { status: 'em_analise' },
  'POST /estudos/:id/membros': { usuario_id: 2, funcao: 'editor' },
  'PATCH /estudos/:id/membros/:usuarioId': { funcao: 'editor' },
  'POST /benchmarks': { tipo_empreendimento: 'loteamento', campo: 'margem', valor: 1, regra_comparacao: 'nao_exceder' },
  'PATCH /benchmarks/:id': { valor: 1 },
  'POST /avancado/curvas': { nome: 'A', valores: [{ mes: 1, pct: 100 }] },
  'PATCH /avancado/curvas/:cid': { nome: 'A' },
  'POST /mercado/regioes': { nome: 'A', uf: 'DF' },
  'POST /empresas': { nome: 'A' },
  'PATCH /mercado/regioes/:rid': { nome: 'A' },
  'POST /estudos/:id/imoveis': { imovel_nucleo_id: 1, tipo_imovel: 'gleba' },
};

/** As que não chegam ao erro inesperado com tudo fora do ar, e o que respondem no lugar. */
const TRATAM_A_FALHA: Record<string, [number, string | undefined]> = {
  'GET /config': [200, undefined],
  'PUT /lote-parametros/:imovelId': [502, 'MODULO_FALHOU'],
  'POST /lote-parametros/importar': [200, undefined],
  'PUT /imoveis/situacao/:tipo/:id': [502, 'MODULO_FALHOU'],
  'GET /terrenos/glebas': [502, 'MODULO_FALHOU'],
  'GET /terrenos/lotes': [502, 'MODULO_FALHOU'],
  'GET /terrenos/parcelamentos': [502, 'MODULO_FALHOU'],
  'GET /terrenos/imoveis/:id': [502, 'MODULO_FALHOU'],
};
Object.assign(CORPOS, {
  'PUT /lote-parametros/:imovelId': { cidade: 'A' },
  'PUT /imoveis/situacao/:tipo/:id': { situacao: 'usado' },
  'POST /lote-parametros/importar': { itens: [{ imovel_nucleo_id: 1, ca_basico: 1 }] },
});

test('com tudo fora do ar, nenhuma rota devolve o texto interno, e o log o guarda com o nome da rota', async () => {
  falha = lancar();
  assert.ok(TODAS.length > 70, `só ${TODAS.length} rotas lidas do router: o leitor deixou de funcionar`);
  const erradas: string[] = [];
  for (const r of TODAS) {
    const corpo = r.metodo === 'GET' ? undefined : JSON.stringify(CORPOS[nome(r)] ?? {});
    const x = await pedir(r.metodo, comIds(r), corpo);
    if (x.texto.includes(SEGREDO)) erradas.push(`${nome(r)}: vazou ${x.texto}`);
    const tratada = TRATAM_A_FALHA[nome(r)];
    const [status, codigo] = tratada ?? [500, 'ERRO_INTERNO'];
    if (x.status !== status || x.json.codigo !== codigo) erradas.push(`${nome(r)}: ${x.status} ${x.texto}`);
    if (!tratada && !(x.log.includes(SEGREDO) && x.log.includes(`Erro em ${nome(r)}:`))) erradas.push(`${nome(r)}: log ${x.log}`);
  }
  assert.deepEqual(erradas, []);
});

// ── Corpo ausente ou que não é objeto ──

/** Escritas que não leem corpo, ou em que ele é opcional. Rota nova entra aqui só se for uma delas. */
const SEM_CORPO = [
  'POST /estudos/:id/duplicar', 'POST /estudos/:id/derivar-avancado', 'POST /estudos/:id/apelo-comercial',
  'POST /estudos/:id/analise-mercado', 'POST /estudos/:id/analise-mercado/coletar', 'POST /benchmarks/semear',
  'POST /avancado/curvas/semear', 'POST /manutencao/arquivar-inativos',
  'POST /imoveis/situacao/recalcular',
];

test('corpo ausente, nulo, lista ou texto em rota de escrita responde 400, não 500', async () => {
  falha = lancar();
  const erradas: string[] = [];
  const escritas = TODAS.filter((r) => ['POST', 'PATCH', 'PUT'].includes(r.metodo) && !r.caminho.endsWith('/remover'));
  assert.deepEqual(SEM_CORPO.filter((s) => !escritas.some((r) => nome(r) === s)), [], 'isenção de rota que não existe');
  for (const r of escritas.filter((e) => !SEM_CORPO.includes(nome(e)))) {
    // O Data room confere o corpo por conta própria, depois do acesso ao estudo.
    dados = r.caminho.includes('/empreendimento/') ? { listar: async () => ({ dados: [] }), buscar: async () => ({ id: 1, status: 'rascunho' }) } : quebrado;
    for (const corpo of [undefined, 'null', '[]', '"texto"', '7']) {
      const x = await pedir(r.metodo, comIds(r), corpo);
      if (x.status !== 400 || !x.json.mensagem) erradas.push(`${nome(r)} com ${corpo}: ${x.status} ${x.texto}`);
    }
  }
  dados = quebrado;
  assert.deepEqual(erradas, []);
});

test('sem corpo, a região do estudo não é desvinculada', async () => {
  const gravados: unknown[] = [];
  dados = { listar: async () => ({ dados: [] }), buscar: async () => ({ id: 1, status: 'rascunho' }), atualizar: async (...a: unknown[]) => { gravados.push(a); return {}; } };
  try {
    assert.equal((await pedir('PATCH', '/estudos/1/analise-mercado/regiao', '{}')).status, 400);
    assert.deepEqual(gravados, []);
    assert.equal((await pedir('PATCH', '/estudos/1/analise-mercado/regiao', '{"regiao_mercado_id":null}')).status, 200);
    assert.equal(gravados.length, 1);
  } finally { dados = quebrado; }
});

test('as escritas sem corpo seguem aceitando o pedido sem ele', async () => {
  falha = lancar();
  for (const s of SEM_CORPO) {
    const [metodo, caminho] = s.split(' ');
    assert.equal((await pedir(metodo, comIds({ metodo, caminho }))).status, 500, s); // passou da porta e chegou ao banco
  }
});

// ── Causas reconhecidas ──

const CAUSAS: [string, Record<string, unknown>, number, string][] = [
  ['texto longo', { code: '22001' }, 400, 'VALOR_RECUSADO'],
  ['número grande', { code: '22003' }, 400, 'VALOR_RECUSADO'],
  ['data malformada', { code: '22007' }, 400, 'VALOR_RECUSADO'],
  ['data fora da faixa', { code: '22008' }, 400, 'VALOR_RECUSADO'],
  ['tipo errado', { code: '22P02' }, 400, 'VALOR_RECUSADO'],
  ['campo vazio', { code: '23502' }, 400, 'VALOR_RECUSADO'],
  ['opção ou intervalo', { code: '23514' }, 400, 'VALOR_RECUSADO'],
  ['registro ligado', { code: '23503' }, 409, 'REGISTRO_LIGADO'],
  ['repetido', { code: '23505' }, 409, 'JA_EXISTE'],
  ['serialização', { code: '40001' }, 409, 'GRAVACAO_SIMULTANEA'],
  ['impasse', { code: '40P01' }, 409, 'GRAVACAO_SIMULTANEA'],
  ['referência', { codigo: 'DADOS_REFERENCIA_INVALIDA', status: 422 }, 404, 'REFERENCIA_INVALIDA'],
  ['módulo sem permissão', { name: 'ErroFlagNucleoApp', status: 403, codigo: 'NUCLEO_FLAG_DESLIGADA' }, 403, 'NUCLEO_FLAG_DESLIGADA'],
  ['módulo fora do ar', { name: 'ErroFlagNucleoApp', status: 500, codigo: 'X' }, 502, 'MODULO_FALHOU'],
  ['módulo, pedido errado do app', { name: 'ErroFlagNucleoApp', status: 400, codigo: 'ENTIDADE_INVALIDA' }, 500, 'ERRO_INTERNO'],
  ['arquivo sumiu', { codigo: 'ARQUIVOS_NAO_ENCONTRADO', status: 404 }, 404, 'ARQUIVOS_NAO_ENCONTRADO'],
  ['arquivo vencido', { codigo: 'ARQUIVOS_UPLOAD_EXPIRADO', status: 410 }, 410, 'ARQUIVOS_UPLOAD_EXPIRADO'],
  ['arquivo, código novo', { codigo: 'ARQUIVOS_OUTRO', status: 422 }, 422, 'ARQUIVOS_OUTRO'],
  // Sem código documentado, ou com um que não diz de quem é a culpa: genérico.
  ['validação do req.dados', {}, 500, 'ERRO_INTERNO'],
  ['permissão do banco', { code: '42501' }, 500, 'ERRO_INTERNO'],
  ['código herdado de objeto', { code: 'constructor' }, 500, 'ERRO_INTERNO'],
  ['status alheio', { status: 404, codigo: 'QUALQUER' }, 500, 'ERRO_INTERNO'],
];
const CAUSAS_IA: typeof CAUSAS = [
  ['slot vazio', { codigo: 'SLOT_NAO_CONFIGURADO', status: 503 }, 503, 'IA_INDISPONIVEL'],
  ['não habilitada', { codigo: 'IA_NAO_HABILITADA' }, 503, 'IA_INDISPONIVEL'],
  ['slot inválido', { codigo: 'SLOT_INVALIDO', status: 400 }, 503, 'IA_INDISPONIVEL'],
  ['entrada grande', { codigo: 'ENTRADA_MUITO_GRANDE', status: 413 }, 413, 'IA_MATERIAL_GRANDE'],
  ['além da janela do modelo', { codigo: 'JANELA_EXCEDIDA' }, 413, 'IA_MATERIAL_GRANDE'],
  ['cortada', { codigo: 'RESPOSTA_TRUNCADA' }, 502, 'IA_FALHOU'],
  ['sem código', {}, 502, 'IA_FALHOU'],
];

test('cada causa conhecida sai com status, código e frase próprios, sem o texto interno', async () => {
  for (const [caminho, causas] of [['/causa/9', CAUSAS], ['/ia/9', CAUSAS_IA]] as const) {
    for (const [oque, campos, status, codigo] of causas) {
      falha = lancar(campos);
      const x = await pedir('POST', caminho, '{}');
      assert.deepEqual([x.status, x.json.codigo, x.json.erro], [status, codigo, true], oque);
      assert.ok(!x.texto.includes(SEGREDO), oque);
      assert.match(x.json.mensagem, /^\p{Lu}.*\.$/su, oque);
      assert.ok(x.log.includes(SEGREDO) && x.log.includes(`POST ${caminho.replace('9', ':id')}`), `${oque}: ${x.log}`);
    }
  }
});

test('numa leitura, erro de banco é falha do servidor: a tela lê 404 como "não existe"', async () => {
  for (const campos of [{ code: '22P02' }, { codigo: 'DADOS_REFERENCIA_INVALIDA', status: 422 }]) {
    falha = lancar(campos);
    const x = await pedir('GET', '/causa/9');
    assert.deepEqual([x.status, x.json.codigo], [500, 'ERRO_INTERNO']);
  }
});

test('o código da referência não termina como o de linha removida, que faz a tela descartar o rascunho', async () => {
  falha = lancar({ codigo: 'DADOS_REFERENCIA_INVALIDA', status: 422 });
  assert.doesNotMatch((await pedir('POST', '/causa/9', '{}')).json.codigo, /_NAO_ENCONTRAD[AO]$/);
});

test('a recusa decidida pela rota sai com a própria mensagem', async () => {
  falha = new Recusa(422, 'MEU_CODIGO', 'A frase da rota.');
  const x = await pedir('POST', '/causa/9', '{}');
  assert.deepEqual([x.status, x.json.codigo, x.json.mensagem], [422, 'MEU_CODIGO', 'A frase da rota.']);
});

test('na gravação a frase manda conferir antes de repetir; na leitura, tentar de novo', async () => {
  falha = lancar();
  assert.match((await pedir('POST', '/causa/9', '{}')).json.mensagem, /Antes de repetir, abra esta tela de novo/);
  assert.match((await pedir('GET', '/causa/9')).json.mensagem, /^Não foi possível concluir o pedido\. Tente de novo/);
});

test('erro que não é Error (nulo, texto) ainda responde', async () => {
  for (const f of [null, undefined, SEGREDO]) {
    falha = f;
    const x = await pedir('POST', '/causa/9', '{}');
    assert.equal(x.json.codigo, 'ERRO_INTERNO');
    assert.ok(!x.texto.includes(SEGREDO));
  }
});

test('o log não leva credencial nem dado pessoal', () => {
  logs.length = 0;
  registrarErro('POST /x', lancar({
    message: 'Bearer abc.def token=tok123 apiKey: "chave9" ana@exemplo.com 123.456.789-09', code: '23505', constraint: 'uq_nome',
    detail: 'Key (email)=(linha@exemplo.com)', parameters: ['param-pessoal'], where: 'onde-pessoal', headers: { authorization: 'cab' },
  }));
  registrarErro('POST /y', lancar({ message: 'invalid input syntax for type integer: "Fulana\nde Tal"', code: '22P02' }));
  const log = logs.join('\n');
  for (const x of ['abc.def', 'tok123', 'chave9', 'exemplo.com', '123.456', 'param-pessoal', 'onde-pessoal', 'cab', 'Fulana', 'de Tal']) {
    assert.ok(!log.includes(x), `${x} em ${log}`);
  }
  assert.ok(log.includes('uq_nome') && log.includes('23505') && log.includes('invalid input syntax'));
});

test('a falha da IA nas duas análises é dita como falha da IA', async () => {
  dados = {
    buscar: async () => ({ id: 1, status: 'rascunho', tipo_empreendimento: 'loteamento' }),
    listar: async (t: string) => ({ dados: t === 'apelo_comercial_documentos' ? [{ id: 5, documento: 9, nome_arquivo: 'a.pdf', texto_adicional: 'x' }] : [] }),
    criar: async () => ({ id: 1 }), atualizar: async () => ({ id: 1 }),
  };
  falha = lancar();
  try {
    for (const rota of ['/estudos/1/analise-mercado', '/estudos/1/apelo-comercial']) {
      const x = await pedir('POST', rota, '{}');
      assert.deepEqual([x.status, x.json.codigo], [502, 'IA_FALHOU'], rota);
      assert.ok(!x.texto.includes(SEGREDO) && x.log.includes(SEGREDO));
    }
    // Só a leitura do documento falha: a análise sai com o texto, e o documento, com a frase da causa.
    falha = lancar({ codigo: 'ENTRADA_MUITO_GRANDE' });
    ia = { extrairConteudo: quebrado.extrairConteudo, consultar: async () => ({ dados: { fatores: [{ chave: 'localizacao', perguntas: [{ nota: 4 }] }] } }) };
    const x = await pedir('POST', '/estudos/1/apelo-comercial', '{}');
    assert.equal(x.status, 200, x.texto);
    assert.match(x.json.falhas[0].erro, /grande demais/);
    assert.ok(!x.texto.includes(SEGREDO) && x.log.includes(SEGREDO));
  } finally { dados = quebrado; ia = quebrado; }
});

// ── Falha de um item, dentro de uma resposta 200 ──

test('o item que falhou na importação não leva o texto interno', async () => {
  falha = lancar();
  const { resultados } = await importarParametros(quebrado, [{ imovel_nucleo_id: 1, ca_basico: 1 }]);
  assert.deepEqual(resultados, [{ imovel_nucleo_id: 1, ok: false, erro: 'erro ao gravar' }]);
});

test('a falha de um item usa a frase da causa, ou o padrão', async () => {
  const daVez = async (campos: object) => textoDaFalha('x', await daIA(() => { throw lancar(campos as any); }).catch((e) => e), 'Padrão.');
  assert.equal(await daVez({}), 'Padrão.');
  assert.match(await daVez({ codigo: 'ENTRADA_MUITO_GRANDE' }), /grande demais/);
  assert.match(await daVez({ codigo: 'ARQUIVOS_NAO_ENCONTRADO', status: 404 }), /não existe mais/);
});

// ── A trava ──

const RAIZ = new URL('..', import.meta.url).pathname;
const MODULO = 'backend/rotas/resposta-erro.ts';
const FONTES = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'backend'], { cwd: RAIZ, encoding: 'utf8' })
  .split('\n').filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== MODULO);
const semComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/** Recebem o erro inteiro, neste argumento, sem o devolver à pessoa: o ponto único, o texto da falha e o log. */
const ehDestinoSeguro = (chamada: string, argumento: number): boolean =>
  (chamada === 'erroInesperado' && argumento === 2) || (chamada === 'textoDaFalha' && argumento === 1)
  || /^console\.(error|warn)$/.test(chamada);

/**
 * Vezes em que um erro capturado é usado fora do que é sabidamente seguro: entregue a um
 * destino seguro, relançado, testado, ou só lido pelo código, status e nome. Conta o resto em
 * vez de procurar as formas de ler a mensagem, que não têm fim. Lê a árvore do compilador, e não
 * o texto: chave ou aspas dentro de uma frase não confundem.
 */
function usosDoErro(fonte: string): number {
  let usos = 0;
  const seguro = (n: ts.Identifier): boolean => {
    const p = n.parent;
    if (ts.isPropertyAccessExpression(p)) return p.expression !== n || /^(codigo|status|name)$/.test(p.name.text);
    if (ts.isCallExpression(p)) return ehDestinoSeguro(p.expression.getText(), p.arguments.indexOf(n));
    if (ts.isBinaryExpression(p)) return p.left === n && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken;
    return ts.isThrowStatement(p) || (ts.isPropertyAssignment(p) && p.name === n);
  };
  const varrer = (n: ts.Node, erro: string): void => {
    if (ts.isIdentifier(n) && n.text === erro && !seguro(n)) usos++;
    ts.forEachChild(n, (f) => varrer(f, erro));
  };
  const visitar = (n: ts.Node): void => {
    if (ts.isCatchClause(n) && n.variableDeclaration) {
      const nome = n.variableDeclaration.name;
      if (ts.isIdentifier(nome)) varrer(n.block, nome.text);
      else usos++; // desestruturado no próprio `catch`
    }
    ts.forEachChild(n, visitar);
  };
  visitar(ts.createSourceFile('x.ts', fonte, ts.ScriptTarget.Latest, true));
  return usos;
}

/**
 * Onde o texto de um erro capturado ainda sai, de propósito, com quantas vezes: a recusa do
 * módulo imobiliário chega à tela como ele a escreveu, e a coleta registra o motivo da falha.
 */
const TEXTO_DE_ERRO: Record<string, number> = {
  'backend/rotas/imoveis-estudo.ts': 1,
  'backend/rotas/terrenos-imobiliario.ts': 2,
  'backend/rotinas.ts': 4,
};

test('fora de resposta-erro.ts, ninguém responde ERRO_INTERNO nem usa o texto de um erro capturado', () => {
  assert.ok(FONTES.length > 20, 'a lista de arquivos veio curta demais');
  const achados: Record<string, number> = {};
  for (const f of FONTES) {
    const fonte = semComentarios(readFileSync(RAIZ + f, 'utf8'));
    assert.doesNotMatch(fonte, /ERRO_INTERNO|status\(\s*500\s*\)|\berro\(\s*res\s*,\s*500\b|function erro\(|\.catch\(/, `${f}: use erroInesperado(req, res, e)`);
    // `.catch(` some daqui para a falha passar sempre por um `catch` que a conta enxerga.
    const n = usosDoErro(fonte);
    if (n > 0) achados[f] = n;
  }
  assert.deepEqual(achados, TEXTO_DE_ERRO);
});

test('a trava vê as formas de ler o texto de um erro, e deixa passar o uso seguro', () => {
  for (const s of ['catch (e) { if (a === "}") return; res.json({ m: e.message }); }', 'catch (e) { res.json(e); }', "catch (e) { lista.push(textoDaFalha('a', e, e)); }", 'catch (erro) { res.json({ m: String(erro) }); }',
    'catch ({ message }) { res.json({ message }); }', 'catch (x) { res.json({ m: `${x}` }); }',
    'catch (e: any) { const { message: m } = e; res.json({ m }); }', "catch (e) { console.error('a', e); erro(res, 400, 'X', e.toString()); }"]) {
    assert.ok(usosDoErro('try {} ' + s) > 0, s);
  }
  for (const s of ['catch (e) { erroInesperado(req, res, e); }', "catch (e) { console.warn('a', e, id); }", 'catch { return null; }',
    "catch (e) { if (e.status === 404) return null; throw e; }"]) {
    assert.equal(usosDoErro('try {} ' + s), 0, s);
  }
});

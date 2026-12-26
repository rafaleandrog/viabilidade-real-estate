// A falha de rede, o servidor fora e a sessão vencida viram frase em português no ponto único de saída, e só
// ali. O `api()` de mentira LANÇA como o SDK documenta (`overview.md` § Restart da instância).
//
// Provas de que ele morde: tire a tradução de `chamar`, ou faça uma função chamar `urbiVerso.api` direto.
import { test, beforeEach } from 'node:test';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const g = globalThis as any;
let responder: (rota: string, opts?: any) => any = () => ({});
let avisos: string[] = [];
const u = {
  api: (rota: string, opts?: any): any => (async () => responder(rota, opts))(),
  notificar: (m: string) => { avisos.push(m); },
  navegarSub() {},
};
g.urbiVerso = u;
const erros: unknown[][] = [];
console.error = (...a: unknown[]) => { erros.push(a); };

const api: Record<string, any> = await import('./viabilidade-api.js');
const { mensagemDaFalha, semConfirmacao, traduzirErro } = await import('./erro-api.js');
const { RascunhoEstudo } = await import('./premissas-rascunho.js');
const { avisoDaGravacao, avisoDaGravacaoAbandonada, gravarRascunho } = await import('./rascunho-gravacao.js');

const fetchDoNode = g.fetch;
beforeEach(() => { responder = () => ({}); avisos = []; erros.length = 0; g.fetch = fetchDoNode; });

const falha = async (p: () => Promise<any>): Promise<any> => {
  try { await p(); } catch (e) { return e; }
  return assert.fail('devia ter lançado');
};
const comErro = (e: any) => { responder = () => { throw e; }; };
const resposta = (status: number, message: string, codigo?: string) =>
  Object.assign(new Error(message), { status }, codigo ? { codigo } : {});
const lendo = () => falha(() => api.buscarEstudo(1));
const gravando = () => falha(() => api.duplicarEstudo(1));
const INGLES = /fetch|network|load failed|unexpected|token|json|undefined|cannot|offline|could not|connection/i;

/** O texto da queda em cada navegador. */
const QUEDAS = [
  'Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed', 'network error',
  'The network connection was lost.', 'The Internet connection appears to be offline.', 'Could not connect to the server.',
];

test('queda de rede: a leitura pede para conferir a internet e tentar de novo', async () => {
  for (const texto of QUEDAS) {
    comErro(new TypeError(texto));
    const e = await lendo();
    assert.equal(e.message, 'Sem conexão com o servidor. Confira a internet e tente de novo.', texto);
    assert.equal(e.cause.message, texto, 'o original fica em cause');
    assert.equal(semConfirmacao(e), false);
  }
});

test('queda dita pelo nome do erro, e não pelo texto, também é queda', async () => {
  for (const name of ['NetworkError', 'TimeoutError']) {
    comErro(Object.assign(new Error('A timeout occurred.'), { name }));
    assert.equal((await lendo()).message, 'Sem conexão com o servidor. Confira a internet e tente de novo.');
    assert.equal(semConfirmacao(await gravando()), true);
  }
});

test('queda de rede ao gravar: não afirma que não gravou, e manda conferir antes de repetir', async () => {
  for (const texto of QUEDAS) {
    comErro(new TypeError(texto));
    const e = await gravando();
    assert.match(e.message, /^Sem conexão com o servidor: não deu para confirmar .* antes de repetir/);
    assert.doesNotMatch(e.message, /não foi (salv|gravad)/);
    assert.equal(semConfirmacao(e), true);
  }
});

test('servidor fora (502, 503, 504) e resposta que não é JSON', async () => {
  for (const status of [502, 503, 504, 522]) {
    comErro(resposta(status, `Erro ${status}`));
    const l = await lendo();
    assert.deepEqual([l.message, l.status, semConfirmacao(l)], ['O servidor não respondeu. Tente de novo em instantes.', status, false]);
    const g2 = await gravando();
    assert.match(g2.message, /^O servidor não respondeu: não deu para confirmar/);
    assert.deepEqual([g2.status, semConfirmacao(g2)], [status, true]);
  }
  // 500 é resposta, e não queda: a frase é a neutra, diga o proxy o que disser.
  for (const texto of ['Erro 500', 'Internal Server Error']) {
    comErro(resposta(500, texto));
    assert.match((await lendo()).message, /^Não foi possível concluir o pedido\./);
    const e = await gravando();
    assert.match(e.message, /^Não deu para confirmar se a ação foi concluída\. Antes de repetir/);
    assert.deepEqual([e.status, semConfirmacao(e)], [500, true]);
  }
  comErro(resposta(502, '<html>Bad Gateway</html>'));
  assert.equal((await lendo()).message, 'O servidor não respondeu. Tente de novo em instantes.');
  // A página do proxy com 200: o `api()` pode lançar o erro do JSON ou devolver o texto.
  comErro(new SyntaxError('Unexpected token < in JSON at position 0'));
  assert.equal((await lendo()).message, 'O servidor não respondeu. Tente de novo em instantes.');
  responder = () => '<html></html>';
  assert.equal((await lendo()).message, 'O servidor não respondeu. Tente de novo em instantes.');
  assert.equal(semConfirmacao(await gravando()), true);
});

test('sessão vencida: diz para entrar de novo, com `status` e `codigo`', async () => {
  for (const e of [resposta(401, 'Não autenticado', 'AUTH_NAO_AUTENTICADO'), resposta(401, 'Erro 401')]) {
    comErro(e);
    const r = await gravando();
    assert.match(r.message, /^Sua sessão terminou\. Entre de novo/);
    assert.deepEqual([r.status, r.codigo, semConfirmacao(r)], [401, (e as any).codigo, false]);
  }
});

test('o que o app ou a plataforma escreveu passa intacto: o mesmo erro, com `codigo`, `status` e `detalhes`', async () => {
  for (const e of [
    resposta(422, 'Saldo insuficiente.', 'SALDO_EXCEDIDO'),
    resposta(404, 'Estudo não encontrado', 'ESTUDO_NAO_ENCONTRADO'),
    resposta(403, 'Sem permissão', 'SEM_PERMISSAO'),
    resposta(503, 'Aplicativo desligado', 'APP_INDISPONIVEL'),
    resposta(502, 'O módulo não respondeu', 'MODULO_FALHOU'),
    resposta(401, 'O módulo recusou a leitura', 'MODULO_RECUSOU'),
    resposta(502, 'A plataforma reiniciou enquanto a operação era enviada.', 'PLATAFORMA_REINICIOU'),
    resposta(400, 'Mensagem sem código'),
    new Error('resposta inesperada'),
  ]) {
    comErro(e);
    assert.equal(await gravando(), e);
    assert.equal(await lendo(), e);
  }
  assert.equal(semConfirmacao(resposta(502, 'reiniciou', 'PLATAFORMA_REINICIOU')), true);
  assert.equal(semConfirmacao(resposta(500, 'x', 'ERRO_INTERNO')), false);
});

test('recusa sem mensagem do app: diz que foi recusa, e 413 diz que é grande demais', async () => {
  comErro(resposta(403, 'Erro 403'));
  assert.deepEqual([(await lendo()).message, (await lendo()).status], ['O servidor recusou o pedido sem dizer o motivo (erro 403).', 403]);
  comErro(resposta(413, 'Erro 413'));
  assert.equal((await gravando()).message, 'O que foi enviado é grande demais para o servidor. Diminua o tamanho e tente de novo.');
});

test('defeito no código não vira queda de internet, e o texto técnico não vai à tela', async () => {
  for (const defeito of [new TypeError("Cannot read properties of undefined (reading 'x')"), new RangeError('Invalid array length'), undefined]) {
    comErro(defeito);
    for (const e of [await lendo(), await gravando()]) {
      assert.doesNotMatch(e.message, /conexão|internet/);
      assert.doesNotMatch(e.message, INGLES);
    }
    assert.ok(erros.length > 0, 'o original vai ao console');
  }
  // Antes de o pedido sair, nem o texto da rede vale como queda: o `fetch` só falha depois, na promessa.
  const antes = u.api;
  u.api = () => { throw new TypeError('Failed to fetch'); };
  try {
    const e = await gravando();
    assert.equal(e.message, 'Não foi possível concluir o pedido. Tente de novo; se continuar, avise quem cuida da plataforma.');
    assert.equal(semConfirmacao(e), false, 'nada chegou ao servidor');
  } finally { u.api = antes; }
});

test('pedido cancelado pela própria tela segue como veio', async () => {
  const abortado = Object.assign(new Error('aborted'), { name: 'AbortError' });
  assert.equal(traduzirErro(abortado, 'escrita'), abortado);
  const c = new AbortController(); const motivo = new TypeError('Failed to fetch');
  c.abort(motivo); comErro(motivo);
  assert.equal(await falha(() => api.atualizarEstudo(1, {}, c.signal)), motivo);
});

test('upload: queda, servidor fora, recusa com mensagem e corpo que não é JSON', async () => {
  const arquivo = new File(['x'], 'a.pdf');
  const com = (f: () => any) => { g.fetch = async () => f(); };
  const r = (status: number, corpo: string) => new Response(corpo, { status });
  for (const envio of [api.uploadDocumentoApelo, api.uploadDocumentoEmpreendimento]) {
    const enviar = () => falha(() => envio(arquivo));
    com(() => { throw new TypeError('Failed to fetch'); });
    assert.equal((await enviar()).message, 'O arquivo não foi anexado: sem conexão com o servidor. Confira a internet e tente de novo.');
    for (const [status, corpo] of [[502, '<html></html>'], [504, ''], [200, '<html></html>']] as const) {
      com(() => r(status, corpo));
      assert.equal((await enviar()).message, 'O arquivo não foi anexado: o servidor não respondeu. Tente de novo em instantes.', `${status}`);
    }
    com(() => r(413, '{"erro":true,"codigo":"DADOS_ARQUIVO_MUITO_GRANDE","mensagem":"Arquivo acima do limite"}'));
    let e = await enviar();
    assert.deepEqual([e.message, e.codigo, e.status], ['Arquivo acima do limite', 'DADOS_ARQUIVO_MUITO_GRANDE', 413]);
    com(() => r(422, '{"erro":{"codigo":"DADOS_MIME_INVALIDO","mensagem":"Tipo não aceito"}}'));
    e = await enviar();
    assert.deepEqual([e.message, e.codigo], ['Tipo não aceito', 'DADOS_MIME_INVALIDO']);
    com(() => r(413, '<html></html>'));
    assert.equal((await enviar()).message, 'O que foi enviado é grande demais para o servidor. Diminua o tamanho e tente de novo.');
    com(() => r(401, '{"erro":true,"codigo":"AUTH_NAO_AUTENTICADO","mensagem":"x"}'));
    assert.match((await enviar()).message, /^Sua sessão terminou/);
    com(() => r(201, '{"upload_id":9}'));
    assert.deepEqual(await envio(arquivo), { upload_id: 9 });
  }
});

test('TODA função do wrapper passa pelo ponto único: nenhuma deixa sair o texto do navegador', async () => {
  const funcoes = Object.keys(api).filter((k) => typeof api[k] === 'function');
  assert.ok(funcoes.length > 80);
  comErro(new TypeError('Failed to fetch'));
  g.fetch = async () => { throw new TypeError('Failed to fetch'); };
  for (const nome of funcoes) {
    const e = await falha(() => api[nome](1, 1, 1, 1));
    assert.match(e.message, /sem conexão com o servidor/i, nome);
  }
});

test('nenhum arquivo do app fala com o servidor fora do ponto único', () => {
  const arquivos = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'frontend'], { encoding: 'utf8' }).split('\n')
    .filter((a) => a.endsWith('.ts') && !a.endsWith('.test.ts') && !/^frontend\/(render|fixtures)\//.test(a));
  assert.ok(arquivos.length > 50);
  // Pelo NOME, na árvore sintática: chamada, referência, colchete e desestruturação reprovam do mesmo jeito.
  const NOMES = new Set(['api', 'fetch', 'XMLHttpRequest', 'sendBeacon', 'EventSource', 'WebSocket']);
  const saidas = (codigo: string): string[] => {
    const nomes: string[] = [];
    const ver = (n: ts.Node): void => {
      if ((ts.isIdentifier(n) || ts.isStringLiteralLike(n)) && NOMES.has(n.text)) nomes.push(n.text);
      // `modulo` e `nucleo` também são palavras do app: contam só tirados do `urbiVerso`.
      else if ((ts.isIdentifier(n) || ts.isStringLiteralLike(n)) && ['modulo', 'nucleo'].includes(n.text) && /urbiVerso/.test((n.parent.parent.parent ?? n.parent).getText())) nomes.push(n.text);
      ts.forEachChild(n, ver);
    };
    ver(ts.createSourceFile('a.ts', codigo, ts.ScriptTarget.Latest, true));
    return nomes;
  };
  for (const fuga of [
    "urbiVerso.api('/x')", "urbiVerso.api?.('/x')", 'const f = (urbiVerso as any).api;', "urbiVerso.api.call(null, '/x')", "urbiVerso['api']('/x')",
    'const { api } = urbiVerso;', 'const { api: f } = self.urbiVerso;', "const { api } = globalThis['urbiVerso'];", "fetch('/x')", 'const f = fetch;',
    'const { fetch } = window;', "window['fetch']('/x')", "urbiVerso.fetch('/x')", "urbiVerso.modulo('m', '/x')", "urbiVerso['modulo']('m', '/x')",
    'const { modulo } = urbiVerso;', 'new XMLHttpRequest()',
  ]) assert.ok(saidas(fuga).length > 0, fuga);
  const achados = arquivos.flatMap((a) => saidas(readFileSync(a, 'utf8')).map((n) => `${a}: ${n}`));
  assert.deepEqual(achados, ['frontend/viabilidade-api.ts: api', 'frontend/viabilidade-api.ts: api', 'frontend/viabilidade-api.ts: fetch'],
    'pedido novo entra por `chamar` ou `enviarArquivo`, em `viabilidade-api.ts`');
});

// ── Salvar alterações ──

const AVANCADO = { id: 7, nivel_analise: 'avancado', tipo_empreendimento: 'loteamento' };
const estudo = (rotulo: string) => ({ tipo: 'estudo', id: 0, rotulo }) as const;
const crono = (rotulo: string) => ({ tipo: 'cronograma', id: 0, rotulo }) as const;

test('Salvar alterações sem resposta: o rascunho fica, e o aviso não diz que não foi salvo', async () => {
  for (const e of [new TypeError('Failed to fetch'), resposta(504, 'Erro 504'), resposta(502, 'reiniciou', 'PLATAFORMA_REINICIOU')]) {
    const r = new RascunhoEstudo(7);
    const eventos: any[] = [];
    r.assinar((ev: any) => eventos.push(ev));
    r.mudar(estudo('Matrícula'), 'matricula', '123', null);
    r.mudar(crono('Obra'), 'obra.inicio_mes', 6, 5);
    comErro(e);
    const res = await gravarRascunho(r, AVANCADO);
    assert.deepEqual(r.dados('estudo'), { matricula: '123' });
    assert.deepEqual(r.dados('cronograma'), { 'obra.inicio_mes': 6 });
    const aviso = avisoDaGravacao(res);
    assert.match(aviso.mensagem, /^Não deu para confirmar se foi salvo: Matrícula; Obra\. A conexão ou o servidor falhou\. O que você digitou continua aqui/);
    assert.match(aviso.mensagem, /antes de salvar de novo/);
    assert.doesNotMatch(aviso.mensagem, /Não foi salvo|undefined/);
    assert.equal(eventos.filter((ev) => ev.tipo === 'falhou' && ev.semConfirmacao).length, 2);
    // Com a conexão de volta, o mesmo clique grava.
    responder = () => ({});
    assert.equal((await gravarRascunho(r, AVANCADO)).gravados, 2);
    assert.equal(r.pendente, false);
  }
});

test('Salvar alterações: recusa certa e falta de resposta saem separadas no aviso', async () => {
  const r = new RascunhoEstudo(7);
  r.mudar(estudo('Matrícula'), 'matricula', '123', null);
  r.mudar(crono('Obra'), 'obra.inicio_mes', 6, 5);
  responder = (rota) => { throw rota.endsWith('cronograma') ? new TypeError('Load failed') : resposta(422, 'Matrícula inválida.', 'VALIDACAO'); };
  const res = await gravarRascunho(r, AVANCADO);
  assert.match(avisoDaGravacao(res).mensagem, /^Não foi salvo: Matrícula \(Matrícula inválida\)\. Não deu para confirmar se foi salvo: Obra\. A conexão ou o servidor falhou\./);
  assert.match(avisoDaGravacaoAbandonada(res)!.mensagem, /: parte das alterações pode ter sido salva\./);
  assert.match(avisoDaGravacaoAbandonada({ ...res, gravados: 1 })!.mensagem, /: parte das alterações já foi salva, e outra parte pode ter sido\./);
});

test('Preliminar: sem ler os produtos nada é enviado, e aí é certo que não foi salvo', async () => {
  const r = new RascunhoEstudo(8);
  r.mudar(estudo('Matrícula'), 'matricula', '123', null);
  comErro(new TypeError('Failed to fetch'));
  const res = await gravarRascunho(r, { id: 8, nivel_analise: 'preliminar', tipo_empreendimento: 'loteamento' });
  assert.equal(avisoDaGravacao(res).mensagem, 'Não foi salvo: Matrícula (Sem conexão com o servidor. Confira a internet e tente de novo).');
  assert.equal(r.pendente, true);
});

// ── As telas ──

test('Premissas: o aviso da página distingue recusa de falta de resposta', async () => {
  const { ViabTelaPremissas } = await import('./tela-premissas.js');
  const el: any = new ViabTelaPremissas();
  const evento = { tipo: 'falhou', registro: { tipo: 'estudo', id: 0 }, campos: {}, motivo: 'motivo' };
  el._aoEventoDoRascunho(evento);
  assert.equal(el.erroGeral, 'Não foi salvo: motivo');
  el._aoEventoDoRascunho({ ...evento, semConfirmacao: true });
  assert.equal(el.erroGeral, 'Não deu para confirmar se foi salvo: motivo');
});

test('Painel: criar, duplicar e remover sem resposta mandam conferir, e a janela guarda o digitado', async () => {
  const { ViabTelaDashboard } = await import('./tela-dashboard.js');
  const el: any = new ViabTelaDashboard();
  comErro(new TypeError('Failed to fetch'));
  el.form = { nome: 'Torre Norte', tipo_empreendimento: 'loteamento', nivel_analise: 'preliminar' };
  el.mostrarForm = true;
  await el._salvar();
  assert.match(el.formErro, /não deu para confirmar .* antes de repetir/);
  assert.deepEqual([el.mostrarForm, el.form.nome, el.salvando], [true, 'Torre Norte', false]);
  await el._duplicar(1);
  el.removerAlvo = { id: 1 };
  await el._confirmarRemover();
  assert.equal(avisos.length, 2);
  for (const a of avisos) assert.match(a, /não deu para confirmar .* antes de repetir/);
});

test('Funding: reordenar sem resposta diz o que houve', async () => {
  const { ViabFunding } = await import('./tela-funding.js');
  const el: any = new ViabFunding();
  el.estudo = { id: 7 };
  el.operacoes = [{ id: 1, tipo: 'divida', ordem: 0 }, { id: 2, tipo: 'divida', ordem: 1 }];
  el._recalcular = () => {}; el._carregar = async () => {};
  comErro(new TypeError('Failed to fetch'));
  await el._mover(1, 'baixo');
  assert.match(avisos.join(), /não deu para confirmar/);
});

test('dossiê, resumo e planilha: o texto do navegador não vai à tela, e a frase do app vai', async () => {
  const defeito = new TypeError("Cannot read properties of undefined (reading 'x')");
  assert.equal(mensagemDaFalha(defeito, 'Erro ao montar o resumo'), 'Erro ao montar o resumo');
  assert.equal(mensagemDaFalha(new Error('Recarregue a página.'), 'x'), 'Recarregue a página.');

  const { ViabTelaResumo } = await import('./tela-resumo.js') as any;
  const { ViabFluxoVer } = await import('./tela-fluxo-ver.js') as any;
  const { ViabTelaProforma } = await import('./tela-proforma.js') as any;
  const { ViabLoteParametrosImportar } = await import('./tela-lote-parametros-importar.js') as any;
  const janela = { closed: false, document: { write() {}, open() {}, close() {} }, close() {}, print() {}, focus() {} };
  const antes = g.window;
  g.window = Object.assign(Object.create(g), { open: () => janela });
  try {
    const resumo = new ViabTelaResumo();
    resumo.estudo = { id: 7 };
    resumo._aplicar = () => { throw defeito; };
    resumo._aoEstado({ estudoId: 7, indicadores: { vgv: 1, motivos: [] }, dados: {} });
    // A conta que quebra no Resumo vira aviso fixo na tela, com "Tentar de novo", e não notificação.
    assert.equal(resumo.semCalculo, true);
    const ver = new ViabFluxoVer();
    ver.estudo = { id: 7 };
    await ver._abrirDossie(async () => { throw defeito; });
    const pro = new ViabTelaProforma();
    pro.estudo = { id: 7 };
    pro._apeloDepoisDoInit = async () => { throw defeito; };
    await pro._dossie();
    assert.deepEqual(avisos, ['Erro ao gerar o dossiê do projeto', 'Erro ao gerar o dossiê do projeto']);
  } finally { g.window = antes; }

  const importar = new ViabLoteParametrosImportar();
  const text = async () => { throw Object.assign(new Error('The requested file could not be read'), { name: 'NotReadableError' }); };
  await importar._arquivo({ detail: { arquivo: { name: 'a.csv', text } } });
  assert.deepEqual(importar.errosLeitura, ['Não foi possível ler o arquivo. Escolha o arquivo de novo.']);
});

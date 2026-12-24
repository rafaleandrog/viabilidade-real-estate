import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { rotasEmpreendimento } from './empreendimento.js';
import { SECOES_DATA_ROOM, TIPOS_DE_ARQUIVO, LIMITE_LINK, LIMITE_NOME, LIMITE_ARQUIVO_MB } from '../../frontend/documento-regras.js';

// Rotas do Data room (`estudo_documentos`), por HTTP contra um Express real. O fake de
// `req.dados` reproduz o que estas rotas usam do contrato: `transaction` desfaz tudo quando
// o callback lança, `varrerTudo` devolve por id, `buscar` com `travar` só dentro de
// transação, e a coluna `arquivo` promove o upload na gravação ou recusa com `ARQUIVOS_…`.

type Upload = { mime: string; status: 'staging' | 'ativo'; expirado?: boolean; recusa?: [number, string] };

class DadosFake {
  tabelas = new Map<string, Map<number, any>>();
  uploads = new Map<number, Upload>();
  emTransacao = false;
  travas: string[] = [];
  falharAoCriar = false;
  private proximoId = 1000;

  t(nome: string) {
    if (!this.tabelas.has(nome)) this.tabelas.set(nome, new Map());
    return this.tabelas.get(nome)!;
  }
  semear(tabela: string, linha: Record<string, any>): number {
    const id = linha.id ?? this.proximoId++;
    this.t(tabela).set(id, { ...linha, id });
    return id;
  }
  docs(estudoId: number): any[] {
    return [...this.t('estudo_documentos').values()].filter((d) => d.estudo_id === estudoId);
  }
  async buscar(tabela: string, id: number, opts: { travar?: boolean } = {}) {
    if (opts.travar) {
      if (!this.emTransacao) throw new Error('VOCABULARIO_INVALIDO: travar fora de transaction');
      this.travas.push(`${tabela}:${id}`);
    }
    const l = this.t(tabela).get(Number(id));
    return l ? { ...l } : null;
  }
  async varrerTudo(tabela: string, opts: { filtros?: Record<string, any> } = {}) {
    return [...this.t(tabela).values()]
      .filter((l) => Object.entries(opts.filtros ?? {}).every(([k, v]) => l[k] === v))
      .sort((a, b) => a.id - b.id).map((l) => ({ ...l }));
  }
  async listar(tabela: string, opts: { filtros?: Record<string, any>; por_pagina?: number } = {}) {
    const l = await this.varrerTudo(tabela, opts);
    return { dados: l.slice(0, Math.min(opts.por_pagina ?? 20, 100)), total: l.length };
  }
  async criar(tabela: string, dados: Record<string, any>) {
    if (this.falharAoCriar) throw new Error('banco fora do ar');
    if (dados.documento != null) this.promover(dados.documento);
    return this.buscar(tabela, this.semear(tabela, { criado_em: '2026-12-23T10:00:00Z', ...dados }));
  }
  private promover(id: number) {
    const u = this.uploads.get(id);
    const recusa = (status: number, codigo: string) => Object.assign(new Error(codigo), { status, codigo });
    if (!u) throw recusa(404, 'ARQUIVOS_NAO_ENCONTRADO');
    if (u.recusa) throw recusa(...u.recusa);
    if (u.expirado) throw recusa(410, 'ARQUIVOS_UPLOAD_EXPIRADO');
    if (u.status !== 'staging') throw recusa(410, 'ARQUIVOS_UPLOAD_EXPIRADO');
    u.status = 'ativo';
  }
  async atualizar(tabela: string, id: number, patch: Record<string, any>) {
    const l = this.t(tabela).get(Number(id));
    if (!l) return null;
    Object.assign(l, patch);
    return { ...l };
  }
  async deletar(tabela: string, id: number) { return this.t(tabela).delete(Number(id)); }
  async transaction(fn: (tx: any) => Promise<any>) {
    const antes = structuredClone(this.tabelas);
    const uploads = structuredClone(this.uploads);
    this.emTransacao = true;
    try { return await fn(this); } catch (e) { this.tabelas = antes; this.uploads = uploads; throw e; } finally { this.emTransacao = false; }
  }
}

// 26 = editor, 27 = leitor do estudo, 28 = admin do app, 30 = escrita no app e fora do estudo.
const NIVEIS: Record<number, string> = { 26: 'escrita', 27: 'escrita', 28: 'admin', 30: 'escrita' };

function cenario(status = 'em_analise', nivel_analise = 'avancado') {
  const dados = new DadosFake();
  const estudo = dados.semear('estudos', { status, nome: 'e', nivel_analise });
  dados.semear('estudo_membros', { estudo_id: estudo, usuario_id: 26, funcao: 'editor' });
  dados.semear('estudo_membros', { estudo_id: estudo, usuario_id: 27, funcao: 'leitor' });
  let n = 0;
  const subir = (mime = 'application/pdf', extra: Partial<Upload> = {}) => {
    dados.uploads.set(++n, { mime, status: 'staging', ...extra });
    return n;
  };
  return { dados, estudo, subir, semArquivos: false };
}

type Pedir = (metodo: string, sub: string, corpo?: any, uid?: number) => Promise<{ status: number; j: any }>;

async function comRotas(c: ReturnType<typeof cenario>, fn: (pedir: Pedir) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    const uid = Number(req.header('x-usuario'));
    req.dados = c.dados;
    if (!c.semArquivos) req.arquivos = {
      url: async (id: number) => {
        if (id === 5050) throw new Error('tempo esgotado');
        if (c.dados.uploads.get(id)?.status !== 'ativo') throw Object.assign(new Error('arquivo 4040'), { status: 404, codigo: 'ARQUIVOS_NAO_ENCONTRADO' });
        return `/arq/${id}/download?token=t`;
      },
      lerMetadados: async (id: number) => c.dados.uploads.get(id) ?? null,
    };
    req.contexto = { nivelApp: NIVEIS[uid] ?? 'leitura', usuario: { id: uid, nome: `U${uid}` } };
    next();
  });
  app.use(rotasEmpreendimento);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/estudos/${c.estudo}/empreendimento/documentos`;
  const pedir: Pedir = async (metodo, sub, corpo, uid = 26) => {
    const r = await fetch(base + sub, {
      method: metodo, headers: { 'content-type': 'application/json', 'x-usuario': String(uid) },
      body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}),
    });
    return { status: r.status, j: await r.json() };
  };
  const erroOriginal = console.error;
  try { await fn(pedir); } finally { console.error = erroOriginal; await new Promise<void>((r) => server.close(() => r())); }
}

test('schema: seções, limites e tipos de arquivo são os das regras, e as colunas novas são nulas', () => {
  const col = JSON.parse(readFileSync(new URL('../../schema.json', import.meta.url), 'utf8')).tabelas.estudo_documentos.colunas;
  assert.deepEqual(col.secao.opcoes, SECOES_DATA_ROOM.map((s) => s.id));
  assert.equal(col.nome.limite, LIMITE_NOME);
  assert.equal(col.link.limite, LIMITE_LINK);
  assert.equal(col.documento.tamanho_max_mb, LIMITE_ARQUIVO_MB);
  assert.deepEqual([...col.documento.mimes].sort(), [...new Set(TIPOS_DE_ARQUIVO.map((t) => t.mime))].sort());
  // Apagar o estudo leva a linha inteira, com arquivo ou com link: é a mesma referência.
  assert.equal(col.estudo_id.ao_deletar, 'cascata');
  // Sem migração: coluna nova obrigatória, ou com padrão, mudaria linha existente.
  for (const c of ['secao', 'nome', 'link']) {
    assert.equal(col[c].obrigatorio, undefined, `${c} não pode ser obrigatória`);
    assert.equal(col[c].padrao, undefined, `${c} não pode ter padrão`);
  }
});

test('3 arquivos e 2 links na mesma seção voltam na lista, com endereço para abrir', async () => {
  const c = cenario();
  await comRotas(c, async (pedir) => {
    for (const n of ['Matrícula', 'Certidão', 'Contrato']) {
      const r = await pedir('POST', '', { upload_id: c.subir(), secao: 'juridico', nome: n, nome_arquivo: `${n}.pdf` });
      assert.equal(r.status, 201, JSON.stringify(r.j));
    }
    for (const n of ['Pasta', 'Processo']) {
      const r = await pedir('POST', '', { link: `https://exemplo.com/${n}`, secao: 'juridico', nome: n });
      assert.equal(r.status, 201, JSON.stringify(r.j));
      assert.equal(r.j.url, null, 'link não vira endereço de arquivo');
    }
    const { j } = await pedir('GET', '', undefined, 27);
    assert.deepEqual(j.dados.map((d: any) => d.nome), ['Matrícula', 'Certidão', 'Contrato', 'Pasta', 'Processo']);
    assert.ok(j.dados.every((d: any) => d.secao === 'juridico' && d.principal === false && d.categoria === null));
    assert.deepEqual(j.dados.map((d: any) => !!d.url), [true, true, true, false, false]);
    assert.deepEqual(j.dados.map((d: any) => d.link ?? null), [null, null, null, 'https://exemplo.com/Pasta', 'https://exemplo.com/Processo']);
  });
});

test('arquivo que a plataforma não abre mais volta sem endereço, e a lista continua', async () => {
  const c = cenario();
  c.dados.semear('estudo_documentos', { estudo_id: c.estudo, documento: 4040, nome: 'sumiu', secao: 'terreno', ordem: 0 });
  c.dados.semear('estudo_documentos', { estudo_id: c.estudo, documento: 5050, nome: 'falhou agora', secao: 'terreno', ordem: 2 });
  c.dados.semear('estudo_documentos', { estudo_id: c.estudo, documento: c.subir('application/pdf', { status: 'ativo' }), nome: 'abre', secao: 'terreno', ordem: 1 });
  await comRotas(c, async (pedir) => {
    console.error = () => {};
    const r = await pedir('GET', '');
    assert.equal(r.status, 200);
    // Só o que a plataforma disse que não existe é dado como sumido.
    assert.deepEqual(r.j.dados.map((d: any) => [d.nome, !!d.url, d.url_falhou]), [['sumiu', false, false], ['abre', true, false], ['falhou agora', false, true]]);
  });
});

test('adicionar trava a linha do estudo', async () => {
  const c = cenario();
  await comRotas(c, async (pedir) => {
    assert.equal((await pedir('POST', '', { link: 'https://a.com', secao: 'terreno', nome: 'l' })).status, 201);
  });
  assert.deepEqual(c.dados.travas, [`estudos:${c.estudo}`]);
});

test('a lista não corta em 100 itens', async () => {
  const c = cenario();
  for (let i = 0; i < 130; i++) c.dados.semear('estudo_documentos', { estudo_id: c.estudo, link: 'https://a.com/', nome: `n${i}`, secao: 'terreno', ordem: i });
  await comRotas(c, async (pedir) => assert.equal((await pedir('GET', '')).j.dados.length, 130));
});

test('POST recusa com 400, e nada é gravado', async () => {
  const c = cenario();
  const link = { secao: 'terreno', nome: 'n', link: 'https://a.com' };
  const casos: [string, any, string][] = [
    ['nem arquivo nem link', { secao: 'terreno', nome: 'n' }, 'ARQUIVO_OU_LINK'],
    ['arquivo e link', { ...link, upload_id: c.subir() }, 'ARQUIVO_OU_LINK'],
    ['sem seção', { ...link, secao: undefined }, 'SECAO_INVALIDA'],
    ['seção fora da lista', { ...link, secao: 'outros' }, 'SECAO_INVALIDA'],
    ['seção herdada de Object', { ...link, secao: 'constructor' }, 'SECAO_INVALIDA'],
    ['sem nome', { ...link, nome: undefined }, 'NOME_INVALIDO'],
    ['nome em branco', { ...link, nome: '   ' }, 'NOME_INVALIDO'],
    ['nome longo', { ...link, nome: 'x'.repeat(121) }, 'NOME_INVALIDO'],
    ['javascript:', { ...link, link: 'javascript:alert(1)' }, 'LINK_INVALIDO'],
    ['data:', { ...link, link: 'data:text/html,x' }, 'LINK_INVALIDO'],
    ['sem protocolo', { ...link, link: 'www.exemplo.com' }, 'LINK_INVALIDO'],
    ['credencial', { ...link, link: 'https://u:s@exemplo.com' }, 'LINK_INVALIDO'],
    ['link vazio', { ...link, link: '' }, 'LINK_INVALIDO'],
    ['link com categoria', { ...link, categoria: 'imagem_principal' }, 'CATEGORIA_INVALIDA'],
    ['categoria desconhecida', { secao: 'terreno', nome: 'n', upload_id: c.subir(), categoria: 'capa' }, 'CATEGORIA_INVALIDA'],
    ['upload que não é número', { secao: 'terreno', nome: 'n', upload_id: '1; x' }, 'UPLOAD_INVALIDO'],
  ];
  await comRotas(c, async (pedir) => {
    for (const [caso, corpo, codigo] of casos) {
      const r = await pedir('POST', '', corpo);
      assert.equal(r.status, 400, caso);
      assert.equal(r.j.codigo, codigo, caso);
    }
  });
  assert.equal(c.dados.docs(c.estudo).length, 0);
});

test('leitor, quem é de fora e estudo travado: escrita recusada nas três rotas; leitor lê', async () => {
  const c = cenario();
  const doc = c.dados.semear('estudo_documentos', { estudo_id: c.estudo, link: 'https://a.com/', nome: 'n', secao: 'terreno', ordem: 0 });
  await comRotas(c, async (pedir) => {
    for (const uid of [27, 30]) {
      assert.equal((await pedir('POST', '', { link: 'https://a.com', secao: 'terreno', nome: 'x' }, uid)).status, 403, `POST ${uid}`);
      assert.equal((await pedir('PATCH', `/${doc}`, { nome: 'x' }, uid)).status, 403, `PATCH ${uid}`);
      assert.equal((await pedir('PATCH', `/${doc}/remover`, {}, uid)).status, 403, `remover ${uid}`);
    }
    assert.equal((await pedir('GET', '', undefined, 27)).status, 200);
    assert.equal((await pedir('GET', '', undefined, 30)).status, 403);
    c.dados.t('estudos').get(c.estudo).status = 'aprovado';
    assert.equal((await pedir('PATCH', `/${doc}`, { nome: 'x' })).status, 403, 'editor em Aprovado');
  });
  assert.deepEqual(c.dados.docs(c.estudo).map((d) => d.nome), ['n']);
});

test('PATCH renomeia e muda de seção; recusa corpo vazio, valor inválido e documento de outro estudo', async () => {
  const c = cenario();
  const doc = c.dados.semear('estudo_documentos', { estudo_id: c.estudo, documento: null, categoria: 'planta', nome_arquivo: 'p.pdf', ordem: 0 });
  const alheio = c.dados.semear('estudo_documentos', { estudo_id: 77, link: 'https://a.com/', nome: 'alheio', secao: 'terreno' });
  await comRotas(c, async (pedir) => {
    const r = await pedir('PATCH', `/${doc}`, { nome: '  Planta baixa ', secao: 'terreno' });
    assert.equal(r.status, 200);
    assert.deepEqual([r.j.nome, r.j.secao, r.j.categoria], ['Planta baixa', 'terreno', 'planta']);
    for (const corpo of [{}, { link: 'https://b.com' }, { nome: null }, { nome: ' ' }, { secao: null }, { secao: 'x' }, { imagem_principal: 'sim' }]) {
      assert.equal((await pedir('PATCH', `/${doc}`, corpo)).status, 400, JSON.stringify(corpo));
    }
    assert.equal((await pedir('PATCH', `/${alheio}`, { nome: 'meu' })).status, 404);
    assert.equal((await pedir('PATCH', '/999999', { nome: 'x' })).status, 404);
  });
  assert.equal(c.dados.t('estudo_documentos').get(alheio).nome, 'alheio');
});

test('imagem principal: uma por estudo, marcar outra desmarca a anterior sem apagar', async () => {
  const c = cenario();
  await comRotas(c, async (pedir) => {
    const criar = (extra: any) => pedir('POST', '', { upload_id: c.subir('image/png'), secao: 'projeto', nome: 'img', nome_arquivo: 'a.png', ...extra });
    const a = (await criar({ categoria: 'imagem_principal' })).j;
    assert.equal(a.principal, true);
    assert.ok(a.url, 'a resposta já traz o endereço, para a prévia aparecer');
    const b = (await criar({ categoria: 'imagem_principal' })).j;
    const d = (await criar({})).j;
    const principais = async () => (await pedir('GET', '')).j.dados.filter((x: any) => x.principal).map((x: any) => x.id);
    assert.deepEqual(await principais(), [b.id]);
    assert.equal(c.dados.docs(c.estudo).filter((x) => x.categoria === 'imagem_principal').length, 1);

    c.dados.travas = [];
    assert.equal((await pedir('PATCH', `/${d.id}`, { imagem_principal: true })).status, 200);
    assert.deepEqual(c.dados.travas, [`estudos:${c.estudo}`], 'o estudo é travado antes de trocar a marca');
    assert.deepEqual(await principais(), [d.id]);
    assert.equal(c.dados.docs(c.estudo).length, 3, 'as anteriores continuam no Data room');

    assert.equal((await pedir('PATCH', `/${d.id}`, { imagem_principal: false })).status, 200);
    assert.deepEqual(await principais(), []);
  });
});

test('no Preliminar, imagem principal nova apaga todas as anteriores, e só elas; se falhar, nenhuma', async () => {
  const c = cenario('em_analise', 'preliminar');
  for (const id of [501, 502, 503]) c.dados.uploads.set(id, { mime: 'image/png', status: 'ativo' });
  const s = (l: any) => c.dados.semear('estudo_documentos', { estudo_id: c.estudo, ...l });
  s({ categoria: 'imagem_principal', documento: 501, ordem: 0 });
  s({ categoria: 'imagem_principal', documento: 502, ordem: 1 });
  s({ categoria: 'imagem_principal', documento: null, nome_arquivo: 'vencida.png', ordem: 2 });
  const planta = s({ categoria: 'planta', documento: 503, ordem: 3 });
  await comRotas(c, async (pedir) => {
    const trocar = () => pedir('POST', '', { upload_id: c.subir('image/png'), categoria: 'imagem_principal', secao: 'projeto', nome: 'n', nome_arquivo: 'n.png' });
    console.error = () => {};
    c.dados.falharAoCriar = true;
    assert.equal((await trocar()).status, 500);
    assert.equal(c.dados.docs(c.estudo).length, 4, 'nada foi apagado');
    c.dados.falharAoCriar = false;
    const nova = await trocar();
    assert.equal(nova.status, 201);
    assert.deepEqual(c.dados.docs(c.estudo).map((d) => d.id), [planta, nova.j.id]);
  });
});

test('marcar outra como principal: no Preliminar apaga a anterior, no Avançado só desmarca', async () => {
  for (const nivel of ['preliminar', 'avancado']) {
    const c = cenario('em_analise', nivel);
    for (const id of [501, 502]) c.dados.uploads.set(id, { mime: 'image/png', status: 'ativo' });
    const s = (l: any) => c.dados.semear('estudo_documentos', { estudo_id: c.estudo, ...l });
    const antiga = s({ categoria: 'imagem_principal', documento: 501, ordem: 0 });
    const outra = s({ categoria: 'render', documento: 502, ordem: 1 });
    await comRotas(c, async (pedir) => {
      assert.equal((await pedir('PATCH', `/${outra}`, { imagem_principal: true })).status, 200);
      const ficaram = c.dados.docs(c.estudo).map((d) => [d.id, d.categoria]);
      assert.deepEqual(ficaram, nivel === 'preliminar'
        ? [[outra, 'imagem_principal']] : [[antiga, null], [outra, 'imagem_principal']]);
    });
  }
});

test('só imagem pode ser a principal: link e PDF são recusados', async () => {
  const c = cenario();
  await comRotas(c, async (pedir) => {
    const link = (await pedir('POST', '', { link: 'https://a.com/x.png', secao: 'projeto', nome: 'l' })).j;
    const pdf = (await pedir('POST', '', { upload_id: c.subir(), secao: 'projeto', nome: 'p' })).j;
    for (const d of [link, pdf]) {
      const r = await pedir('PATCH', `/${d.id}`, { imagem_principal: true });
      assert.deepEqual([r.status, r.j.codigo], [400, 'NAO_E_IMAGEM']);
    }
    const r = await pedir('POST', '', { upload_id: c.subir(), secao: 'projeto', nome: 'p', categoria: 'imagem_principal' });
    assert.deepEqual([r.status, r.j.codigo], [400, 'NAO_E_IMAGEM']);
    // Imagem que não existe não é "arquivo que não é imagem": o motivo é outro.
    const sumiu = c.dados.semear('estudo_documentos', { estudo_id: c.estudo, documento: 4040, nome: 's', secao: 'projeto' });
    for (const x of [
      await pedir('POST', '', { upload_id: 4040, secao: 'projeto', nome: 'p', categoria: 'imagem_principal' }),
      await pedir('PATCH', `/${sumiu}`, { imagem_principal: true }),
    ]) {
      assert.deepEqual([x.status, x.j.codigo], [404, 'ARQUIVOS_NAO_ENCONTRADO']);
      assert.match(x.j.mensagem, /não existe mais/);
    }
    // Sem o serviço de arquivos não dá para conferir: recusa passageira, não erro interno.
    c.semArquivos = true;
    const fora = await pedir('PATCH', `/${pdf.id}`, { imagem_principal: true });
    assert.deepEqual([fora.status, fora.j.codigo], [503, 'ARQUIVOS_INDISPONIVEL']);
    assert.match(fora.j.mensagem, /Tente de novo/);
  });
});

test('documento antigo: a principal é a de menor ordem com arquivo, e as linhas não mudam', async () => {
  const c = cenario();
  c.dados.uploads.set(501, { mime: 'image/png', status: 'ativo' });
  c.dados.uploads.set(502, { mime: 'image/png', status: 'ativo' });
  const s = (l: any) => c.dados.semear('estudo_documentos', { estudo_id: c.estudo, ...l });
  s({ categoria: 'imagem_principal', documento: null, nome_arquivo: 'vencida.png', ordem: 0 });
  const segunda = s({ categoria: 'imagem_principal', documento: 501, nome_arquivo: 'b.png', ordem: 2 });
  const certa = s({ categoria: 'imagem_principal', documento: 502, nome_arquivo: 'a.png', ordem: 1 });
  const antes = JSON.stringify(c.dados.docs(c.estudo));
  await comRotas(c, async (pedir) => {
    const { j } = await pedir('GET', '');
    assert.deepEqual(j.dados.filter((d: any) => d.principal).map((d: any) => d.id), [certa]);
    assert.notEqual(segunda, certa);
  });
  assert.equal(JSON.stringify(c.dados.docs(c.estudo)), antes, 'ler não grava seção nem nome');
});

test('falha no meio: registro que falha não deixa linha, e o arquivo volta a provisório', async () => {
  const c = cenario();
  const capa = c.dados.semear('estudo_documentos', { estudo_id: c.estudo, categoria: 'imagem_principal', documento: 900, ordem: 0 });
  c.dados.uploads.set(900, { mime: 'image/png', status: 'ativo' });
  const up = c.subir('image/png');
  await comRotas(c, async (pedir) => {
    console.error = () => {};
    c.dados.falharAoCriar = true;
    const r = await pedir('POST', '', { upload_id: up, secao: 'projeto', nome: 'n', categoria: 'imagem_principal' });
    assert.equal(r.status, 500);
    assert.deepEqual(c.dados.docs(c.estudo).map((d) => [d.id, d.categoria]), [[capa, 'imagem_principal']], 'a principal anterior não perdeu a marca');
    // Provisório: a mesma tentativa funciona de novo, ou a plataforma o apaga no vencimento.
    assert.equal(c.dados.uploads.get(up)!.status, 'staging');
    c.dados.falharAoCriar = false;
    assert.equal((await pedir('POST', '', { upload_id: up, secao: 'projeto', nome: 'n' })).status, 201);
  });
});

test('falha no meio: arquivo que não existe, venceu ou já foi usado não deixa linha, com o status da recusa', async () => {
  const c = cenario();
  const usado = c.subir('application/pdf', { status: 'ativo' });
  const vencido = c.subir('application/pdf', { expirado: true });
  const deOutro = c.subir('application/pdf', { recusa: [403, 'ARQUIVOS_UPLOAD_DE_OUTRO_USUARIO'] });
  const outroLugar = c.subir('application/pdf', { recusa: [400, 'ARQUIVOS_DESTINO_INVALIDO'] });
  await comRotas(c, async (pedir) => {
    for (const [id, status, codigo] of [[4040, 404, 'ARQUIVOS_NAO_ENCONTRADO'], [vencido, 410, 'ARQUIVOS_UPLOAD_EXPIRADO'], [usado, 410, 'ARQUIVOS_UPLOAD_EXPIRADO'],
      [deOutro, 403, 'ARQUIVOS_UPLOAD_DE_OUTRO_USUARIO'], [outroLugar, 400, 'ARQUIVOS_DESTINO_INVALIDO']] as const) {
      const r = await pedir('POST', '', { upload_id: id, secao: 'projeto', nome: 'n' });
      assert.deepEqual([r.status, r.j.codigo], [status, codigo]);
      assert.match(r.j.mensagem, /Escolha o arquivo de novo/, 'diz o que fazer, e não o código da plataforma');
    }
  });
  assert.equal(c.dados.docs(c.estudo).length, 0);
});

test('remover apaga a linha, de arquivo e de link', async () => {
  const c = cenario();
  await comRotas(c, async (pedir) => {
    const a = (await pedir('POST', '', { upload_id: c.subir(), secao: 'terreno', nome: 'a' })).j;
    const l = (await pedir('POST', '', { link: 'https://a.com', secao: 'terreno', nome: 'l' })).j;
    for (const d of [a, l]) assert.equal((await pedir('PATCH', `/${d.id}/remover`)).status, 200);
  });
  assert.equal(c.dados.docs(c.estudo).length, 0);
});

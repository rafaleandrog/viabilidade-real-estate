import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import esquema from '../../schema.json';
import { rotasEstudos, montarCopiaEstudo } from './estudos.js';
import { rotasAnaliseMercado } from './analise-mercado.js';
import { ROTULOS_DE_CAMPO, ROTULOS_DE_OPCAO, validarCampos } from './validacao-campos.js';

// Valor fora do domínio em `estudos` e `mercado_regioes` responde 400 nomeando o
// campo, em vez de 500. O banco falso recusa como o banco de verdade — lançando,
// o que a rota transforma em 500 — tudo o que a coluna do `schema.json` não
// guarda. A conta dele é própria, lida do schema: não usa o validador sob teste.

const TABELAS = (esquema as any).tabelas as Record<string, { colunas: Record<string, any> }>;
type Tabela = 'estudos' | 'mercado_regioes' | 'empresas';

/** NUMERIC(p,s): arredonda o número ESCRITO (metade para cima), em inteiros exatos. */
function estoura(v: number, precisao: number, escala: number): boolean {
  const texto = String(Math.abs(v));
  if (texto.includes('e')) return Math.abs(v) >= 1;
  const [inteiro, fracao = ''] = texto.split('.');
  const comUmaAMais = BigInt(inteiro + fracao.padEnd(escala + 1, '0').slice(0, escala + 1));
  return (comUmaAMais + BigInt(5)) / BigInt(10) >= BigInt(10) ** BigInt(precisao);
}

function recusaDoBanco(tabela: string, dados: Record<string, any>): string | null {
  for (const [campo, v] of Object.entries(dados)) {
    const c = TABELAS[tabela]?.colunas[campo];
    if (!c) continue;
    if (v === null || v === undefined) { if (c.obrigatorio) return `${campo}: nulo`; continue; }
    if (c.opcoes && !c.opcoes.includes(v)) return `${campo}: fora das opções`;
    if (c.tipo === 'booleano' && typeof v !== 'boolean') return `${campo}: booleano`;
    if ((c.tipo === 'texto' || c.tipo === 'texto_longo') && typeof v !== 'string') return `${campo}: texto`;
    if (c.tipo === 'texto' && [...v].length > c.limite) return `${campo}: longo demais`;
    if (c.tipo === 'inteiro' || c.tipo === 'referencia') {
      if (!Number.isInteger(v) || v > 2147483647 || v < -2147483648) return `${campo}: inteiro`;
    }
    if (c.tipo === 'decimal') {
      if (typeof v !== 'number' || !Number.isFinite(v)) return `${campo}: número`;
      if (estoura(v, c.precisao, c.escala)) return `${campo}: estouro`;
    }
  }
  return null;
}

class Banco {
  tabelas = new Map<string, Map<number, any>>();
  escritas: { tabela: string; dados: any }[] = [];
  semear(tabela: string, linha: any) {
    if (!this.tabelas.has(tabela)) this.tabelas.set(tabela, new Map());
    this.tabelas.get(tabela)!.set(linha.id, { ...linha });
  }
  async buscar(tabela: string, id: number) { return this.tabelas.get(tabela)?.get(Number(id)) ?? null; }
  async listar(tabela: string, o: any = {}) {
    const d = [...(this.tabelas.get(tabela)?.values() ?? [])]
      .filter((l) => Object.entries(o.filtros ?? {}).every(([k, v]) => String(l[k]) === String(v)));
    return { dados: d, total: d.length };
  }
  private gravar(tabela: string, dados: Record<string, any>) {
    const recusa = recusaDoBanco(tabela, dados);
    if (recusa) throw new Error(`Erros de validação: ${recusa}`);
    this.escritas.push({ tabela, dados });
  }
  async criar(tabela: string, dados: any) {
    this.gravar(tabela, dados);
    const linha = { id: 100 + this.escritas.length, ...dados };
    this.semear(tabela, linha);
    return linha;
  }
  async atualizar(tabela: string, id: number, dados: any) {
    this.gravar(tabela, dados);
    const linha = await this.buscar(tabela, id);
    if (!linha) return null;
    Object.assign(linha, dados);
    return { ...linha };
  }
  async transaction<T>(cb: (trx: Banco) => Promise<T>): Promise<T> { return cb(this); }
}

type Resposta = { status: number; corpo: any };
type Pedir = (metodo: string, caminho: string, corpo?: unknown) => Promise<Resposta>;

async function comApp(fn: (pedir: Pedir, banco: Banco) => Promise<void>, nivelApp = 'admin') {
  const banco = new Banco();
  banco.semear('estudos', {
    id: 1, nome: 'Estudo', status: 'rascunho', nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao',
  });
  banco.semear('mercado_regioes', { id: 7, nome: 'Asa Sul', uf: 'DF', ativa: true, ordem: 0 });
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.dados = banco;
    req.contexto = { nivelApp, usuario: { id: 1, nome: 'Teste' } };
    req.eventos = { publicar: async () => {}, inscreverUsuario: async () => {}, cancelarInscricao: async () => {} };
    next();
  });
  app.use(rotasEstudos);
  app.use(rotasAnaliseMercado);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const pedir: Pedir = async (metodo, caminho, corpo) => {
    const r = await fetch(base + caminho, {
      method: metodo, headers: { 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: r.status, corpo: await r.json() };
  };
  try { await fn(pedir, banco); } finally { await new Promise<void>((r) => server.close(() => r())); }
}

/** Exige `400`, o código, o nome do campo na mensagem e nada gravado. */
async function recusa(pedir: Pedir, banco: Banco, metodo: string, caminho: string, corpo: unknown, rotulo: string, codigo = 'CAMPO_INVALIDO') {
  const antes = banco.escritas.length;
  const r = await pedir(metodo, caminho, corpo);
  const quem = `${metodo} ${caminho} ${JSON.stringify(corpo)} → ${r.status} ${JSON.stringify(r.corpo)}`;
  assert.equal(r.status, 400, quem);
  assert.equal(r.corpo.codigo, codigo, quem);
  assert.ok(r.corpo.mensagem.includes(rotulo), quem);
  assert.equal(banco.escritas.length, antes, `gravou: ${quem}`);
}

// ── Cada coluna das duas tabelas ───────────────────────────────────────────

/** Um valor que a coluna não guarda, por tipo. */
function sujos(c: any): unknown[] {
  if (c.opcoes) return ['xyz', '', 1];
  if (c.tipo === 'booleano') return ['sim', 'true', 1];
  if (c.tipo === 'texto') return [5, 'x'.repeat(c.limite + 1)];
  if (c.tipo === 'texto_longo') return [5, { a: 1 }];
  if (c.tipo === 'decimal') return ['abc', 10 ** (c.precisao - c.escala)];
  return ['abc', 1.5, 2147483648];
}

// Ficam fora: os que o PATCH não aceita ou trata por regra própria.
const COM_REGRA_PROPRIA = new Set([
  'id_legivel', ['nome', 'exibicao'].join('_'), 'sequencia', 'status', 'autor_id', 'nome', 'tipo_empreendimento', 'nivel_analise',
  'juros_tabela_aa_padrao', 'empresa_id',
]);

test('toda coluna e toda opção das tabelas têm o nome da tela, e só elas', () => {
  for (const tabela of ['estudos', 'mercado_regioes', 'terreno_situacoes', 'empresas'] as Tabela[]) {
    const colunas = TABELAS[tabela].colunas;
    // Fora: a cópia antiga do nome, que só o servidor escreve, e as colunas
    // aposentadas, que nenhuma tela mostra — a mensagem delas usa o nome da coluna.
    const semTela = (c: string) => c === ['nome', 'exibicao'].join('_') || c.startsWith('licenciamento');
    const doCliente = Object.keys(colunas).filter((c) => !semTela(c));
    assert.deepEqual(Object.keys(ROTULOS_DE_CAMPO[tabela]).sort(), doCliente.sort(), tabela);
    const comOpcoes = Object.entries(colunas).filter(([k, c]) => c.opcoes && !semTela(k));
    assert.deepEqual(Object.keys(ROTULOS_DE_OPCAO[tabela]).sort(), comOpcoes.map(([k]) => k).sort(), tabela);
    for (const [campo, c] of comOpcoes) {
      assert.deepEqual(Object.keys(ROTULOS_DE_OPCAO[tabela][campo]).sort(), [...c.opcoes].sort(), campo);
    }
  }
});

test('PATCH /estudos: valor que a coluna não guarda volta 400 com o nome do campo, sem gravar', async () => {
  await comApp(async (pedir, banco) => {
    for (const [campo, c] of Object.entries(TABELAS.estudos.colunas)) {
      if (COM_REGRA_PROPRIA.has(campo)) continue;
      const codigo = campo === 'origem_terreno' ? 'ORIGEM_INVALIDA' : 'CAMPO_INVALIDO';
      for (const v of sujos(c)) {
        await recusa(pedir, banco, 'PATCH', '/estudos/1', { [campo]: v }, `"${ROTULOS_DE_CAMPO.estudos[campo] ?? campo}"`, codigo);
      }
    }
  });
});

test('PATCH e POST /mercado/regioes: idem, coluna por coluna', async () => {
  await comApp(async (pedir, banco) => {
    for (const campo of ['nome', 'uf', 'palavras_chave', 'ativa', 'ordem']) {
      const c = TABELAS.mercado_regioes.colunas[campo];
      const rotulo = `"${ROTULOS_DE_CAMPO.mercado_regioes[campo]}"`;
      for (const v of sujos(c)) {
        await recusa(pedir, banco, 'PATCH', '/mercado/regioes/7', { [campo]: v }, rotulo);
        // No POST, número vira nome e a UF é cortada em 2 letras — como sempre.
        if (campo === 'uf' && typeof v === 'string') continue;
        if (campo === 'nome' && v === 5) continue;
        await recusa(pedir, banco, 'POST', '/mercado/regioes', { nome: 'Nova', [campo]: v }, rotulo);
      }
    }
    for (const uf of [5, true, {}]) await recusa(pedir, banco, 'POST', '/mercado/regioes', { nome: 'Nova', uf }, '"UF"');
    for (const nome of [{}, [], true]) await recusa(pedir, banco, 'POST', '/mercado/regioes', { nome }, '"Nome"');
    await recusa(pedir, banco, 'PATCH', '/mercado/regioes/7', { nome: null }, '"Nome"');
  });
});

test('POST /estudos: cada campo que vem do cliente, sujo, volta 400 sem criar', async () => {
  await comApp(async (pedir, banco) => {
    const base = { nome: 'Novo', tipo_empreendimento: 'loteamento' };
    for (const campo of ['uf', 'terreno_manual_nome', 'terreno_manual_area', 'notas']) {
      for (const v of sujos(TABELAS.estudos.colunas[campo])) {
        await recusa(pedir, banco, 'POST', '/estudos', { ...base, [campo]: v }, `"${ROTULOS_DE_CAMPO.estudos[campo]}"`);
      }
    }
    for (const v of ['xyz', '', null]) {
      await recusa(pedir, banco, 'POST', '/estudos', { ...base, origem_terreno: v }, '"Origem do terreno"', 'ORIGEM_INVALIDA');
    }
  });
});

test('as mensagens dizem o que é aceito, com as palavras da tela', () => {
  const msg = (dados: Record<string, unknown>) => (validarCampos('estudos', dados) as any).mensagem;
  assert.equal(msg({ projetos_modo: 'x' }), 'O campo "Unidade de Projetos" aceita: R$ (fixo), % VGV ou % Construção.');
  assert.equal(msg({ uf: 'DFX' }), 'O campo "UF" aceita a sigla do estado, com até 2 letras (ex.: DF).');
  assert.equal(msg({ ret_pct: 1000 }), 'O campo "Alíquota do RET" aceita número até 999,99.');
  assert.equal(msg({ sujeito_ret: 'x', matricula: 'x'.repeat(101) }),
    'O campo "Sujeito a RET" aceita só sim (true) ou não (false). O campo "Matrícula" aceita até 100 caracteres.');
});

test('PATCH /estudos: região que não existe volta 400; a existente e "sem região" gravam', async () => {
  await comApp(async (pedir, banco) => {
    await recusa(pedir, banco, 'PATCH', '/estudos/1', { regiao_mercado_id: 999 }, '"Região monitorada"', 'REGIAO_INVALIDA');
    for (const v of [7, '7', null]) {
      assert.equal((await pedir('PATCH', '/estudos/1', { regiao_mercado_id: v })).status, 200, JSON.stringify(v));
    }
  });
});

test('a permissão vem antes da validação', async () => {
  await comApp(async (pedir) => {
    assert.equal((await pedir('PATCH', '/estudos/1', { uf: 'DFX' })).status, 403);
    assert.equal((await pedir('POST', '/estudos', { nome: 'x', uf: 5 })).status, 403);
    assert.equal((await pedir('PATCH', '/mercado/regioes/7', { ordem: 'a' })).status, 403);
    assert.equal((await pedir('POST', '/mercado/regioes', { nome: 5, uf: 5 })).status, 403);
  }, 'leitura');
  await comApp(async (pedir) => {
    assert.equal((await pedir('PATCH', '/estudos/99', { uf: 'DFX' })).status, 404);
  });
});

// ── Nada que era aceito passa a ser recusado ───────────────────────────────

test('o registro inteiro como o banco o devolve, e cada opção do schema, continuam gravando', async () => {
  const doBanco: Record<string, unknown> = { nome: 'Estudo', tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado' };
  for (const [campo, c] of Object.entries(TABELAS.estudos.colunas)) {
    if (COM_REGRA_PROPRIA.has(campo) || campo === 'regiao_mercado_id') continue;
    // O banco devolve decimal como texto ("4.00"); coluna sem padrão vem nula.
    doBanco[campo] = c.padrao === undefined ? null : c.tipo === 'decimal' ? Number(c.padrao).toFixed(c.escala) : c.padrao;
  }
  await comApp(async (pedir) => {
    const r = await pedir('PATCH', '/estudos/1', doBanco);
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    for (const [campo, c] of Object.entries(TABELAS.estudos.colunas)) {
      if (COM_REGRA_PROPRIA.has(campo) || !c.opcoes) continue;
      for (const v of [...c.opcoes, null]) {
        assert.equal((await pedir('PATCH', '/estudos/1', { [campo]: v })).status, 200, `${campo}=${v}`);
      }
    }
  });
});

test('limpar campo, UF minúscula, texto no limite e número no teto continuam gravando', async () => {
  await comApp(async (pedir, banco) => {
    for (const corpo of [
      { uf: '' }, { uf: null }, { uf: 'df' }, { uf: 'XX' }, { matricula: 'x'.repeat(100) }, { descricao: 'x'.repeat(5000) },
      { notas: '' }, { ret_pct: 999.99 }, { custo_terreno_m2: -9999999999.99 }, { num_unidades: 2147483647 },
      { sujeito_ret: false }, { data_inicio_projeto: '2026-01-01' }, { terreno_manual_area: '14000.00' },
      { infra_valor_canonico: 1234567.891 },
    ]) {
      const r = await pedir('PATCH', '/estudos/1', corpo);
      assert.equal(r.status, 200, `${JSON.stringify(corpo)} → ${JSON.stringify(r.corpo)}`);
    }
    assert.equal((await banco.buscar('estudos', 1)).uf, 'XX');
  });
});

test('criar estudo e região como a tela cria, e o que o POST já transformava', async () => {
  await comApp(async (pedir) => {
    for (const corpo of [
      { nome: 'A', tipo_empreendimento: 'loteamento', nivel_analise: 'preliminar', origem_terreno: 'manual', uf: null },
      { nome: 'B', tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado', origem_terreno: 'nucleo', uf: 'df' },
      { nome: 'C', tipo_empreendimento: 'loteamento', uf: '', terreno_manual_area: '100.50', notas: null },
    ]) {
      const r = await pedir('POST', '/estudos', corpo);
      assert.equal(r.status, 201, `${JSON.stringify(corpo)} → ${JSON.stringify(r.corpo)}`);
    }
    for (const [corpo, uf, nome] of [
      [{ nome: 'Guará', uf: 'DF', palavras_chave: '', ativa: true }, 'DF', 'Guará'],
      [{ nome: ' Lago ', uf: ' goiás ' }, 'GO', 'Lago'],
      [{ nome: 12 }, 'DF', '12'],
      [{ nome: 'Sem UF', uf: null, ordem: '3', ativa: null }, 'DF', 'Sem UF'],
    ] as const) {
      const r = await pedir('POST', '/mercado/regioes', corpo);
      assert.equal(r.status, 201, `${JSON.stringify(corpo)} → ${JSON.stringify(r.corpo)}`);
      assert.deepEqual([r.corpo.uf, r.corpo.nome], [uf, nome]);
    }
    const p = await pedir('PATCH', '/mercado/regioes/7', { nome: ' Asa ', uf: '', ativa: false, ordem: 2, palavras_chave: null });
    assert.equal(p.status, 200, JSON.stringify(p.corpo));
  });
});

test('duplicar não passa pelo validador: a cópia segue como antes', () => {
  // Linha antiga com um valor que o PATCH hoje recusaria segue duplicável.
  const copia = montarCopiaEstudo({ id: 1, nome: 'x', permuta_fisica_modo: 'unidade', ret_pct: '4.00' });
  assert.deepEqual(copia, { nome: 'x', permuta_fisica_modo: 'unidade', ret_pct: 4 });
});

test('o limite do banco: arredonda o número escrito, conta caracteres e usa o intervalo inteiro', async () => {
  await comApp(async (pedir, banco) => {
    // `toFixed` diria 999.99 e 999999.99; o banco arredonda para cima e estoura.
    for (const [campo, v] of [['ret_pct', 999.995], ['gabarito_maximo', 999999.995], ['ret_pct', -999.995]] as const) {
      await recusa(pedir, banco, 'PATCH', '/estudos/1', { [campo]: v }, `"${ROTULOS_DE_CAMPO.estudos[campo]}"`);
    }
    for (const corpo of [{ ret_pct: 999.994 }, { gabarito_maximo: 999999.994 }, { matricula: '😀'.repeat(100) }]) {
      const r = await pedir('PATCH', '/estudos/1', corpo);
      assert.equal(r.status, 200, `${JSON.stringify(corpo)} → ${JSON.stringify(r.corpo)}`);
    }
    const r = await pedir('PATCH', '/mercado/regioes/7', { ordem: -2147483648 });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    await recusa(pedir, banco, 'PATCH', '/mercado/regioes/7', { ordem: -2147483649 }, '"Ordem"');
  });
});

test('PATCH de região que não existe responde 404 mesmo com valor sujo', async () => {
  await comApp(async (pedir, banco) => {
    const r = await pedir('PATCH', '/mercado/regioes/999', { ativa: 'x' });
    assert.equal(r.status, 404, JSON.stringify(r.corpo));
    assert.equal(r.corpo.codigo, 'REGIAO_NAO_ENCONTRADA');
    assert.equal(banco.escritas.length, 0);
  });
});

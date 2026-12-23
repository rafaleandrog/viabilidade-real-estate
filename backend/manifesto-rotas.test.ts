import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rotas } from './rotas.js';

// Paridade entre o router do app (`export const rotas`) e o bloco `rotas` do manifesto. O shell
// deixa de atender rota não declarada, e fora daqui a falta só aparece no Boot da instância.
// Lê o router montado, não o texto dos arquivos: arquivo de rota que ninguém montou não conta, e
// rota montada em qualquer sub-router conta.

const texto = readFileSync(new URL('../manifesto.json', import.meta.url), 'utf8');
const declaradas: Record<string, any> = JSON.parse(texto).rotas ?? {};

/** `"METODO /caminho"` de cada rota, na ordem do router, entrando nos sub-routers. */
function rotasDoRouter(router: any): string[] {
  const saida: string[] = [];
  for (const camada of router.stack) {
    if (camada.route) {
      assert.equal(typeof camada.route.path, 'string', 'rota com caminho que não é texto não se declara no manifesto');
      for (const metodo of Object.keys(camada.route.methods)) saida.push(`${metodo.toUpperCase()} ${camada.route.path}`);
    } else if (camada.handle?.stack) {
      // Este leitor só entende sub-router montado na raiz (`rotas.use(sub)`). Montagem com prefixo
      // mudaria o caminho de todas as rotas dele: falha alto em vez de conferir o caminho errado.
      assert.equal(camada.regexp?.fast_slash, true, 'sub-router montado com prefixo: ensine este teste a somá-lo');
      saida.push(...rotasDoRouter(camada.handle));
    }
  }
  return saida;
}

const doRouter = rotasDoRouter(rotas);
const doManifesto = Object.values(declaradas).map((d) => d.rota);
const repetidas = (l: string[]) => l.filter((x, i) => l.indexOf(x) !== i);

test('toda rota do router está declarada no manifesto', () => {
  assert.ok(doRouter.length > 0, 'nenhuma rota lida do router — o leitor deixou de funcionar');
  assert.deepEqual(doRouter.filter((r) => !doManifesto.includes(r)), []);
});

test('toda declaração aponta para uma rota do router', () => {
  assert.deepEqual(doManifesto.filter((r) => !doRouter.includes(r)), []);
});

test('nenhuma rota nem nome repetidos', () => {
  assert.deepEqual(repetidas(doRouter), []);
  assert.deepEqual(repetidas(doManifesto), []);
  // `JSON.parse` fica com a última de duas chaves iguais sem avisar: a repetição só existe no texto.
  const nomes = [...texto.matchAll(/"([a-z0-9_]+)":\s*\{\s*"rota":/g)].map((m) => m[1]);
  assert.deepEqual(nomes, Object.keys(declaradas));
});

const snake = (p: string) => p.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
const ESCALARES = ['texto', 'inteiro', 'decimal', 'booleano', 'data', 'datahora', 'usuario'];

test('cada declaração tem a forma que a plataforma exige', () => {
  const erros: string[] = [];
  for (const [nome, d] of Object.entries(declaradas)) {
    const falha = (m: string) => erros.push(`${nome}: ${m}`);
    if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(nome) || nome.length > 64) falha('nome fora de snake_case ou longo demais');
    if (/^(dados|config|docs)_/.test(nome)) falha('prefixo reservado pela plataforma');
    const classe = d.classe ?? 'ferramenta';
    if (classe !== 'ferramenta') {
      if (!['auxiliar_de_tela', 'coberta_por', 'transporte'].includes(classe)) falha(`classe "${classe}" não existe`);
      if ((d.motivo ?? '').trim().length < 15) falha('motivo com menos de 15 caracteres');
      const alvo = declaradas[d.ferramenta];
      if (classe === 'coberta_por' && !(alvo && (alvo.classe ?? 'ferramenta') === 'ferramenta')) falha('coberta_por não aponta para ferramenta do bloco');
      continue;
    }
    if ((d.descricao ?? '').trim().length < 40) falha('descrição com menos de 40 caracteres');
    if (!d.campos) { falha('sem campos'); continue; }
    const parametros = [...d.rota.matchAll(/:(\w+)/g)].map((m: RegExpMatchArray) => snake(m[1]));
    for (const p of parametros) if (d.campos[p]?.obrigatorio !== true) falha(`parâmetro ${p} fora de campos ou não obrigatório`);
    for (const [c, def] of Object.entries<any>(d.campos)) {
      if (!ESCALARES.includes(def.tipo) || def.anulavel) falha(`campo ${c}: numa consulta só cabe valor simples, sem anulavel`);
      if (def.obrigatorio && !parametros.includes(c)) falha(`campo ${c} obrigatório que não é parâmetro do caminho`);
    }
  }
  assert.deepEqual(erros, []);
});

// Decisão do dono: um agente de IA lê, mas não escreve. Liberar uma escrita é mudar esta regra de
// propósito, e não só acrescentar uma declaração.
test('só consulta (GET) é ferramenta de agente', () => {
  const escritas = Object.entries(declaradas)
    .filter(([, d]) => (d.classe ?? 'ferramenta') === 'ferramenta' && !d.rota.startsWith('GET '))
    .map(([nome, d]) => `${nome} (${d.rota})`);
  assert.deepEqual(escritas, []);
});

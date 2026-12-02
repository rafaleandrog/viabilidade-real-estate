import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rotas } from '../rotas.js';

// Paridade entre o router `rotas` e o bloco `rotas` do manifesto: o shell exige que
// toda rota autenticada da app seja declarada (ferramenta, ou o motivo de não ser).
// Rota nova sem declaração só apareceria no Boot da instância.

const manifesto = JSON.parse(readFileSync(new URL('../../manifesto.json', import.meta.url), 'utf8'));
const bloco: Record<string, any> = manifesto.rotas ?? {};

function rotasDoRouter(): string[] {
  const achadas: string[] = [];
  const andar = (pilha: any[]) => {
    for (const camada of pilha) {
      if (camada.route) {
        for (const m of Object.keys(camada.route.methods)) achadas.push(`${m.toUpperCase()} ${camada.route.path}`);
      } else if (camada.handle?.stack) andar(camada.handle.stack);
    }
  };
  andar((rotas as any).stack);
  return achadas;
}

const CLASSES_SEM_FERRAMENTA = ['auxiliar_de_tela', 'coberta_por', 'transporte'];

test('o router tem rotas (a leitura da pilha não pode devolver vazio)', () => {
  assert.ok(rotasDoRouter().length > 0);
});

test('toda rota do router está declarada no bloco rotas do manifesto', () => {
  const declaradas = new Set(Object.values(bloco).map((d: any) => d.rota));
  const faltando = rotasDoRouter().filter(r => !declaradas.has(r));
  assert.deepEqual(faltando, [], `rotas sem declaração no manifesto: ${faltando.join(', ')}`);
});

test('toda declaração aponta para rota que existe, sem duplicar', () => {
  const reais = new Set(rotasDoRouter());
  const vistas = new Set<string>();
  for (const [nome, d] of Object.entries<any>(bloco)) {
    assert.ok(reais.has(d.rota), `${nome} declara ${d.rota}, que o router não tem`);
    assert.ok(!vistas.has(d.rota), `${d.rota} declarada duas vezes`);
    vistas.add(d.rota);
  }
});

test('forma de cada declaração: nome, rota, classe e motivo/descrição', () => {
  for (const [nome, d] of Object.entries<any>(bloco)) {
    assert.match(nome, /^[a-z][a-z0-9_]*$/, `${nome}: use snake_case`);
    assert.ok(nome.length <= 64, `${nome}: até 64 caracteres`);
    assert.ok(!/^(dados|config|docs)_/.test(nome), `${nome}: prefixo reservado`);
    assert.match(d.rota, /^(GET|POST|PUT|PATCH|DELETE) \/\S*$/, `${nome}: formato da rota`);
    if (CLASSES_SEM_FERRAMENTA.includes(d.classe)) {
      assert.ok(typeof d.motivo === 'string' && d.motivo.length > 0, `${nome}: falta o motivo`);
    } else {
      assert.ok(d.classe === undefined || d.classe === 'ferramenta', `${nome}: classe desconhecida`);
      assert.ok(typeof d.descricao === 'string' && d.descricao.length >= 40, `${nome}: descricao com 40+ caracteres`);
      assert.ok(d.campos && typeof d.campos === 'object', `${nome}: falta campos`);
      for (const p of d.rota.match(/:(\w+)/g) ?? []) {
        const campo = p.slice(1).replace(/([A-Z])/g, '_$1').toLowerCase();
        assert.ok(d.campos[campo]?.obrigatorio, `${nome}: o :parametro ${p} deve ser campo obrigatório "${campo}"`);
      }
    }
  }
});

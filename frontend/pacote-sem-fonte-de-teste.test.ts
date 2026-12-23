// O empacotador copia `frontend/` inteira e só deixa de fora os `.ts`: fonte,
// imagem ou JSON de teste guardado aqui viajaria para toda instância. Por isso o
// que é só de teste mora fora desta pasta (ex.: `scripts/render-fontes/`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('frontend/ só versiona .ts: o resto iria para o pacote do app', () => {
  const versionados = execFileSync('git', ['ls-files', 'frontend'], { encoding: 'utf8' }).trim().split('\n');
  assert.ok(versionados.length > 50, 'a lista de arquivos veio vazia ou curta demais');
  assert.deepEqual(versionados.filter((a) => !a.endsWith('.ts')), []);
});

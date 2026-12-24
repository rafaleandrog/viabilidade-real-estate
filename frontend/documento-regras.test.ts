// Regras dos itens do Data room. Puro: a fiação no servidor está em
// `backend/rotas/estudo-documentos-rota.test.ts`, e a da tela no caso de render.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCEPT_ARQUIVO, capaDoEstudo, ehSecao, nomeDeArquivo, tipoDoArquivo, validarArquivo, validarLink, validarNome,
} from './documento-regras.js';

const ok = (r: any) => 'valor' in r;

test('link aceito: http e https, devolvido como o navegador vai abrir', () => {
  const casos: [string, string][] = [
    ['https://exemplo.com', 'https://exemplo.com/'],
    ['HTTP://Exemplo.com/A', 'http://exemplo.com/A'],
    ['https://drive.google.com/drive/folders/1aB_c-D?usp=sharing#x', 'https://drive.google.com/drive/folders/1aB_c-D?usp=sharing#x'],
    ['https://exemplo.com/certidão', 'https://exemplo.com/certid%C3%A3o'],
    ['http://192.168.0.1:8080/x', 'http://192.168.0.1:8080/x'],
    ['http://[::1]/x', 'http://[::1]/x'],
    ['https://exemplo.com/@usuario', 'https://exemplo.com/@usuario'],
    ['https://exemplo.com?q=1', 'https://exemplo.com/?q=1'],
  ];
  for (const [entrada, saida] of casos) assert.deepEqual(validarLink(entrada), { valor: saida }, entrada);
});

test('link recusado: tudo o que não é um endereço http(s) completo', () => {
  const recusados: unknown[] = [
    undefined, null, 1, {}, ['https://a.com'], '',
    'javascript:alert(1)', 'JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,<b>x</b>', 'vbscript:x',
    'file:///etc/passwd', 'ftp://a.com', 'mailto:a@b.com', 'blob:https://a.com/x',
    'exemplo.com', 'www.exemplo.com', '//exemplo.com', '/caminho', 'https:exemplo.com', 'https:/exemplo.com', 'https://',
    ' https://a.com', 'https://a.com ', 'https://a.com/a b', 'https://a.com/\n', 'https://a.com/\u00A0', 'https://a.com/\u200B', 'https://a .com',
    'https://usuario@a.com', 'https://u:s@a.com', 'https://:@a.com', 'https://a.com%40b.com', 'https://a.com\\@b.com',
    'https://a.com/"onmouseover="x', 'https://a.com/<script>', 'https://.', 'https://a..b', 'https://a.com:99999',
    // O navegador os reescreve como IP (12345 vira 0.0.48.57).
    'http://12345', 'http://12345/x', 'https://1.2', 'http://0x7f.1', 'http://1.2.3', 'http://010.1.1.1', 'http://１２３',
    `https://a.com/${'x'.repeat(2000)}`, `https://a.com/${'ã'.repeat(1000)}`,
  ];
  for (const v of recusados) assert.equal(ok(validarLink(v)), false, JSON.stringify(v)?.slice(0, 80));
});

test('nome: obrigatório, sem espaço nas pontas, até 120', () => {
  assert.deepEqual(validarNome('  Matrícula 12.345 <b> '), { valor: 'Matrícula 12.345 <b>' });
  assert.ok(ok(validarNome('x'.repeat(120))));
  for (const v of [undefined, null, 3, '', '  ', '\u200B\u200B', 'x'.repeat(121), 'a\u0000b', 'a\nb', 'fatura\u202Efdp.exe', 'a\uD800']) {
    assert.equal(ok(validarNome(v)), false, JSON.stringify(v));
  }
});

test('nome que o arquivo ganha sozinho sempre passa na regra', () => {
  assert.equal(nomeDeArquivo('planta baixa.pdf'), 'planta baixa.pdf');
  for (const v of [undefined, '', 'x'.repeat(300), 'a\u0000b.pdf', '\u202E', `${'x'.repeat(119)}😀.pdf`]) {
    assert.ok(ok(validarNome(nomeDeArquivo(v))), JSON.stringify(v));
  }
  assert.equal(nomeDeArquivo(null), 'Arquivo');
});

test('seção só da lista', () => {
  assert.ok(ehSecao('juridico'));
  for (const v of ['outros', 'toString', '', null, undefined, 0]) assert.equal(ehSecao(v), false);
});

test('arquivo: tipo pela extensão, tamanho até 25 MB', () => {
  assert.equal(tipoDoArquivo('A.B.DOCX')?.familia, 'word');
  assert.equal(tipoDoArquivo('sem-ponto'), null);
  assert.deepEqual(validarArquivo({ name: 'x.xls', size: 1 }), { valor: 'application/vnd.ms-excel' });
  assert.ok(ok(validarArquivo({ name: 'x.pdf', size: 25 * 1024 * 1024 })));
  for (const a of [{ name: 'x.pdf', size: 25 * 1024 * 1024 + 1 }, { name: 'x.exe', size: 1 }, { name: 'x.svg', size: 1 }, { name: 'x.pdf', size: 0 }]) {
    assert.equal(ok(validarArquivo(a)), false, a.name);
  }
  for (const e of ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx']) assert.ok(ACCEPT_ARQUIVO.split(',').includes(e));
});

test('capa: menor ordem, depois menor id, sempre com arquivo', () => {
  const capa = (id: number, ordem: number, documento: number | null = id) => ({ id, ordem, documento, categoria: 'imagem_principal' });
  assert.equal(capaDoEstudo([capa(3, 1), capa(2, 1), capa(1, 2), capa(9, 0, null), { id: 0, ordem: 0, documento: 5, categoria: 'render' }]).id, 2);
  assert.equal(capaDoEstudo([]), null);
});

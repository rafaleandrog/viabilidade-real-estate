// Protótipo da Rodada 18 (fase 0) — monta as telas com os primitivos urbi-* REAIS
// e grava as capturas. Ferramenta manual, fora do CI e fora do pacote do app.
//
// O que faz:
//   1. baixa da instância o bundle público do shell (JS e CSS) e a folha da
//      página-base dela (os dois <style> do index.html: reset de html/body e os
//      temas da instância) para `.shell/` (fora do git) — é o mesmo caminho de
//      `scripts/celular/rodar.mjs`;
//   2. empacota `telas.js` (o protótipo, só primitivos) e o componente
//      `viab-grafico-stack-capital` do app, sem mudança, para `.shell/`;
//   3. serve a pasta e repassa à instância os pedidos de ícone
//      (`/api/shell/icones/*`, públicos), para os ícones saírem como lá;
//   4. abre cada tela num Chromium, em cada largura e esquema de cor, marca
//      todo elemento que passa da borda sem rolagem ("CORTADO") e salva a
//      captura em `capturas/`.
//
// Uso (da raiz do repositório):
//   node historico/rodada-18/prototipo/capturar.mjs https://homolog.urbiverso.com.br \
//     [--larguras 1360,900,390] [--esquemas escuro,claro] [--telas custos,resumo] [--sem-baixar]
//
// Sai com código 1 se algum conteúdo ficar cortado em largura de celular.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
const SHELL = join(AQUI, '.shell');
const FOTOS = join(AQUI, 'capturas');
const PORTA = Number(process.env.PORTA_PROTOTIPO || 5175);

const args = process.argv.slice(2);
const instancia = args.find((a) => /^https?:\/\//.test(a));
const opcao = (nome) => { const i = args.indexOf(nome); return i === -1 ? null : args[i + 1]; };
if (!instancia) {
  console.error('uso: node historico/rodada-18/prototipo/capturar.mjs https://<instancia> [--larguras 1360,900,390] [--esquemas escuro,claro] [--telas a,b]');
  process.exit(2);
}

// Cada captura: a página (uma por tela), o sufixo do arquivo e a consulta que
// liga uma alternativa. As alternativas das cinco escolhas só saem nas larguras
// em que a diferença aparece.
export const CAPTURAS = [
  ['estudos', '', ''],
  ['estudos', 'alt-tabela', 'lista=tabela'],
  ['terrenos', '', ''],
  ['benchmark', '', ''],
  ['curvas', '', ''],
  ['regioes', '', ''],
  ['resumo', '', ''],
  ['empreendimento', '', ''],
  ['empreendimento', 'alt-painel-recolhido', 'painel=recolhido'],
  ['empreendimento', 'alt-painel-cartao', 'painel=cartao'],
  ['custos', '', ''],
  ['viabilidade', '', ''],
  ['viabilidade', 'alt-grafico-empilhado', 'absorcao=grafico'],
  ['viabilidade', 'alt-etapas-botoes', 'etapas=botoes'],
  ['viabilidade', 'alt-contagem-dot', 'contagem=dot'],
  ['funding', '', ''],
  ['funding', 'alt-linha-aberta-cartao', 'linhas=cartao'],
  ['funding-janela', '', ''],
  ['resultados', '', ''],
  ['cenarios', '', ''],
  ['mercado', '', ''],
];

// ── 1. shell ────────────────────────────────────────────────────────────────
async function baixarShell() {
  mkdirSync(SHELL, { recursive: true });
  const html = await (await fetch(instancia)).text();
  const js = /<script[^>]*src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
  const css = /<link[^>]*href="(\/assets\/[^"]+\.css)"/.exec(html)?.[1];
  if (!js || !css) throw new Error('não achei /assets/*.js e *.css na página da instância');
  for (const [orig, destino] of [[js, 'shell.js'], [css, 'shell.css']]) {
    const r = await fetch(new URL(orig, instancia));
    if (!r.ok) throw new Error(`${orig}: HTTP ${r.status}`);
    writeFileSync(join(SHELL, destino), Buffer.from(await r.arrayBuffer()));
  }
  // A página-base da instância: o reset de html/body e os temas gravados no
  // banco vêm em <style> dentro do index.html, não no CSS do bundle. Sem eles a
  // tela não tem altura (o shell-page colapsa) e o fundo é o do navegador.
  const estilos = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  writeFileSync(join(SHELL, 'pagina.css'), estilos);
  writeFileSync(join(SHELL, 'origem.txt'), `${instancia}\n${js}\n${css}\n${new Date().toISOString()}\n`);
  console.log(`shell: ${js} · ${css}`);
}

// ── 2. protótipo e o componente do app ──────────────────────────────────────
function empacotar() {
  const esbuild = join(RAIZ, 'node_modules/esbuild/bin/esbuild');
  execFileSync(esbuild, [join(AQUI, 'telas.js'), '--bundle', '--format=esm', '--target=es2022',
    `--outfile=${join(SHELL, 'telas.js')}`, `--tsconfig=${join(RAIZ, 'tsconfig.json')}`, '--log-level=warning'], { stdio: 'inherit' });
}

// ── 3. servidor ─────────────────────────────────────────────────────────────
function subirServidor() {
  const app = express();
  const icones = new Map();
  app.get('/api/shell/icones/*', async (req, res) => {
    const caminho = req.path;
    if (!icones.has(caminho)) {
      const r = await fetch(new URL(caminho, instancia));
      icones.set(caminho, { status: r.status, corpo: await r.text() });
    }
    const { status, corpo } = icones.get(caminho);
    res.status(status).type('application/json').send(corpo);
  });
  app.use('/api', (_q, r) => r.status(404).json({ erro: 'protótipo: sem API' }));
  app.use(express.static(AQUI));
  return new Promise((ok) => { const s = app.listen(PORTA, '127.0.0.1', () => ok(s)); });
}

// ── 4. sonda e capturas ─────────────────────────────────────────────────────
async function carregarChromium() {
  try { return (await import('playwright')).chromium; } catch { /* segue */ }
  const global = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return (await import(join(global, 'playwright', 'index.mjs'))).chromium;
}

/** Roda no navegador: o que passa da borda e não é alcançável por rolagem. */
function sonda(largura) {
  const cortados = [];
  const visitar = (raiz, caminho) => {
    for (const el of raiz.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      const fora = r.right > largura + 1 || r.left < -1;
      if (r.width > 0 && fora && el.offsetParent !== null) {
        let a = el; let rola = false;
        while (a) {
          a = a.parentElement || a.getRootNode?.().host || null;
          if (!a || a === document.documentElement) break;
          const cs = getComputedStyle(a);
          if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth + 1) { rola = true; break; }
          // Coluna recolhida do urbi-3-colunas: escondida de propósito.
          if (cs.visibility === 'hidden') { rola = true; break; }
        }
        if (!rola) cortados.push(`${caminho} > ${el.tagName.toLowerCase()} (${r.left < -1 ? Math.round(r.left) + 'px à esquerda' : Math.round(r.right) + 'px'})`);
      }
      if (el.shadowRoot) visitar(el.shadowRoot, `${caminho} > ${el.tagName.toLowerCase()}`);
    }
  };
  visitar(document, '');
  return cortados.filter((c, i) => !cortados.slice(0, i).some((p) => c.startsWith(p.split(' (')[0] + ' >')));
}

/**
 * Altura da tela inteira. As telas rolam por dentro dos primitivos (o body da
 * página e o shell-page não rolam), então uma foto da janela mostraria só o
 * topo. A janela fica alta, e a altura útil é o fundo do conteúdo mais baixo:
 * todo elemento da árvore do protótipo (light DOM), menos os primitivos de
 * layout, que esticam até a janela e diriam sempre "a janela inteira".
 */
async function alturaDoConteudo(pag) {
  return pag.evaluate(() => {
    const ESTICAM = new Set(['URBI-TELA-CHEIA', 'URBI-SHELL-PAGE', 'URBI-ABAS', 'URBI-3-COLUNAS', 'URBI-HOSPEDEIRO', 'URBI-STACK', 'URBI-MOLDURA', 'URBI-MODAL']);
    let fundo = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (ESTICAM.has(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) fundo = Math.max(fundo, r.bottom);
    }
    return Math.ceil(fundo + 24);
  });
}

if (!opcao('--sem-baixar') && !args.includes('--sem-baixar')) await baixarShell();
else if (!existsSync(join(SHELL, 'shell.js'))) { console.error('falta .shell/shell.js — rode sem --sem-baixar'); process.exit(2); }
empacotar();
const servidor = await subirServidor();
const larguras = (opcao('--larguras') ?? '1360,900,390').split(',').map(Number);
const esquemas = (opcao('--esquemas') ?? 'escuro,claro').split(',');
const soTelas = opcao('--telas')?.split(',');
let falhas = 0;
try {
  const chromium = await carregarChromium();
  const nav = await chromium.launch();
  mkdirSync(FOTOS, { recursive: true });
  for (const largura of larguras) {
    const celular = largura <= 480;
    const ctx = await nav.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, isMobile: celular, hasTouch: celular, deviceScaleFactor: 1 });
    const pag = await ctx.newPage();
    const problemas = [];
    pag.on('pageerror', (e) => problemas.push(`exceção: ${e.message}`));
    pag.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|shell:/.test(m.text())) problemas.push(`console: ${m.text()}`); });
    for (const [tela, sufixo, consulta] of CAPTURAS) {
      if (soTelas && !soTelas.includes(tela)) continue;
      // Alternativa só na largura de desktop, salvo a do painel ao vivo, cuja
      // forma de celular também muda.
      if (sufixo && largura !== 1360 && !(sufixo.startsWith('alt-painel') && celular)) continue;
      for (const esquema of esquemas) {
        problemas.length = 0;
        await pag.setViewportSize({ width: largura, height: celular ? 844 : 900 });
        await pag.goto(`http://localhost:${PORTA}/${tela}.html?esquema=${esquema}${consulta ? '&' + consulta : ''}`);
        await pag.waitForFunction(() => window.__pronto || window.__erro, null, { timeout: 30_000 });
        const erro = await pag.evaluate(() => window.__erro);
        if (erro) throw new Error(`${tela}: ${erro}`);
        await pag.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
        await pag.waitForTimeout(400);
        const cortados = await pag.evaluate(sonda, largura);
        // A janela de operação é um modal: a foto é a da janela do navegador,
        // com a página atrás, como o usuário a vê.
        const modal = tela === 'funding-janela';
        if (!modal) { await pag.setViewportSize({ width: largura, height: 6000 }); await pag.waitForTimeout(300); }
        const altura = modal ? (celular ? 844 : 900) : Math.max(await alturaDoConteudo(pag), celular ? 844 : 900);
        const nome = `${tela}${sufixo ? '-' + sufixo : ''}-${largura}-${esquema}.png`;
        await pag.screenshot({ path: join(FOTOS, nome), clip: { x: 0, y: 0, width: largura, height: Math.min(altura, 6000) } });
        const marca = problemas.length ? ` ⚠ ${problemas.join('; ').slice(0, 300)}` : '';
        if (cortados.length && celular) {
          falhas += cortados.length;
          console.log(`✗ ${nome}${marca}`);
          for (const c of cortados.slice(0, 8)) console.log(`    CORTADO ${c.split(' > ').slice(-4).join(' > ')}`);
        } else {
          console.log(`✓ ${nome}${cortados.length ? ` (${cortados.length} fora da borda em desktop)` : ''}${marca}`);
        }
      }
    }
    await ctx.close();
  }
  await nav.close();
} finally {
  servidor.close();
}
console.log(falhas ? `\n${falhas} elemento(s) cortado(s) sem rolagem em celular.` : '\nNenhum conteúdo cortado sem rolagem em celular.');
process.exit(falhas ? 1 : 0);

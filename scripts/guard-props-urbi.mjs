// Guard: todo atributo escrito num `<urbi-*>` do `frontend/` e um atributo que o
// primitivo DECLARA.
//
// POR QUE ESTE GUARD EXISTE
//
// Atributo inexistente num primitivo NAO DA ERRO — ele simplesmente nao faz nada,
// e a prop fica no default. E o contrato do CLAUDE.md ("so as props que eles
// declaram") escrito de forma executavel, em vez de depender de alguem reler o
// shadow DOM a mao.
//
// TRES ARMADILHAS QUE ESTE GUARD RESPEITA, E QUE UM GUARD INGENUO ERRA
//
//  1. **Atributo do Lit e MINUSCULO, nao kebab-case.** O default do Lit e
//     `nome.toLowerCase()`: `maxWidth` vira `maxwidth`, NAO `max-width`. Ha 17
//     usos de `maxWidth=` no `frontend/` que FUNCIONAM — o parser HTML minusculiza
//     o nome escrito e o resultado casa. Um guard que exigisse kebab reprovaria os
//     17, e um falso positivo desse tamanho e o que faz alguem desligar a guarda.
//     Ver `historico/rodada-8/06-auditoria-ui.md:142-144` — "nao corrija para
//     max-width: ESSA sim ficaria inerte".
//
//  2. **`attribute: false` nao tem atributo.** Essas props se passam por
//     `.prop=${...}` e so por ali. Escrever `prop="x"` e ignorado em silencio, e o
//     guard acusa.
//
//  3. **`expandir` nao e `@property`.** E atributo de CONVENCAO do design system,
//     consumido por CSS (`:host([expandir]) …`). Nao esta na lista de props e
//     mesmo assim e legitimo — nos primitivos que declaram a regra, ou que
//     herdam de um primitivo que a poe sozinho no `connectedCallback`. O guard
//     decide isso pelo espelho (`host[]` com seletor `:host([expandir])`), nao
//     por lista escrita a mao. E e legitimo tambem no FILHO DIRETO de um
//     container que o consome por `::slotted` (primitivo de layout, hospedeiro,
//     `urbi-linha`) — ver `CONSOME_EXPANDIR_DO_FILHO`.
//
//  4. **Template aninhado num binding nao e atributo.** Em `.render_item=${(c) =>
//     html`<urbi-linha justificar="x">…`}`, o texto de dentro nao pertence a tag
//     de fora; `lerTags` o pula pelo dono de cada caractere (`superficies`).
//
// O QUE ELE NAO VERIFICA
//
//  · **Eventos (`@nome=`).** O espelho nao carrega os `CustomEvent` emitidos pelos
//    primitivos, entao nao ha contra o que conferir. Um `@evento` morto continua
//    invisivel — e uma lacuna conhecida, nao um esquecimento. Ele conta e reporta
//    quantos passaram sem verificacao.
//  · **Forma de binding contra o tipo declarado** (`attr=${bool}` onde o certo e
//    `?attr=${bool}`). Fica para o render-check.
//  · **Se a prop esta PUBLICADA.** O espelho sai da `main` do monorepo, a frente
//    do SDK. Por isso o carimbo sai em toda execucao.
//
// Uso:  node scripts/guard-props-urbi.mjs
// Saida: 0 = limpo · 1 = atributo nao declarado · 2 = erro de setup.

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { superficies, lerTags, disponivel, porqueIndisponivel } from './lib/fonte-ts.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ESPELHO = join(RAIZ, 'referencia', 'ui-urbiverso', 'primitivos.json');

function morrer(msg) {
  console.error(`ERRO: ${msg}`);
  process.exit(2);
}

if (!existsSync(ESPELHO)) {
  morrer(
    'referencia/ui-urbiverso/primitivos.json nao existe.\n' +
      '      Rode `node scripts/sincronizar-referencia-ui.mjs` (precisa do monorepo clonado).',
  );
}

if (!disponivel) morrer(porqueIndisponivel);

const espelho = JSON.parse(readFileSync(ESPELHO, 'utf8'));
const primitivos = espelho.primitivos ?? {};
if (Object.keys(primitivos).length === 0) morrer('primitivos.json esta vazio — espelho corrompido?');

// Atributos globais do HTML, validos em qualquer elemento.
const GLOBAIS = new Set([
  'class', 'id', 'style', 'slot', 'part', 'exportparts', 'title', 'hidden', 'lang',
  'dir', 'role', 'tabindex', 'draggable', 'contenteditable', 'spellcheck', 'translate',
  'accesskey', 'autofocus', 'inert', 'popover', 'is',
]);
const ehGlobal = (n) => GLOBAIS.has(n) || n.startsWith('aria-') || n.startsWith('data-');

/** Indice por tag: atributos aceitos (minusculos) e propriedades aceitas (exatas). */
const indice = new Map();
for (const [tag, p] of Object.entries(primitivos)) {
  const atributos = new Map(); // minusculo -> propriedade que o produz
  const propriedades = new Map(); // exata -> registro
  for (const pr of p.props ?? []) {
    propriedades.set(pr.propriedade, pr);
    if (pr.atributo) atributos.set(pr.atributo.toLowerCase(), pr);
  }
  // Atributos de convencao (`expandir`, `sem-expandir`, `papel-layout`, …): nao
  // sao `@property`, e mesmo assim sao legitimos. O espelho os resolve — por
  // regra `:host([nome])` E por `this.setAttribute`/`hasAttribute` na linhagem —,
  // entao aqui NAO ha lista escrita a mao para envelhecer.
  const convencao = new Set(p.atributos_convencao ?? []);
  indice.set(tag, { atributos, propriedades, convencao, linhagem: p.linhagem ?? [] });
}

// ── `expandir` posto no FILHO, para o pai consumir ──────────────────────────
// A doc do SDK fixado diz que o fill e do CONTAINER, pelo `::slotted([expandir])`
// do `.slot-wrapper`: "Vale identicamente em: paineis `.slot-wrapper` (inbox,
// abas, 2x1, grids, 3-colunas, centralizado, tela-cheia), `urbi-stack`, body do
// `urbi-shell-page` e primitivos de conteudo (`UrbiPrimitivoDeConteudo.
// estiloConteudo`)" (`docs/ui.md` § Atributo `[expandir]`) — o ultimo item e o
// `:host([expandir])` do PROPRIO primitivo de conteudo, que o espelho ja traz em
// `atributos_convencao`, nao consumo do filho —, com o exemplo
// `<urbi-3-colunas><div slot="centro" expandir>`; e "Filho com `[expandir]`
// cresce na linha" (`docs/ui-componentes-layout.md` § `urbi-linha`). Entao
// `<urbi-linha><urbi-input expandir>` e legitimo mesmo com o `urbi-input` nao
// honrando a convencao ele mesmo: quem le o atributo e o pai.
//
// Quem consome, e quando (o pai sai da linhagem do espelho; so a `urbi-linha`,
// que e primitivo de CONTEUDO, e nome escrito aqui):
//   · primitivo de layout (`UrbiPrimitivoDeLayout`): em qualquer slot;
//   · `urbi-shell-page`: so no BODY — filho sem `slot=`; os slots do topo
//     (`voltar`, `actions`, `header-extra`) a doc nao poe no slot-wrapper;
//   · `urbi-stack` e hospedeiro (`UrbiPrimitivoHospedeiro`): so quando ELES tem
//     `[expandir]` — "Filhos slotados com `[expandir]` preenchem o espaco
//     restante so quando o proprio stack tambem tem `[expandir]`", e o mesmo
//     para o hospedeiro (`docs/ui-componentes-layout.md`);
//   · `urbi-linha`: sempre.
//
// O pai e o DIRETO, na marcacao, e do MESMO template ou de um que o contem: um
// `<div>` no meio desfaz o slot; template montado fora do pai (uma constante
// usada depois, um `render_item`) nao tem pai conhecido aqui e segue acusado — o
// guard prefere o falso positivo declarado ao atributo inerte calado.
const temAtributo = (t, nome) => t.atributos.some((a) => a.nome.replace(/^\?/, '').toLowerCase() === nome);
const CONSOME_EXPANDIR_DO_FILHO = (pai, filho) => {
  if (!pai) return false;
  const d = indice.get(pai.tag);
  if (!d) return false;
  if (pai.tag === 'urbi-linha') return true;
  if (pai.tag === 'urbi-shell-page') return !temAtributo(filho, 'slot');
  if (pai.tag === 'urbi-stack' || d.linhagem.includes('UrbiPrimitivoHospedeiro')) return temAtributo(pai, 'expandir');
  return d.linhagem.includes('UrbiPrimitivoDeLayout');
};

/** Elementos que nao abrem nivel: vazios, e os de texto cru (o fechamento deles nao e tag lida). */
const SEM_NIVEL = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
  'script', 'style', 'title', 'textarea']);

/**
 * O pai DIRETO de cada tag de abertura (o evento da tag-pai, ou `null`), por
 * pilha sobre a marcacao em ordem de offset. O template aninhado num `${…}` de
 * conteudo aparece no lugar do `${…}`, que e onde o Lit o monta. Dois cortes:
 *   · o aninhado num `${…}` de ATRIBUTO (antes do `>` da tag aberta) nao e
 *     filho dela;
 *   · o Lit parseia cada template ISOLADO: tag que ficou aberta num template
 *     nao e pai de nada fora da extensao dele. Sem este corte, um `<div>` sem
 *     fechar num template fazia um primitivo de layout virar "pai" de tags de
 *     templates independentes mais abaixo — o erro PERMISSIVO.
 */
function paisDiretos(marcacao, posicoes, dono) {
  // Extensao de cada template: do primeiro ao ultimo caractere de texto dele.
  const ext = new Map();
  for (let k = 0; k < dono.length; k++) {
    const d = dono[k];
    if (d < 0) continue;
    const e = ext.get(d);
    if (e) e.ate = k; else ext.set(d, { de: k, ate: k });
  }
  const contem = (e, p) => { const x = ext.get(dono[e.offset]); return x && x.de <= p && p <= x.ate; };
  const eventos = lerTags(marcacao, '[a-z]', posicoes, dono).map((t) => ({ ...t, abre: true }));
  for (const p of posicoes) {
    const m = /^<\/([A-Za-z][A-Za-z0-9-]*)/.exec(marcacao.slice(p, p + 80));
    if (m) eventos.push({ offset: p, tag: m[1].toLowerCase(), abre: false });
  }
  eventos.sort((a, b) => a.offset - b.offset);
  const pai = new Map();
  const pilha = [];
  for (const e of eventos) {
    while (pilha.length && !contem(pilha[pilha.length - 1], e.offset)) pilha.pop();
    if (!e.abre) {
      const k = pilha.map((x) => x.tag).lastIndexOf(e.tag);
      if (k !== -1) pilha.length = k;
      continue;
    }
    const topo = pilha[pilha.length - 1];
    pai.set(e.offset, topo && e.offset > topo.fim ? topo : null);
    if (!SEM_NIVEL.has(e.tag) && e.fim !== -1) pilha.push(e);
  }
  return pai;
}

// ── de onde vem a superficie ────────────────────────────────────────────────
// `scripts/lib/fonte-ts.mjs`. Este guard NAO conta chave, NAO procura crase e
// NAO sabe o que e um comentario — o lexer ja decidiu tudo isso, e a superficie
// que chega aqui e so o TEXTO dos templates de marcacao, com os `${…}` e os
// comentarios de HTML em branco.
//
// Isso nao e refatoracao cosmetica. Enquanto o tokenizador morava aqui, ele
// contava chave a mao, e `@click=${() => { /* { */ }}` fazia a contagem nunca
// voltar a zero: o guard engolia o resto do arquivo e reportava
// `0 atributos conferidos` com saida ZERO. O contrario tambem doia — um
// `<urbi-card>` citado dentro de um comentario era acusado como codigo.

/** Todos os `.ts` de `frontend/`, recursivo. */
function arquivosTs(dir) {
  const fora = [];
  for (const nome of readdirSync(dir).sort()) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) fora.push(...arquivosTs(p));
    else if (nome.endsWith('.ts')) fora.push(p);
  }
  return fora;
}

// ── varredura ───────────────────────────────────────────────────────────────
const achados = [];
const inseguros = [];     // arquivo que o lexer nao conseguiu analisar
const desconhecidos = []; // primitivo fora do espelho
let tags = 0;
let atributosVistos = 0;
let eventos = 0;

for (const arq of arquivosTs(join(RAIZ, 'frontend'))) {
  const rel = relative(RAIZ, arq).replaceAll('\\', '/');
  const txt = readFileSync(arq, 'utf8');
  const { marcacao, linhaDe, problemas, posicoesDeTag, donoDeMarcacao } = superficies(txt, rel);
  // Modo de falha invertido: superficie incompleta NAO e analisada. Um guard que
  // seguisse com ela devolveria "limpo" sobre o que nao conseguiu ler.
  if (problemas.length) { inseguros.push({ rel, problemas }); continue; }

  const pais = paisDiretos(marcacao, posicoesDeTag, donoDeMarcacao);
  for (const t of lerTags(marcacao, 'urbi-', posicoesDeTag, donoDeMarcacao)) {
    const tag = t.tag;
    tags++;
    const linhaTag = linhaDe(t.offset);
    const decl = indice.get(tag);
    if (!decl) {
      desconhecidos.push({ onde: `${rel}:${linhaTag}`, tag });
      continue;
    }
    for (const { nome, offset } of t.atributos) {
      const onde = `${rel}:${linhaDe(offset)}`;
      const prefixo = nome[0];

      if (prefixo === '@') { eventos++; continue; } // sem dado no espelho — ver cabecalho
      atributosVistos++;

      if (prefixo === '.') {
        // property binding: nome EXATO da propriedade, sem minusculizar.
        const base = nome.slice(1);
        if (decl.propriedades.has(base)) continue;
        achados.push({ onde, tag, escrito: nome, forma: 'propriedade', base });
        continue;
      }

      const base = (prefixo === '?' ? nome.slice(1) : nome).toLowerCase();
      if (ehGlobal(base)) continue;
      if (decl.convencao.has(base)) continue;
      if (base === 'expandir' && CONSOME_EXPANDIR_DO_FILHO(pais.get(t.offset), t)) continue;
      const pr = decl.atributos.get(base);
      if (pr) continue;

      // Existe como PROPRIEDADE mas nao como atributo → `attribute: false`.
      const soProp = [...decl.propriedades.values()].find(
        (p) => p.propriedade.toLowerCase() === base && p.so_propriedade,
      );
      achados.push({
        onde, tag, escrito: nome, base,
        forma: prefixo === '?' ? 'atributo booleano' : 'atributo',
        soPropriedade: soProp?.propriedade ?? null,
      });
    }
  }
}

// ── relatorio ───────────────────────────────────────────────────────────────
const c = espelho.carimbo ?? {};
console.log(
  `  espelho: ${c.sha?.slice(0, 8) ?? '?'} · monorepo ${c.versao_monorepo ?? '?'} · ${c.data_do_commit ?? '?'} · ${indice.size} primitivos`,
);

if (inseguros.length) {
  console.error('');
  console.error('FALHOU: nao consegui analisar estes arquivos — confira a mao.');
  console.error('        O guard reprova em vez de aprovar o que nao leu.');
  for (const i of inseguros) for (const m of i.problemas) console.error(`  ${i.rel}  ${m}`);
  process.exit(1);
}

if (desconhecidos.length) {
  console.error('');
  console.error('FALHOU: primitivo usado que NAO ESTA no espelho — nao da para conferir nada dele.');
  for (const d of desconhecidos) console.error(`  ${d.onde}  <${d.tag}>`);
  console.error('');
  console.error('        Ressincronize: node scripts/sincronizar-referencia-ui.mjs');
  process.exit(1);
}

if (achados.length === 0) {
  console.log(
    `  ok: ${tags} tags, ${atributosVistos} atributos conferidos ` +
      `(+${eventos} listeners @evento NAO verificados — o espelho nao traz eventos)`,
  );
  process.exit(0);
}

console.error('');
console.error('FALHOU: atributo que o primitivo NAO DECLARA.');
console.error('        Atributo inexistente nao da erro — ele nao faz nada, e a prop fica no default.');
console.error('');
for (const a of achados) {
  console.error(`  ${a.onde}  <${a.tag}> ${a.escrito}   (${a.forma} "${a.base}" nao declarado)`);
  if (a.soPropriedade) {
    console.error(
      `      → "${a.soPropriedade}" e \`attribute: false\`: so funciona como .${a.soPropriedade}=\${…}`,
    );
  } else {
    const d = indice.get(a.tag);
    const lista = a.forma === 'propriedade'
      ? [...d.propriedades.keys()]
      : [...d.atributos.keys(), ...d.convencao];
    console.error(`      → <${a.tag}> aceita: ${lista.sort().join(', ') || '(nenhum)'}`);
  }
}
console.error('');
console.error('        Atributo do Lit e MINUSCULO, nao kebab: `maxWidth=` esta certo, `max-width=` nao.');
console.error('        Se a prop existe no monorepo mas nao no espelho, ressincronize:');
console.error('        node scripts/sincronizar-referencia-ui.mjs');
process.exit(1);

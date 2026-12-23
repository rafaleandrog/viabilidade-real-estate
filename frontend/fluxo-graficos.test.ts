import { test } from 'node:test';
import assert from 'node:assert/strict';
import { graficoFluxoAcumulado, graficoFluxoMensal, marcos, tamanhoCheio, resolverColisoesRotulos, type RotuloTopo } from './fluxo-graficos.js';
import type { EventoCrono } from './fluxo-shared.js';
import type { FluxoCalc } from './fluxo-caixa-motor.js';

// #582: rótulos de marco (Lançamento, Início/Fim Obra) se sobrepunham quando
// caíam a poucos meses um do outro — `graficoFluxoAcumulado` não tinha
// nenhuma detecção de colisão, e `graficoFluxoMensal` só alternava por
// paridade de índice (`(idx % 2) * 10`), que não resolve três marcos
// próximos. Este arquivo testa a função PURA de escalonamento; a prova de
// que ela está de fato LIGADA aos dois gráficos é o caso de render
// `frontend/render/casos/marcos-fluxo-colados.ts` — função pura testada aqui
// não prova fiação (ver CLAUDE.md § "cinco classes de defeito").

const rot = (x: number, y: number, texto: string, cor = '#000'): RotuloTopo => ({ x, y, texto, cor });

test('resolverColisoesRotulos: rótulos distantes no eixo X mantêm o y preferido', () => {
  const entrada = [rot(0, 34, 'Lançamento'), rot(500, 34, 'Início Obra')];
  const saida = resolverColisoesRotulos(entrada);
  assert.equal(saida.length, 2);
  for (const r of saida) assert.equal(r.y, 34, `${r.texto} não devia escalonar (x bem separado)`);
});

test('resolverColisoesRotulos: dois rótulos no MESMO x escalonam — o segundo desce uma linha', () => {
  const entrada = [rot(100, 34, 'Lançamento'), rot(100, 34, 'Início Obra')];
  const saida = resolverColisoesRotulos(entrada);
  const ys = saida.map((r) => r.y).sort((a, b) => a - b);
  assert.equal(ys[0], 34, 'o primeiro mantém a linha preferida');
  assert.ok(ys[1] > ys[0], 'o segundo desce pelo menos uma linha');
  assert.ok(ys[1] - ys[0] >= 9, `passo escalonado pequeno demais: ${ys[1] - ys[0]}px`);
});

test('resolverColisoesRotulos: TRÊS rótulos no mesmo mês (extremo do critério #582.2) — cada um numa linha própria', () => {
  // Reproduz Lançamento + Início Obra + Fim Obra colados no mesmo x, como
  // `marcos()` devolve quando `obra.duracao_meses === 1` e
  // `obra.inicio_mes === lancamento.inicio_mes`.
  const entrada = [rot(200, 34, 'Lançamento'), rot(200, 34, 'Início Obra'), rot(200, 34, 'Fim Obra')];
  const saida = resolverColisoesRotulos(entrada);
  const ys = saida.map((r) => r.y).sort((a, b) => a - b);
  assert.equal(new Set(ys).size, 3, `os três deviam ficar em linhas distintas: ${ys.join(', ')}`);
  // Nenhum par de caixas estimadas (mesma largura de texto, mesmo x) pode
  // ficar mais perto que o passo mínimo — senão a colisão real persistiria.
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 9, `linhas ${i - 1}/${i} próximas demais`);
});

test('resolverColisoesRotulos: marco, Payback e Exposição Máx. no mesmo x colidem entre FAMÍLIAS, não só entre marcos', () => {
  // Reproduz o caso do critério #582.1: o rótulo de um marco não pode colidir
  // "nem com o de Payback, nem com o de Exposição Máx." — as três famílias
  // entram no MESMO pool em `graficoFluxoAcumulado`.
  const entrada = [
    rot(80, 34, 'Lançamento', 'var(--cor-texto-sec)'),
    rot(80, 46, 'Payback: mar/28 · M+14', 'var(--cor-sucesso)'),
    rot(83, 40, 'Exposição Máx.: R$ 1,2M', 'var(--cor-erro)'),
  ];
  const saida = resolverColisoesRotulos(entrada);
  for (let i = 0; i < saida.length; i++) {
    for (let j = i + 1; j < saida.length; j++) {
      const a = saida[i]; const b = saida[j];
      const larguraA = a.texto.length * 5.4; const larguraB = b.texto.length * 5.4;
      const sobrepoeX = a.x < b.x + larguraB && b.x < a.x + larguraA;
      const sobrepoeY = (a.y - 9) < b.y && (b.y - 9) < a.y;
      assert.ok(!(sobrepoeX && sobrepoeY), `"${a.texto}" colide com "${b.texto}" (y=${a.y} vs y=${b.y})`);
    }
  }
});

test('resolverColisoesRotulos: determinístico — mesma entrada, qualquer ordem, mesmo resultado (por texto)', () => {
  const a = [rot(200, 34, 'Lançamento'), rot(200, 34, 'Início Obra'), rot(200, 34, 'Fim Obra')];
  const b = [rot(200, 34, 'Fim Obra'), rot(200, 34, 'Lançamento'), rot(200, 34, 'Início Obra')];
  const porTexto = (saida: RotuloTopo[]) => Object.fromEntries(saida.map((r) => [r.texto, r.y]));
  assert.deepEqual(porTexto(resolverColisoesRotulos(a)), porTexto(resolverColisoesRotulos(b)));
});

test('resolverColisoesRotulos: não muta o array nem os itens de entrada', () => {
  const item = rot(50, 34, 'Lançamento');
  const entrada = [item, rot(50, 34, 'Início Obra')];
  const congelada = JSON.parse(JSON.stringify(entrada));
  resolverColisoesRotulos(entrada);
  assert.deepEqual(entrada, congelada);
});

// ── paridade Loteamento × Incorporação (#582 critério 6) ───────────────────
// `marcos()` lê `EventoCrono` — `{ evento, inicio_mes, duracao_meses }` — sem
// nenhum campo ou ramo de `tipo_empreendimento`. O cronograma do Avançado tem
// o MESMO formato nos dois padrões (a mesma tabela `avancado_fases`), então
// não há como o defeito ou o conserto divergirem entre eles; os dois casos
// abaixo fixam isso com um cronograma de cada padrão.

test('marcos(): cronograma típico de INCORPORAÇÃO — Lançamento e Início Obra a 2 meses (critério #582.1)', () => {
  const crono: EventoCrono[] = [
    { evento: 'lancamento', inicio_mes: 4, duracao_meses: 1 },
    { evento: 'obra', inicio_mes: 6, duracao_meses: 20 },
  ];
  const m = marcos(crono);
  assert.deepEqual(m.map((x) => x.rotulo), ['Lançamento', 'Início Obra', 'Fim Obra']);
  assert.equal(m[0].mes, 4);
  assert.equal(m[1].mes, 6);
  assert.ok(m[1].mes - m[0].mes <= 2, 'fixture precisa reproduzir o caso do critério de aceite (≤2 meses)');
});

test('marcos(): cronograma típico de LOTEAMENTO — os três marcos no mesmo mês (critério #582.2, o extremo)', () => {
  // Loteamento usa o mesmo `EventoCrono` de infraestrutura/obra do padrão de
  // Incorporação — só os RÓTULOS de negócio (custos) divergem entre os dois
  // padrões, não o cronograma. `duracao_meses: 1` faz Início Obra == Fim Obra.
  const crono: EventoCrono[] = [
    { evento: 'lancamento', inicio_mes: 10, duracao_meses: 1 },
    { evento: 'obra', inicio_mes: 10, duracao_meses: 1 },
  ];
  const m = marcos(crono);
  assert.equal(m.length, 3);
  assert.ok(m.every((x) => x.mes === 10), 'os três marcos devem coincidir no mesmo mês');
});

// Todo texto e valor que o template publica, inclusive nos templates aninhados.
const textoDe = (v: any): string => (v?.strings
  ? v.strings.map((s: string, i: number) => s + (i < v.values.length ? textoDe(v.values[i]) : '')).join('')
  : Array.isArray(v) ? v.map(textoDe).join('') : typeof v === 'symbol' ? '' : String(v));

test('graficoFluxoAcumulado: sem data de início o payback sai só com M+N, nunca "null"', () => {
  const c = (paybackData: string | null) => ({
    prazo: 4, fluxoAcumulado: [-10, -5, 0, 5], paybackMes: 2, paybackData, mesExposicaoMaxima: 0, exposicaoMaxima: -10,
    meses: ['M+0', 'M+1', 'M+2', 'M+3'],
  } as unknown as FluxoCalc);
  const sem = textoDe(graficoFluxoAcumulado(c(null), null, []));
  assert.match(sem, /Payback: M\+2/);
  assert.doesNotMatch(sem, /null/);
  assert.match(textoDe(graficoFluxoAcumulado(c('mar/28'), '2028-01-01', [])), /Payback: mar\/28 · M\+2/);
});

/** Os textos do gráfico, com a posição de cada um. */
const textosDe = (t: any) => [...textoDe(t).matchAll(/<text x=([-\d.]+) y=([-\d.]+)[^>]*>([^<]+)</g)]
  .map(([, x, y, texto]) => ({ x: Number(x), y: Number(y), texto }));

const CRONO: EventoCrono[] = [
  { evento: 'lancamento', inicio_mes: 1, duracao_meses: 1 },
  { evento: 'obra', inicio_mes: 2, duracao_meses: 1 },
];
const calc = (fluxoAcumulado: number[]) => ({
  prazo: fluxoAcumulado.length, fluxoAcumulado, fluxoMensal: fluxoAcumulado.map((v, i) => v - (fluxoAcumulado[i - 1] ?? 0)),
  paybackMes: null, paybackData: null,
  mesExposicaoMaxima: fluxoAcumulado.indexOf(Math.min(...fluxoAcumulado)), exposicaoMaxima: Math.min(...fluxoAcumulado),
  meses: fluxoAcumulado.map((_, i) => `M+${i}`),
} as unknown as FluxoCalc);

test('largura inteira: nenhum rótulo de marco entra na área do desenho, e a exposição sai embaixo da curva', () => {
  const c = calc([-10e6, -30e6, -20e6, 40e6]);
  const tamanho = tamanhoCheio(1200);
  for (const g of [graficoFluxoAcumulado(c, null, CRONO, undefined, tamanho), graficoFluxoMensal(c, null, CRONO, undefined, tamanho)]) {
    const marcosDesenhados = textosDe(g).filter((t) => /Obra|Lançamento/.test(t.texto));
    assert.equal(marcosDesenhados.length, 3);
    assert.ok(marcosDesenhados.every((t) => t.y <= 44), JSON.stringify(marcosDesenhados));
  }
  const textos = textosDe(graficoFluxoAcumulado(c, null, CRONO, undefined, tamanho));
  const eixoMinimo = textos.find((t) => t.texto === '-R$ 30,0M')!;
  assert.ok(textos.find((t) => t.texto.startsWith('Exposição'))!.y > eixoMinimo.y);
});

test('fluxo que nunca passa de zero: o eixo mostra o zero uma vez, sem outro número por cima', () => {
  const eixo = (v: number[]) => textosDe(graficoFluxoAcumulado(calc(v), null, [])).filter((t) => t.x === 58).map((t) => t.texto);
  assert.deepEqual(eixo([-10e6, -30e6, -20e6]), ['-R$ 30,0M', 'R$ 0']);
  assert.deepEqual(eixo([-10e6, -30e6, 20e6]), ['-R$ 30,0M', 'R$ 0', 'R$ 20,0M']);
});

test('marco no último mês: o rótulo recua e termina dentro do desenho', () => {
  const crono: EventoCrono[] = [{ evento: 'obra', inicio_mes: 0, duracao_meses: 24 }];
  const c = calc(Array.from({ length: 24 }, (_, i) => (i - 12) * 1e6));
  const tamanho = tamanhoCheio(720);
  for (const g of [graficoFluxoAcumulado(c, null, crono, undefined, tamanho), graficoFluxoMensal(c, null, crono, undefined, tamanho)]) {
    const fim = textosDe(g).find((t) => t.texto.startsWith('Fim Obra'))!;
    // Meio glifo por letra é menos do que qualquer letra ocupa: se nem assim cabe, saiu cortado.
    assert.ok(fim.x + fim.texto.length * 4.5 <= tamanho.largura, JSON.stringify(fim));
  }
});

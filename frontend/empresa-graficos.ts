// Os dois desenhos da página da Empresa, sobre o mesmo calendário: a linha do tempo dos estudos e o
// caixa mensal empilhado por estudo, com a linha do acumulado do conjunto.
//
// SVG e HTML próprios porque `urbi-grafico-colunas` recusa valor negativo empilhado e não desenha linha
// por cima. As contas de posição são puras, exportadas para teste.

import { html, svg, css, nothing, type TemplateResult } from 'lit';
import type { EmpresaConsolidada } from './empresa-consolidado.js';
import { periodosAnuais, rotuloMesRelativo } from './fluxo-shared.js';
import { abrevR$, LARGURA_MINIMA_GRAFICO_CHEIO, tamanhoCheio } from './fluxo-graficos.js';
import { corCategorica } from './paleta-categorica.js';
import { fmtR$ } from './viab-format.js';

export const estiloGraficosEmpresa = css`
  .tempo { display: grid; gap: 10px; }
  .tempo-linha { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 1fr) 190px; gap: 4px 12px; align-items: center; }
  .tempo-nome { overflow-wrap: anywhere; font-size: var(--texto-corpo, 0.8125rem); color: var(--cor-texto-forte); }
  .tempo-datas { font-size: 0.75rem; color: var(--cor-texto-sec); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .tempo-trilho { position: relative; height: 18px; border-radius: var(--raio-xs); background: var(--cor-borda-sutil); }
  .tempo-barra { position: absolute; top: 0; bottom: 0; min-width: 3px; border-radius: var(--raio-xs); }
  .tempo-anos { position: relative; height: 16px; font-size: 0.75rem; color: var(--cor-texto-sec); }
  .tempo-anos span { position: absolute; }
  .legenda { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 0 0 8px; padding: 0; list-style: none; font-size: 0.75rem; color: var(--cor-texto-sec); }
  .legenda li { display: flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; }
  .legenda .nome { min-width: 0; overflow-wrap: anywhere; }
  .legenda i { flex: none; width: 10px; height: 10px; border-radius: 2px; }
  .legenda i.linha { height: 2px; background: var(--cor-texto-forte); }
  .legenda i.ponto { border-radius: 50%; background: var(--cor-erro); }
  .graf-wrap { overflow-x: auto; }
  .graf { min-width: ${LARGURA_MINIMA_GRAFICO_CHEIO}px; }
  .graf svg { display: block; width: 100%; height: auto; }
  /* No celular, uma coisa embaixo da outra: nome, datas e a barra na largura toda. */
  @media (max-width: 900px) {
    .tempo-linha { grid-template-columns: minmax(0, 1fr); }
    .tempo-trilho { order: 1; }
    .tempo-linha > .vazio { display: none; }
  }
`;

/** Início e largura, em % do calendário de `prazo` meses, do período que vai do mês `inicio` ao `fim`, inclusive. */
export function faixaPct(inicio: number, fim: number, prazo: number): { esquerda: number; largura: number } {
  return { esquerda: (inicio / prazo) * 100, largura: ((fim - inicio + 1) / prazo) * 100 };
}

/** Os anos do eixo, sem os que ficariam em cima do anterior ou passariam da borda. */
export function anosDoEixo(dataInicio: string | null, prazo: number): { rotulo: string; esquerda: number }[] {
  const saida: { rotulo: string; esquerda: number }[] = [];
  for (const a of periodosAnuais(dataInicio, prazo)) {
    const { esquerda } = faixaPct(a.inicio, a.fim, prazo);
    const anterior = saida[saida.length - 1];
    if (esquerda <= 88 && (!anterior || esquerda - anterior.esquerda >= 12)) saida.push({ rotulo: a.rotulo, esquerda });
  }
  return saida;
}

export function linhaDoTempo(r: EmpresaConsolidada): TemplateResult {
  const prazo = r.mensal.rotulos.length;
  return html`
    <div class="tempo" role="list" aria-label="Período de cada estudo">
      ${r.estudosNoFluxo.map((e, i) => {
        const f = faixaPct(e.inicio, e.fim, prazo);
        const datas = `${rotuloMesRelativo(r.dataInicio, e.inicio)} a ${rotuloMesRelativo(r.dataInicio, e.fim)}`;
        const meses = e.fim - e.inicio + 1;
        return html`
          <div class="tempo-linha" role="listitem" data-tempo=${e.id}>
            <span class="tempo-nome">${e.nome}</span>
            <div class="tempo-trilho" title=${`${e.nome}: ${datas}`}>
              <div class="tempo-barra" style=${`left: ${f.esquerda}%; width: ${f.largura}%; background: ${corCategorica(i)};`}></div>
            </div>
            <span class="tempo-datas">${datas} · ${meses === 1 ? '1 mês' : `${meses} meses`}</span>
          </div>`;
      })}
      <div class="tempo-linha" aria-hidden="true">
        <span class="vazio"></span>
        <div class="tempo-anos">${anosDoEixo(r.dataInicio, prazo).map((a) => html`<span style=${`left: ${a.esquerda}%`}>${a.rotulo}</span>`)}</div>
      </div>
    </div>`;
}

/** Os pedaços de uma coluna: as entradas sobem do zero e as saídas descem, na ordem dos estudos. */
export function empilhar(valores: readonly number[]): { i: number; de: number; ate: number }[] {
  let acima = 0;
  let abaixo = 0;
  return valores.flatMap((v, i) => {
    if (!v) return [];
    const de = v > 0 ? acima : abaixo;
    const ate = de + v;
    if (v > 0) acima = ate; else abaixo = ate;
    return [{ i, de, ate }];
  });
}

/**
 * Dois eixos com o ZERO na mesma altura: o acumulado passa de dez vezes o caixa de um mês, e num eixo só
 * as colunas sumiriam. Cada faixa de valores é `[mínimo, máximo]`; devolve o limite de baixo e o de cima de cada eixo.
 */
export function eixosComMesmoZero(a: readonly [number, number], b: readonly [number, number]): { a: [number, number]; b: [number, number] } {
  const faixa = ([min, max]: readonly [number, number]) => {
    const [m, x] = [Math.min(0, min), Math.max(0, max)];
    return { abaixo: x > m ? -m / (x - m) : 0, acima: x > m ? x / (x - m) : 1, tamanho: x - m || 1 };
  };
  const [fa, fb] = [faixa(a), faixa(b)];
  const abaixo = Math.max(fa.abaixo, fb.abaixo);
  const acima = Math.max(fa.acima, fb.acima);
  const eixo = (t: number): [number, number] => [abaixo ? -t * abaixo : 0, t * acima];
  return { a: eixo(fa.tamanho), b: eixo(fb.tamanho) };
}

/** Caixa de cada mês por estudo, antes do funding, e o acumulado do conjunto. `largura` é a do espaço na tela. */
export function graficoCaixaEmpresa(r: EmpresaConsolidada, largura: number): TemplateResult {
  const { rotulos, porEstudo, total } = r.mensal;
  const prazo = rotulos.length;
  const { largura: W, altura: H } = tamanhoCheio(largura);
  const padX = 64; const padT = 12; const padB = 26;
  const passoX = (W - 2 * padX) / prazo;
  const x = (i: number) => padX + i * passoX;
  const colunas = rotulos.map((_, m) => empilhar(porEstudo.map((e) => e.series.fluxoLivre[m])));
  const pontas = colunas.flatMap((c) => c.map((s) => s.ate));
  const eixos = eixosComMesmoZero(
    [Math.min(0, ...pontas), Math.max(0, ...pontas)],
    [Math.min(0, ...total.acumulado), Math.max(0, ...total.acumulado)],
  );
  const altura = H - padT - padB;
  const escala = ([min, max]: [number, number]) => (v: number) => padT + ((max - v) / (max - min)) * altura;
  const yMes = escala(eixos.a);
  const yAcum = escala(eixos.b);
  const y0 = yMes(0);
  const cor = 'var(--cor-texto-sec)';
  // Zero, as pontas e o meio de cada lado; nível colado no zero não sai, porque um número cairia sobre o outro.
  const [baixo, topo] = eixos.a;
  const niveis = [baixo, baixo / 2, 0, topo / 2, topo].filter((v, i) => i === 2 || Math.abs(yMes(v) - y0) >= 12);
  const passoRotulo = Math.max(3, Math.ceil(prazo / 10 / 3) * 3);
  const centro = (i: number) => x(i) + passoX / 2;
  const linha = total.acumulado.map((v, i) => `${i ? 'L' : 'M'}${centro(i).toFixed(1)},${yAcum(v).toFixed(1)}`).join(' ');
  const exp = r.totais.exposicaoMaxima;
  return html`
    <ul class="legenda">
      ${porEstudo.map((e, i) => html`<li><i style=${`background: ${corCategorica(i)}`}></i><span class="nome">${e.nome}</span></li>`)}
      <li><i class="linha"></i><span class="nome">Acumulado do conjunto (eixo da direita)</span></li>
      ${exp.mes === null ? nothing : html`<li><i class="ponto"></i><span class="nome">Exposição máxima do conjunto</span></li>`}
    </ul>
    <div class="graf-wrap"><div class="graf">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Caixa mensal por estudo e acumulado do conjunto, antes do funding">
        ${niveis.map((v) => svg`
          <line x1=${padX} y1=${yMes(v)} x2=${W - padX} y2=${yMes(v)} stroke=${v === 0 ? cor : 'var(--cor-borda-sutil)'} />
          <text x=${padX - 6} y=${yMes(v) + 3} font-size="9" fill=${cor} text-anchor="end">${abrevR$(v)}</text>
          <text x=${W - padX + 6} y=${yMes(v) + 3} font-size="9" fill=${cor}>${abrevR$((v / (topo - baixo)) * (eixos.b[1] - eixos.b[0]))}</text>`)}
        ${rotulos.map((m, i) => (i % passoRotulo ? nothing : svg`
          <text x=${centro(i)} y=${H - 8} font-size="9" fill=${cor} text-anchor="middle">${m}</text>`))}
        ${colunas.map((segmentos, m) => segmentos.map((s) => svg`
          <rect class="segmento" x=${x(m)} y=${Math.min(yMes(s.de), yMes(s.ate))} width=${Math.max(1, passoX - 1)}
            height=${Math.abs(yMes(s.ate) - yMes(s.de))} fill=${corCategorica(s.i)} />`))}
        <path class="acumulado" d=${linha} fill="none" stroke="var(--cor-texto-forte)" stroke-width="2" />
        ${exp.mes === null ? nothing : svg`<circle cx=${centro(exp.mes)} cy=${yAcum(exp.valor)} r="4" fill="var(--cor-erro)" />`}
        ${rotulos.map((m, i) => svg`
          <rect x=${x(i)} y=${padT} width=${passoX} height=${altura} fill="transparent"><title>${[
            m, ...porEstudo.map((e) => `${e.nome}: ${fmtR$(e.series.fluxoLivre[i])}`), `Acumulado: ${fmtR$(total.acumulado[i])}`,
          ].join('\n')}</title></rect>`)}
      </svg>
    </div></div>`;
}

// Caso de render: a aba Cenários — controles em `urbi-slider` ao lado do gráfico,
// os indicadores só na tabela de cenários ("Cenário real", "Simulação atual" e os
// salvos) e o fluxo do cenário num cartão que nasce FECHADO.
//
// O que só esta camada enxerga: que o cartão dos controles e o do gráfico começam
// na mesma linha e têm a mesma altura; que mover CADA controle chega à linha da
// simulação e ao gráfico; que as colunas desenham o que `cenarios-kpis` devolve
// (apagar a chamada zera as células). As regras de sentido da diferença têm teste
// de função pura (`cenarios-kpis.test.ts`).
//
// O stub do `urbi-tabela` não desenha linhas: a medida roda o `render` de cada
// coluna sobre as `linhas` que a tela entregou.

import { render } from 'lit';
import '../../tela-cenarios.js';
import { PARAMS_TELA } from './cenarios-gerar-padrao.js';
import { forcarEstado } from './dados.js';

/** Uma linha da tabela como a tela a desenha: o texto de cada célula e as diferenças. */
export interface LinhaMedida { nome: string; celulas: Record<string, string>; dif: Record<string, string> }

export interface MedidaEfeito {
  sliders: { label: string; min: number; max: number; valor: number; step: number; sufixo: string }[];
  kpis: number;
  colunas: string[];
  linhas: LinhaMedida[];
  /** Depois de levar UM controle a outro valor: a linha da simulação e o último ponto da série simulada. */
  porControle: { simulacao: LinhaMedida; fimSimulado: number; fimReal: number }[];
  caixas: { controles: { topo: number; esquerda: number; altura: number; largura: number }; grafico: { topo: number; esquerda: number; altura: number; largura: number } };
  /** O `gap` declarado da coluna de blocos e os filhos dela (o espaço em pixels só o primitivo real desenha: o smoke mede). */
  blocos: { gap: string | null; filhos: string[] };
  /** A tabela, o botão de gerar e o título moram num `urbi-card`. */
  cartaoSalvos: { titulo: string | null; tabela: boolean };
  dicas: Record<string, string | null>;
  marcos: string;
  tabelasAntes: number;
  tabelasDepois: number;
  alternarDepois: string;
  linhasAposZerar: LinhaMedida[];
  slidersAposZerar: number[];
  graficoLinhas: number;
  /** `expandir` de cada cartão do topo: é o que faz o `urbi-card` real preencher a altura (o stub não reproduz). */
  expandir: boolean[];
  /** Os botões da linha salva, como a tabela os desenha: clicar em cada um. */
  acoes: { nomes: (string | undefined)[]; textos: string[]; dicas: (string | null)[]; slidersAposCarregar: number[]; confirmacao: number };
}

const txt = (n: Element | null) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

export async function medirEfeito(raiz: HTMLElement): Promise<MedidaEfeito> {
  const tela = raiz.querySelector('viab-tela-cenarios')! as any;
  const sr: ShadowRoot = tela.shadowRoot;
  const sliders = () => [...sr.querySelectorAll('urbi-slider')] as any[];
  const tabela = () => sr.querySelector('urbi-tabela.cen') as any;
  const lerLinhas = (): LinhaMedida[] => (tabela().linhas as any[]).map((l, i) => {
    const celulas: Record<string, string> = {};
    const dif: Record<string, string> = {};
    for (const c of tabela().colunas) {
      if (c.id === 'acoes') continue;
      const alvo = document.createElement('div');
      render(c.render(l, i), alvo);
      const selo = alvo.querySelector('urbi-badge');
      if (selo) { dif[c.id] = txt(selo); selo.remove(); }
      celulas[c.id] = txt(alvo).replace(/\u2060/g, '');
    }
    return { nome: celulas.nome, celulas, dif };
  });
  const fim = (i: number) => (sr.querySelector('urbi-grafico-linha') as any).series[i].valores.at(-1) as number;
  const caixa = (seletor: string) => {
    const r = sr.querySelector(seletor)!.getBoundingClientRect();
    return { topo: r.top, esquerda: r.left, altura: r.height, largura: r.width };
  };
  const sl = sliders().map((e) => ({
    label: String(e.getAttribute('label')), min: Number(e.min), max: Number(e.max), valor: Number(e.valor),
    step: Number(e.getAttribute('step')), sufixo: String(e.getAttribute('sufixo')),
  }));
  const caixas = { controles: caixa('.topo > urbi-card'), grafico: caixa('.topo > urbi-card.graf-card') };
  const coluna = sr.querySelector('.topo')!.parentElement!;
  const blocos = {
    gap: coluna.getAttribute('gap'),
    filhos: [...coluna.children].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.getAttribute('titulo') ?? e.className),
  };
  const salvos = tabela().closest('urbi-card') as Element | null;
  const cartaoSalvos = { titulo: salvos?.getAttribute('titulo') ?? null, tabela: !!salvos };
  const dicas: Record<string, string | null> = {};
  for (const c of (tabela().colunas as any[]).slice(4, -1)) {
    const alvo = document.createElement('div');
    render(c.render(tabela().linhas[1], 1), alvo);
    const selo = alvo.querySelector('urbi-badge');
    if (selo) dicas[c.id] = selo.getAttribute('title');
  }
  const linhas = lerLinhas();
  const colunas = (tabela().colunas as any[]).map((c) => String(c.label));
  const marcos = txt(sr.querySelector('.marcos-lista'));
  const kpis = sr.querySelectorAll('urbi-kpi').length;
  const tabelasAntes = sr.querySelectorAll('table.fx').length;
  const alternar = sr.querySelector('urbi-botao.fluxo-alternar') as HTMLElement;
  alternar.click();
  await tela.updateComplete;
  const tabelasDepois = sr.querySelectorAll('table.fx').length;
  const alternarDepois = txt(sr.querySelector('urbi-botao.fluxo-alternar'));
  // Um controle por vez, a partir do zero: cada um tem de chegar à linha e ao gráfico.
  const porControle: MedidaEfeito['porControle'] = [];
  const zerar = async () => { (sr.querySelector('urbi-botao.zerar') as HTMLElement).click(); await tela.updateComplete; };
  const novos = [-10, 8, -30];
  for (let i = 0; i < 3; i++) {
    await zerar();
    sliders()[i].dispatchEvent(new CustomEvent('urbi:slider-input', { detail: { valor: novos[i] } }));
    await tela.updateComplete;
    porControle.push({ simulacao: lerLinhas()[1], fimReal: fim(0), fimSimulado: fim(1) });
  }
  await zerar();
  const linhasZeradas = lerLinhas();
  const slidersZerados = sliders().map((e) => Number(e.valor));
  const botoes = document.createElement('div');
  render((tabela().colunas as any[]).find((c) => c.id === 'acoes').render(tabela().linhas[2], 2), botoes);
  const [carregar, excluir] = [...botoes.querySelectorAll('urbi-botao')] as any[];
  carregar.click();
  await tela.updateComplete;
  const slidersAposCarregar = sliders().map((e) => Number(e.valor));
  excluir.click();
  await tela.updateComplete;
  const acoes = { nomes: [carregar.ariaLabel, excluir.ariaLabel], textos: [txt(carregar), txt(excluir)], dicas: [carregar.getAttribute('title'), excluir.getAttribute('title')], slidersAposCarregar, confirmacao: sr.querySelectorAll('urbi-modal').length };
  const expandir = [...sr.querySelectorAll('.topo > urbi-card')].map((e) => e.hasAttribute('expandir'));
  return {
    blocos, cartaoSalvos, dicas, acoes, expandir, sliders: sl, kpis, colunas, linhas, porControle, caixas, marcos, tabelasAntes, tabelasDepois, alternarDepois,
    linhasAposZerar: linhasZeradas,
    slidersAposZerar: slidersZerados,
    graficoLinhas: sr.querySelectorAll('urbi-grafico-linha').length,
  };
}

export const caso = {
  nome: 'cenarios-efeito',
  exigir: [
    { seletor: 'urbi-slider', minimo: 3 },
    { seletor: 'urbi-card.graf-card', minimo: 1 },
    { seletor: 'urbi-grafico-linha', minimo: 1 },
    { seletor: 'urbi-botao.fluxo-alternar', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-linha.justificar',
    'urbi-badge.ativo', 'urbi-badge.interativo', 'urbi-badge.cor',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-card.titulo', 'urbi-grafico-linha.categorias', 'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda', 'urbi-grafico-linha.marcadores', 'urbi-grafico-linha.minY',
    'urbi-grafico-linha.maxY', 'urbi-grafico-linha.series', 'urbi-modal.title',
    'urbi-slider.label', 'urbi-slider.max', 'urbi-slider.min', 'urbi-slider.step', 'urbi-slider.sufixo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-cenarios');
    // Preço +5%, obra −3%, vendas +10% (dentro das faixas do caso): os controles
    // montam fora do zero, e a simulação tem de trazer a diferença contra o real.
    forcarEstado(el, { ...PARAMS_TELA, editavel: true, precoPct: 5, custoPct: -3, velPct: 10 });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  medir: medirEfeito,
};

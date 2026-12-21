// Caso de render: a aba Cenários no desenho E (Rodada 18, fase 11) — controles
// à esquerda em `urbi-slider`, o efeito à direita em sete `urbi-kpi`, o fluxo do
// cenário num cartão que nasce FECHADO.
//
// O que só esta camada enxerga: que a tela chama `_slider` três vezes com os
// limites do benchmark, que `kpisDoCenario` chega ao DOM (apagar a chamada
// zera os sete KPIs), e que o fluxo só monta depois do clique. As regras de
// sentido da variação têm teste de função pura (`cenarios-kpis.test.ts`).

import '../../tela-cenarios.js';
import { PARAMS_TELA } from './cenarios-gerar-padrao.js';
import { forcarEstado } from './dados.js';

export interface MedidaEfeito {
  sliders: { label: string; min: number; max: number; valor: number; step: number; sufixo: string }[];
  kpis: { chave: string; rotulo: string; variante: string }[];
  tabelasAntes: number;
  tabelasDepois: number;
  alternarDepois: string;
  kpisAposZerar: string[];
  slidersAposZerar: number[];
  graficoLinhas: number;
}

const txt = (n: Element | null) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

export async function medirEfeito(raiz: HTMLElement): Promise<MedidaEfeito> {
  const tela = raiz.querySelector('viab-tela-cenarios')! as any;
  const sr: ShadowRoot = tela.shadowRoot;
  const sliders = () => [...sr.querySelectorAll('urbi-slider')] as any[];
  const lerKpis = () => [...sr.querySelectorAll('urbi-kpi[data-kpi]')] as any[];
  const sl = sliders().map((e) => ({
    label: String(e.getAttribute('label')), min: Number(e.min), max: Number(e.max), valor: Number(e.valor),
    step: Number(e.getAttribute('step')), sufixo: String(e.getAttribute('sufixo')),
  }));
  const kpis = lerKpis().map((e) => ({ chave: e.dataset.kpi, rotulo: String(e.getAttribute('rotulo')), variante: String(e.getAttribute('variante')) }));
  const tabelasAntes = sr.querySelectorAll('table.fx').length;
  const alternar = sr.querySelector('urbi-botao.fluxo-alternar') as HTMLElement;
  alternar.click();
  await tela.updateComplete;
  const tabelasDepois = sr.querySelectorAll('table.fx').length;
  const alternarDepois = txt(sr.querySelector('urbi-botao.fluxo-alternar'));
  (sr.querySelector('urbi-botao.zerar') as HTMLElement).click();
  await tela.updateComplete;
  return {
    sliders: sl, kpis, tabelasAntes, tabelasDepois, alternarDepois,
    kpisAposZerar: lerKpis().map((e) => String(e.getAttribute('rotulo'))),
    slidersAposZerar: sliders().map((e) => Number(e.valor)),
    graficoLinhas: sr.querySelectorAll('urbi-grafico-linha').length,
  };
}

export const caso = {
  nome: 'cenarios-efeito',
  exigir: [
    { seletor: 'urbi-slider', minimo: 3 },
    { seletor: 'urbi-kpi[data-kpi]', minimo: 7 },
    { seletor: 'urbi-grafico-linha', minimo: 1 },
    { seletor: 'urbi-botao.fluxo-alternar', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-badge.ativo', 'urbi-badge.interativo', 'urbi-badge.cor',
    'urbi-botao.desabilitado', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-card.titulo', 'urbi-grafico-linha.categorias', 'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda', 'urbi-grafico-linha.marcadores', 'urbi-grafico-linha.minY',
    'urbi-grafico-linha.maxY', 'urbi-grafico-linha.series', 'urbi-input.label',
    'urbi-grid.min', 'urbi-kpi.formato', 'urbi-kpi.variante',
    'urbi-slider.label', 'urbi-slider.max', 'urbi-slider.min', 'urbi-slider.step', 'urbi-slider.sufixo',
    'urbi-tabela.colunas', 'urbi-tabela.linhas', 'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-cenarios');
    // Preço +5%, obra −3%, vendas +10% (dentro das faixas do caso): os controles
    // montam fora do zero, e os KPIs têm de trazer a variação contra a base.
    forcarEstado(el, { ...PARAMS_TELA, editavel: true, precoPct: 5, custoPct: -3, velPct: 10 });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  medir: medirEfeito,
};

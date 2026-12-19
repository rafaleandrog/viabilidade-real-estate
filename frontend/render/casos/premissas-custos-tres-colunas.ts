// Caso de render: a faixa de Custos das Premissas (Preliminar de Loteamento) em
// três colunas, entre 700 e ~900px de janela. Com as colunas `auto`, o mínimo de
// cada uma era a largura fixa dos campos (330 + 330 + 210px no Loteamento) e a
// terceira coluna passava da borda do cartão — medido pela linha de base da
// Rodada 18 a 900px (`historico/rodada-18/base/resultado.txt`). O Loteamento é
// o pior caso: o Stand de vendas (p2, 210px) cai na terceira coluna.

import '../../tela-premissas.js';
import { forcarEstado } from './dados.js';

const ESTUDO_LOT_CUSTOS: Record<string, any> = {
  id: 23,
  nome: 'Render Check — Loteamento, faixa de Custos',
  tipo_empreendimento: 'loteamento',
  nivel_analise: 'preliminar',
  origem_terreno: 'manual',
  terreno_manual_area: 250_000,
  considerar_custo_terreno: true,
  custo_terreno_m2: 120,
  infra_modo: 'pct_vgv', infra_pct: 18,
  projetos_modo: 'pct_vgv', projetos_pct: 3,
  stand_vendas_valor: 450_000,
};

export const caso = {
  nome: 'premissas-custos-tres-colunas',
  exigir: [
    { seletor: '.grid.grid-3col', minimo: 1 },
    // 2 custos com unidade (Infraestrutura, Projetos) + 5 campos do Loteamento.
    { seletor: '.grid.grid-3col > *', minimo: 7 },
  ],
  aceitaNaoReproduzido: [
    'urbi-card.titulo',
    'urbi-checkbox.label',
    'urbi-checkbox.marcado',
    'urbi-badge.cor',
    'urbi-badge.interativo',
    'urbi-badge.ativo',
    'urbi-botao.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-premissas');
    forcarEstado(el, {
      estudo: ESTUDO_LOT_CUSTOS,
      secao: 'custos',
      editavel: true,
      benchmarks: [],
      produtos: [],
      aliquotaRet: 4,
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  /** Quanto a faixa passa da borda da seção, e quantos campos há na linha mais cheia. */
  medir(raiz: HTMLElement): { excesso: number; maisPorLinha: number; campos: number } {
    const tela = raiz.querySelector('viab-tela-premissas') as any;
    const grade = tela.shadowRoot.querySelector('.grid.grid-3col') as HTMLElement;
    const secao = grade.parentElement as HTMLElement;
    const limite = secao.getBoundingClientRect().right - parseFloat(getComputedStyle(secao).paddingRight || '0');
    const filhos = [...grade.children] as HTMLElement[];
    let excesso = 0;
    const porTopo = new Map<number, number>();
    for (const f of filhos) {
      const topo = Math.round(f.getBoundingClientRect().top);
      porTopo.set(topo, (porTopo.get(topo) ?? 0) + 1);
    }
    // O campo e tudo dentro dele: os selos de unidade (.cu-badges) não quebram
    // linha e podem pintar além da caixa do campo mesmo com ela dentro da seção.
    for (const el of [...filhos, ...grade.querySelectorAll('*')] as HTMLElement[]) {
      const r = el.getBoundingClientRect();
      if (r.width > 0) excesso = Math.max(excesso, Math.round(r.right - limite));
    }
    return { excesso, maisPorLinha: Math.max(...porTopo.values()), campos: filhos.length };
  },
};

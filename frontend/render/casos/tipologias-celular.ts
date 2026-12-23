// Caso de render: a tabela de Tipologias do Avançado (Incorporação, editável)
// num celular (#1030). As colunas têm largura fixa (~900px somadas) e a tabela
// vinha sem wrapper rolável: o card cortava dormitórios, vagas, unidades e o
// botão de remover. A medida é a da lente de transbordo do harness — com o
// wrapper, a largura fica contida num scroller declarado (`overflow-x: auto`).

import '../../tela-empreendimento-tipologias.js';
import { forcarEstado } from './dados.js';

export const caso = {
  nome: 'tipologias-celular',
  exigir: [
    { seletor: 'table.tip', minimo: 1 },
    { seletor: 'table.tip tbody tr', minimo: 3 },
  ],
  aceitaNaoReproduzido: [
    'urbi-banner.variante',
    // A coluna de ações ficou larga o bastante para os botões aparecerem (#1165).
    'urbi-botao.ariaLabel',
    'urbi-botao.pequeno',
    'urbi-botao.icone',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-input.placeholder',
    // Binding de propriedade; o stub não desenha opção (ver kpis-resumo.ts).
    'urbi-select.opcoes',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-empreendimento-tipologias') as any;
    // `estudo` sem `id`: impede o carregamento por API no ciclo de vida.
    el.estudo = { tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado' };
    el.editavel = true;
    raiz.appendChild(el);
    await el.updateComplete;
    forcarEstado(el, {
      carregando: false,
      tipologiasSalvas: [
        { id: 1, nome: 'Apartamento 2 quartos com suíte', tipo_unidade: 'apartamento', area_privativa_m2: 72, area_privativa_aberta_m2: 8, dormitorios: 2, vagas: 1, quantidade: 80 },
        { id: 2, nome: 'Apartamento 3 quartos', tipo_unidade: 'apartamento', area_privativa_m2: 98, area_privativa_aberta_m2: 12, dormitorios: 3, vagas: 2, quantidade: 30 },
      ],
    });
    await el.updateComplete;
  },
  /** Roda no navegador: os títulos da tabela, as células por linha e a largura dela. */
  async medir(raiz: HTMLElement): Promise<{ titulos: string[]; colunas: number; celulas: number[]; largura: number; valores: unknown[][] }> {
    const sr = (raiz.querySelector('viab-empreendimento-tipologias') as any).shadowRoot as ShadowRoot;
    const tabela = sr.querySelector('table.tip') as HTMLTableElement;
    const linhas = [...tabela.querySelectorAll('tbody tr')] as HTMLTableRowElement[];
    return {
      titulos: [...tabela.querySelectorAll('thead th')].map((e) => (e.textContent || '').trim()),
      colunas: tabela.querySelectorAll('col').length,
      celulas: linhas.map((l) => l.cells.length),
      largura: Math.round(tabela.getBoundingClientRect().width),
      valores: linhas.map((l) => [...l.querySelectorAll('viab-num')].map((c: any) => c.valor)),
    };
  },
};

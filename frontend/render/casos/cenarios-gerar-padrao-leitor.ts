// Caso de render: a mesma aba Cenários de `cenarios-gerar-padrao.ts`, vista
// por quem não pode escrever (leitor, ou editor com o estudo travado). O
// botão "Gerar otimista, base e pessimista" não aparece, pela mesma régua que
// esconde Salvar e Remover (#889). As colunas novas da tabela continuam.

import '../../tela-cenarios.js';
import { forcarEstado } from './dados.js';
import { PARAMS_TELA, medirGerarPadrao } from './cenarios-gerar-padrao.js';

export const caso = {
  nome: 'cenarios-gerar-padrao-leitor',
  exigir: [
    { seletor: 'urbi-slider', minimo: 3 },
  ],
  aceitaNaoReproduzido: [
    'urbi-grid.min',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-slider.label',
    'urbi-slider.max',
    'urbi-slider.min',
    'urbi-slider.step',
    'urbi-slider.sufixo',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grafico-linha.categorias',
    'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda',
    'urbi-grafico-linha.marcadores',
    'urbi-grafico-linha.minY',
    'urbi-grafico-linha.maxY',
    'urbi-grafico-linha.series',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-cenarios');
    forcarEstado(el, { ...PARAMS_TELA, editavel: false });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  medir: medirGerarPadrao,
};

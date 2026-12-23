// Caso de render: o cabeçalho de um estudo AVANÇADO (Rodada 18, fase 4, D16):
// além dos botões de ciclo de vida e de Membros, "Exportar" (o Dossiê) e
// "Duplicar", direto no slot `actions`; o status no `header-extra`.
//
// Editor num estudo em Rascunho: Submeter, Exportar, Duplicar e Membros.

import { caso as base } from './estudo-acoes-celular.js';
import { ESTUDO_PRELIMINAR, montarEstudo } from './estudo-derivar-botao.js';

export const caso = {
  ...base,
  nome: 'estudo-acoes-avancado',
  exigir: [
    { seletor: 'urbi-botao[icone="fa-solid fa-download"]', minimo: 1 },
    { seletor: 'urbi-botao[icone="fa-solid fa-copy"]', minimo: 1 },
  ],
  // A página atrás é o Avançado: barra de etapas e Resumo, sem a lista lateral
  // do Preliminar.
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-badge.cor',
    'urbi-banner.variante',
    'urbi-botao.ariaLabel',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-grid.gap', 'urbi-grid.min',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-shell-page.subtitulo',
    'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async () => ({ dados: [] });
    await montarEstudo(raiz, {
      estudo: {
        ...ESTUDO_PRELIMINAR,
        nivel_analise: 'avancado',
        status: 'rascunho',
        _permissao: { podeEditar: true, podeAprovar: false, funcao: 'editor' },
      },
    });
  },
};

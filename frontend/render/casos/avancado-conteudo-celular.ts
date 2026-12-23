// Caso de render: no celular, a área de conteúdo do Avançado tem a largura da
// TELA, e não a da maior tabela da página (#1027).
//
// (Rodada 18, fase 4: a `.layout` saiu; a página é o filho da barra de
// etapas, e a medida passou a ser a largura dele contra a da barra.)
//
// O defeito: `.layout` empilha em coluna em ≤900px, e o `align-items:
// flex-start` herdado do desktop fazia o `.conteudo` medir a largura do próprio
// conteúdo. Com a tabela do Cronograma (largura mínima 520px) a página inteira
// ficava mais larga que a tela e o excedente era cortado, sem rolagem — o
// wrapper rolável da tabela crescia junto e deixava de rolar. No Fluxo de Caixa
// real o conteúdo chegava a 4.708px.
//
// Monta a `viab-tela-avancado` inteira, e não a sub-aba solta, porque a regra
// que decide é a da `.layout` dela: medir o componente filho não enxergaria nada.

import '../../tela-avancado.js';
import { CRONO, ESTUDO } from './dados.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

export const caso = {
  nome: 'avancado-conteudo-celular',
  exigir: [
    { seletor: 'viab-fluxo-cronograma', minimo: 1 },
    { seletor: 'table.crono', minimo: 1 },
  ],
  // Só cor, ícone, estado e rótulo: nenhuma restringe a LARGURA, que é o que
  // este caso mede.
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-banner.variante',
    'urbi-botao.ariaLabel',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-linha.justificar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/avancado/cronograma')) return { dados: CRONO };
      if (rota.includes('/avancado/parametros')) return { data_inicio_projeto: '2027-01', tem_pre_lancamento: true };
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado' };
    el.podeEditar = true;
    el.status = 'rascunho';
    el.aba = 'empreendimento';
    el.subAba = 'cronograma';
    raiz.appendChild(el);
    await el.updateComplete;
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const crono = el.shadowRoot?.querySelector('viab-fluxo-cronograma') as any;
      if (crono) await crono.updateComplete;
    }
  },
  /** Roda no navegador: largura da coluna de conteúdo contra a da página. */
  async medir(raiz: HTMLElement): Promise<{ layout: number; conteudo: number; tabela: number; wrapRola: boolean }> {
    const av = raiz.querySelector('viab-tela-avancado') as any;
    // Rodada 18, fase 4: a página vai no slot da barra de etapas; a régua é a
    // largura da barra (a da tela) contra a da página que ela recebe.
    const layout = av.shadowRoot.querySelector('urbi-abas.etapas') as HTMLElement;
    const conteudo = layout.querySelector(':scope > [slot]') as HTMLElement;
    const crono = av.shadowRoot.querySelector('viab-fluxo-cronograma') as any;
    const tabela = crono.shadowRoot.querySelector('table.crono') as HTMLElement;
    const wrap = crono.shadowRoot.querySelector('.tabela-wrap') as HTMLElement;
    return {
      layout: Math.round(layout.getBoundingClientRect().width),
      conteudo: Math.round(conteudo.getBoundingClientRect().width),
      tabela: Math.round(tabela.getBoundingClientRect().width),
      wrapRola: !!wrap && wrap.scrollWidth > wrap.clientWidth,
    };
  },
};

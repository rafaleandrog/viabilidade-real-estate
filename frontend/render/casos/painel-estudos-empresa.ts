// Caso de render: a Empresa na tela de Estudos — o nome no cartão, o filtro e a leitura que falha.

import '../../tela-dashboard.js';

const NOME_LONGO = 'Incorporadora Parque das Águas Claras Participações e Empreendimentos S.A.';
const estudo = (id: number, empresa_id: number | null) => ({
  id, nome: `Estudo ${id}`, nivel_analise: 'preliminar', tipo_empreendimento: 'incorporacao', status: 'rascunho', empresa_id, _funcao: 'editor',
});
const esperar = () => new Promise((r) => setTimeout(r, 0));

export const caso = {
  nome: 'painel-estudos-empresa',
  exigir: [{ seletor: '[data-filtro="empresa"]', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir',
    'urbi-badge.cor', 'urbi-botao.icone', 'urbi-botao.variante',
    'urbi-card.clicavel', 'urbi-grid.expandir', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-linha.gap', 'urbi-linha.justificar',
    'urbi-linha.quebrar', 'urbi-prosa.papel', 'urbi-prosa.truncar', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const g = globalThis as any;
    g.urbiVerso.api = async (rota: string) => (rota === '/empresas'
      ? { dados: [{ id: 5, nome: NOME_LONGO }, { id: 6, nome: 'Sul' }] }
      : rota.startsWith('/estudos') ? { dados: [estudo(1, 5), estudo(2, 6), estudo(3, null)] } : { dados: [] });
    const el = document.createElement('viab-tela-dashboard') as any;
    el.aba = 'estudos';
    raiz.style.display = 'flex'; raiz.style.flexDirection = 'column'; raiz.style.height = '2400px';
    raiz.appendChild(el);
    await el.updateComplete; await esperar(); await el.updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = raiz.querySelector('viab-tela-dashboard') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const limpo = (n: Element | null) => n?.textContent!.replace(/\s+/g, ' ').trim() ?? null;
    const cartoes = () => [...sr.querySelectorAll('urbi-card[data-estudo]')].map((c) => c.getAttribute('data-estudo'));
    const nomes = [...sr.querySelectorAll('urbi-card[data-estudo]')].map((c) => limpo(c.querySelector('[data-detalhe="empresa"]')));
    const menu = sr.querySelector('urbi-menu-contexto') as any;
    let itens: string[] = [];
    menu.abrirEm = (_x: number, _y: number, i: any[]) => { itens = i.map((o) => o.rotulo); };
    const filtro = () => sr.querySelector('[data-filtro="empresa"]') as HTMLElement;
    const escolher = async (id: string) => {
      filtro().click();
      menu.dispatchEvent(new CustomEvent('urbi:menu-escolha', { detail: { id } }));
      await el.updateComplete;
      const r = filtro().getBoundingClientRect();
      const texto = document.createRange(); texto.selectNodeContents(filtro());
      const linhas = new Set([...texto.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round(c.top))).size;
      return { cartoes: cartoes(), rotulo: limpo(filtro()), title: filtro().title, caixa: { esquerda: r.left, direita: r.right, largura: r.width, linhas } };
    };
    const longa = await escolher('empresa:5');
    const sem = await escolher('sem');
    const todas = await escolher('');
    const certa = g.urbiVerso.api;
    g.urbiVerso.api = async (rota: string) => { if (rota === '/empresas') throw new Error('O servidor não respondeu.'); return certa(rota); };
    await el._carregarEmpresas(); await el.updateComplete;
    const falha = { texto: limpo(sr.querySelector('.falha-leitura')), cartoes: cartoes().length };
    g.urbiVerso.api = certa;
    (sr.querySelector('.tentar-de-novo') as HTMLElement).click();
    await esperar(); await el.updateComplete;
    return { nomes, itens, longa, sem, todas, falha, voltou: !sr.querySelector('.falha-leitura') };
  },
};

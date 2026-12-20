// Caso de render: a sub-aba Data room de Empreendimento no Avançado. Monta a
// `viab-tela-avancado` (e não o componente solto) porque o que se prova aqui é
// a FIAÇÃO — a sub-aba existe, o `case` de `_renderSubConteudo` monta o
// `viab-data-room` — e o carregamento real das duas rotas (documentos do
// empreendimento e fontes do apelo comercial, uma delas só de texto).

import '../../tela-avancado.js';
import { ESTUDO } from './dados.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

const DOCS_EMPREENDIMENTO = [
  { id: 1, categoria: 'imagem_principal', nome_arquivo: 'capa.png', documento: 'd1', url: '/u/1', ordem: 0 },
  { id: 2, categoria: 'planta', nome_arquivo: 'planta-tipo.pdf', documento: 'd2', url: '/u/2', ordem: 1 },
];

const DOCS_APELO = [
  { id: 7, tipo_dado: 'mercado', nome_arquivo: 'mercado.pdf', documento: 'd7', texto_adicional: null },
  { id: 8, tipo_dado: 'anuncios', nome_arquivo: null, documento: null, texto_adicional: 'Anúncios coletados na região' },
];

export const caso = {
  nome: 'data-room',
  exigir: [
    { seletor: 'viab-data-room', minimo: 1 },
    { seletor: 'urbi-card[data-categoria]', minimo: 6 },
  ],
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-banner.variante',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-linha.justificar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/empreendimento/documentos')) return { dados: DOCS_EMPREENDIMENTO };
      if (rota.includes('/apelo-comercial')) return { apelo: null, documentos: DOCS_APELO };
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado' };
    el.aba = 'empreendimento';
    el.subAba = 'data-room';
    raiz.appendChild(el);
    await el.updateComplete;
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const painel = el.shadowRoot?.querySelector('viab-data-room') as any;
      if (painel) await painel.updateComplete;
    }
  },
  /** Roda no navegador: lê o que o data room desenhou. */
  async medir(raiz: HTMLElement): Promise<{
    ativa: boolean; arquivoApelo: string[]; secoes: string[]; nomes: string[]; checklist: string[]; semTipo: string[];
  }> {
    const av = raiz.querySelector('viab-tela-avancado') as any;
    const painel = av?.shadowRoot?.querySelector('viab-data-room') as any;
    const cards = Array.from(painel?.shadowRoot?.querySelectorAll('urbi-card[data-categoria]') ?? []) as HTMLElement[];
    return {
      ativa: painel?.ativa === true,
      // #1049: qualquer botão ou texto que mande o usuário ao Apelo Comercial, que não existe mais
      // no Avançado. O render prova que nada disso sobrou na tela.
      arquivoApelo: Array.from(painel?.shadowRoot?.querySelectorAll('urbi-botao, .acoes .tipo') ?? [])
        .map((n: any) => n.textContent.trim()).filter((t: string) => t.includes('Apelo')),
      secoes: cards.map((c) => c.getAttribute('data-categoria') || ''),
      nomes: Array.from(painel?.shadowRoot?.querySelectorAll('li.doc .nome') ?? []).map((n: any) => n.textContent.trim()),
      // A marca do item é um `urbi-icone`, não texto: a sonda a traduz pelo
      // ícone de fato desenhado (`fa-check` → "✓ ", `fa-circle` → "○ "), para
      // a asserção continuar provando que o item presente leva a marca certa.
      checklist: Array.from(painel?.shadowRoot?.querySelectorAll('.check li') ?? []).map((n: any) => {
        const classe = n.querySelector('urbi-icone.marca')?.getAttribute('classe') ?? '';
        const marca = classe.includes('fa-check') ? '✓ ' : classe.includes('fa-circle') ? '○ ' : '';
        return marca + n.textContent.trim().replace(/\s+/g, ' ');
      }),
      semTipo: Array.from(painel?.shadowRoot?.querySelectorAll('p.vazio') ?? []).map((n: any) => n.textContent.trim()),
    };
  },
};

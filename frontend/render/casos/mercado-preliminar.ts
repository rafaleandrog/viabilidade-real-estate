// Caso de render: a aba "Análise de Mercado" do Preliminar (Rodada 18, fase 15, D10).
// `viab-tela-preliminar` de verdade, na página `apelo`. A sonda anota as rotas
// que a página chamou e o que desenhou: o cartão "Projeto × mercado" com o
// preço do projeto vindo de `calcularProforma` e NENHUMA rota do Avançado (o
// servidor responde 422 NIVEL_INVALIDO a elas num Preliminar).
//
// Voltar a chamar `listarReceitasAvancado` & cia. no ramo do Preliminar de
// `tela-analise-mercado.ts`, ou trocar a página por outra, deixa este caso vermelho.

import '../../tela-preliminar.js';
import { ESTUDO, PRODUTOS } from './dados.js';

const rotas: string[] = [];

export const caso = {
  nome: 'mercado-preliminar',
  exigir: [{ seletor: 'urbi-abas.etapas', minimo: 1 }],
  aceitaNaoReproduzido: [] as string[],
  async montar(raiz: HTMLElement): Promise<void> {
    rotas.length = 0;
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      rotas.push(rota);
      if (rota.includes('/preliminar/produtos')) return { dados: structuredClone(PRODUTOS) };
      if (rota.endsWith('/config')) return { parametros: { aliquota_ret_pct: 4 } };
      if (rota.includes('/analise-mercado')) return { analise: null, regiao: { id: 3, nome: 'Águas Claras', uf: 'DF' }, coletas: [], faixa_preco: { menor: 150, maior: 980, itens: 3 } };
      if (rota.includes('/mercado/regioes')) return { dados: [] };
      if (rota.includes('/apelo')) return { apelo: null, documentos: [] };
      if (rota.includes('/avancado/')) return { erro: true, status: 422, codigo: 'NIVEL_INVALIDO', mensagem: 'Este estudo é Preliminar' };
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-preliminar') as any;
    el.estudo = { ...ESTUDO, nivel_analise: 'preliminar' };
    el.podeEditar = true;
    el.status = 'rascunho';
    el.aba = 'apelo';
    raiz.appendChild(el);
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const tela = raiz.querySelector('viab-tela-preliminar') as any;
    const pagina = () => tela.shadowRoot.querySelector('viab-tela-analise-mercado') as any;
    const cartao = () => pagina()?.shadowRoot?.querySelector('urbi-card[titulo="Projeto × mercado"]') as HTMLElement | null;
    for (let i = 0; i < 300 && !cartao(); i++) await new Promise((r) => setTimeout(r, 10));
    return {
      pagina: !!pagina(),
      apeloAntigo: !!tela.shadowRoot.querySelector('viab-tela-apelo'),
      cartao: !!cartao(),
      seletorLargura: getComputedStyle(pagina().shadowRoot.querySelector('urbi-select')).maxWidth,
      texto: (cartao()?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      rotas: [...rotas],
      abaAtiva: tela.shadowRoot.querySelector('urbi-abas.etapas')?.ativa ?? null,
    };
  },
};

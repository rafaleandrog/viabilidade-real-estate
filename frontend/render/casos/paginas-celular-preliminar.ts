// Caso de render: a barra de etapas do Preliminar (Rodada 18, fase 15). A
// `viab-tela-preliminar` inteira, com o catálogo de Produtos do render servido pela
// API do caso; a medida percorre as quatro páginas (ver `medirEtapasPreliminar`).
//
// Apagar a barra ou a ligação dela em `tela-preliminar.ts` deixa este caso vermelho.

import '../../tela-preliminar.js';
import { ESTUDO, PRODUTOS } from './dados.js';
import { medirEtapasPreliminar } from './paginas-celular.js';
import { comFaixa } from './faixa-apoio.js';

export const caso = {
  nome: 'paginas-celular-preliminar',
  exigir: [{ seletor: 'urbi-abas.etapas', minimo: 1 }],
  // Medida de fiação: as páginas sobem inteiras, e o que o stub não reproduz
  // nelas não pesa no que este caso afere.
  aceitaNaoReproduzido: comFaixa([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-banner.variante', 'urbi-botao.icone', 'urbi-botao.variante',
    'urbi-card.titulo', 'urbi-linha.justificar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/preliminar/produtos')) return { dados: structuredClone(PRODUTOS) };
      if (rota.endsWith('/config')) return { parametros: { aliquota_ret_pct: 4 } };
      if (rota.includes('/analise-mercado')) return { analise: null, regiao: null };
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-preliminar') as any;
    el.estudo = { ...ESTUDO };
    el.estudoSalvo = el.estudo;
    el.podeEditar = true;
    el.status = 'rascunho';
    el.aba = 'premissas';
    raiz.appendChild(el);
    await el.updateComplete;
  },
  medir: (raiz: HTMLElement) => medirEtapasPreliminar(raiz, 'graficos'),
};

// Caso de render: o sinal da etapa Viabilidade acompanha a gravação, sem
// recarregar a página (Rodada 18, fase 4, critério de aceite 2).
//
// `viab-tela-avancado` de verdade, na página Viabilidade › Receitas, com um
// grupo cuja Absorção de vendas NÃO foi aplicada: a barra acende Viabilidade.
// Depois a tela de Receitas de verdade grava a Absorção como grava em produção
// — `avisarSeGravou(this, ['receitas'], await atualizarFaseAvancado(...))` —,
// o servidor (o stub) passa a devolver o grupo com a Absorção aplicada, e a
// barra perde aquela pendência. Nenhum F5: quem leva a gravação à barra é o
// canal `viab:estudo-alterado` e o contexto do estudo.
//
// Apagar a inscrição da barra no contexto (`connectedCallback` de
// `tela-avancado.ts`) ou a passagem das situações para `abasDasEtapas`
// deixa este caso vermelho.

import '../../tela-avancado.js';
import { avisarSeGravou } from '../../estudo-alterado.js';
import { atualizarFaseAvancado } from '../../viabilidade-api.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

export const caso = {
  nome: 'etapas-absorcao',
  exigir: [
    { seletor: 'urbi-abas.etapas', minimo: 1 },
    { seletor: 'viab-fluxo-receitas', minimo: 1 },
  ],
  // Medida de fiação: a página é montada inteira, e o que o stub não reproduz
  // nela não pesa no que este caso afere.
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-banner.variante',
    'urbi-botao.icone', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-linha.justificar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    const dados = respostasEstudoAvancado(false);
    // O grupo da fixture chega sem a Absorção aplicada.
    const grupo = dados.receitas.dados[0];
    grupo.absorcao = { ...grupo.absorcao, aplicado: false };
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: any } = {}) => {
      const metodo = opcoes.method ?? 'GET';
      if (metodo !== 'GET') {
        // O PATCH do grupo: o servidor grava a Absorção que a tela mandou.
        const corpo = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : (opcoes.body ?? {});
        if (corpo.absorcao) grupo.absorcao = corpo.absorcao;
        return { ...grupo };
      }
      const r = respostaDaRota(rota, dados);
      return r === undefined ? { dados: [] } : structuredClone(r);
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO_AVANCADO };
    el.podeEditar = true;
    el.status = 'rascunho';
    el.aba = 'viabilidade';
    el.subAba = 'receitas';
    raiz.appendChild(el);
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-tela-avancado') as any;
    const barra = () => el.shadowRoot.querySelector('urbi-abas.etapas') as any;
    const viab = () => ((barra()?.abas ?? []) as any[]).find((a) => a.id === 'viabilidade') ?? null;
    const esperar = async (cond: () => boolean) => {
      for (let i = 0; i < 300 && !cond(); i++) {
        await new Promise((r) => setTimeout(r, 10));
        await el.updateComplete;
      }
    };
    await esperar(() => !!viab()?.dot);
    const antes = { ...viab() };
    const pendenciasAntes = (el._situacoes?.viabilidade?.pendencias ?? []).map((p: any) => p.codigo);
    // A gravação, como a tela de Receitas a faz.
    const receitas = el.shadowRoot.querySelector('viab-fluxo-receitas') as any;
    const grupo = { ...(el.contexto.estado?.dados?.receitas?.dados?.[0] ?? {}) };
    const absorcao = { ...(grupo.absorcao ?? {}), aplicado: true };
    avisarSeGravou(receitas, ['receitas'], await atualizarFaseAvancado(ESTUDO_AVANCADO.id, grupo.id, { absorcao }));
    await esperar(() => viab()?.label !== antes.label);
    return {
      antes,
      depois: viab(),
      pendenciasAntes,
      pendenciasDepois: (el._situacoes?.viabilidade?.pendencias ?? []).map((p: any) => p.codigo),
      // A página não foi recarregada: o mesmo elemento de Receitas continua lá.
      mesmaPagina: el.shadowRoot.querySelector('viab-fluxo-receitas') === receitas,
    };
  },
};

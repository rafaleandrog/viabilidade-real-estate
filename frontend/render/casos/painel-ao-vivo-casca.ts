// Caso de render: o painel "Resultado ao vivo" na casca do estudo (Rodada 18,
// fase 5, critérios de aceite 1 a 3).
//
// `viab-tela-avancado` de verdade. A sonda:
//   1. passa pelas oito etapas e anota em quais o painel aparece (D2: só
//      Empreendimento, Custos, Viabilidade e Funding; D3: nenhuma outra);
//   2. recolhe o painel em Viabilidade como o primitivo faz (muda a própria
//      prop e emite `urbi:3-colunas-colapso`), troca para Custos, e depois
//      monta uma casca nova ("recarregar"): o painel tem de seguir recolhido;
//   3. grava um preço novo numa alocação de Viabilidade como a tela grava
//      (`avisarSeGravou` sobre o PATCH do grupo), espera o Resultado do painel
//      mudar sem trocar de página, e vai ao Resumo ler o Resultado que ele
//      mostra: os dois textos têm de ser o mesmo;
//   4. clica em "Ver resultados" e anota a página pedida.
//
// Apagar a montagem do painel em `_renderCorpo`, a escuta do colapso ou a
// ligação do botão em `tela-avancado.ts` deixa este caso vermelho.

import '../../tela-avancado.js';
import { avisarSeGravou } from '../../estudo-alterado.js';
import { atualizarFaseAvancado } from '../../viabilidade-api.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { CHAVE_PAINEL_RECOLHIDO } from '../../painel-ao-vivo-dados.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

const ETAPAS = ['resumo', 'empreendimento', 'obra', 'viabilidade', 'funding', 'fluxo', 'cenarios', 'mercado'];

function montarCasca(raiz: HTMLElement, aba: string, subAba = '') {
  const el = document.createElement('viab-tela-avancado') as any;
  el.estudo = { ...ESTUDO_AVANCADO };
  el.podeEditar = true;
  el.status = 'rascunho';
  el.aba = aba;
  el.subAba = subAba;
  raiz.appendChild(el);
  return el;
}

export const caso = {
  nome: 'painel-ao-vivo-casca',
  exigir: [
    { seletor: 'urbi-abas.etapas', minimo: 1 },
  ],
  // Medida de fiação: as páginas são montadas inteiras, e o que o stub não
  // reproduz nelas não pesa no que este caso afere.
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-banner.variante', 'urbi-botao.icone',
    'urbi-botao.variante', 'urbi-card.titulo', 'urbi-linha.justificar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    try { localStorage.removeItem(CHAVE_PAINEL_RECOLHIDO); } catch { /* sem armazenamento */ }
    const dados = respostasEstudoAvancado(false);
    const grupo = dados.receitas.dados[0];
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: any } = {}) => {
      const metodo = opcoes.method ?? 'GET';
      if (metodo !== 'GET') {
        // O PATCH do grupo: o servidor grava as alocações que a tela mandou.
        const corpo = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : (opcoes.body ?? {});
        if (corpo.tipologias) grupo.tipologias = corpo.tipologias;
        return { ...grupo };
      }
      const r = respostaDaRota(rota, dados);
      return r === undefined ? { dados: [] } : structuredClone(r);
    };
    const el = montarCasca(raiz, 'viabilidade', 'receitas');
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-tela-avancado') as any;
    const esperar = async (alvo: any, cond: () => boolean) => {
      for (let i = 0; i < 300 && !cond(); i++) {
        await new Promise((r) => setTimeout(r, 10));
        await alvo.updateComplete;
      }
    };
    const painelDe = (x: any) => x.shadowRoot.querySelector('viab-painel-ao-vivo') as any;
    const colunasDe = (x: any) => x.shadowRoot.querySelector('urbi-3-colunas') as any;
    const resultadoDe = (x: any) => (painelDe(x)?.shadowRoot?.querySelector('urbi-kpi') as any)?.valor ?? null;
    // Cada etapa numa casca própria, montada e desmontada. A casca medida
    // (`el`) fica parada em Viabilidade: o stub de `urbi-abas` não reproduz a
    // troca de aba, e trocar a etapa dela deixaria a medida sem nada visível.
    const comCasca = async <T>(aba: string, fn: (x: any) => Promise<T>): Promise<T> => {
      const x = montarCasca(raiz, aba);
      await x.updateComplete;
      try { return await fn(x); } finally { x.remove(); }
    };
    const colapsar = async (x: any, colapsada: boolean) => {
      const c = colunasDe(x);
      c.colapsadaDireita = colapsada;
      c.dispatchEvent(new CustomEvent('urbi:3-colunas-colapso', {
        detail: { coluna: 'direita', colapsada }, bubbles: true, composed: true,
      }));
      await x.updateComplete;
    };
    const guardado = () => { try { return localStorage.getItem(CHAVE_PAINEL_RECOLHIDO); } catch { return null; } };

    // 1. Onde o painel aparece.
    const comPainel: string[] = [];
    for (const aba of ETAPAS) {
      if (await comCasca(aba, async (x) => !!painelDe(x))) comPainel.push(aba);
    }

    // 2. Recolher em Viabilidade; seguir recolhido em Custos e numa casca nova.
    const abertoAntes = colunasDe(el)?.colapsadaDireita === false;
    // Evento de outro `urbi-3-colunas` (borbulhando de dentro da página) e evento
    // da coluna da ESQUERDA não recolhem o painel nem gravam nada.
    const alheios = async () => {
      const origem = el.shadowRoot.querySelector('viab-fluxo-receitas') as HTMLElement;
      origem.dispatchEvent(new CustomEvent('urbi:3-colunas-colapso', {
        detail: { coluna: 'direita', colapsada: true }, bubbles: true, composed: true,
      }));
      colunasDe(el).dispatchEvent(new CustomEvent('urbi:3-colunas-colapso', {
        detail: { coluna: 'esquerda', colapsada: true }, bubbles: true, composed: true,
      }));
      await el.updateComplete;
      return { estado: el._painelRecolhido, guardado: guardado() };
    };
    const depoisDeAlheios = await alheios();
    await colapsar(el, true);
    const guardadoRecolhido = guardado();
    const recolhidoEmCustos = await comCasca('obra', async (x) => colunasDe(x)?.colapsadaDireita === true);
    const recolhidoAoRecarregar = await comCasca('funding', async (x) => colunasDe(x)?.colapsadaDireita === true);
    await colapsar(el, false);
    const guardadoReaberto = guardado();

    // 3. Gravar um preço em Viabilidade muda o painel sem trocar de página.
    await esperar(el, () => resultadoDe(el) !== null);
    const antes = resultadoDe(el);
    const receitas = el.shadowRoot.querySelector('viab-fluxo-receitas') as any;
    const grupo = structuredClone(el.contexto.estado?.dados?.receitas?.dados?.[0] ?? {});
    const tipologias = (grupo.tipologias ?? []).map((t: any) => ({ ...t, preco_m2: t.preco_m2 * 1.2 }));
    avisarSeGravou(receitas, ['receitas'], await atualizarFaseAvancado(ESTUDO_AVANCADO.id, grupo.id, { tipologias }));
    await esperar(el, () => resultadoDe(el) !== antes);
    const depois = resultadoDe(el);
    const mesmaPagina = el.shadowRoot.querySelector('viab-fluxo-receitas') === receitas;
    // O Resumo, em seguida, lendo o que o servidor guardou.
    const noResumo = await comCasca('resumo', async (x) => {
      const kpi = () => {
        const r = x.shadowRoot.querySelector('viab-tela-resumo') as any;
        return (r?.shadowRoot?.querySelector('urbi-grid.selos urbi-kpi[rotulo^="Resultado"]') as any)?.valor ?? null;
      };
      await esperar(x, () => kpi() !== null);
      return kpi();
    });

    // As pendências do painel são as da barra (o estudo inteiro), e viram banner.
    await esperar(el, () => !!el._situacoes);
    const pendenciasDaBarra = Object.values(el._situacoes ?? {}).flatMap((x: any) => x.pendencias.map((p: any) => p.codigo));
    const pendenciasDoPainel = (painelDe(el).pendencias ?? []).map((p: any) => p.codigo);
    const banner = (painelDe(el).shadowRoot.querySelector('urbi-banner') as any)?.textContent?.trim() ?? null;

    // 4. "Ver resultados".
    const pedidos: string[] = [];
    el.addEventListener('viab:aba-topo', (e: any) => pedidos.push(e.detail?.id));
    (painelDe(el).shadowRoot.querySelector('urbi-botao') as HTMLElement).click();

    return {
      comPainel, abertoAntes, depoisDeAlheios, recolhidoEmCustos, guardado: guardadoRecolhido, recolhidoAoRecarregar, guardadoReaberto,
      antes, depois, mesmaPagina, noResumo, pedidos, pendenciasDaBarra, pendenciasDoPainel, banner,
    };
  },
};

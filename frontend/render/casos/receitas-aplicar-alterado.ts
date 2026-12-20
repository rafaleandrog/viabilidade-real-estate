// Caso de render: "Aplicar" na janela de Absorção, dentro de `viab-tela-avancado`
// de verdade, na página Viabilidade › Receitas (Rodada 18, fase 9).
//
// O critério da fase pede que aplicar atualize três coisas: a leitura do grupo,
// a barra de etapas e o painel ao vivo. A leitura muda porque a tela troca a
// linha em `this.fases`; a barra e o painel mudam porque a gravação sai
// embrulhada em `avisarSeGravou`, o evento `viab:estudo-alterado` chega ao
// contexto do Avançado e o contexto relê o estudo. Este caso mede as três pela
// árvore real de componentes: a versão que o painel ao vivo recebeu, a versão
// que a barra leu e o texto da leitura do grupo, antes e depois.
//
// Apagar o `avisarSeGravou` de `_gravarAbsorcao` deixa a barra e o painel na
// versão 1; apagar a troca em `this.fases` deixa a leitura com o texto antigo.

import '../../tela-avancado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

const texto = (el: Element | null | undefined): string =>
  ((el as HTMLElement | null)?.textContent ?? '').replace(/\s+/g, ' ').trim();

export const caso = {
  nome: 'receitas-aplicar-alterado',
  exigir: [
    { seletor: 'viab-fluxo-receitas', minimo: 1 },
    { seletor: 'viab-painel-ao-vivo', minimo: 1 },
  ],
  // Medida de fiação, não de geometria: a página é montada inteira.
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor',
    'urbi-banner.variante', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo',
    'urbi-grafico-colunas.categorias', 'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda', 'urbi-grafico-colunas.series',
    'urbi-grafico-colunas.titulo', 'urbi-grid.min', 'urbi-input.placeholder',
    'urbi-linha.alinhar', 'urbi-linha.justificar',
  ]),
  chamadas: [] as { metodo: string; rota: string }[],
  async montar(raiz: HTMLElement): Promise<void> {
    const dados = respostasEstudoAvancado(true);
    const chamadas = caso.chamadas;
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
      const metodo = opcoes.method ?? 'GET';
      chamadas.push({ metodo, rota });
      if (metodo === 'PATCH') {
        const corpo = JSON.parse(opcoes.body ?? '{}');
        const linhas = (dados as any).receitas.dados as any[];
        const id = Number(rota.split('/').pop());
        (dados as any).receitas.dados = linhas.map((l) => (l.id === id ? { ...l, ...corpo } : l));
        return { ...linhas.find((l) => l.id === id), ...corpo };
      }
      // A lista de Grupos da tela sai da rota de fases; o contexto lê as mesmas
      // linhas pela rota de receitas. Aqui as duas servem a mesma tabela.
      const r = rota.startsWith(`/estudos/${ESTUDO_AVANCADO.id}/avancado/fases`)
        ? (dados as any).receitas
        : respostaDaRota(rota, dados);
      return r === undefined ? { dados: [] } : structuredClone(r);
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO_AVANCADO };
    el.podeEditar = true;
    el.status = 'em_elaboracao';
    el.aba = 'viabilidade';
    el.subAba = 'receitas';
    raiz.appendChild(el);
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-tela-avancado') as any;
    const esperar = async (cond: () => boolean) => {
      for (let i = 0; i < 300 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
    };
    const painel = el.shadowRoot.querySelector('viab-painel-ao-vivo') as any;
    const rec = () => el.shadowRoot.querySelector('viab-fluxo-receitas') as any;
    await esperar(() => Boolean(rec()?.fases?.length) && painel?._estado?.versao === 1 && el._estadoContexto?.versao === 1);
    const r = rec();
    await r.updateComplete;
    const card = () => r.shadowRoot.querySelector('urbi-card[data-grupo="1"]') as Element | null;
    const leitura = () => texto(card()?.querySelector('urbi-stack.leitura-absorcao'));
    const faixas = () => [...(card()?.querySelectorAll('urbi-grid.faixas-absorcao urbi-kpi') ?? [])]
      .map((k) => `${k.getAttribute('rotulo')}=${(k as any).valor}`);
    const antes = { leitura: leitura(), faixas: faixas(), painel: painel._estado?.versao ?? null, barra: el._estadoContexto?.versao ?? null };
    const marca = caso.chamadas.length;

    r._abrirAbsorcao(r.fases[0]);
    r.absForm = { ...r.absForm, pre_lancamento_pct: 0, lancamento_pct: 40, obra_pct: 35 };
    await r._aplicarAbsorcao();
    // A curva linear gravada não se recria pelo formulário: a janela pede
    // confirmação, e "Substituir" grava — o mesmo que o botão faz.
    const pediuConfirmacao = Boolean(r.confirmAbs);
    if (r.confirmAbs) { r.confirmAbs = null; await r._gravarAbsorcao(); }
    await esperar(() => painel._estado?.versao === 2 && el._estadoContexto?.versao === 2);
    await r.updateComplete;
    return {
      pediuConfirmacao,
      gravou: caso.chamadas.slice(marca).filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.rota}`),
      janelaFechou: r.modalAbs === null,
      antes,
      depois: { leitura: leitura(), faixas: faixas(), painel: painel._estado?.versao ?? null, barra: el._estadoContexto?.versao ?? null },
    };
  },
};

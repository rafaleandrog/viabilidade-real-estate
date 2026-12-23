// Caso de render: "Aplicar" na janela de Absorção, dentro de `viab-tela-avancado`
// de verdade, na página Viabilidade › Receitas (Rodada 18, fase 9).
//
// O critério da fase pede que aplicar atualize três coisas: a bolinha do grupo,
// a barra de etapas e a faixa de indicadores. A bolinha e o Resumo mudam porque a tela troca a
// linha em `this.fases`; a barra e a faixa mudam porque a gravação sai
// embrulhada em `avisarSeGravou`, o evento `viab:estudo-alterado` chega ao
// contexto do Avançado e o contexto relê o estudo. Este caso mede as três pela
// árvore real de componentes: o que a faixa mostra, a versão que a barra leu e a
// bolinha com o Resumo das vendas, antes e depois.
//
// Apagar o `avisarSeGravou` de `_gravarAbsorcao` deixa a barra e a faixa na
// versão 1; apagar a troca em `this.fases` deixa a bolinha vermelha.

import '../../tela-avancado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { comFaixa, lerFaixa } from './faixa-apoio.js';

export const caso = {
  nome: 'receitas-aplicar-alterado',
  exigir: [
    { seletor: 'viab-fluxo-receitas', minimo: 1 },
    { seletor: '.faixa-indicadores urbi-kpi', minimo: 4 },
  ],
  // Medida de fiação, não de geometria: a página é montada inteira.
  aceitaNaoReproduzido: comFaixa([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor',
    'urbi-banner.variante', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo',
    'urbi-grafico-linha.categorias', 'urbi-grafico-linha.formato', 'urbi-grafico-linha.legenda',
    'urbi-grafico-linha.minY', 'urbi-grafico-linha.series', 'urbi-grafico-linha.titulo',
    'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-input.placeholder', 'urbi-prosa.papel', 'urbi-select.opcoes',
  ]),
  chamadas: [] as { metodo: string; rota: string; corpo?: any }[],
  async montar(raiz: HTMLElement): Promise<void> {
    const dados = respostasEstudoAvancado(true);
    // O Resumo das vendas soma alocações do catálogo; a fixture só traz as linhas prontas do motor.
    (dados as any).tipologias.dados = [{ id: 1, nome: 'Tipo 62', quantidade: 80, area_privativa_m2: 62 }];
    (dados as any).receitas.dados[0].alocacoes = [{ id: 11, tipologia_id: 1, unidades: 80, preco_m2: 11_000 }];
    const chamadas = caso.chamadas;
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
      const metodo = opcoes.method ?? 'GET';
      chamadas.push({ metodo, rota, corpo: opcoes.body && JSON.parse(opcoes.body) });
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
    const faixa = () => lerFaixa(el).valores;
    const rec = () => el.shadowRoot.querySelector('viab-fluxo-receitas') as any;
    await esperar(() => Boolean(rec()?.fases?.length) && el._estadoContexto?.versao === 1 && faixa().resultado !== '—');
    const r = rec();
    await r.updateComplete;
    const card = () => r.shadowRoot.querySelector('urbi-card[data-grupo="1"]') as Element | null;
    const leitura = () => (card()?.querySelector('.abrir-absorcao') as any)?.ariaLabel;
    const faixas = () => [...r.shadowRoot.querySelectorAll('.resumo-periodos urbi-kpi')]
      .map((k: any) => `${k.getAttribute('rotulo')}=${k.valor}`);
    const antes = { leitura: leitura(), faixas: faixas(), faixa: faixa(), barra: el._estadoContexto?.versao ?? null };
    const marca = caso.chamadas.length;

    r._abrirAbsorcao(r.fases[0]);
    r.absForm = { ...r.absForm, pre_lancamento_pct: 0, lancamento_pct: 40, obra_pct: 35 };
    await r._aplicarAbsorcao();
    // A curva linear gravada não se recria pelo formulário: a janela pede
    // confirmação, e "Substituir" grava — o mesmo que o botão faz.
    const pediuConfirmacao = Boolean(r.confirmAbs);
    if (r.confirmAbs) { r.confirmAbs = null; await r._gravarAbsorcao(); }
    await esperar(() => el._estadoContexto?.versao === 2);
    await r.updateComplete;
    await el.updateComplete;
    return {
      pediuConfirmacao,
      gravou: caso.chamadas.slice(marca).filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.rota}`),
      corpo: caso.chamadas.slice(marca).find((c) => c.metodo !== 'GET')?.corpo,
      janelaFechou: r.modalAbs === null,
      antes,
      depois: { leitura: leitura(), faixas: faixas(), faixa: faixa(), barra: el._estadoContexto?.versao ?? null },
    };
  },
};

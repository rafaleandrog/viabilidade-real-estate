// Caso de render: o bloco Estrutura de capital e os totais do Funding, montados pela TELA.
//
// ⚠️ O que este caso existe para pegar, e o teste de unidade não pega — a
// FIAÇÃO (classe de defeito nº 1 do `CLAUDE.md`):
//   · o bloco monta `viab-grafico-stack-capital` (apagar a montagem tira
//     `viab-grafico-stack-capital` e as camadas, e o `exigir` reprova);
//   · a torre recebe as camadas do bloco (apagar `.camadas=` deixa a torre vazia:
//     "Nenhuma camada com valor." e nenhuma `div.camada`);
//   · as camadas saem na ordem de senioridade, com o Financiamento à produção
//     na BASE — `medir()` devolve a ordem do DOM e a vertical, e o teste exige
//     as duas;
//   · a tabela da sequência repete, LETRA POR LETRA, o "depois" que o resumo de
//     cada linha aberta mostra (o caso abre uma linha por vez, pelo clique real
//     da lista). O stub de `urbi-tabela` não desenha célula: `medir()` desenha as células com as próprias colunas que
//     a tela passou, sobre as linhas que ela passou.

import { render } from 'lit';
import '../../tela-funding.js';
import type { OperacaoFunding } from '../../funding-motor.js';
import { desenharLinhas, estadoFundingCarregado, forcarEstado, listaDoStubRedesenha } from './dados.js';
import { medirStack } from './medir-stack.js';

const OPERACOES: (OperacaoFunding & { id: number; ordem: number })[] = [
  {
    id: 1, ordem: 0, tipo: 'divida', nome: 'Crédito de terreno com um nome bem comprido para truncar na camada',
    valor: 5_000_000, inicio_mes: 0, distribuir_aporte: true, aporte_meses: 3,
    taxa_anual: 20, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12,
  } as any,
  {
    id: 2, ordem: 1, tipo: 'financiamento_producao', nome: 'Financiamento à produção',
    taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80,
    amortizar_com_caixa_disponivel: true, ativo: true,
  } as any,
  {
    id: 3, ordem: 2, tipo: 'equity', nome: 'Investidor',
    valor: 3_000_000, inicio_mes: 0, modo_retorno: 'permuta_financeira', pct_retorno: 15,
  } as any,
];

export const caso = {
  nome: 'funding-estrutura',
  exigir: [
    { seletor: 'viab-grafico-stack-capital', minimo: 1 },
    // Uma camada por operação efetiva com valor, mais o incorporador.
    { seletor: 'div.camada[role="listitem"]', minimo: 3 },
    // A seção da tabela da sequência. O stub de `urbi-tabela` não desenha
    // linha (caixa de altura zero, e a prova de montagem só conta nó visível):
    // a presença da tabela e o texto dela são exigidos em `medir()`.
    { seletor: 'urbi-card.estrutura', minimo: 1 },
    { seletor: 'urbi-grid.totais urbi-kpi', minimo: 4 },
    // As linhas desenhadas, para a comparação de texto.
    { seletor: 'div.linhas-render urbi-stack.linha-funding', minimo: 3 },
  ],
  aceitaNaoReproduzido: [
    'urbi-banner.icone',
    'urbi-banner.variante',
    'urbi-badge.cor',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-icone.classe',
    'urbi-kpi.variante',
    'urbi-kpi.formato',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-lista.itens',
    'urbi-lista.render_item',
    'urbi-lista.clicavel',
    'urbi-lista.separador',
    'urbi-lista.indicador',
    'urbi-lista.itemAtivo',
    'urbi-prosa.papel',
    'urbi-prosa.inline',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
    // O interruptor do Financiamento à produção, na linha dele (ver
    // COMPORTAMENTOS em scripts/render-check.mjs).
    'urbi-toggle.ariaLabel',
    'urbi-toggle.checked',
    'urbi-toggle.disabled',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const el = document.createElement('viab-funding') as any;
    forcarEstado(el, {
      estudo: { nivel_analise: 'avancado' }, // sem `id` — impede o fetch real em updated()
      carregando: false,
      ...estadoFundingCarregado(OPERACOES),
      editavel: false,
    });
    raiz.appendChild(el);
    await el.updateComplete;
    el._recalcular();
    await el.updateComplete;
    for (const c of el.shadowRoot.querySelectorAll('viab-grafico-stack-capital')) await (c as any).updateComplete;
    await desenharLinhas(el);
  },
  async medir(raiz: HTMLElement) {
    const tela = raiz.querySelector('viab-funding') as any;
    const sr: ShadowRoot = tela.shadowRoot;
    const grafico = sr.querySelector('viab-grafico-stack-capital') as any;
    const stack = await medirStack(grafico);

    // A tabela: desenha cada célula com a coluna que a tela passou.
    const tabela = sr.querySelector('urbi-tabela.sequencia') as any;
    const colunas: any[] = tabela?.colunas ?? [];
    const linhas: any[] = tabela?.linhas ?? [];
    const celula = (col: any, linha: any, i: number): string => {
      if (col.render) {
        const d = document.createElement('div');
        render(col.render(linha, i), d);
        return (d.textContent ?? '').replace(/\s+/g, ' ').trim();
      }
      return String(col.valor?.(linha, i) ?? '');
    };
    const tabelaTexto = linhas.map((l, i) => Object.fromEntries(colunas.map((c) => [c.id, celula(c, l, i)])));

    // O "depois" do resumo de cada linha aberta (uma por vez): o valor depois da seta, sem o "antes".
    const depoisDoCartao: Record<string, { tir: string; exposicao: string }> = {};
    for (const id of [1, 3]) {
      tela.linhaAbertaId = String(id);
      await tela.updateComplete;
      const cont = await desenharLinhas(tela);
      const kpis = [...cont.querySelectorAll(`urbi-stack.linha-funding[data-id="${id}"] urbi-grid.resumo-kpis urbi-kpi`)] as any[];
      const val = (rotulo: string) => {
        const k = kpis.find((x) => x.getAttribute('rotulo') === rotulo);
        return String(k?.valor ?? '').split('→').pop()!.replace(/\s+/g, ' ').trim();
      };
      depoisDoCartao[String(id)] = { tir: val('TIR alavancada (depois do funding)'), exposicao: val('Exposição máxima (depois do funding)') };
    }

    return {
      stack,
      tabelas: sr.querySelectorAll('urbi-tabela.sequencia').length,
      tabelaTexto,
      depoisDoCartao,
      totais: [...sr.querySelectorAll('urbi-grid.totais urbi-kpi')].map((t: any) => ({
        rotulo: t.getAttribute('rotulo') ?? '',
        valor: String(t.valor ?? '').replace(/\s+/g, ' ').trim(),
        titulo: t.getAttribute('title'),
      })),
      apoio: [...sr.querySelectorAll('urbi-card.estrutura urbi-prosa')].map((p) => p.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim(),
      larguraTotais: (() => {
        const g = sr.querySelector('urbi-grid.totais') as HTMLElement | null;
        return g ? { scroll: g.scrollWidth, client: g.clientWidth } : null;
      })(),
    };
  },
};

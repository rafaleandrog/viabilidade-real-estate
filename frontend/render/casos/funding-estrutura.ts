// Caso de render: a aba Estrutura de capital do Funding, montada pela TELA.
//
// ⚠️ O que este caso existe para pegar, e o teste de unidade não pega — a
// FIAÇÃO (classe de defeito nº 1 do `CLAUDE.md`):
//   · a aba monta `viab-grafico-stack-capital` e passa as camadas (apagar
//     `.camadas=` deixa a torre vazia: "Nenhuma camada com valor.");
//   · as camadas saem na ordem de senioridade, com o Financiamento à produção
//     na BASE — `medir()` devolve a ordem do DOM e a vertical;
//   · Retorno por parte e Visão do investidor publicam os números de
//     `retornoPorParte` e `visaoInvestidor` (os mesmos do Dossiê) sobre o fluxo e
//     o funding que a tela calculou: `medir()` devolve os dois lados.

import '../../tela-funding.js';
import type { OperacaoFunding } from '../../funding-motor.js';
import { retornoPorParte } from '../../retorno-por-parte-dados.js';
import { visaoInvestidor } from '../../visao-investidor.js';
import { rotuloMesRelativo } from '../../fluxo-shared.js';
import { fmtNum, fmtPct, fmtR$ } from '../../viab-format.js';
import { estadoFundingCarregado, forcarEstado, listaDoStubRedesenha, textoDaTabela } from './dados.js';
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
    { seletor: 'urbi-card.estrutura', minimo: 1 },
    { seletor: 'urbi-grid.totais urbi-kpi', minimo: 4 },
    { seletor: 'urbi-grid.visao-investidor urbi-kpi', minimo: 2 },
    { seletor: 'urbi-grid.ltvs urbi-linha', minimo: 2 },
    { seletor: 'div.linha-render', minimo: 3 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-banner.icone',
    'urbi-banner.variante',
    'urbi-card.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.justificar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const el = document.createElement('viab-funding') as any;
    forcarEstado(el, {
      estudo: { nivel_analise: 'avancado' }, // sem `id` — impede o fetch real em updated()
      carregando: false,
      ...estadoFundingCarregado(OPERACOES),
      editavel: false,
      aba: 'estrutura',
    });
    raiz.appendChild(el);
    await el.updateComplete;
    el._recalcular();
    await el.updateComplete;
    for (const c of el.shadowRoot.querySelectorAll('viab-grafico-stack-capital')) await (c as any).updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const tela = raiz.querySelector('viab-funding') as any;
    const sr: ShadowRoot = tela.shadowRoot;
    const grafico = sr.querySelector('viab-grafico-stack-capital') as any;
    const stack = await medirStack(grafico);

    const limpo = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const reais = (v: number | null) => (v === null ? '—' : fmtR$(v));
    const partesEsperadas = retornoPorParte({ funding: tela.funding, fluxoLivreMensal: tela.calc.fluxoMensal, taxaDescontoAa: tela.taxaDescontoAa })
      .map((p) => [
        p.nome + (p.rotuloTipo ? ` (${p.rotuloTipo})` : ''), reais(p.investimento), reais(p.retornoTotal), reais(p.lucro),
        p.moic === null ? '—' : `${fmtNum(p.moic, 2)}×`, p.tirPct === null ? '—' : fmtPct(p.tirPct), reais(p.vpl),
        p.paybackMes === null ? '—' : rotuloMesRelativo(tela.dataInicio, p.paybackMes),
      ]);
    const v = visaoInvestidor({
      funding: tela.funding, fluxoLivreMensal: tela.calc.fluxoMensal, exposicaoMaxima: tela.calc.exposicaoMaxima, vgvTotal: tela.calc.vgvTotal,
    });
    const visaoEsperada = {
      multiplo: `${fmtNum(v.equityMultiple!, 2)}×`, rendimento: fmtPct(v.yieldPct!), ltvs: v.ltvs.map((l) => fmtPct(l.ltvPct!)),
    };
    const tabela = sr.querySelector('urbi-tabela.retorno-por-parte') as any;
    const titulos = [...(tabela?.shadowRoot?.querySelectorAll('div.linha-render') ?? [])].map((l: any) => Object.fromEntries(
      [...l.children].map((c: any) => [c.dataset.coluna, (c.querySelector('span')?.getAttribute('title') ?? '').replace(/\s+/g, ' ')])));

    return {
      stack,
      sequencia: sr.querySelectorAll('urbi-tabela.sequencia, urbi-tabela.tabela-sequencia').length,
      partes: textoDaTabela(tabela),
      titulos,
      partesEsperadas, visaoEsperada,
      visao: Object.fromEntries([...sr.querySelectorAll('urbi-grid.visao-investidor urbi-kpi')].map((k: any) => [k.getAttribute('rotulo'), String(k.valor)])),
      ltvs: Object.fromEntries([...sr.querySelectorAll('urbi-grid.ltvs urbi-linha')].map((l) => [...l.children].map(limpo))),
      totais: [...sr.querySelectorAll('urbi-grid.totais urbi-kpi')].map((t: any) => ({
        rotulo: t.getAttribute('rotulo') ?? '',
        valor: String(t.valor ?? '').replace(/\s+/g, ' ').trim(),
        titulo: t.getAttribute('title'),
      })),
      larguraTotais: (() => {
        const g = sr.querySelector('urbi-grid.totais') as HTMLElement | null;
        return g ? { scroll: g.scrollWidth, client: g.clientWidth } : null;
      })(),
    };
  },
};

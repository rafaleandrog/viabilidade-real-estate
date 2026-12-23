// Caso de render: a LINHA de uma antecipação de recebíveis SEM LASTRO.
//
// A cessão no mês 0, antes de qualquer venda, não tem parcela a ceder: o motor
// devolve valor de face zero, e o cartão da operação troca os números da cessão por "—" e
// mostra o aviso de que não há o que ceder, abaixo da grade de KPIs. O conteúdo
// da linha é testado como função pura (`funding-cartao-dados.test.ts`); este
// caso prova que a tela de verdade chega a esse estado e o desenha: a grade
// continua com quatro KPIs (os dois da cessão em "—"), e o aviso vem depois
// dela, sem sobrepor nada.

import '../../tela-funding.js';
import { abrirLinha, estadoFundingCarregado, forcarEstado, linhasDe, listaDoStubRedesenha } from './dados.js';

const ANTECIPACAO = {
  id: 40, ordem: 0, tipo: 'antecipacao_recebiveis', nome: 'Cessão sem lastro',
  inicio_mes: 0, cronograma_evento: 'customizado', pct_carteira_cedida: 50, taxa_anual: 18,
} as any;

export const caso = {
  nome: 'funding-cartao-sem-lastro',
  exigir: [
    { seletor: 'urbi-grid.detalhe-linha urbi-grid.resumo-kpis urbi-kpi', minimo: 4 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-badge.cor',
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.clicavel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const el = document.createElement('viab-funding') as any;
    forcarEstado(el, {
      estudo: { nivel_analise: 'avancado' }, // sem `id` — `updated()` não carrega sozinho
      carregando: false,
      ...estadoFundingCarregado([ANTECIPACAO]),
      editavel: false,
    });
    raiz.appendChild(el);
    await el.updateComplete;
    el._recalcular();
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    await abrirLinha(el, ANTECIPACAO.id);
  },
  async medir(raiz: HTMLElement) {
    const detalhe = linhasDe(raiz.querySelector('viab-funding'))!.querySelector('urbi-grid.detalhe-linha') as HTMLElement;
    const grade = detalhe.querySelector('urbi-grid.resumo-kpis') as HTMLElement;
    const kpis = [...grade.querySelectorAll('urbi-kpi')].map((k: any) => ({
      rotulo: k.getAttribute('rotulo') ?? '',
      valor: String(k.valor ?? '').replace(/\s+/g, ' ').trim(),
    }));
    // O aviso é o `urbi-prosa` do detalhe com o texto de sem lastro, logo depois da grade.
    const aviso = [...detalhe.querySelectorAll('urbi-prosa')]
      .find((p) => p.textContent?.trim().startsWith('Nenhuma parcela a ceder')) as HTMLElement | undefined;
    const caixaGrade = grade.getBoundingClientRect();
    const caixaAviso = aviso?.getBoundingClientRect();
    return {
      kpis,
      aviso: aviso?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
      avisoAbaixoDaGrade: caixaAviso ? caixaAviso.top >= caixaGrade.bottom - 0.5 : false,
    };
  },
};

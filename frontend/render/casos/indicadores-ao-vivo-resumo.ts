// Caso de render: PARIDADE dos indicadores da faixa com o Resumo (Rodada 18, fase 3).
//
// O Resumo é montado de verdade — `viab-tela-resumo` com um estudo e o
// contexto do estudo (Rodada 18, fase 6: o Resumo não busca mais nada
// sozinho), o `_aplicar` dele sobre as leituras do contexto, os KPIs dele na
// tela — e `indicadoresAoVivo` roda sobre as MESMAS respostas
// (`frontend/fixtures/estudo-avancado-respostas.ts`). A sonda devolve os dois
// lados: os números de que o Resumo tira os KPIs (o `calc` antes do funding
// e `_kpisAvancado`, que é o que `_kpis` formata) e os números do
// módulo. O teste exige igualdade exata. Não se compara o texto formatado: o
// formatador dos cards (`fmtR$Kpi`) é a exceção de exibição inventariada e
// não entra em arquivo de fora do inventário.
//
// Por que em Chromium e não em Node: o Resumo é um componente Lit, e a
// montagem que se quer comparar mora dentro dele (`_aplicar`,
// `_kpisAvancado`). Copiar a montagem para o teste mediria a cópia, não o
// Resumo.

import '../../tela-resumo.js';
import { indicadoresAoVivo } from '../../indicadores-ao-vivo.js';
import { EstudoAvancadoContexto, LEITORES_API, type Leitores } from '../../estudo-avancado-contexto.js';
import { ESTUDO_AVANCADO, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';

export function casoParidade(nome: string, comFunding: boolean) {
  return {
    nome,
    exigir: [
      { seletor: 'urbi-grid.fileira-kpis', minimo: 1 },
      { seletor: 'urbi-kpi', minimo: 6 },
    ],
    aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-grafico-pizza.rosca', 'urbi-grid.gap', 'urbi-kpi.formato',
      'urbi-card.titulo',
      'urbi-grafico-pizza.categorias',
      'urbi-grafico-pizza.formato',
      'urbi-grafico-pizza.series',
      'urbi-grid.min',
      'urbi-kpi.variante',
      'urbi-prosa.papel',
      'urbi-card.clicavel',
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      const dados = respostasEstudoAvancado(comFunding);
      // O contexto de verdade, com as leituras respondendo a fixture. O
      // hospedeiro é mínimo: o contexto só pede `addController` e um alvo de
      // eventos.
      const leitores = Object.fromEntries(Object.keys(LEITORES_API).map((l) => [
        l, async () => structuredClone((dados as any)[l]),
      ])) as unknown as Leitores;
      const hospedeiro = Object.assign(new EventTarget(), {
        addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true),
      });
      const contexto = new EstudoAvancadoContexto(hospedeiro as any, leitores);
      contexto.definirEstudo({ ...ESTUDO_AVANCADO });
      const el = document.createElement('viab-tela-resumo') as any;
      el.estudo = { ...ESTUDO_AVANCADO };
      el.contexto = contexto;
      raiz.appendChild(el);
      // A carga do contexto é assíncrona: espera o Resumo sair do "carregando".
      for (let i = 0; i < 200 && (el.carregando || !el.calc); i++) {
        await new Promise((r) => setTimeout(r, 10));
      }
      await el.updateComplete;
    },
    async medir(raiz: HTMLElement) {
      const el = raiz.querySelector('viab-tela-resumo') as any;
      await el.updateComplete;
      const c = el.calc;
      const kp = el._kpisAvancado(c);
      const k = indicadoresAoVivo(respostasEstudoAvancado(comFunding));
      const rotulos = [...el.shadowRoot.querySelectorAll('urbi-kpi')].map((x: any) => x.getAttribute('rotulo'));
      return {
        resumo: {
          vgv: kp.vgv, resultado: kp.resultado, margemPct: kp.margemLiquidaPct,
          tir: c.tir, vpl: c.vpl, exposicaoMaxima: c.exposicaoMaxima, paybackMes: c.paybackMes,
          acumulado: [...c.fluxoAcumulado],
        },
        aoVivo: {
          vgv: k.vgv, resultado: k.resultado, margemPct: k.margemPct,
          tir: k.tir, vpl: k.vpl, exposicaoMaxima: k.exposicaoMaxima, paybackMes: k.paybackMes,
          acumulado: k.acumulado,
        },
        motivos: k.motivos,
        // O cartão "Funding" do Resumo conta as operações: é o que prova que a fixture tem (ou não) funding.
        operacoes: el.leitura.funding.fontes,
        // Os KPIs que o Resumo desenhou a partir desses números.
        rotulos,
      };
    },
  };
}

export const caso = casoParidade('indicadores-ao-vivo-resumo', true);

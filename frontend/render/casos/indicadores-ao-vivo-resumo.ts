// Caso de render: PARIDADE do painel ao vivo com o Resumo (Rodada 18, fase 3).
//
// O Resumo é montado de verdade — `viab-tela-resumo` com um estudo, o
// `_carregar` dele lendo a API simulada, a montagem dele, os KPIs dele na
// tela — e `indicadoresAoVivo` roda sobre as MESMAS respostas
// (`frontend/fixtures/estudo-avancado-respostas.ts`). A sonda devolve os dois
// lados: os números de que o Resumo tira os KPIs (o `calc` depois do funding
// e `_kpisAvancado`, que é o que `_renderKpis` formata) e os números do
// módulo. O teste exige igualdade exata. Não se compara o texto formatado: o
// formatador dos cards (`fmtR$Kpi`) é a exceção de exibição inventariada e
// não entra em arquivo de fora do inventário.
//
// Por que em Chromium e não em Node: o Resumo é um componente Lit, e a
// montagem que se quer comparar mora dentro dele (`_carregar`,
// `_kpisAvancado`). Copiar a montagem para o teste mediria a cópia, não o
// Resumo.

import '../../tela-resumo.js';
import { indicadoresAoVivo } from '../../indicadores-ao-vivo.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';

export function casoParidade(nome: string, comFunding: boolean) {
  return {
    nome,
    exigir: [
      { seletor: 'div.kpis', minimo: 1 },
      { seletor: 'urbi-kpi', minimo: 7 },
    ],
    aceitaNaoReproduzido: [
      'urbi-card.titulo',
      'urbi-grafico-pizza.categorias',
      'urbi-grafico-pizza.formato',
      'urbi-grafico-pizza.series',
      'urbi-kpi.variante',
      'urbi-select.opcoes',
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      const dados = respostasEstudoAvancado(comFunding);
      (globalThis as any).urbiVerso.api = async (rota: string) => {
        const r = respostaDaRota(rota, dados);
        if (r === undefined) throw new Error(`rota sem resposta na fixture: ${rota}`);
        return structuredClone(r);
      };
      const el = document.createElement('viab-tela-resumo') as any;
      el.estudo = { ...ESTUDO_AVANCADO };
      raiz.appendChild(el);
      // O `_carregar` é assíncrono: espera o Resumo sair do "carregando".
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
      const rotulos = [...el.shadowRoot.querySelectorAll('div.kpis urbi-kpi')].map((x: any) => x.getAttribute('rotulo'));
      return {
        resumo: {
          vgv: kp.vgv, resultado: kp.resultado, margemPct: kp.margemLiquidaPct,
          tir: c.tir, vpl: c.vpl, exposicaoMaxima: c.exposicaoMaxima, paybackMes: c.paybackMes,
          acumulado: [...c.fluxoAcumulado], aposFunding: el.aposFunding,
        },
        aoVivo: {
          vgv: k.vgv, resultado: k.resultado, margemPct: k.margemPct,
          tir: k.tir, vpl: k.vpl, exposicaoMaxima: k.exposicaoMaxima, paybackMes: k.paybackMes,
          acumulado: k.acumulado, aposFunding: k.aposFunding,
        },
        motivos: k.motivos,
        // Os KPIs que o Resumo desenhou a partir desses números.
        rotulos,
      };
    },
  };
}

export const caso = casoParidade('indicadores-ao-vivo-resumo', true);

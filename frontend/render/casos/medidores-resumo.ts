// Render do quadro de BENCHMARK da aba Indicadores do Resumo (Avançado) — #451.
//
// Espelha `casos/medidores-graficos.ts` (o Preliminar, já mergeado): a
// régua lê os 9 benchmarks configurados via `resolverIndicadoresBenchmark`
// (função pura, testada em `benchmarks-indicadores.test.ts`) e o estado
// "fora da escala" vem de `montarMedidor` (testado em
// `medidor-faixas.test.ts`). Nenhum dos dois testes de lógica pura prova
// que `tela-resumo.ts` de fato os CHAMA com a lista certa — medido por
// mutação no PR 533: voltar a chamada de `tela-graficos.ts` ao `MAPA`
// antigo de dois campos deixou a suíte de lógica pura 100% verde, e só o
// harness de render em Chromium reprovou. Este caso é quem mede a FIAÇÃO
// para o Avançado.
//
// O `exigir` de quatro `urbi-barra-progresso` é a prova: sem a chamada ligada
// aos 4 indicadores (não só os 2 antigos), o seletor não casa o mínimo e o
// harness rejeita o caso. O texto de cada situação é o de `resumo-blocos`.

import '../../tela-resumo.js';
import { CRONO, DATA_INICIO, RECEITAS, fluxo, forcarEstado } from './dados.js';
import { cartoesDeLeitura } from '../../resumo-leitura.js';

// Valores REAIS do `FluxoCalc` de `fluxo()` (conferidos rodando
// `calcularFluxo` com os dados deste espelho, no PR): `custoObrasVgvPct` ≈
// 51,32, `margemLiquidaPct` ≈ 21,62, `roiPct` ≈ 29,07. Os limites abaixo são
// calibrados para deixar dois de cada tipo — dentro e fora da escala — nos 4
// campos que `resolverIndicadoresBenchmark` reconhece hoje. `roi` reusa a
// meta e o medidor REAIS da semente (`backend/rotas/benchmarks.ts:25-31`:
// 11/18/22/29), que já estouram o valor deste espelho por construção.
const BENCHMARKS = [
  // FORA da escala (acima do máximo) — nao_exceder. 51,32 > 25.
  { id: 1, campo: 'custo_obras_vgv', valor: 35, regra_comparacao: 'nao_exceder',
    medidor_min: 10, medidor_faixa1_ate: 15, medidor_faixa2_ate: 20, medidor_max: 25 },
  // DENTRO da escala — atingir_ou_superar. 21,62 em [15, 35].
  { id: 2, campo: 'margem_liquida', valor: 20, regra_comparacao: 'atingir_ou_superar',
    medidor_min: 15, medidor_faixa1_ate: 25, medidor_faixa2_ate: 30, medidor_max: 35 },
  // DENTRO da escala — a entrada NOVA no Avançado (não existia no MAPA de 2
  // campos antes da #451). 21,62 em [12, 35].
  { id: 3, campo: 'resultado_final', valor: 25, regra_comparacao: 'atingir_ou_superar',
    medidor_min: 12, medidor_faixa1_ate: 18, medidor_faixa2_ate: 25, medidor_max: 35 },
  // FORA da escala — a outra entrada NOVA, com a meta e o medidor REAIS da
  // semente (11/18/22/29). 29,07 > 29.
  { id: 4, campo: 'roi', valor: 15, regra_comparacao: 'atingir_ou_superar',
    medidor_min: 11, medidor_faixa1_ate: 18, medidor_faixa2_ate: 22, medidor_max: 29 },
  // Sem indicador correspondente hoje (#453) — prova que ele é DESCARTADO,
  // não que trava a tela nem que aparece com valor errado.
  { id: 5, campo: 'margem_bruta', valor: 30, regra_comparacao: 'atingir_ou_superar',
    medidor_min: 30, medidor_faixa1_ate: 40, medidor_faixa2_ate: 50, medidor_max: 70 },
  // Indicador de sensibilidade — também descartado, motivo diferente.
  { id: 6, campo: 'preco', valor: 0, regra_comparacao: 'atingir_ou_superar' },
];

export const caso = {
  nome: 'medidores-resumo',
  exigir: [
    { seletor: 'urbi-card', minimo: 1 },
    { seletor: '.item-benchmark urbi-barra-progresso', minimo: 4 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-grafico-pizza.rosca', 'urbi-grid.gap', 'urbi-kpi.formato', 'urbi-prosa.papel', 'urbi-card.clicavel',
    // O desenho da barra mora no shadow do primitivo, que o espelho não carrega.
    'urbi-barra-progresso.cor',
    'urbi-barra-progresso.limiar',
    'urbi-card.titulo',
    // `viab-tela-resumo` monta a aba INTEIRA (faixa de KPIs, gráficos de
    // fluxo, pizza de custos), não só a seção de medidores que este caso
    // mede — as props abaixo são dessas outras seções, sem restringir caixa
    // nenhuma que a asserção deste caso confira.
    'urbi-kpi.variante',
    // Rodada 18, fase 6: selos e cartões em `urbi-grid` — não restringe o que
    // se mede aqui.
    'urbi-grid.min',
    'urbi-grafico-pizza.categorias',
    'urbi-grafico-pizza.formato',
    'urbi-grafico-pizza.series',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-resumo');
    // Sem `contexto`, como em `casos/kpis-resumo.ts`: o Resumo não carrega
    // nada. O estado já montado (inclusive os benchmarks acima) entra direto.
    forcarEstado(el, {
      carregando: false,
      calc: fluxo(),
      benchmarks: BENCHMARKS,
      leitura: cartoesDeLeitura({ livre: fluxo(), funding: null, fundingIlegivel: false, receitas: RECEITAS, crono: CRONO }),
      dados: { crono: CRONO, dataInicio: DATA_INICIO },
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
};

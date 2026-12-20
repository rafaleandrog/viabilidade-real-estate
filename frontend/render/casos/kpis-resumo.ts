// Caso de render: a faixa de KPIs da aba RESUMO do Avançado.
//
// ⚠️ Este caso NASCEU PARA FALHAR e hoje passa — a #488 consertou o defeito, e
// esta é a virada. Antes, `frontend/tela-resumo.ts:67` aplicava `width: 100%` de
// fora a um `urbi-kpi` cujo `:host` soma `padding: 14px 16px` + `border: 1px`
// SEM `box-sizing: border-box`: a caixa media 34px a mais que a track e invadia
// a coluna vizinha em 22px.
//
// O conserto foi apagar a imposição de largura e deixar os `urbi-kpi` como itens
// diretos do grid, com a regra do Preliminar (`min-width: 0`). Por isso o
// `exigir` deixou de pedir o div intermediário: ele não existe mais, e um
// `exigir` que pede markup extinto reprova a montagem antes de medir qualquer
// pixel — foi assim que este arquivo avisou que precisava ser atualizado.
//
// Reportado quatro vezes antes (#176, #262, #326, #352) e fechado quatro sem
// nada ficar vermelho em lugar nenhum. Agora fica: se o `width` voltar, a
// asserção de zero sobreposição neste caso quebra.
//
// #579: passou a usar `fluxoValoresLongos()` em vez de `fluxo()` — VPL e
// Exposição máxima negativos de 9 dígitos, VGV potencial e Resultado
// positivos de 9 dígitos. É o defeito IRMÃO da #488 (a CAIXA×TRACK): aqui é
// o VALOR×CAIXA, e só aparece com um número deste tamanho — os valores
// pequenos de `fluxo()` sempre couberam, mesmo antes do conserto.

import '../../tela-resumo.js';
import { CRONO, DATA_INICIO, fluxoValoresLongos, forcarEstado } from './dados.js';

export const caso = {
  nome: 'kpis-resumo',
  // `exigir` é OBRIGATÓRIO em todo caso, e o harness lança sem ele. Motivo: um
  // caso que não renderiza nada — spinner, campo de estado renomeado, seletor
  // que mudou — passa por TODAS as lentes com "limpo". Reproduzido no PR 506.
  // Estes seletores são a prova de que a tela sob medição está na tela.
  // Rodada 18, fase 6: a faixa única `div.kpis` virou os selos (`urbi-grid.selos`,
  // quatro) e a segunda fileira (`urbi-grid.selos-mais`, três), sem CSS próprio.
  exigir: [
    { seletor: 'urbi-grid.selos', minimo: 1 },
    { seletor: 'urbi-grid.selos-mais', minimo: 1 },
    { seletor: 'urbi-kpi', minimo: 7 },
  ],
  // Props que o stub NÃO reproduz e este caso usa mesmo assim — revisadas uma a
  // uma. Não é isenção: é o registro do que a medida deste caso NÃO cobre. O
  // harness confronta nos dois sentidos (usada e não declarada → falha; declarada
  // e sem uso → falha), então a lista não envelhece em silêncio.
  aceitaNaoReproduzido: [
    // Só cor/semântica e conteúdo — nenhuma restringe a caixa, que é o que este
    // caso mede. `altura` do gráfico É reproduzida (PROPS_QUE_DIMENSIONAM).
    'urbi-card.titulo',
    'urbi-grafico-pizza.categorias',
    'urbi-grafico-pizza.formato',
    'urbi-grafico-pizza.series',
    // ⚠️ Rodada 18, fase 6: as colunas do `urbi-grid` (`min`) moram no shadow do
    // primitivo, que o espelho não carrega. No stub os selos saem empilhados,
    // um por linha, e a caixa×track deste caso deixou de medir a coluna real
    // de 140px. A medida com a coluna de verdade é a do smoke
    // `scripts/celular/rodar.mjs` (primitivos reais, 1360 a 360px).
    'urbi-grid.min',
    'urbi-kpi.variante',
    // `urbi-select.opcoes` saiu desta lista na Rodada 18, fase 6: no arranjo
    // novo (a pizza dentro de um `urbi-stack`, ao lado do fluxo mensal) o
    // seletor da pizza não tem área no stub, e o harness passou a contá-lo
    // como fora da tela. Ele nunca teve geometria aqui (o stub não desenha
    // opção nenhuma); o que se mede é a faixa de KPIs, acima.
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const el = document.createElement('viab-tela-resumo');
    // Sem `contexto` (Rodada 18, fase 6): o Resumo não se inscreve em nada e
    // não carrega nada. O estado já montado entra logo abaixo.
    forcarEstado(el, {
      carregando: false,
      calc: fluxoValoresLongos(),
      benchmarks: [],
      dados: { crono: CRONO, dataInicio: DATA_INICIO },
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
};

// Caso de render: a Reconciliação recolhível do Fluxo de Caixa.
//
// O stub de `urbi-card` do harness não tem o estado interno que o primitivo real
// usa (`_expandido`); o caso o acrescenta ao protótipo do stub para a fiação ser
// medida: a tela precisa LIGAR o estado inicial, aberto só com erro. Apagar
// `iniciarCartoes` do `updated()` deixa o cartão em `false` e o `exigir` abaixo
// reprova a montagem.

import '../../tela-fluxo-ver.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, forcarEstado } from './dados.js';
import { calcularFluxo } from '../../fluxo-caixa-motor.js';

const ERRO = { codigo: 'DIVIDA_FINAL_NAO_ZERA', severidade: 'erro', mes: 41, esperado: 0, encontrado: 1, diferenca: 1, mensagem: 'x' };
const ALERTA = { codigo: 'CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', severidade: 'alerta', mes: 3, esperado: 0, encontrado: -1, diferenca: -1, mensagem: 'y' };

export const caso = {
  nome: 'reconciliacao-recolhivel',
  exigir: [
    { seletor: 'urbi-card.reconciliacao', minimo: 1 },
    { seletor: '[data-ok-reconciliacao="sim"]', minimo: 1 },
    { seletor: '[data-ok-reconciliacao-muda="sim"]', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-card.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-kpi.formato', 'urbi-kpi.variante',
    // Os seletores e os cartões de fase acima da tabela, que não entram no que se mede.
    'urbi-badge.ativo', 'urbi-badge.cor', 'urbi-badge.interativo', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    // O estado interno que o `urbi-card` real tem e o stub não.
    const proto = (customElements.get('urbi-card') as any)?.prototype;
    if (proto && !('_expandido' in proto)) Object.defineProperty(proto, '_expandido', { value: false, writable: true, configurable: true });

    const c = calcularFluxo({
      dataInicio: DATA_INICIO, taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, cronograma: CRONO,
      linhasReceita: RECEITAS, linhasCusto: CUSTOS, curvas: [], areaTerreno: 4_800, ret: { ativo: true, pct: 4 },
    });
    const montarTela = async (divergencias: unknown[]): Promise<HTMLElement> => {
      const el = document.createElement('viab-fluxo-ver');
      forcarEstado(el, {
        carregando: false, carregado: true, calc: c, visao: 'mensal', colapso: {},
        operacoes: [], fundingCalc: null, funding: null, divergencias, permutaFisica: [],
        dados: { receitas: RECEITAS, custos: CUSTOS, curvas: [], tipologias: [], crono: CRONO, dataInicio: DATA_INICIO, taxa: 12 },
      });
      raiz.appendChild(el);
      await (el as any).updateComplete;
      await (el as any).updateComplete;
      return el;
    };
    const raizDe = (el: HTMLElement) => el.shadowRoot as ShadowRoot;
    // Marca VISÍVEL (o `exigir` só conta nó visível): uma linha de texto por conferência.
    const marcar = (nome: string, ok: boolean) => {
      const m = document.createElement('p');
      m.textContent = `${nome}: ${ok ? 'ok' : 'FALHOU'}`;
      if (ok) m.setAttribute(`data-ok-${nome}`, 'sim');
      raiz.appendChild(m);
    };

    // 1 · Reconciliação: aberta só com erro; alerta e limpa nascem fechadas.
    const comErro = await montarTela([ERRO, ALERTA]);
    const soAlerta = await montarTela([ALERTA]);
    const rec = (el: HTMLElement) => raizDe(el).querySelector('urbi-card.reconciliacao') as any;
    marcar('reconciliacao', rec(comErro)?._expandido === true && rec(soAlerta)?._expandido === false);

    // 2 · O erro surge depois do primeiro render (filtro de fase): a Reconciliação abre.
    (soAlerta as any).divergencias = [ERRO, ALERTA];
    await (soAlerta as any).updateComplete;
    await (soAlerta as any).updateComplete;
    marcar('reconciliacao-muda', rec(soAlerta)?._expandido === true);

    // Uma tela só fica montada para a medição de geometria.
    comErro.remove();
  },
};

// Caso de render: Resultados na Rodada 18 (fase 10) — os gráficos recolhíveis
// abaixo da Proforma e a Reconciliação recolhível do Fluxo de Caixa.
//
// O stub de `urbi-card` do harness não tem o estado interno que o primitivo real
// usa (`_expandido`); o caso o acrescenta ao protótipo do stub para a fiação ser
// medida: a tela precisa LIGAR o estado inicial (aberto, ou o lembrado) e LEMBRAR
// o que o clique deixou. Apagar `iniciarCartoes` do `updated()` deixa os cartões
// em `false` e o `exigir` abaixo reprova a montagem.
//
// Também confere a segunda cláusula da issue: os gráficos da Proforma e os da
// Análise Financeira saem da MESMA série (o SVG sai igual, byte a byte).

import '../../tela-fluxo-ver.js';
import { CRONO, CUSTOS, DATA_INICIO, RECEITAS, forcarEstado } from './dados.js';
import { calcularFluxo } from '../../fluxo-caixa-motor.js';

const ERRO = { codigo: 'DIVIDA_FINAL_NAO_ZERA', severidade: 'erro', mes: 41, esperado: 0, encontrado: 1, diferenca: 1, mensagem: 'x' };
const ALERTA = { codigo: 'CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', severidade: 'alerta', mes: 3, esperado: 0, encontrado: -1, diferenca: -1, mensagem: 'y' };

export const caso = {
  nome: 'resultados-graficos',
  exigir: [
    { seletor: 'urbi-card[data-recolhivel]', minimo: 2 },
    { seletor: '[data-ok-proforma="sim"]', minimo: 1 },
    { seletor: '[data-ok-lembrado="sim"]', minimo: 1 },
    { seletor: '[data-ok-clique="sim"]', minimo: 1 },
    { seletor: '[data-ok-mesma-serie="sim"]', minimo: 1 },
    { seletor: '[data-ok-reconciliacao="sim"]', minimo: 1 },
    { seletor: '[data-ok-reconciliacao-muda="sim"]', minimo: 1 },
    { seletor: '[data-ok-sem-painel="sim"]', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-card.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    // O estado interno que o `urbi-card` real tem e o stub não.
    const proto = (customElements.get('urbi-card') as any)?.prototype;
    if (proto && !('_expandido' in proto)) Object.defineProperty(proto, '_expandido', { value: false, writable: true, configurable: true });
    try { localStorage.removeItem('viab:resultados-aberto:grafico-acumulado'); localStorage.removeItem('viab:resultados-aberto:grafico-mensal'); } catch { /* sem armazenamento */ }

    const c = calcularFluxo({
      dataInicio: DATA_INICIO, taxaDescontoAa: 12, jurosTabelaAaEstudo: 0, cronograma: CRONO,
      linhasReceita: RECEITAS, linhasCusto: CUSTOS, curvas: [], areaTerreno: 4_800, ret: { ativo: true, pct: 4 },
    });
    const montarVista = async (vista: string, divergencias: unknown[]): Promise<HTMLElement> => {
      const el = document.createElement('viab-fluxo-ver');
      forcarEstado(el, {
        carregando: false, carregado: true, calc: c, vista, visao: 'mensal', colapso: {},
        operacoes: [], fundingCalc: null, funding: null, divergencias, permutaFisica: [],
        dados: { receitas: RECEITAS, custos: CUSTOS, curvas: [], tipologias: [], crono: CRONO, dataInicio: DATA_INICIO, taxa: 12 },
      });
      raiz.appendChild(el);
      await (el as any).updateComplete;
      await (el as any).updateComplete;
      return el;
    };
    const raizDe = (el: HTMLElement) => el.shadowRoot as ShadowRoot;
    const cartoes = (el: HTMLElement) => [...raizDe(el).querySelectorAll('urbi-card[data-recolhivel]')] as any[];
    // Marca VISÍVEL (o `exigir` só conta nó visível): uma linha de texto por conferência.
    const marcar = (nome: string, ok: boolean) => {
      const m = document.createElement('p');
      m.textContent = `${nome}: ${ok ? 'ok' : 'FALHOU'}`;
      if (ok) m.setAttribute(`data-ok-${nome}`, 'sim');
      raiz.appendChild(m);
    };

    // 1 · Proforma: dois cartões, abertos, com o SVG do gráfico dentro.
    const proforma = await montarVista('proforma', []);
    const cs = cartoes(proforma);
    marcar('proforma', cs.length === 2 && cs.every((x) => x._expandido === true && x.querySelector('svg')));

    // 2 · Análise Financeira: o mesmo SVG, byte a byte.
    const analise = await montarVista('analise', []);
    const svgsAnalise = [...raizDe(analise).querySelectorAll('.graf svg')].map((s) => s.outerHTML);
    const svgsProforma = cs.map((x) => x.querySelector('svg')!.outerHTML);
    marcar('mesma-serie', svgsProforma.length === 2 && svgsProforma.every((s) => svgsAnalise.includes(s)));

    // 3 · Estado lembrado: "fechado" gravado antes de montar nasce fechado.
    localStorage.setItem('viab:resultados-aberto:grafico-acumulado', 'fechado');
    const outra = await montarVista('proforma', []);
    const [mensal, acumulado] = cartoes(outra);
    marcar('lembrado', mensal._expandido === true && acumulado._expandido === false);

    // 4 · Clique: o que o primitivo deixa no estado é gravado.
    mensal._expandido = false;
    mensal.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await mensal.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    marcar('clique', localStorage.getItem('viab:resultados-aberto:grafico-mensal') === 'fechado');

    // 5 · Reconciliação: aberta só com erro; alerta e limpa nascem fechadas.
    const comErro = await montarVista('fluxo-caixa', [ERRO, ALERTA]);
    const soAlerta = await montarVista('fluxo-caixa', [ALERTA]);
    const rec = (el: HTMLElement) => raizDe(el).querySelector('urbi-card.reconciliacao') as any;
    marcar('reconciliacao', rec(comErro)?._expandido === true && rec(soAlerta)?._expandido === false);

    // 5b · O erro surge depois do primeiro render (filtro de fase): a Reconciliação abre.
    (soAlerta as any).divergencias = [ERRO, ALERTA];
    await (soAlerta as any).updateComplete;
    await (soAlerta as any).updateComplete;
    marcar('reconciliacao-muda', rec(soAlerta)?._expandido === true);

    // 6 · Resultados não tem o painel "Resultado ao vivo".
    const semPainel = !raiz.querySelector('viab-painel-ao-vivo') && ![proforma, analise, comErro].some((e) => raizDe(e).querySelector('viab-painel-ao-vivo, urbi-3-colunas'));
    // Só a Proforma fica montada para a medição de geometria; as outras vistas
    // serviram à conferência e saem (a tabela do Fluxo de Caixa tem o seu caso).
    for (const e of [analise, outra, soAlerta, comErro]) e.remove();
    marcar('sem-painel', semPainel);
  },
};

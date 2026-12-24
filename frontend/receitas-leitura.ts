// Leitura por Grupo de Viabilidade → Receitas: o que a Absorção de vendas e o
// Fluxo de pagamento GRAVADOS dizem, em texto e percentual, sem abrir janela.
//
// Funções puras: recebem o `absorcao` e o `fluxo_pagamento` do Grupo (como a
// API os devolve) e devolvem o que a tela escreve. A tela é um LitElement e
// nenhum `.test.ts` do repositório importa componente — é por isso que a regra
// mora aqui (mesma razão de `fluxo-absorcao-editor.ts` e
// `fluxo-pagamento-editor.ts`). Nada aqui grava, calcula fluxo ou muda número:
// é projeção do dado, e a janela de edição continua sendo a fonte da regra.

import {
  absorcaoMensal, faixasAbsorcao, pctPosChavesDerivado, rotuloMesRelativo, rotuloPeriodo,
  type EventoCrono,
} from './fluxo-shared.js';
import { curvaNaoRepresentavel } from './fluxo-absorcao-editor.js';
import { formaPrazoFixo } from './fluxo-caixa-motor.js';
import { intervaloPrazoFixo, periodicidadeAteMarco } from './fluxo-pagamento-contrato.js';

const n = (v: any): number => Number(v) || 0;

// ── Absorção de vendas ─────────────────────────────────────────────────────

export interface FaixaAbsorcaoLeitura {
  chave: 'pre_lancamento' | 'lancamento' | 'obra' | 'pos_chaves';
  rotulo: string;
  /** "jan/26 → mar/26 (3m)", ou "—" quando a faixa não existe no Cronograma. */
  periodo: string;
  pct: number;
  /** O Pós-chaves é o que sobra para fechar 100%: calculado, nunca digitado. */
  derivado: boolean;
}

export interface LeituraAbsorcao {
  /** `definida` só com `absorcao.aplicado`; o resto da leitura só vem nesse caso. */
  estado: 'definida' | 'nao_definida';
  /** Mês em que as vendas começam ("jan/26", ou "M3" sem data de início). */
  inicio: string | null;
  duracaoMeses: number;
  faixas: FaixaAbsorcaoLeitura[];
  /** Curva própria que a janela não sabe desenhar (modo "personalizado"). */
  curvaPropria: { modo: string; pontos: number } | null;
  /** Vendas uniformes por toda a janela (modo "linear"): não há percentuais por período. */
  uniforme: boolean;
  /**
   * % de Pré-lançamento gravado num Grupo cujo Cronograma não tem essa fase. O
   * motor não o vende (cai fora da janela) e o Pós-chaves derivado já o
   * desconta; a janela de edição o zera ao abrir. A leitura o diz, em vez de
   * deixar a soma das faixas fechar abaixo de 100% sem explicação.
   */
  preLancamentoSemFase: number;
  correcaoEstoque: boolean;
  /** % vendido em cada mês da janela (a curva pequena). */
  meses: { rotulo: string; pct: number }[];
}

const NAO_DEFINIDA: LeituraAbsorcao = {
  estado: 'nao_definida', inicio: null, duracaoMeses: 0, faixas: [], curvaPropria: null,
  uniforme: false, preLancamentoSemFase: 0, correcaoEstoque: false, meses: [],
};

/**
 * `temPreLancamento` e `dataInicio` vêm do Cronograma e dos parâmetros do
 * estudo, como na janela. Sem a fase Pré-lançamento a faixa some, como na
 * janela (#347); um percentual legado ali não é mostrado como venda.
 */
export function leituraAbsorcao(
  absorcao: any, crono: EventoCrono[], dataInicio: string | null | undefined,
): LeituraAbsorcao {
  if (!absorcao?.aplicado) return { ...NAO_DEFINIDA };
  const curva = curvaNaoRepresentavel(absorcao);
  // A leitura segue o motor (`absorcaoMensal`): só o modo "distribuido" usa os
  // percentuais dos blocos. "linear", e o modo ausente, que o motor lê como
  // linear, vendem por igual na janela inteira — não é curva própria, e
  // blocos gravados ali não são mostrados como venda.
  const modo = absorcao?.modo ?? 'linear';
  const distribuido = modo === 'distribuido';
  const uniforme = modo === 'linear';
  const curvaPropria = uniforme ? null : curva;
  const mensal = absorcaoMensal(absorcao, crono);
  const meses = mensal
    ? mensal.pcts.map((pct, i) => ({ rotulo: rotuloMesRelativo(dataInicio, mensal.inicio + i), pct }))
    : [];

  const faixas: FaixaAbsorcaoLeitura[] = [];
  const blocos = Array.isArray(absorcao?.blocos) ? absorcao.blocos : [];
  const fx = faixasAbsorcao(crono);
  // Fora do modo distribuído não há percentual por trecho a mostrar.
  if (blocos.length > 0 && distribuido) {
    const pct = (evento: string): number => n((blocos.find((b: any) => b?.evento === evento) || {}).pct);
    const periodo = (f?: { inicio: number; fim: number }): string =>
      f && f.fim >= f.inicio ? rotuloPeriodo(dataInicio, f.inicio, f.fim - f.inicio + 1) : '—';
    const temPre = crono.some((e) => e.evento === 'pre_lancamento');
    if (temPre) {
      faixas.push({ chave: 'pre_lancamento', rotulo: 'Pré-lançamento', periodo: periodo(fx?.pre_lancamento), pct: pct('pre_lancamento'), derivado: false });
    }
    faixas.push({ chave: 'lancamento', rotulo: 'Lançamento', periodo: periodo(fx?.lancamento), pct: pct('lancamento'), derivado: false });
    faixas.push({ chave: 'obra', rotulo: 'Durante a obra', periodo: periodo(fx?.obra), pct: pct('obra'), derivado: false });
    faixas.push({ chave: 'pos_chaves', rotulo: 'Pós-chaves', periodo: periodo(fx?.pos_chaves), pct: pctPosChavesDerivado(blocos), derivado: true });
  }

  const temFasePre = crono.some((e) => e.evento === 'pre_lancamento');
  const preLegado = blocos.length > 0 && distribuido && !temFasePre
    ? n((blocos.find((b: any) => b?.evento === 'pre_lancamento') || {}).pct) : 0;
  return {
    estado: 'definida',
    inicio: mensal ? rotuloMesRelativo(dataInicio, mensal.inicio) : null,
    duracaoMeses: mensal ? mensal.pcts.length : 0,
    faixas,
    curvaPropria,
    uniforme,
    preLancamentoSemFase: preLegado,
    correcaoEstoque: Boolean(absorcao?.correcao_estoque),
    meses,
  };
}

// ── Fluxo de pagamento ─────────────────────────────────────────────────────

export interface ParteLeitura {
  chave: 'entrada' | 'parcelas' | 'obra' | 'saldo';
  rotulo: string;
  pct: number;
  /** Frases curtas: nº de parcelas, sinal, desconto, juros, destino do saldo. */
  detalhes: string[];
}

export interface LeituraPagamento {
  /**
   * `definido`: aplicado e com `componentes`. `nao_definido`: `aplicado` falso.
   * `plano_antigo`: aplicado, mas sem `componentes` — o plano nunca passou pelo
   * motor atual e a janela, aberta e aplicada, o migra.
   */
  estado: 'definido' | 'nao_definido' | 'plano_antigo';
  partes: ParteLeitura[];
  totalPct: number;
  /** O que o plano tem gravado e os campos da janela não mostram: parcelas que não são mensais. */
  foraDosCampos: string[];
}

const PERIODICIDADE: Record<string, string> = { trimestral: 'trimestrais', semestral: 'semestrais', anual: 'anuais' };

const POR_INTERVALO: Record<number, string> = { 3: 'trimestrais', 6: 'semestrais', 12: 'anuais' };
const SINGULAR: Record<number, string> = { 3: 'trimestral', 6: 'semestral', 12: 'anual' };

function parcelasNaoMensais(fluxoPagamento: any): string[] {
  const linhas = Array.isArray(fluxoPagamento?.parcelas) ? fluxoPagamento.parcelas : [];
  const componentes: any[] | null = Array.isArray(fluxoPagamento?.componentes) ? fluxoPagamento.componentes : null;
  const frase = (pct: unknown, quais: string) => `${fmtPctTxt(n(pct))} em parcelas gravadas como ${quais}`;
  // Ao longo da obra, num plano com componentes, vale a periodicidade do componente
  // (lida abaixo), não a da linha: sem `intervaloMeses` ele recebe todo mês.
  const dasLinhas = linhas.filter((p: any) => !componentes || !p?.ao_longo_obra)
    .flatMap((p: any) => (PERIODICIDADE[p?.periodicidade]
      ? [`${frase(p.pct, PERIODICIDADE[p.periodicidade])}${p.ao_longo_obra ? ', ao longo da obra' : ''}`] : []));
  if (!componentes) return dasLinhas;
  // Sem linha que o diga, quem sabe é o componente: no reforço, a defasagem é o intervalo (`componentesDoLegado`).
  const comIntervalo = componentes.some((c) => intervaloPrazoFixo(c) !== null);
  const prazoFixo = dasLinhas.length > 0 && !comIntervalo ? dasLinhas : componentes.flatMap((c) => {
    const intervalo = intervaloPrazoFixo(c);
    if (intervalo !== null) return [`${fmtPctTxt(n(c.participacaoPct))} em parcelas ${POR_INTERVALO[intervalo]}`];
    return c?.tipo === 'prazo_fixo' && formaPrazoFixo(c) === 'reforcos'
      ? [frase(c.participacaoPct, POR_INTERVALO[c.defasagemMeses])] : [];
  });
  const daObra = componentes.flatMap((c) => {
    const periodica = periodicidadeAteMarco(c);
    return periodica && periodica.intervaloMeses > 1
      ? [`${fmtPctTxt(n(c.participacaoPct))} em parcelas ${POR_INTERVALO[periodica.intervaloMeses]}, ao longo da obra`] : [];
  });
  return [...prazoFixo, ...daObra];
}

const ROTULO_PARTE: Record<ParteLeitura['chave'], string> = {
  entrada: 'Entrada', parcelas: 'Parcelamento', obra: 'Ao longo da obra', saldo: 'Saldo de chaves',
};

const fmtNum = (v: number): string =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(v);
const fmtPctTxt = (v: number): string => `${fmtNum(v)}%`;
const plural = (q: number, um: string, varios: string): string => `${fmtNum(q)} ${q === 1 ? um : varios}`;

/**
 * `jurosTabelaAa` é o valor ÚNICO do estudo (`juros_tabela_aa_padrao`): o motor
 * o aplica a todo componente financiado, então é ele — e não a `taxaMensal`
 * gravada no componente — que a leitura diz.
 */
export function leituraPagamento(fluxoPagamento: any, jurosTabelaAa: number): LeituraPagamento {
  const foraDosCampos = parcelasNaoMensais(fluxoPagamento);
  if (!fluxoPagamento?.aplicado) return { estado: 'nao_definido', partes: [], totalPct: 0, foraDosCampos };
  if (!Array.isArray(fluxoPagamento?.componentes)) return { estado: 'plano_antigo', partes: [], totalPct: 0, foraDosCampos };

  const juros = n(jurosTabelaAa);
  const jurosTxt = juros > 0 ? [`juros de tabela ${fmtPctTxt(juros)} a.a.`] : [];
  const mapa = new Map<ParteLeitura['chave'], ParteLeitura>();
  const somar = (chave: ParteLeitura['chave'], pct: number, detalhes: string[]) => {
    const atual = mapa.get(chave) ?? { chave, rotulo: ROTULO_PARTE[chave], pct: 0, detalhes: [] };
    atual.pct += pct;
    for (const d of detalhes) if (!atual.detalhes.includes(d)) atual.detalhes.push(d);
    mapa.set(chave, atual);
  };

  for (const c of fluxoPagamento.componentes as any[]) {
    const pct = n(c?.participacaoPct);
    const sinal = n(c?.sinalPct) > 0 ? [`sinal ${fmtPctTxt(n(c.sinalPct))}`] : [];
    switch (c?.tipo) {
      case 'imediato':
        somar('entrada', pct, [n(c.descontoPct) > 0 ? `à vista, desconto ${fmtPctTxt(n(c.descontoPct))}` : 'à vista']);
        break;
      case 'prazo_fixo': {
        const intervalo = intervaloPrazoFixo(c);
        const quantas = plural(Math.max(1, Math.round(n(c.prazoMeses))), 'parcela', 'parcelas');
        const parcelas = intervalo === null ? quantas : `${quantas} ${n(c.prazoMeses) > 1 ? POR_INTERVALO[intervalo] : SINGULAR[intervalo]}`;
        // Pelo mesmo campo que o Resumo das vendas usa para separar entrada de parcela.
        const inicio = n(c.defasagemMeses) > 1 && c.defasagemMeses !== intervalo ? [`a primeira ${fmtNum(n(c.defasagemMeses))} meses depois da venda`] : [];
        somar(formaPrazoFixo(c) === 'sinal' ? 'entrada' : 'parcelas', pct, [parcelas, ...inicio, ...sinal, ...jurosTxt]);
        break;
      }
      case 'ate_marco': {
        const periodica = periodicidadeAteMarco(c);
        const quais = periodica && periodica.intervaloMeses > 1 ? `parcelas ${POR_INTERVALO[periodica.intervaloMeses]} ao longo da obra` : 'parcelas até o fim da obra';
        somar('obra', pct, [quais, ...sinal, ...jurosTxt]);
        break;
      }
      case 'concentrado':
        somar('saldo', pct, ['repasse bancário', ...jurosTxt]);
        break;
      case 'carteira_pos_marco':
        somar('saldo', pct, [
          `carteira própria em ${plural(Math.max(1, Math.round(n(c.prazoMeses))), 'parcela', 'parcelas')}`,
          ...(n(c.carenciaMeses) > 0 ? [`carência ${plural(Math.round(n(c.carenciaMeses)), 'mês', 'meses')}`] : []),
          ...jurosTxt,
        ]);
        break;
      default:
        break; // tipo desconhecido: o motor também não o lê como parte dos quatro
    }
  }

  const ordem: ParteLeitura['chave'][] = ['entrada', 'parcelas', 'obra', 'saldo'];
  const partes = ordem.flatMap((k) => (mapa.has(k) ? [mapa.get(k)!] : []));
  return { estado: 'definido', partes, totalPct: partes.reduce((s, p) => s + p.pct, 0), foraDosCampos };
}

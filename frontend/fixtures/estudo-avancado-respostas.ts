// Fixture de NÚMERO dos indicadores do estudo (Rodada 18, fase 3): as respostas que a
// API daria às leituras de um estudo Avançado, com funding efetivo.
//
// A mesma fixture alimenta dois lados: `indicadoresAoVivo` e o Resumo de
// verdade, montado em Chromium com a API respondendo estes objetos
// (`frontend/render/casos/indicadores-ao-vivo-resumo.ts`). O teste compara os
// números dos dois. Fixa e pequena: nada de relógio, nada de aleatório.

import { CRONO, DATA_INICIO, CUSTOS, RECEITAS, OPERACOES_FUNDING } from '../render/casos/dados.js';
import type { DadosEstudoAvancado } from '../indicadores-ao-vivo.js';

export const ESTUDO_AVANCADO = {
  id: 4242,
  nome: 'Estudo de paridade',
  nivel_analise: 'avancado',
  tipo_empreendimento: 'incorporacao',
  terreno_manual_area: 4_800,
  juros_tabela_aa_padrao: 0,
};

/**
 * Seis unidades da Torre A dadas em permuta física: o VGV do incorporador
 * (`vgvVendavel`) fica abaixo do VGV potencial, e a margem — que divide pelo
 * do incorporador — deixa de coincidir com a que dividiria pelo potencial.
 * Sem isto a paridade da margem não distinguiria as duas.
 */
const PERMUTA_FISICA = {
  id: 5, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física',
  permuta_tipologia_id: 1, permuta_quantidade: 6, orcamento_valor: 0, orcamento_unidade: 'rs',
  inicio_mes: 0, duracao_meses: 1,
};

/** As respostas das leituras. `comFunding = false` tira as operações. */
export function respostasEstudoAvancado(comFunding = true): DadosEstudoAvancado {
  return {
    estudo: { ...ESTUDO_AVANCADO },
    receitas: { dados: structuredClone(RECEITAS) },
    custos: { dados: [...structuredClone(CUSTOS), { ...PERMUTA_FISICA }] },
    curvas: { dados: [] },
    cronograma: { dados: structuredClone(CRONO) },
    parametros: {
      estudo_id: ESTUDO_AVANCADO.id, data_inicio_projeto: DATA_INICIO, taxa_desconto_aa: 12,
      considerar_ret: true, ret_pct: 4,
    },
    benchmarks: { dados: [] },
    operacoesFunding: {
      dados: comFunding ? OPERACOES_FUNDING.map((o, i) => ({ id: i + 1, ordem: i, ativo: true, ...o })) : [],
    },
    tipologias: { dados: [] },
  };
}

/**
 * A resposta de cada rota de leitura, para um stub de `urbiVerso.api`.
 * `undefined` = rota que esta fixture não cobre.
 */
export function respostaDaRota(rota: string, d: DadosEstudoAvancado): unknown {
  const id = ESTUDO_AVANCADO.id;
  const tabela: Record<string, unknown> = {
    [`/estudos/${id}`]: d.estudo,
    [`/estudos/${id}/avancado/receitas`]: d.receitas,
    [`/estudos/${id}/avancado/custos`]: d.custos,
    '/avancado/curvas': d.curvas,
    [`/estudos/${id}/avancado/cronograma`]: d.cronograma,
    [`/estudos/${id}/avancado/parametros`]: d.parametros,
    [`/estudos/${id}/avancado/funding`]: d.operacoesFunding,
    [`/estudos/${id}/avancado/tipologias`]: d.tipologias,
  };
  if (rota.startsWith('/benchmarks')) return d.benchmarks;
  return tabela[rota.split('?')[0]];
}

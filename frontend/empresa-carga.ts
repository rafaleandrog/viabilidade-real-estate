// A carga da página da Empresa: quais estudos são dela, e o cálculo de cada aprovado.
//
// Nenhuma conta nova mora aqui. O Avançado sai de `fluxoAoVivo` e `proformaAvancado`, a montagem da
// faixa e do Resumo do próprio estudo; o Preliminar, de `calcularProforma` com o catálogo e a alíquota
// que a tela dele lê. Quem soma é `consolidarEmpresa`.
//
// A falha de um estudo fica nele (`falha`, com `calculo` nulo): os outros seguem, e a tela diz que o
// total é parcial.

import {
  buscarConfig, listarCurvas, listarEmpresas, listarEstudos, listarProdutosPreliminar,
} from './viabilidade-api.js';
import { rotuloDaEmpresa, type Empresa } from './empresas.js';
import type { EstudoDaEmpresa } from './empresa-consolidado.js';
import { LEITORES_API } from './estudo-avancado-contexto.js';
import { nomeDoEstudo } from './estudo-status.js';
import { saldoDevedorEmAberto } from './fluxo-real.js';
import { areaPrivativaTotalLinhas } from './fluxo-shared.js';
import { falhaDoEstudo, fluxoAoVivo, type DadosEstudoAvancado } from './indicadores-ao-vivo.js';
import { falhaDasLeituras, falhaDe, falhaNaConta, semLancar, type FalhaLeitura } from './leitura.js';
import { calcularProforma, type ProformaInput } from './proforma.js';
import { proformaAvancado } from './proforma-avancado.js';

export interface EstudoCarregado {
  /** A linha do estudo, com o nome que a página escreve: nomes repetidos levam o número. */
  estudo: any;
  calculo: Extract<EstudoDaEmpresa, { acesso: true }>['calculo'];
  /** Por que o cálculo não saiu; `null` = saiu, ou o estudo não soma e nem foi calculado. */
  falha: FalhaLeitura | null;
  /** O que as operações do estudo ainda devem no fim do prazo. */
  saldoEmAberto: number;
}

export interface EmpresaCarregada {
  empresa: Empresa;
  /** O nome como nas listas de escolha: Empresa de nome repetido leva o número. */
  nome: string;
  estudos: EstudoCarregado[];
  /** Quantos estudos da Empresa a pessoa não acessa. */
  semAcesso: number;
}

/** Cada estudo são até seis leituras: quatro por vez não abrem dezenas de pedidos juntos. */
export const ESTUDOS_POR_VEZ = 4;

/** Roda `fn` em todos os itens, com no máximo `limite` ao mesmo tempo. O resultado segue a ordem da entrada. */
export async function comLimite<T, R>(itens: readonly T[], limite: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const saida = new Array<R>(itens.length);
  let proximo = 0;
  const trabalhar = async () => {
    while (proximo < itens.length) {
      const i = proximo++;
      saida[i] = await fn(itens[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhar));
  return saida;
}

/** Dois estudos de mesmo nome levam o número, para dar para saber de quem é cada barra e cada linha. */
function comNomesDistintos(estudos: readonly any[]): any[] {
  const nomes = estudos.map((e) => nomeDoEstudo(e));
  return estudos.map((e, i) => ({
    ...e, nome: nomes.filter((n) => n === nomes[i]).length > 1 ? `${nomes[i]} (nº ${e.id})` : nomes[i],
  }));
}

const semCalculo = (estudo: any, falha: FalhaLeitura | null): EstudoCarregado => ({ estudo, calculo: null, falha, saldoEmAberto: 0 });

/** A conta que quebra é defeito com estes dados, não falha de leitura: tentar de novo não a resolve. */
function calcular(estudo: any, conta: () => EstudoCarregado): EstudoCarregado {
  try { return conta(); } catch (e) {
    console.error(`[empresa] cálculo do estudo ${estudo.id}`, e);
    return semCalculo(estudo, falhaNaConta(`o estudo “${estudo.nome}”`));
  }
}

async function carregarAvancado(linha: any, curvas: Promise<any>): Promise<EstudoCarregado> {
  const ler = (chave: 'estudo' | 'receitas' | 'custos' | 'cronograma' | 'parametros' | 'operacoesFunding') => semLancar(LEITORES_API[chave](linha));
  const [estudo, receitas, custos, cronograma, parametros, operacoesFunding, lidas] = await Promise.all([
    ler('estudo'), ler('receitas'), ler('custos'), ler('cronograma'), ler('parametros'), ler('operacoesFunding'), curvas,
  ]);
  // Benchmarks e tipologias não entram na conta.
  const dados: DadosEstudoAvancado = {
    estudo, estudoIlegivel: !!estudo?.erro, receitas, custos, cronograma, parametros, operacoesFunding,
    curvas: lidas, benchmarks: { dados: [] }, tipologias: { dados: [] },
  };
  const falha = falhaDoEstudo(dados);
  if (falha) return semCalculo(linha, falha);
  return calcular(linha, () => {
    const { livre, fundingCalc } = fluxoAoVivo(dados, operacoesFunding.dados || []);
    return {
      // O início é o que o motor usou, para o calendário e o cálculo não divergirem.
      estudo: { ...linha, data_inicio_projeto: parametros.data_inicio_projeto ?? null },
      calculo: {
        nivel: 'avancado', calc: livre, funding: fundingCalc,
        proforma: proformaAvancado(livre, areaPrivativaTotalLinhas(receitas.dados || [])),
      },
      falha: null,
      saldoEmAberto: saldoDevedorEmAberto(fundingCalc),
    };
  });
}

async function carregarPreliminar(linha: any, config: Promise<any>): Promise<EstudoCarregado> {
  const [produtos, cfg] = await Promise.all([semLancar(listarProdutosPreliminar(linha.id)), config]);
  const aliquota = cfg?.parametros?.aliquota_ret_pct;
  const falha = falhaDasLeituras('os dados do estudo', [
    ['os produtos do estudo', produtos],
    ['a alíquota do RET', cfg?.erro ? cfg : aliquota == null ? { erro: true } : null],
  ]);
  if (falha) return semCalculo(linha, falha);
  return calcular(linha, () => ({
    estudo: linha,
    calculo: {
      nivel: 'preliminar',
      // `|| 4` como em `tela-preliminar.ts`: alíquota zero lá também vale 4.
      proforma: calcularProforma({ ...linha, aliquota_ret_pct: Number(aliquota) || 4, produtos: produtos.dados || [] } as ProformaInput),
    },
    falha: null,
    saldoEmAberto: 0,
  }));
}

/**
 * Lê a Empresa, os estudos dela que a pessoa acessa e o cálculo dos aprovados. `null` = a Empresa não
 * existe. Devolve `{ falha }` só quando não há o que mostrar: sem a Empresa ou sem a lista de estudos.
 */
export async function carregarEmpresa(id: number): Promise<EmpresaCarregada | { falha: FalhaLeitura } | null> {
  const [empresas, lista] = await Promise.all([semLancar(listarEmpresas()), semLancar(listarEstudos())]);
  if (empresas?.erro || !Array.isArray(empresas?.dados)) return { falha: falhaDe('a Empresa', empresas) };
  const empresa = (empresas.dados as Empresa[]).find((e) => Number(e.id) === id);
  if (!empresa) return null;
  if (lista?.erro || !Array.isArray(lista?.dados)) return { falha: falhaDe('os estudos da Empresa', lista) };

  const daEmpresa = comNomesDistintos(lista.dados.filter((e: any) => Number(e.empresa_id) === id))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || Number(a.id) - Number(b.id));
  // Curvas e configuração são do app inteiro: uma leitura para todos, e só se algum estudo precisar.
  let curvas: Promise<any> | null = null;
  let config: Promise<any> | null = null;
  const estudos = await comLimite(daEmpresa, ESTUDOS_POR_VEZ, (e) => {
    // Só o aprovado soma: os outros aparecem na lista, sem rodar o motor.
    if (e.status !== 'aprovado') return Promise.resolve(semCalculo(e, null));
    return e.nivel_analise === 'avancado'
      ? carregarAvancado(e, curvas ??= semLancar(listarCurvas()))
      : carregarPreliminar(e, config ??= semLancar(buscarConfig()));
  });
  return {
    empresa, nome: rotuloDaEmpresa(empresa, empresas.dados), estudos,
    semAcesso: Math.max(0, Number(empresa.estudos_alocados) - estudos.length),
  };
}

/** O que `consolidarEmpresa` recebe: os estudos lidos e um item por estudo sem acesso. */
export function entradaDoConsolidado(c: Pick<EmpresaCarregada, 'estudos' | 'semAcesso'>): EstudoDaEmpresa[] {
  return [
    ...c.estudos.map(({ estudo, calculo }): EstudoDaEmpresa => ({ acesso: true, estudo, calculo })),
    ...Array.from({ length: c.semAcesso }, (): EstudoDaEmpresa => ({ acesso: false })),
  ];
}

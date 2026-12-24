// Invariantes e relatório de reconciliação do Fluxo de Caixa (#240 / EVI-020
// + emenda Calliandra, 2026-08-01). Módulo puro de VALIDAÇÃO da saída do
// motor — não altera nenhum cálculo, só verifica se os resultados fecham.
// Sem DOM, coberto por testes unitários (fluxo-invariantes.test.ts).
//
// Duas camadas:
//  1. Invariantes do fluxo consolidado (`FluxoCalc`) em produção. A #283 liga
//     safras e juros ao cálculo real: `receitaBruta` deve ser exatamente a
//     venda líquida contratada mais os juros recebidos (#237).
//  2. Invariantes do motor de safras/componentes (#232-#237): já existe como
//     funções puras testadas (`fluxo-caixa-motor.ts`) mas ainda não é
//     consumido pela tela — a emenda da #240 pede exatamente as quatro
//     checagens abaixo, e o corpo original autoriza "começar
//     incrementalmente antes de todas [as dependências] fecharem".
//  3. Reconciliação da permuta física por tipologia (#269, sub-issue final
//     do epic #258): a quantidade permutada declarada nas linhas de custo
//     `Preço/Permuta física` (#266/#267) nunca pode exceder a quantidade
//     total da tipologia no catálogo — sem essa checagem, um estudo pode
//     "entregar" mais unidades do que produziu sem nenhum aviso.

import type { FluxoCalc, ComponentePagamento, ResiduoAteMarco } from './fluxo-caixa-motor.js';
import {
  carteiraSaldoSafra, vencimentosAteMarco, vencimentosPrazoFixo, primeiroVencimentoCarteira, componentesIntegradosSafra, componentesPagamento,
  linhasReceitaComPermutaReservada, vendaBrutaContratadaMensal, vendaLiquidaContratadaMensal,
} from './fluxo-caixa-motor.js';
import {
  absorcaoMensal, ePermutaFisica, fimJanelaAbsorcao, pctAbsorcaoEfetivo, ultimoMesFunding,
  unidadesVendaveisTipologia, type AbsorcaoMensal, type EventoCrono, type ImpostoReceita,
} from './fluxo-shared.js';
import { temCalendarioProprio } from './fluxo-pagamento-contrato.js';
import type { FundingCalc } from './funding-motor.js';

export type Severidade = 'erro' | 'alerta';

/**
 * Uma divergência entre o valor ESPERADO (pela regra) e o ENCONTRADO (na
 * saída do motor). `linha`/`safra`/`mes` identificam onde, quando fizer
 * sentido — "as mensagens identificam linha e mês" (critério de aceite).
 */
export interface Divergencia {
  codigo: string;
  severidade: Severidade;
  linha?: string;
  safra?: number;
  mes?: number;
  esperado: number;
  encontrado: number;
  diferenca: number;
  mensagem: string;
}

/** #260/C7: valor monetário de fórmula tem 2 casas — 1 centavo de tolerância. */
export const TOLERANCIA_PADRAO = 0.01;

/**
 * Invariante de receita do fluxo consolidado: Receita Bruta = venda líquida
 * contratada + juros (#237/#283). Qualquer divergência é erro de implementação.
 */
export function validarFluxoCalc(r: FluxoCalc, tol: number = TOLERANCIA_PADRAO): Divergencia[] {
  const out: Divergencia[] = [];
  const liquidoEsperado = r.vendaBrutaContratada - r.descontoComercial;
  if (Math.abs(liquidoEsperado - r.vendaLiquidaContratada) > tol) {
    out.push({
      codigo: 'CONTRATACAO_NAO_RECONCILIA', severidade: 'erro',
      esperado: liquidoEsperado, encontrado: r.vendaLiquidaContratada,
      diferenca: r.vendaLiquidaContratada - liquidoEsperado,
      mensagem: 'Contratação líquida não bate com contratação bruta menos descontos.',
    });
  }
  const esperado = r.vendaLiquidaContratada + (r.jurosClientes ?? 0);
  const encontrado = r.receitaBruta;
  if (Math.abs(esperado - encontrado) > tol) {
    out.push({
      codigo: 'RECEITA_BRUTA_NAO_CONSERVA',
      severidade: 'erro',
      esperado, encontrado, diferenca: encontrado - esperado,
      mensagem: `Receita Bruta (${encontrado}) não bate com contratação líquida + juros (${esperado}).`,
    });
  }

  const bruto = r.receitaBrutaMensal ?? [];
  const totalMensal = bruto.reduce((s, v) => s + Number(v ?? 0), 0);
  if (Math.abs(totalMensal - r.receitaBruta) > tol) {
    out.push({
      codigo: 'RECEITA_TOTAL_NAO_RECONCILIA', severidade: 'erro',
      esperado: r.receitaBruta, encontrado: totalMensal, diferenca: totalMensal - r.receitaBruta,
      mensagem: 'Receita Bruta total não bate com a soma dos recebimentos mensais.',
    });
  }
  const principal = r.principalRecebidoMensal ?? [];
  const juros = r.jurosClientesMensal ?? [];
  for (let mes = 0; mes < bruto.length; mes++) {
    const esperadoMes = (principal[mes] ?? 0) + (juros[mes] ?? 0);
    if (Math.abs(esperadoMes - bruto[mes]) <= tol) continue;
    out.push({
      codigo: 'RECEITA_MENSAL_NAO_RECONCILIA', severidade: 'erro', mes,
      esperado: esperadoMes, encontrado: bruto[mes], diferenca: bruto[mes] - esperadoMes,
      mensagem: `Mês ${mes + 1}: Receita Bruta não bate com principal recebido + juros de clientes.`,
    });
    break;
  }

  const carteira = r.carteiraClientesMensal ?? [];
  for (let mes = 0; mes < carteira.length; mes++) {
    if ((carteira[mes] ?? 0) >= -tol) continue;
    out.push({
      codigo: 'CARTEIRA_NEGATIVA', severidade: 'erro', mes,
      esperado: 0, encontrado: carteira[mes], diferenca: carteira[mes],
      mensagem: `Mês ${mes + 1}: carteira de clientes ficou negativa.`,
    });
    break;
  }
  const saldoFinal = carteira[carteira.length - 1] ?? 0;
  if (Math.abs(saldoFinal) > tol) {
    out.push({
      codigo: 'CARTEIRA_FINAL_NAO_ZERA', severidade: 'erro', mes: Math.max(0, carteira.length - 1),
      esperado: 0, encontrado: saldoFinal, diferenca: saldoFinal,
      mensagem: `Carteira de clientes não zera no fim do horizonte — saldo ${saldoFinal}.`,
    });
  }

  const repasse = r.repasseMensal ?? [];
  const mesesComRepasse = repasse.map((v, mes) => ({ v, mes })).filter(({ v }) => v > tol);
  if (mesesComRepasse.length > 1) {
    out.push({
      codigo: 'REPASSE_EM_MULTIPLOS_MESES', severidade: 'erro', mes: mesesComRepasse[1].mes,
      esperado: 1, encontrado: mesesComRepasse.length, diferenca: mesesComRepasse.length - 1,
      mensagem: `Repasse ocorreu em ${mesesComRepasse.length} meses; deve liquidar a carteira uma única vez.`,
    });
  }
  for (let mes = 0; mes < repasse.length; mes++) {
    if ((repasse[mes] ?? 0) <= (bruto[mes] ?? 0) + tol) continue;
    out.push({
      codigo: 'REPASSE_SUPERA_RECEITA', severidade: 'erro', mes,
      esperado: bruto[mes] ?? 0, encontrado: repasse[mes], diferenca: repasse[mes] - (bruto[mes] ?? 0),
      mensagem: `Mês ${mes + 1}: repasse supera a Receita Bruta recebida no mês.`,
    });
    break;
  }
  return out;
}

/** Contratação bruta recomposta LINHA A LINHA e confrontada com o total que o
 * motor agregou: Σ quantidade × área × preço/m² × absorção efetiva de cada
 * fase, mês a mês, com o `round2` mensal do motor (#749 — ver o corpo).
 *
 * #444: a grandeza é o VGV VENDÁVEL (`vgvVendavelLinha`, a mesma que
 * `vendaBrutaContratadaMensal` usa) — não o VGV bruto. Num estudo com permuta
 * física, a fonte vigente da permuta é a reserva feita em Custos (#266/#268),
 * não o campo legado `unidades_permutadas` da tipologia; `linhasCusto` é
 * OPCIONAL de propósito (compatível com os chamadores que ainda não a
 * passam) mas OBRIGATÓRIO para reconciliar num estudo com permuta — sem ela,
 * `vgvVendavelLinha` cai no fallback do campo cru, que nas linhas do banco é
 * sempre 0. */
export function validarContratacao(
  linhasReceita: any[],
  cronograma: EventoCrono[],
  prazo: number,
  vendaBrutaEncontrada: number,
  tol: number = TOLERANCIA_PADRAO,
  linhasCusto: any[], // #444: OBRIGATÓRIO — omitir vira TS2554, não silêncio (a mutação de fiação provou que um parâmetro opcional aqui deixa a suíte inteira verde mesmo sem o wiring)
): Divergencia[] {
  const linhas = linhasCusto.length > 0
    ? linhasReceitaComPermutaReservada(linhasReceita, linhasCusto)
    : linhasReceita;
  // #749: o esperado usa a MESMA aritmética do motor — `round2` por mês, via
  // `vendaBrutaContratadaMensal` (que é quantidade × área × preço/m² ×
  // absorção, mês a mês). Somar os percentuais e arredondar uma vez só no fim
  // divergia do motor por centavos (R$ 0,04 em VGV de nove dígitos) e virava
  // um `VENDA_BRUTA_NAO_RECONCILIA` de severidade erro sem defeito nenhum. O
  // que a checagem continua pegando é a AGREGAÇÃO: linha que o total do motor
  // perdeu, contou duas vezes ou contou sem a reserva de permuta.
  let esperado = 0;
  for (const linha of linhas) {
    esperado += vendaBrutaContratadaMensal(linha, cronograma, prazo).reduce((s, v) => s + v, 0);
  }
  esperado = Math.round((esperado + Number.EPSILON) * 100) / 100;
  if (Math.abs(esperado - vendaBrutaEncontrada) <= tol) return [];
  return [{
    codigo: 'VENDA_BRUTA_NAO_RECONCILIA', severidade: 'erro',
    esperado, encontrado: vendaBrutaEncontrada, diferenca: vendaBrutaEncontrada - esperado,
    mensagem: 'Venda Bruta Contratada não bate com quantidade × área privativa × preço/m² × absorção.',
  }];
}

/** Executa as invariantes de componentes nas safras efetivamente contratadas
 * de cada linha real do estudo e preserva linha/safra/mês no diagnóstico. */
export function validarSafrasReceita(
  linhasReceita: any[],
  cronograma: EventoCrono[],
  prazo: number,
  tol: number = TOLERANCIA_PADRAO,
  linhasCusto: any[], // #444: OBRIGATÓRIO — omitir vira TS2554, não silêncio (a mutação de fiação provou que um parâmetro opcional aqui deixa a suíte inteira verde mesmo sem o wiring)
  // #585: OBRIGATÓRIO, mesma disciplina do #444 acima — a taxa de tabela do
  // ESTUDO (`estudos.juros_tabela_aa_padrao`). As invariantes precisam ver os
  // MESMOS componentes que o motor, e desde a #585 a `taxaMensal` deles vem do
  // estudo, não da linha.
  jurosTabelaAaEstudo: number,
): Divergencia[] {
  const out: Divergencia[] = [];
  const linhas = linhasCusto.length > 0
    ? linhasReceitaComPermutaReservada(linhasReceita, linhasCusto)
    : linhasReceita;
  const obra = cronograma.find((e) => e.evento === 'obra');
  const mesEntrega = obra ? Number(obra.inicio_mes) + Number(obra.duracao_meses) - 1 : 0;
  for (const linha of linhas) {
    const componentes = componentesPagamento(linha.fluxo_pagamento, cronograma, jurosTabelaAaEstudo);
    const contratacoes = vendaLiquidaContratadaMensal(linha, cronograma, prazo, jurosTabelaAaEstudo);
    // #444: mesma regra do motor para o `ate_marco` degenerado (N_s ≤ 0) —
    // `componentesIntegradosSafra` converte para `imediato`, exatamente como
    // `calcularFluxo` faz (`residuoAteMarco` vive em
    // `linha.fluxo_pagamento.residuoAteMarco`, mesma leitura do motor).
    // Antes, o validador chamava só `componentesEfetivosSafra` e o componente
    // degenerado chegava intacto a `carteiraSaldoSafra`, que lança — o motor
    // roda sem exceção e produz número porque passa pela integrada.
    const residuoAteMarco: ResiduoAteMarco = linha?.fluxo_pagamento?.residuoAteMarco ?? 'imediato';
    // #789: a PRIMEIRA divergência de cada código POR COMPONENTE, varrendo
    // todas as safras — não a primeira safra com qualquer divergência na linha.
    // O `break` por linha que havia aqui escondia defeito: um falso positivo
    // na safra 12 interrompia a checagem e a safra 41, com outro componente e
    // outro defeito, nunca era olhada.
    //
    // A identidade do componente é a POSIÇÃO dele no plano persistido, não o
    // rótulo: dois componentes do mesmo tipo sem rótulo (ou com o mesmo)
    // seriam um só, e o defeito do segundo ficaria escondido atrás do do
    // primeiro — o mesmo mascaramento, em escala menor.
    const vistos = new Set<string>();
    const registra = (d: Divergencia, identidade: string) => {
      const chave = `${d.codigo}|${identidade}`;
      if (vistos.has(chave)) return;
      vistos.add(chave);
      out.push({
        ...d,
        linha: `${linha.nome || 'Receita'}${d.linha ? ` / ${d.linha}` : ''}`,
      });
    };
    const concentradosOrigem = componentes.filter((c) => c.tipo === 'concentrado');
    for (let safra = 0; safra < contratacoes.length; safra++) {
      if ((contratacoes[safra] ?? 0) <= tol) continue;
      const valor = contratacoes[safra];
      const efetivos = componentesIntegradosSafra(componentes, safra, mesEntrega, residuoAteMarco);
      // A soma das participações é da SAFRA inteira, não de um componente.
      for (const d of validarComponentesSafra(efetivos, safra, valor, tol)) {
        if (d.codigo === 'SOMA_COMPONENTES_DIVERGE') registra(d, 'linha');
      }
      const concentradosEfetivos = efetivos.filter((c) => c.tipo === 'concentrado');
      for (const c of efetivos) {
        if (c.tipo === 'imediato') continue;
        // `componentesIntegradosSafra` devolve o próprio objeto persistido,
        // exceto dois `concentrado`, que vêm como CÓPIA: o que recebeu o
        // resíduo de um `ate_marco` sem prazo e o que tinha o repasse antes da
        // venda (`componentesEfetivosSafra`). Concentrado nunca é removido nem
        // reordenado, então o k-ésimo efetivo é o k-ésimo persistido.
        const origem = c.tipo === 'concentrado' && !componentes.includes(c)
          ? concentradosOrigem[concentradosEfetivos.indexOf(c)]
          : c;
        const identidade = `#${componentes.indexOf(origem as ComponentePagamento)}`;
        // Repasse configurado antes da venda: o motor o recebe no mês da
        // venda, sem juros. Não é erro de cálculo — é o plano do Grupo que
        // ficou atrás de uma venda —, mas o mês que o usuário digitou não é o
        // que o fluxo usa, e isso precisa aparecer.
        if (origem.tipo === 'concentrado' && origem.mesPagamento < safra && origem.participacaoPct > 0) {
          registra({
            codigo: 'REPASSE_ANTES_DA_VENDA', severidade: 'alerta',
            linha: c.rotulo ?? c.tipo, safra,
            esperado: safra, encontrado: origem.mesPagamento, diferenca: origem.mesPagamento - safra,
            mensagem: `Safra ${safra}, ${c.rotulo ?? c.tipo}: o repasse está configurado para o mês ` +
              `${origem.mesPagamento}, antes desta venda — o fluxo o recebe no próprio mês da venda, sem juros.`,
          }, identidade);
        }
        for (const d of validarComponentesSafra([c], safra, valor, tol)) {
          if (d.codigo !== 'SOMA_COMPONENTES_DIVERGE') registra(d, identidade);
        }
      }
    }
  }
  return out;
}

function quantidadesPermutadas(linhasCusto: any[]): Map<number, number> {
  const porTipologia = new Map<number, number>();
  for (const c of linhasCusto) {
    if (!ePermutaFisica(c) || c.permuta_tipologia_id == null) continue;
    const id = Number(c.permuta_tipologia_id);
    porTipologia.set(id, (porTipologia.get(id) ?? 0) + Number(c.permuta_quantidade ?? 0));
  }
  return porTipologia;
}

/**
 * As quantidades que o motor de fato RESERVA por tipologia: só linha completa
 * (tipologia presente e quantidade inteira >= 1, com o mesmo ruído de 0,01 que
 * `reservarPermutasFisicas` tolera). Linha incompleta já tem o alerta
 * `PERMUTA_FISICA_INCOMPLETA`; somá-la crua faria `PERMUTA_FISICA_EXCEDE_ALOCADO`
 * acusar como erro uma permuta que o motor nunca reserva.
 */
function quantidadesPermutadasReservaveis(linhasCusto: any[]): Map<number, number> {
  const porTipologia = new Map<number, number>();
  for (const c of linhasCusto) {
    if (!ePermutaFisica(c) || c.permuta_tipologia_id == null || c.permuta_tipologia_id === '') continue;
    const bruta = Number(c.permuta_quantidade ?? 0) || 0;
    if (Math.abs(bruta - Math.round(bruta)) > 0.01 || Math.round(bruta) < 1) continue;
    const id = Number(c.permuta_tipologia_id);
    porTipologia.set(id, (porTipologia.get(id) ?? 0) + Math.round(bruta));
  }
  return porTipologia;
}

/**
 * #335: reverte a #179/#256 — a categoria de uma linha de Custos não trava
 * mais renomeação/remoção nem some do combo das outras linhas. Sem essa
 * trava, nada impede o usuário de criar uma 2ª linha com a mesma categoria
 * num grupo, e o motor de fluxo processa cada linha de custo
 * independentemente (`fluxo-caixa-motor.ts`), somando as duas — correto se
 * são custos genuinamente distintos, mas silenciosamente dobra o efeito se a
 * duplicata foi sem querer. Alerta (não erro): a duplicata pode ser
 * intencional. "Outro" fica de fora — é a categoria livre, feita para ter
 * várias linhas.
 */
export function validarCustosDuplicados(linhasCusto: any[]): Divergencia[] {
  const out: Divergencia[] = [];
  // #444: chaveia também por `subcategoria` — sem ela, o grupo `terreno`
  // (única `categoria` que a editam, #173) alerta duplicata garantida em
  // todo estudo com permuta: "Preço" tem 4 subcategorias canônicas ("Valor à
  // vista", "Parcelado", "Permuta física", "Permuta financeira") mais a linha
  // sem subcategoria, e cada uma é uma linha de custo legítima e distinta.
  // Ausência de subcategoria é tratada como chave própria (`''`), para que
  // duas linhas sem subcategoria continuem sendo duplicata entre si — nos
  // demais grupos ela nunca é editável (`tela-fluxo-custos.ts`), então a
  // chave nova coincide com a antiga e a detecção não afrouxa ali.
  // Permuta física com tipologia declarada acrescenta a tipologia à chave: o
  // motor reserva a permuta POR TIPOLOGIA, então uma linha por tipologia (o
  // que o upgrade Preliminar → Avançado gera) não é duplicata. Duas linhas
  // para a mesma tipologia, ou ambas sem tipologia, seguem acusadas.
  const contagem = new Map<string, { grupo: string; categoria: string; subcategoria: string; count: number }>();
  for (const c of linhasCusto) {
    const categoria = String(c?.categoria || '');
    if (!categoria || categoria === 'Outro') continue;
    const grupo = String(c?.grupo || '');
    const subcategoria = String(c?.subcategoria || '');
    const tipologia = ePermutaFisica(c) && c.permuta_tipologia_id != null && c.permuta_tipologia_id !== ''
      ? `::tipologia:${Number(c.permuta_tipologia_id)}` : '';
    const chave = `${grupo}::${categoria}::${subcategoria}${tipologia}`;
    const atual = contagem.get(chave);
    if (atual) atual.count++;
    else contagem.set(chave, { grupo, categoria, subcategoria, count: 1 });
  }
  for (const { grupo, categoria, subcategoria, count } of contagem.values()) {
    if (count <= 1) continue;
    const rotulo = subcategoria ? `${categoria} — ${subcategoria}` : categoria;
    out.push({
      codigo: 'CATEGORIA_CUSTO_DUPLICADA', severidade: 'alerta', linha: rotulo,
      esperado: 1, encontrado: count, diferenca: count - 1,
      mensagem: `${rotulo} (${grupo}): ${count} linhas com a mesma categoria`
        + `${subcategoria ? ' e subcategoria' : ''} no grupo — confirme se é intencional.`,
    });
  }
  return out;
}

/**
 * #429: conservação da absorção. A curva de uma linha de Receitas declara
 * `pctTotal`; o motor só computa o que cabe na janela derivada
 * (`periodoAbsorcao`). O resto era **descartado em silêncio** — sem `else`,
 * sem `console.warn`, sem erro —, e o estudo saía internamente consistente e
 * simplesmente menor que a realidade.
 *
 * 🔴 **Por que esta checagem não saiu da validação que já existia.**
 * `validarContratacao` (via `vendaBrutaContratadaMensal`) soma `abs.pcts`, a
 * saída JÁ TRUNCADA de `absorcaoMensal`: consome a saída de quem deveria fiscalizar,
 * então `VENDA_BRUTA_NAO_RECONCILIA` fecha certinho enquanto o percentual
 * evapora. O `somaPct` de `validarProduto` (abaixo) chega a comparar essa
 * soma com 100, mas só para SUPRIMIR `ESTOQUE_FINAL_NAO_ZERA`.
 *
 * ⚠️ E ler `pcts` não bastaria nem se alguém o relatasse: no modo
 * `personalizado`, `Σ pcts` é aritmeticamente igual a
 * `pctTotal − pctDescartado`, então a 1ª condição abaixo seria equivalente —
 * mas a 2ª (`pctDescartado > tol`) não é derivável de `pcts` de jeito nenhum.
 *
 * A mensagem segue o desenho do `VGV SOMADO` da EVI (`Perfil Vendas!B28`):
 * diz **quanto falta e o que o zeraria**, não só "não fecha".
 */
function divergenciasAbsorcao(
  linhasReceita: any[],
  cronograma: EventoCrono[],
  tol: number,
): Divergencia[] {
  const out: Divergencia[] = [];
  for (const linha of linhasReceita ?? []) {
    const abs = absorcaoMensal(linha?.absorcao ?? { modo: 'linear' }, cronograma);
    if (!abs) continue;
    const efetivo = pctAbsorcaoEfetivo(abs);
    // DUAS condições, e a segunda é a que torna esta checagem impossível de
    // derivar de `abs.pcts`: uma curva que declara 110% e perde 10 pp fora da
    // janela soma exatamente 100 em `pcts` — a leitura truncada diz "fechou"
    // enquanto 10 pp do que o usuário escreveu foram jogados fora. Só o dado
    // bruto separa "vendeu 100%" de "declarou 110% e computou 100%".
    const naoFecha = Math.abs(efetivo - 100) > tol;
    const houveDescarte = abs.pctDescartado > tol;
    if (!naoFecha && !houveDescarte) continue;
    // `esperado` é o que a curva prometia: 100 quando nada foi descartado, o
    // total declarado quando foi — assim `esperado − encontrado` é sempre a
    // perda de que a mensagem fala. Numa curva que declara 100 e perde 1,41
    // (o caso medido em Pinguim) os dois coincidem: esperado 100, encontrado
    // 98,59.
    const esperado = houveDescarte ? abs.pctTotal : 100;
    out.push({
      codigo: 'ABSORCAO_NAO_FECHA', severidade: 'erro',
      linha: String(linha?.nome || 'Receita'),
      ...(abs.mesesDescartados.length ? { mes: Math.min(...abs.mesesDescartados) } : {}),
      esperado, encontrado: efetivo, diferenca: efetivo - esperado,
      mensagem: mensagemAbsorcaoNaoFecha(abs, efetivo, tol),
    });
  }
  return out;
}

function mensagemAbsorcaoNaoFecha(abs: AbsorcaoMensal, efetivo: number, tol: number): string {
  const partes: string[] = [`Absorção efetiva soma ${efetivo.toFixed(2)}%`];
  if (abs.pctDescartado > tol) {
    // Meses são 0-based internamente e 1-based na tela (mesmo padrão de
    // `Mês ${mes + 1}` das outras mensagens deste módulo e do painel).
    const janela = fimJanelaAbsorcao(abs) + 1;
    const meses = [...new Set(abs.mesesDescartados)].sort((a, b) => a - b).map((m) => m + 1);
    const lista = meses.length <= 3 ? meses.join(', ') : `${meses.slice(0, 3).join(', ')}…`;
    const ponto = meses.length === 1 ? 'ponto' : 'pontos';
    partes.push(
      `${abs.pctDescartado.toFixed(2)} pp da curva (que declara ${abs.pctTotal.toFixed(2)}%) `
      + `caem fora da janela de vendas e NÃO são computados`
      + (meses.length ? ` — ${meses.length} ${ponto}, mês ${lista}; a janela vai até o mês ${janela}` : '')
      + '. Traga esses pontos para dentro da janela',
    );
  }
  if (Math.abs(efetivo - 100) > tol) {
    const falta = 100 - efetivo;
    partes.push(`${falta > 0 ? 'faltam' : 'sobram'} ${Math.abs(falta).toFixed(2)} pp para fechar 100%`);
  }
  return `${partes.join(': ')}.`;
}

/** Produto/estoque: a alocação nunca excede o catálogo, a permuta física
 * nunca excede a alocação, e a baixa mensal pela absorção não produz estoque
 * negativo. As unidades permutadas são PARTE das alocadas — é como o motor as
 * lê (`reservarPermutasFisicas` as reserva de dentro das alocações de
 * Receitas) —, então não somam ao alocado contra o catálogo: somar fazia a
 * tela aceitar só `catálogo − permutadas` alocadas e o motor tirava as
 * permutadas de novo, perdendo VGV vendável sem aviso. Premissas abaixo de 100%
 * podem deixar saldo e não são erro; quando todo o estoque está comprometido
 * e a absorção fecha 100%, o saldo terminal obrigatoriamente zera.
 *
 * #429: emite também `ABSORCAO_NAO_FECHA`, uma vez por LINHA de Receitas —
 * `divergenciasAbsorcao` roda fora do laço do catálogo de propósito, senão a
 * mesma curva viraria uma divergência por tipologia alocada, e uma linha cuja
 * tipologia não está no catálogo nunca seria checada. */
export function validarProduto(
  linhasReceita: any[],
  linhasCusto: any[],
  tipologiasCatalogo: any[],
  cronograma: EventoCrono[],
  prazo: number,
  tol: number = TOLERANCIA_PADRAO,
): Divergencia[] {
  const out: Divergencia[] = [...divergenciasAbsorcao(linhasReceita, cronograma, tol)];
  const permutas = quantidadesPermutadasReservaveis(linhasCusto);
  // A mesma reserva de permuta que o motor aplica (`calcularFluxo`): o estoque
  // mensal baixa só as unidades VENDÁVEIS de cada alocação, e as reservadas
  // saem do estoque de uma vez, como entrega física.
  const linhasReservadas = linhasReceitaComPermutaReservada(linhasReceita, linhasCusto);

  for (const tip of tipologiasCatalogo) {
    const id = Number(tip.id);
    const nome = String(tip.nome || `tipologia ${id}`);
    const total = Number(tip.quantidade ?? 0);
    const alocacoes = linhasReservadas.flatMap((linha) =>
      (linha.tipologias ?? [])
        .filter((a: any) => Number(a.tipologia_id) === id)
        .map((a: any) => {
          const quantidade = Number(a.quantidade ?? 0);
          const vendavel = unidadesVendaveisTipologia(a);
          return { linha, quantidade, vendavel, reservada: quantidade - vendavel };
        }));
    const alocado = alocacoes.reduce((s, a) => s + a.quantidade, 0);
    const permutado = permutas.get(id) ?? 0;
    const comprometido = alocado;
    if (comprometido > total + tol) {
      out.push({
        codigo: 'PRODUTO_EXCEDE_ESTOQUE', severidade: 'erro', linha: nome,
        esperado: total, encontrado: comprometido, diferenca: comprometido - total,
        mensagem: `${nome}: alocações (${alocado}) excedem o estoque (${total}).`,
      });
    }
    // A permuta física sai de dentro das alocações: o que passar delas o motor
    // não tem de onde reservar (nem VGV de permuta nem baixa de estoque). Erro,
    // como os 422 do backend (`PERMUTA_SALDO_EXCEDIDO` na escrita da permuta,
    // `PERMUTA_EXCEDE_ALOCADO` nas portas que reduzem a alocação) — aqui pega o
    // dado que já está gravado assim, ou que chegou por outro caminho. Quando a permuta já
    // excede o próprio catálogo, quem acusa é `PERMUTA_FISICA_EXCEDE_ESTOQUE`
    // (`validarPermutaFisica`), e esta não repete o mesmo estado.
    if (permutado > alocado + tol && permutado <= total + tol) {
      out.push({
        codigo: 'PERMUTA_FISICA_EXCEDE_ALOCADO', severidade: 'erro', linha: nome,
        esperado: alocado, encontrado: permutado, diferenca: permutado - alocado,
        mensagem: `${nome}: permuta física (${permutado}) excede as unidades alocadas em grupos de Receitas (${alocado}) — `
          + 'a permuta sai das unidades alocadas; aloque-as em Receitas.',
      });
    }
    // #340: o inverso de PRODUTO_EXCEDE_ESTOQUE — sobra estoque não alocado.
    // Alerta (não erro): pode ser produto ainda em planejamento de vendas, não
    // uma inconsistência de dado. Estudo montado na regra antiga (alocado +
    // permutado = catálogo) cai aqui: calcula igual, e alocar o restante
    // recupera o VGV vendável das permutadas.
    if (total - comprometido > tol) {
      out.push({
        codigo: 'PRODUTO_SUBALOCADO', severidade: 'alerta', linha: nome,
        esperado: total, encontrado: comprometido, diferenca: total - comprometido,
        mensagem: `${nome}: ${total - comprometido} unidade(s) ainda não alocadas em grupos de Receitas.`,
      });
    }

    const vendas = new Array<number>(Math.max(0, prazo)).fill(0);
    let absorcaoCompleta = alocacoes.length > 0;
    for (const a of alocacoes) {
      const abs = absorcaoMensal(a.linha.absorcao ?? { modo: 'linear' }, cronograma);
      if (!abs) { absorcaoCompleta = false; continue; }
      // Este `somaPct` lê `abs.pcts` DE PROPÓSITO: aqui a pergunta é se o que
      // o motor efetivamente baixa do estoque chega a 100% — se não chega, o
      // saldo terminal não tem obrigação de zerar. Quem denuncia o descarte é
      // `divergenciasAbsorcao` (#429), que lê o dado bruto da curva.
      const somaPct = abs.pcts.reduce((s, pct) => s + Number(pct || 0), 0);
      if (Math.abs(somaPct - 100) > tol) absorcaoCompleta = false;
      for (let i = 0; i < abs.pcts.length; i++) {
        const mes = abs.inicio + i;
        if (mes >= 0 && mes < vendas.length) vendas[mes] += a.vendavel * abs.pcts[i] / 100;
      }
    }
    let estoque = total - alocacoes.reduce((s, a) => s + a.reservada, 0);
    // #457: dimensão m² do MESMO livro — reusa `estoque`/`vendas` já
    // calculados acima (não duplica o laço de absorção), só escala pela área
    // privativa da tipologia. Nasce como 'alerta': o estoque que fica negativo
    // (alocado acima do catálogo, estado que a #433 fechou na escrita mas que
    // pode existir gravado) já dispara PRODUTO_EXCEDE_ESTOQUE/
    // ESTOQUE_MENSAL_NEGATIVO em 'erro' acima — a
    // versão em m² promove a 'erro' só depois que a varredura de saneamento
    // (#464, `GET /estudos/:id/avancado/tipologias`) confirmar vazio para
    // todo estudo em violação.
    const areaUnit = Number(tip.area_privativa_m2 ?? 0);
    let jaAcusouM2Negativo = false;
    for (let mes = 0; mes < vendas.length; mes++) {
      estoque -= vendas[mes];
      if (estoque >= -tol) continue;
      out.push({
        codigo: 'ESTOQUE_MENSAL_NEGATIVO', severidade: 'erro', linha: nome, mes,
        esperado: 0, encontrado: estoque, diferenca: estoque,
        mensagem: `${nome}, mês ${mes + 1}: estoque ficou negativo (${estoque}).`,
      });
      if (areaUnit > 0 && !jaAcusouM2Negativo) {
        jaAcusouM2Negativo = true;
        const estoqueM2 = estoque * areaUnit;
        out.push({
          codigo: 'ESTOQUE_M2_MENSAL_NEGATIVO', severidade: 'alerta', linha: nome, mes,
          esperado: 0, encontrado: estoqueM2, diferenca: estoqueM2,
          mensagem: `${nome}, mês ${mes + 1}: estoque em m² ficou negativo (${estoqueM2.toFixed(2)} m²) — mesma violação de ESTOQUE_MENSAL_NEGATIVO, exposta em m² (#457).`,
        });
      }
      break;
    }
    if (absorcaoCompleta && Math.abs(comprometido - total) <= tol && Math.abs(estoque) > tol) {
      out.push({
        codigo: 'ESTOQUE_FINAL_NAO_ZERA', severidade: 'erro', linha: nome, mes: Math.max(0, prazo - 1),
        esperado: 0, encontrado: estoque, diferenca: estoque,
        mensagem: `${nome}: absorção de 100% não zerou o estoque ao fim do horizonte.`,
      });
      if (areaUnit > 0) {
        const estoqueM2 = estoque * areaUnit;
        out.push({
          codigo: 'ESTOQUE_M2_FINAL_NAO_ZERA', severidade: 'alerta', linha: nome, mes: Math.max(0, prazo - 1),
          esperado: 0, encontrado: estoqueM2, diferenca: estoqueM2,
          mensagem: `${nome}: absorção de 100% não zerou o estoque em m² ao fim do horizonte (${estoqueM2.toFixed(2)} m²) — camada 2 do invariante de conservação (#429).`,
        });
      }
    }
  }
  return out;
}

/**
 * Funding (#355): dívida (`divida`/`financiamento_producao`) não pode ficar
 * negativa nem sobreviver ao horizonte; o fluxo alavancado fecha com fluxo
 * livre + entradas − saídas de TODAS as operações. Equity não tem saldo (é
 * aporte + retorno, sem dívida) — suas séries `saldo` são zeradas por
 * construção e por isso ficam de fora da 1ª checagem.
 *
 * Substitui `validarCapitalStack` (#239, modelo de 4 instrumentos com
 * waterfall): sem waterfall nem prioridades no modelo novo, não há mais
 * "lacuna de funding" a reportar — cada operação roda independente, sem
 * competir por caixa nem checar se ele é suficiente (equity/dívida) ou com
 * gate próprio de caixa (financiamento_producao, dentro do motor).
 *
 * É justamente essa independência que exige a 3ª checagem (**decisão D14** da
 * #355): como `divida` e `equity` pagam sem olhar o caixa — o PMT é capado só
 * pelo saldo devedor, e o retorno do equity é % da receita, haja caixa ou não
 * —, o fluxo alavancado pode mergulhar abaixo de zero sem que nada acuse. O
 * modelo antigo não tinha esse buraco porque o waterfall capava pelo caixa.
 * Segue a planilha (não bloqueia o cálculo) e torna o risco VISÍVEL: severidade
 * `alerta`, mesmo padrão da D5/#335 em `validarCustosDuplicados`.
 */
export function validarFunding(
  calc: FundingCalc,
  fluxoLivreMensal: number[],
  tol: number = TOLERANCIA_PADRAO,
  // #445: OPCIONAL — nenhuma das 8 chamadas existentes no repositório passa
  // `tol` posicionalmente, então acrescentar ao fim não desloca argumento
  // nenhum. Alimenta só a checagem (b); sem ela, (b) simplesmente não roda
  // (as checagens (a) e (c) não precisam de receita).
  receitaLiquidaMensal?: number[],
): Divergencia[] {
  const out: Divergencia[] = [];

  // #446 — HORIZONTE_TRUNCA_FUNDING, antes de qualquer outra checagem.
  //
  // Por que esta invariante existe, e por que ela vem PRIMEIRO: o conserto da
  // #446 tem duas metades, e só uma delas é cálculo. A outra é FIAÇÃO — cada
  // chamador de `calcularFluxo` que também simula funding tem de passar
  // `operacoesFunding` no `FluxoConfig`. Quem esquecer não quebra teste
  // nenhum: o motor devolve um horizonte curto, o funding herda esse
  // horizonte (`fundingDoEstudo`: `const prazo = fluxoLivreMensal.length`) e
  // a operação é cortada EM SILÊNCIO — exatamente o defeito que a #446 fecha,
  // ressuscitado por omissão.
  //
  // Sem isto, o sintoma reaparece como `DIVIDA_FINAL_NAO_ZERA`, que aponta
  // para o lugar errado: acusa a dívida de não quitar quando o que houve foi
  // truncamento. Esta checagem nomeia a causa e é `erro`, não `alerta`,
  // porque o número exibido não corresponde a compromisso nenhum.
  const mesRepasseValor = calc.operacoes.length > 0 ? Math.max(0, fluxoLivreMensal.length - 1) : 0;
  for (const s of calc.operacoes) {
    const nome = s.operacao.nome || s.operacao.tipo;
    // `mesRepasseValor` é o fim do horizonte corrente: para equity e
    // financiamento à produção isso torna a checagem inerte por construção
    // (o último mês deles nunca passa do horizonte), e é o que se quer —
    // quem tem quitação contratual, e portanto é truncável, é a `divida`.
    const ultimo = ultimoMesFunding(s.operacao, mesRepasseValor);
    if (ultimo < fluxoLivreMensal.length) continue;
    out.push({
      codigo: 'HORIZONTE_TRUNCA_FUNDING', severidade: 'erro', linha: nome,
      mes: Math.max(0, fluxoLivreMensal.length - 1),
      esperado: ultimo + 1, encontrado: fluxoLivreMensal.length,
      diferenca: ultimo + 1 - fluxoLivreMensal.length,
      mensagem: `${nome}: a operação vai até o mês ${ultimo + 1}, mas o horizonte tem ${fluxoLivreMensal.length} meses — a série está cortada e o saldo final não corresponde ao compromisso contratual.`,
    });
  }

  for (const s of calc.operacoes) {
    const nome = s.operacao.nome || s.operacao.tipo;
    // #445: o `continue` antigo testava "saldo é todo zero" — verdade para
    // TODA operação de equity (`funding-motor.ts:486`, sem dívida por
    // construção), mas TAMBÉM para uma dívida que nunca desembolsou. O
    // desvio agora é por TIPO, não por saldo: equity ganha diagnóstico
    // próprio; dívida sem desembolso continua pulada (fora do escopo desta
    // issue — ela não tem checagem hoje e não ganha uma aqui).
    if (s.operacao.tipo === 'equity') {
      // (a) RETORNO_EQUITY_NEGATIVO — erro. No modo `resultado_final`
      // (`funding-motor.ts:768`) um `resultadoFinal` negativo produz saída
      // negativa sem clamp. No modo progressivo (`funding-motor.ts:439-486`, decisão #432)
      // há clamp + carry-forward do déficit — não deveria acontecer, mas a
      // checagem cobre os dois modos porque lê `saidas` diretamente, sem
      // presumir qual mecanismo gerou o valor.
      const negativo = s.saidas.findIndex((v) => v < -tol);
      if (negativo >= 0) out.push({
        codigo: 'RETORNO_EQUITY_NEGATIVO', severidade: 'erro', linha: nome, mes: negativo,
        esperado: 0, encontrado: s.saidas[negativo], diferenca: s.saidas[negativo],
        mensagem: `${nome}, mês ${negativo + 1}: retorno de equity negativo — o projeto estaria `
          + 'recebendo do investidor a título de "retorno".',
      });

      // (c) EQUITY_SEM_APORTE — remunera (`pct_retorno` > 0) sem ter
      // aportado (`valor` = 0). Estado espelho do `[revisar]` da migração
      // `029` (`valor > 0`, `pct_retorno = 0`, #445 Fora de escopo) — esta
      // checagem não o alcança, é o caso oposto.
      const pctRetorno = Number(s.operacao.pct_retorno ?? 0);
      const valorAportado = Number(s.operacao.valor ?? 0);
      if (pctRetorno > tol && valorAportado === 0) out.push({
        codigo: 'EQUITY_SEM_APORTE', severidade: 'alerta', linha: nome,
        esperado: 0, encontrado: pctRetorno, diferenca: pctRetorno,
        mensagem: `${nome}: pct_retorno de ${pctRetorno}% configurado com valor aportado igual a zero.`,
      });
      continue;
    }
    if (s.saldo.every((v) => v === 0)) continue; // dívida sem desembolso — fora do escopo desta issue
    const negativo = s.saldo.findIndex((v) => v < -tol);
    if (negativo >= 0) out.push({
      codigo: 'DIVIDA_NEGATIVA', severidade: 'erro', linha: nome, mes: negativo,
      esperado: 0, encontrado: s.saldo[negativo], diferenca: s.saldo[negativo],
      mensagem: `${nome}, mês ${negativo + 1}: saldo da dívida ficou negativo.`,
    });
    const final = s.saldo[s.saldo.length - 1] ?? 0;
    if (Math.abs(final) > tol) out.push({
      codigo: 'DIVIDA_FINAL_NAO_ZERA', severidade: 'erro', linha: nome, mes: Math.max(0, s.saldo.length - 1),
      esperado: 0, encontrado: final, diferenca: final,
      mensagem: `${nome}: dívida termina o horizonte com saldo ${final}.`,
    });
  }

  // (b) RETORNO_EQUITY_EXCEDE_RECEITA — alerta. Leitura MENSAL do teto de
  // 100% de `pct_retorno` (a leitura NOMINAL é a #435). Só operações de
  // equity em modo `permuta_financeira` — o default de `funding-motor.ts:731`
  // quando `modo_retorno` é nulo/ausente, repetido aqui de propósito: sem
  // repetir o default, a operação legada sem `modo_retorno` escaparia da
  // checagem. `resultado_final` fica de fora — é pagamento único no repasse,
  // não uma fração mensal da receita.
  if (receitaLiquidaMensal) {
    const equityProgressivo = calc.operacoes.filter(
      (s) => s.operacao.tipo === 'equity'
        && (s.operacao.modo_retorno ?? 'permuta_financeira') === 'permuta_financeira',
    );
    const meses = equityProgressivo.reduce((m, s) => Math.max(m, s.saidas.length), 0);
    for (let t = 0; t < meses; t++) {
      const somaSaidas = equityProgressivo.reduce((s, op) => s + Number(op.saidas[t] ?? 0), 0);
      const receita = Number(receitaLiquidaMensal[t] ?? 0);
      // Sem retorno a pagar não há o que "exceder": a receita líquida do mês
      // fica negativa nos meses de lançamento (corretagem > recebimento) e,
      // comparada com zero, acusaria um equity zerado. Com retorno positivo o
      // aviso segue válido mesmo contra teto negativo — e a mensagem diz isso.
      if (somaSaidas <= tol) continue;
      if (somaSaidas <= receita + tol) continue;
      out.push({
        codigo: 'RETORNO_EQUITY_EXCEDE_RECEITA', severidade: 'alerta', mes: t,
        esperado: receita, encontrado: somaSaidas, diferenca: somaSaidas - receita,
        mensagem: `Mês ${t + 1}: retorno de equity (permuta financeira) soma `
          + `${somaSaidas.toFixed(2)}, acima da receita líquida do mês (${receita.toFixed(2)}`
          + `${receita < 0 ? ' — negativa: a corretagem do mês supera o recebimento' : ''}).`,
      });
    }
  }

  const nf = calc.noFluxo;
  for (let t = 0; t < nf.fluxoMensal.length; t++) {
    const esperado = Number(fluxoLivreMensal[t] ?? 0) + Number(nf.entradas[t] ?? 0) - Number(nf.saidas[t] ?? 0);
    const encontrado = Number(nf.fluxoMensal[t] ?? 0);
    if (Math.abs(esperado - encontrado) <= tol) continue;
    out.push({
      codigo: 'FLUXO_FUNDING_NAO_RECONCILIA', severidade: 'erro', mes: t,
      esperado, encontrado, diferenca: encontrado - esperado,
      mensagem: `Mês ${t + 1}: fluxo alavancado não reconcilia com fluxo livre e funding.`,
    });
    break;
  }

  // D14: caixa acumulado do projeto DEPOIS do funding. Um só item por estudo —
  // o mês em que mergulha basta para investigar, e um estudo com 40 meses
  // negativos geraria 40 linhas idênticas na Reconciliação.
  const mergulho = nf.fluxoAcumulado.findIndex((v) => Number(v) < -tol);
  if (mergulho >= 0) out.push({
    codigo: 'CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', severidade: 'alerta', mes: mergulho,
    esperado: 0,
    encontrado: Number(nf.fluxoAcumulado[mergulho]),
    diferenca: Number(nf.fluxoAcumulado[mergulho]),
    mensagem: `Mês ${mergulho + 1}: o caixa acumulado fica negativo depois do funding `
      + '— as operações pagam sem checar o caixa do projeto.',
  });

  return out;
}

/**
 * Mês a partir do qual a carteira de um componente que AMORTIZA não pode mais
 * crescer: o mês anterior ao 1º vencimento. Antes dele o saldo capitaliza por
 * desenho quando há juros de tabela.
 *
 * - #850: a carteira própria capitaliza durante a obra e a carência.
 * - #808: `prazo_fixo` e `ate_marco` vencem a 1ª parcela em
 *   `safra + defasagemMeses`; com defasagem maior que 1 (o parcelamento
 *   periódico do legado: "parcelas a cada N meses", decisão do dono) e juros
 *   > 0, os meses até lá capitalizam, e acusar isso era falso positivo.
 */
export function inicioAmortizacao(c: ComponentePagamento, safra: number): number {
  if (c.tipo === 'carteira_pos_marco') return primeiroVencimentoCarteira(c, safra) - 1;
  if (temCalendarioProprio(c)) return vencimentosProprios(c, safra)[0] ?? Infinity;
  if (c.tipo === 'prazo_fixo' || c.tipo === 'ate_marco') return safra + c.defasagemMeses - 1;
  return -Infinity;
}

/** Os vencimentos do componente que traz o próprio calendário. */
function vencimentosProprios(c: ComponentePagamento, safra: number): number[] {
  if (c.tipo === 'ate_marco') return vencimentosAteMarco(c, safra);
  return c.tipo === 'prazo_fixo' ? vencimentosPrazoFixo(c, safra) : [];
}

/** Índice do 1º saldo que cresce em relação ao anterior, contado só a partir de
 *  `inicio` (o mês anterior é o que precisa ser ≥ `inicio`); `-1` se não há. */
export function indiceRessurgimento(
  saldos: { mes: number; saldo: number }[], inicio: number, tol: number = TOLERANCIA_PADRAO,
): number {
  for (let i = 1; i < saldos.length; i++) {
    if (saldos[i - 1].mes < inicio) continue;
    if (saldos[i].saldo > saldos[i - 1].saldo + tol) return i;
  }
  return -1;
}

/**
 * Invariantes do motor de safras/componentes (#232-#237), para os
 * componentes de UMA safra (emenda da #240):
 *
 *  1. soma dos componentes = valor contratado líquido da safra — as
 *     `participacaoPct` de todos os componentes devem somar 100%;
 *  2. saldo de cada componente zera no último vencimento (`carteiraSaldoSafra`);
 *  3. nenhuma carteira volta a crescer depois de decair (defeito do Urbitá).
 *
 * Reporta a PRIMEIRA divergência de cada tipo por componente — não precisa
 * listar todos os meses depois do primeiro erro para localizar a causa.
 */
export function validarComponentesSafra(
  componentes: ComponentePagamento[],
  safra: number,
  valorContratado: number,
  tol: number = TOLERANCIA_PADRAO,
): Divergencia[] {
  const out: Divergencia[] = [];

  const somaPct = componentes.reduce((s, c) => s + c.participacaoPct, 0);
  if (Math.abs(somaPct - 100) > tol) {
    out.push({
      codigo: 'SOMA_COMPONENTES_DIVERGE', severidade: 'erro', safra,
      esperado: 100, encontrado: somaPct, diferenca: somaPct - 100,
      mensagem: `Safra ${safra}: participações somam ${somaPct}%, esperado 100% — a soma dos ` +
        'componentes precisa fechar o valor contratado líquido da safra.',
    });
  }

  for (const c of componentes) {
    if (c.tipo === 'imediato') continue; // paga e encerra no mesmo mês, sem carteira
    const linha = c.rotulo ?? c.tipo;
    let saldos: ReturnType<typeof carteiraSaldoSafra>;
    try {
      saldos = carteiraSaldoSafra(c, safra, valorContratado);
    } catch (e: any) {
      out.push({
        codigo: 'COMPONENTE_INVALIDO', severidade: 'erro', linha, safra,
        esperado: 0, encontrado: NaN, diferenca: NaN,
        mensagem: `Safra ${safra}, ${linha}: ${e?.message ?? 'erro ao calcular a carteira'}.`,
      });
      continue;
    }
    if (saldos.length === 0) continue;

    const ultimo = saldos[saldos.length - 1];
    if (Math.abs(ultimo.saldo) > tol) {
      out.push({
        codigo: 'CARTEIRA_NAO_ZERA', severidade: 'erro', linha, safra, mes: ultimo.mes,
        esperado: 0, encontrado: ultimo.saldo, diferenca: ultimo.saldo,
        mensagem: `Safra ${safra}, ${linha}: saldo não zera no último vencimento ` +
          `(mês ${ultimo.mes}) — sobrou ${ultimo.saldo}.`,
      });
    }

    // #749: o `concentrado` capitaliza juros por desenho até o pagamento único
    // (#234) — o saldo DEVE crescer, e acusá-lo era falso positivo em todo
    // repasse com taxa > 0 (o plano EVI de referência inclusive). A
    // monotonicidade continua valendo para os tipos que amortizam; o
    // `CARTEIRA_NAO_ZERA` acima continua valendo para todos.
    if (c.tipo === 'concentrado') continue;
    // Parcela não mensal: o saldo capitaliza entre um vencimento e outro por
    // desenho, então o que não pode crescer é o saldo de vencimento a vencimento.
    if (temCalendarioProprio(c)) {
      const meses = new Set(vencimentosProprios(c, safra));
      saldos = saldos.filter((s) => meses.has(s.mes));
    }
    const i = indiceRessurgimento(saldos, inicioAmortizacao(c, safra), tol);
    if (i >= 0) {
      out.push({
        codigo: 'CARTEIRA_RESSURGE', severidade: 'erro', linha, safra, mes: saldos[i].mes,
        esperado: saldos[i - 1].saldo, encontrado: saldos[i].saldo,
        diferenca: saldos[i].saldo - saldos[i - 1].saldo,
        mensagem: `Safra ${safra}, ${linha}: carteira cresceu no mês ${saldos[i].mes} ` +
          `(${saldos[i - 1].saldo} → ${saldos[i].saldo}) — defeito do tipo Urbitá, não deveria ocorrer.`,
      });
    }
  }

  return out;
}

/**
 * #269: reconciliação da permuta física — soma, por tipologia do catálogo,
 * a `permuta_quantidade` declarada em todas as linhas de custo
 * `Preço/Permuta física` (#266/#267) do estudo e compara com a `quantidade`
 * total daquela tipologia. Exceder o estoque é ERRO (não premissa agressiva):
 * não existe unidade física para entregar além do que o catálogo produz.
 *
 * `linhasCusto`/`tipologiasCatalogo` são os arrays crus do estudo (mesmo
 * shape de `avancado_linhas_custo`/`avancado_tipologias`), não o `FluxoCalc`
 * — a permuta física não passa pelo fluxo consolidado (#268: é dedução de
 * estoque, não de caixa).
 */
export function validarPermutaFisica(
  linhasCusto: any[],
  tipologiasCatalogo: any[],
  tol: number = TOLERANCIA_PADRAO,
): Divergencia[] {
  const permutadaPorTipologia = quantidadesPermutadas(linhasCusto);

  const out: Divergencia[] = [];
  // #753: linha INCOMPLETA — sem tipologia, ou com quantidade < 1. Não é
  // erro: é o estado natural entre trocar a subcategoria e escolher os dois
  // campos (a tela salva cada um num PATCH próprio), e o backend a aceita
  // desde a #753 — antes recusava com 400 e a linha nunca chegava a existir.
  // Fica como ALERTA para a linha não ser esquecida assim: o motor a ignora
  // por guarda explícita (`reservarPermutasFisicas` pula tipologia nula e
  // quantidade que não é inteiro >= 1), então ela não reserva unidade nenhuma.
  // "Completa" segue o mesmo critério do backend (`validarPermutaFisica`):
  // tipologia presente E quantidade inteira >= 1 — dois validadores do mesmo
  // campo com regras diferentes é a armadilha 14 do CLAUDE.md. A única
  // diferença é o ruído de casa decimal: o backend usa `Number.isInteger`
  // estrito, aqui "inteira" é dentro da tolerância deste módulo (`tol`), como
  // a comparação de estoque logo abaixo — 20,005 é 20 com ruído; 2,5 não é
  // quantidade nenhuma; 0,995 é 1 (o `>= 1` compara o valor ARREDONDADO, como
  // o motor reserva). Num ruído de até `tol` em torno de um inteiro os dois
  // lados do frontend concordam; o backend estrito diverge só nesse ruído, e a
  // coluna é `inteiro` no schema com o PATCH barrando não inteiro — dado legado.
  for (const c of linhasCusto) {
    if (!ePermutaFisica(c)) continue;
    const semTipologia = c.permuta_tipologia_id == null || c.permuta_tipologia_id === '';
    const quantidade = Number(c.permuta_quantidade ?? 0) || 0;
    const inteira = Math.abs(quantidade - Math.round(quantidade)) <= tol;
    if (!semTipologia && inteira && Math.round(quantidade) >= 1) continue;
    const tip = semTipologia ? null : tipologiasCatalogo.find((t) => Number(t.id) === Number(c.permuta_tipologia_id));
    const nome = semTipologia ? 'Permuta física' : (tip?.nome || `tipologia ${c.permuta_tipologia_id}`);
    out.push({
      codigo: 'PERMUTA_FISICA_INCOMPLETA', severidade: 'alerta', linha: nome,
      esperado: 1, encontrado: quantidade, diferenca: quantidade - 1,
      mensagem: semTipologia
        ? 'Permuta física sem tipologia: escolha a tipologia e a quantidade em Custos → Terreno — '
          + 'enquanto isso a linha não reserva unidade nenhuma.'
        : `${nome}: permuta física com quantidade ${quantidade} — informe pelo menos uma unidade; `
          + 'enquanto isso a linha não reserva unidade nenhuma.',
    });
  }
  for (const [id, quantidadePermutada] of permutadaPorTipologia) {
    const tip = tipologiasCatalogo.find((t) => Number(t.id) === id);
    const quantidadeTotal = Number(tip?.quantidade ?? 0);
    if (quantidadePermutada - quantidadeTotal > tol) {
      const nome = tip?.nome || `tipologia ${id}`;
      out.push({
        codigo: 'PERMUTA_FISICA_EXCEDE_ESTOQUE', severidade: 'erro', linha: nome,
        esperado: quantidadeTotal, encontrado: quantidadePermutada,
        diferenca: quantidadePermutada - quantidadeTotal,
        mensagem: `${nome}: ${quantidadePermutada} unidades permutadas excedem as ` +
          `${quantidadeTotal} do catálogo — não existe estoque para entregar.`,
      });
    }
  }
  return out;
}

/** Uma linha de reconciliação de permuta física, por tipologia. */
export interface PermutaFisicaTipologia {
  tipologiaId: number;
  nome: string;
  quantidadeTotal: number;
  quantidadePermutada: number;
  areaPermutada: number;
}

/**
 * #269: área e quantidade permutada por tipologia — a mesma leitura de
 * `linhasCusto` que `validarPermutaFisica` usa, só que para exibição em vez
 * de validação. Única fonte para tela e exportação (CSV/PDF); nenhum dos
 * dois calcula isso de novo. Tipologias sem permuta física não aparecem.
 */
export function permutaFisicaPorTipologia(
  linhasCusto: any[],
  tipologiasCatalogo: any[],
): PermutaFisicaTipologia[] {
  const permutadaPorTipologia = quantidadesPermutadas(linhasCusto);
  const out: PermutaFisicaTipologia[] = [];
  for (const [id, quantidadePermutada] of permutadaPorTipologia) {
    if (quantidadePermutada <= 0) continue;
    const tip = tipologiasCatalogo.find((t) => Number(t.id) === id);
    out.push({
      tipologiaId: id,
      nome: tip?.nome || `tipologia ${id}`,
      quantidadeTotal: Number(tip?.quantidade ?? 0),
      quantidadePermutada,
      areaPermutada: quantidadePermutada * Number(tip?.area_privativa_m2 ?? 0),
    });
  }
  return out;
}

// ── #441: reconciliação de camadas (Catálogo × Premissas) ────────────────

/**
 * #441: mapa `tipo_unidade` (catálogo do Avançado, `schema.json:343`) → a
 * família de permuta física das Premissas (`permuta_fisica_*` residencial /
 * `permuta_fisica_nr_*` não residencial, split desde a #10). O app não tinha
 * esse mapeamento em nenhum lugar — é uma decisão desta issue, testada:
 * `apartamento`/`cobertura` são claramente residenciais; `lote` entra como
 * residencial porque em Loteamento (o produto que usa esse tipo) o lote É a
 * unidade vendável residencial, mesma família de "apartamento", só produto
 * diferente; `loja` é claramente não residencial; `outro` cai em não
 * residencial por default — sem sinal de residencial no nome, tratar como a
 * família "genérica" evita subestimar corretagem/tributos que a EVI aplica
 * de forma diferenciada por família.
 */
const FAMILIA_TIPO_UNIDADE: Record<string, 'residencial' | 'naoResidencial'> = {
  apartamento: 'residencial',
  cobertura: 'residencial',
  lote: 'residencial',
  loja: 'naoResidencial',
  outro: 'naoResidencial',
};

export interface PermutaFisicaFamilia { areaM2: number; quantidade: number; }

/**
 * #441: a permuta física do Catálogo (linhas de custo `Preço/Permuta
 * física`, via `permutaFisicaPorTipologia` — NÃO `unidades_permutadas`, que
 * a #253 retirou do CRUD e vale sempre 0 em estudo novo), repartida entre as
 * duas famílias das Premissas (`FAMILIA_TIPO_UNIDADE`). É a metade "derivar"
 * da decisão do autor (comentário da #441, 2026-08-24): esta função é PURA —
 * não lê nem grava `estudos`, só calcula o que as Premissas DEVERIAM mostrar
 * se derivassem do Catálogo.
 */
export function permutaFisicaDerivadaCatalogo(
  linhasCusto: any[],
  tipologiasCatalogo: any[],
): { residencial: PermutaFisicaFamilia; naoResidencial: PermutaFisicaFamilia } {
  const out = {
    residencial: { areaM2: 0, quantidade: 0 },
    naoResidencial: { areaM2: 0, quantidade: 0 },
  };
  for (const p of permutaFisicaPorTipologia(linhasCusto, tipologiasCatalogo)) {
    const tip = tipologiasCatalogo.find((t) => Number(t.id) === p.tipologiaId);
    const familia = FAMILIA_TIPO_UNIDADE[String(tip?.tipo_unidade || 'apartamento')] ?? 'naoResidencial';
    out[familia].areaM2 += p.areaPermutada;
    out[familia].quantidade += p.quantidadePermutada;
  }
  return out;
}

/**
 * #441: reconciliação ENTRE CAMADAS de um estudo Avançado — Catálogo ×
 * Premissas. Diferente de `validarPermutaFisica` (permutada × estoque,
 * DENTRO do Catálogo) e `validarProduto` (alocado × estoque, permutado × alocado):
 * aqui a pergunta é "o que o Catálogo declara bate com o que as Premissas
 * mostram?". Só se aplica a `nivel_analise === 'avancado'` — o Preliminar
 * não tem Catálogo para comparar contra.
 *
 * Direção Catálogo → Premissas (decisão do autor, 2026-08-22): é o Avançado
 * que tem granularidade de unidade e é onde a permuta física é declarada.
 * Esta função só DIAGNOSTICA — não persiste nada em `estudos` (decisão
 * "derivar, não persistir", comentário da #441, 2026-08-24, motivada pela
 * #452): é a "rede" que impede a divergência de voltar sem ninguém notar,
 * não a reconciliação em si (que precisa de leitura derivada na Proforma,
 * fora do escopo do que este diff entrega — ver o PR).
 *
 * #832 (decisão do autor, saída b): canônico NULO significa "camada inerte",
 * não "zero m²". O Avançado não tem aba Premissas e, pela decisão da #441,
 * não grava esses campos — então nulo é o estado normal de todo Avançado, e
 * compará-lo como 0 acusava falso positivo em todo estudo com permuta física.
 * O alerta só sai quando a Premissa tem valor (dado legado nas duas camadas)
 * e ele diverge do Catálogo.
 */
export function validarReconciliacaoCamadas(
  estudo: any,
  linhasCusto: any[],
  tipologiasCatalogo: any[],
  tol: number = TOLERANCIA_PADRAO,
): Divergencia[] {
  if (estudo?.nivel_analise !== 'avancado') return [];
  const derivado = permutaFisicaDerivadaCatalogo(linhasCusto, tipologiasCatalogo);
  const out: Divergencia[] = [];
  const checar = (familia: 'residencial' | 'naoResidencial', campoCanonico: string, rotulo: string) => {
    const esperado = derivado[familia].areaM2;
    const bruto = estudo?.[campoCanonico];
    if (bruto == null || bruto === '') return; // #832: camada inerte, nada a reconciliar
    const encontrado = Number(bruto);
    if (Math.abs(esperado - encontrado) <= tol) return;
    out.push({
      codigo: 'CAMADAS_DIVERGEM_PERMUTA_FISICA', severidade: 'alerta', linha: rotulo,
      esperado, encontrado, diferenca: encontrado - esperado,
      mensagem: `${rotulo}: o Catálogo declara ${esperado.toFixed(2)} m² de permuta física e as `
        + `Premissas mostram ${encontrado.toFixed(2)} m² — as duas camadas do estudo descrevem `
        + 'projetos diferentes.',
    });
  };
  checar('residencial', 'permuta_fisica_area_canonica', 'Permuta física residencial');
  checar('naoResidencial', 'permuta_fisica_nr_area_canonica', 'Permuta física não residencial');
  return out;
}

/** Uma linha de "unidades não alocadas", por tipologia. */
export interface UnidadeNaoAlocada {
  tipologiaId: number;
  nome: string;
  quantidadeTotal: number;
  naoAlocado: number;
}

/**
 * #340: unidades do catálogo ainda não alocadas em nenhum grupo de Receitas —
 * o banner de aviso em Tipologias (`tela-empreendimento-tipologias.ts`) e o
 * alerta `PRODUTO_SUBALOCADO` de `validarProduto` usam a mesma conta:
 * `total − alocado`. A permuta física não desconta: as unidades permutadas são
 * PARTE das alocadas (é como o motor as lê). Tipologias totalmente alocadas
 * não aparecem.
 */
export function unidadesNaoAlocadasPorTipologia(
  linhasReceita: any[],
  tipologiasCatalogo: any[],
  tol: number = TOLERANCIA_PADRAO,
): UnidadeNaoAlocada[] {
  const out: UnidadeNaoAlocada[] = [];
  for (const tip of tipologiasCatalogo) {
    const id = Number(tip.id);
    const total = Number(tip.quantidade ?? 0);
    const alocado = linhasReceita.reduce((s, linha) =>
      s + (linha.tipologias ?? [])
        .filter((a: any) => Number(a.tipologia_id) === id)
        .reduce((s2: number, a: any) => s2 + Number(a.quantidade ?? 0), 0), 0);
    const naoAlocado = total - alocado;
    if (naoAlocado > tol) {
      out.push({ tipologiaId: id, nome: tip?.nome || `tipologia ${id}`, quantidadeTotal: total, naoAlocado });
    }
  }
  return out;
}

/**
 * #834: estudo Avançado sem imposto declarado. O fluxo sai sem dedução de
 * imposto quando a alíquota do regime escolhido é zero — regime padrão sem
 * `imposto_percentual`, ou RET com alíquota 0. Não é erro de cálculo (o motor
 * fez o que o estudo pediu), mas o resultado fica superestimado pela alíquota
 * inteira, então vira alerta visível na lista de divergências.
 *
 * Imposto ausente (`undefined`: a rota dos parâmetros falhou) não alerta: o
 * estudo não está sem imposto, a tela é que não conseguiu lê-lo.
 */
export function validarImposto(imposto: ImpostoReceita | null | undefined): Divergencia[] {
  if (!imposto) return [];
  const pct = Number(imposto.pct);
  if (imposto.ativo && Number.isFinite(pct) && pct > 0) return [];
  const ret = imposto.regime === 'ret';
  return [{
    codigo: 'IMPOSTO_ZERO',
    severidade: 'alerta',
    linha: ret ? 'RET' : 'Imposto padrão',
    esperado: 0,
    encontrado: 0,
    diferenca: 0,
    mensagem: ret
      ? 'O RET está marcado com alíquota zero: o fluxo sai sem imposto sobre a receita. Informe a alíquota em Custos › Financeiro.'
      : 'O estudo não declara alíquota de imposto: o fluxo sai sem imposto sobre a receita. Informe a alíquota do imposto padrão (ou marque o RET) em Custos › Financeiro.',
  }];
}

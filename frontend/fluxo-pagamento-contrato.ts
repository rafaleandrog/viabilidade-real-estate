/**
 * O contrato de LEITURA de um componente de `fluxo_pagamento.componentes`:
 * os campos que o motor de safras (`fluxo-caixa-motor.ts`) lê direto do
 * componente, sem default, e que portanto precisam estar presentes e serem
 * números do tipo certo para o cálculo fechar.
 *
 * É a fonte ÚNICA dessa regra, de propósito. Quem a usa:
 *  - `validarFluxoPagamento` (`backend/rotas/avancado.ts`), a fronteira de
 *    escrita — recusa com 400 o que o motor não consegue ler;
 *  - `contarConfiguracoesAvancadas` (`auditoria-configuracoes.ts`), o
 *    inventário — conta as linhas JÁ GRAVADAS que violam o contrato, para
 *    medir na instância o que a escrita passou a recusar.
 * Dois validadores com regras diferentes para o mesmo campo foram o achado
 * mais caro da armadilha 14 do `CLAUDE.md`; este módulo existe para não haver
 * um segundo.
 *
 * Por que cada campo:
 *  - `sinalPct` (prazo_fixo, ate_marco): `valor * (sinalPct / 100)` — ausente
 *    vira `NaN` e a receita da safra inteira sai `NaN`;
 *  - `defasagemMeses` (prazo_fixo, ate_marco): o mês de cada parcela é
 *    `safra + defasagemMeses + (k − 1)` e o último recebível do plano soma o
 *    campo — ausente vira `NaN` e o horizonte do fluxo vira
 *    `new Array(NaN)` (`RangeError`); negativo emite parcela ANTES da venda;
 *  - `descontoPct` (imediato): `1 − descontoPct / 100` — ausente vira `NaN`;
 *  - `prazoMeses`, `marcoMes`, `mesPagamento`: as âncoras que já eram
 *    exigidas;
 *  - `carenciaMeses` (carteira_pos_marco, #850): soma no 1º vencimento — ausente
 *    vira `NaN` no horizonte, como `defasagemMeses`;
 *  - `intervaloMeses` e `inicioMes` (ate_marco, opcionais): a parcela que vence a
 *    cada intervalo desde o início da obra. Vão juntos; sem eles, é todo mês a
 *    partir da venda;
 *  - `intervaloMeses` (prazo_fixo, opcional): a parcela trimestral, semestral ou
 *    anual contada da venda. Sem ele, as parcelas são mensais.
 *
 * ⚠️ Fail-closed: `typeof === 'number'`, nunca `Number(v)`. `Number('')` vale
 * 0, `Number('12')` vale 12 — e o motor não converte: `safra + '12'` é
 * concatenação de texto. O que a fronteira aceita é exatamente o que o motor
 * sabe somar.
 *
 * O que NÃO entra: `taxaMensal` (o motor a sobrescreve com a taxa do estudo
 * em todo componente financiado), `rotulo` e `jurosNoMesDaContratacao`
 * (opcionais). Repasse (`concentrado`) com `mesPagamento` anterior à venda
 * também não é recusado aqui — a safra depende do cronograma e da absorção,
 * que a escrita do plano não conhece; o motor paga esse repasse no próprio
 * mês da venda (`componentesEfetivosSafra`).
 */

export const TIPOS_COMPONENTE = ['imediato', 'prazo_fixo', 'ate_marco', 'concentrado', 'carteira_pos_marco'] as const;

function numero(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}
function inteiro(v: unknown): v is number {
  return numero(v) && Number.isInteger(v);
}
/** Os intervalos, em meses, de uma parcela que não é mensal: trimestral, semestral e anual. */
const INTERVALOS_NAO_MENSAIS: readonly unknown[] = [3, 6, 12];

/**
 * O calendário de um `ate_marco` contado do início da obra: o intervalo entre as
 * parcelas (1 é a mensal do plano antigo) e o mês da primeira. `null` é o componente
 * que paga todo mês a partir do seguinte à venda: todo o que foi gravado antes de
 * estes dois campos existirem, e o que os traga incompletos ou fora do domínio.
 */
export function periodicidadeAteMarco(c: unknown): { intervaloMeses: number; inicioMes: number } | null {
  const comp = c as Record<string, unknown> | null | undefined;
  if (comp?.tipo !== 'ate_marco' || (comp.intervaloMeses !== 1 && !INTERVALOS_NAO_MENSAIS.includes(comp.intervaloMeses))) return null;
  if (!inteiro(comp.inicioMes) || comp.inicioMes < 0) return null;
  return { intervaloMeses: comp.intervaloMeses as number, inicioMes: comp.inicioMes };
}

/** O intervalo, em meses, de um `prazo_fixo` trimestral, semestral ou anual; `null` é o mensal. */
export function intervaloPrazoFixo(c: unknown): number | null {
  const comp = c as Record<string, unknown> | null | undefined;
  return comp?.tipo === 'prazo_fixo' && INTERVALOS_NAO_MENSAIS.includes(comp.intervaloMeses) ? comp.intervaloMeses as number : null;
}

/** O componente traz o próprio calendário, e a parcela dele paga os juros de cada mês desde a venda. */
export function temCalendarioProprio(c: unknown): boolean {
  return periodicidadeAteMarco(c) !== null || intervaloPrazoFixo(c) !== null;
}

function percentual(v: unknown): boolean {
  return numero(v) && v >= 0 && v <= 100;
}

/**
 * `null` quando o componente é legível pelo motor; senão a mensagem, que
 * nomeia o tipo e o campo. Não confere a soma das participações — isso é do
 * plano, não do componente.
 */
export function erroComponentePagamento(c: unknown): string | null {
  if (!c || typeof c !== 'object') return 'componente de pagamento tem tipo inválido';
  const comp = c as Record<string, unknown>;
  const tipo = comp.tipo;
  if (typeof tipo !== 'string' || !(TIPOS_COMPONENTE as readonly string[]).includes(tipo)) {
    return 'componente de pagamento tem tipo inválido';
  }
  if (!percentual(comp.participacaoPct)) return 'participacaoPct deve ser um percentual entre 0 e 100';

  if (tipo === 'imediato') {
    if (!percentual(comp.descontoPct)) return 'imediato requer descontoPct entre 0 e 100';
    return null;
  }
  if (tipo === 'concentrado') {
    if (!inteiro(comp.mesPagamento) || comp.mesPagamento < 0) {
      return 'concentrado requer mesPagamento inteiro não negativo';
    }
    return null;
  }
  if (tipo === 'carteira_pos_marco') {
    // #850: o 1º vencimento é `marcoMes + 1 + carenciaMeses` e a última
    // parcela soma `prazoMeses` — os três entram no horizonte do fluxo, então
    // ausente ou fracionário vira `NaN` lá, como nas âncoras dos outros tipos.
    if (!inteiro(comp.marcoMes) || comp.marcoMes < 0) {
      return 'carteira_pos_marco requer marcoMes inteiro não negativo';
    }
    if (!inteiro(comp.carenciaMeses) || comp.carenciaMeses < 0) {
      return 'carteira_pos_marco requer carenciaMeses inteiro não negativo';
    }
    if (!inteiro(comp.prazoMeses) || comp.prazoMeses < 1) {
      return 'carteira_pos_marco requer prazoMeses inteiro maior que zero';
    }
    return null;
  }
  // prazo_fixo e ate_marco: as duas famílias de parcelas
  if (tipo === 'prazo_fixo' && (!inteiro(comp.prazoMeses) || comp.prazoMeses < 1)) {
    return 'prazo_fixo requer prazoMeses inteiro maior que zero';
  }
  if (tipo === 'prazo_fixo' && comp.intervaloMeses !== undefined && intervaloPrazoFixo(comp) === null) {
    return 'prazo_fixo com parcelas não mensais requer intervaloMeses 3, 6 ou 12';
  }
  if (tipo === 'ate_marco' && (!inteiro(comp.marcoMes) || comp.marcoMes < 0)) {
    return 'ate_marco requer marcoMes inteiro não negativo';
  }
  if (tipo === 'ate_marco' && (comp.intervaloMeses !== undefined || comp.inicioMes !== undefined)
    && periodicidadeAteMarco(comp) === null) {
    return 'ate_marco com calendário próprio requer intervaloMeses 1, 3, 6 ou 12 e inicioMes inteiro não negativo';
  }
  if (tipo === 'ate_marco' && inteiro(comp.inicioMes) && comp.inicioMes > (comp.marcoMes as number)) {
    return 'ate_marco requer inicioMes igual ou anterior ao marcoMes';
  }
  if (!percentual(comp.sinalPct)) return `${tipo} requer sinalPct entre 0 e 100`;
  if (!inteiro(comp.defasagemMeses) || comp.defasagemMeses < 0) {
    return `${tipo} requer defasagemMeses inteiro não negativo`;
  }
  return null;
}

/**
 * #850 — o destino do saldo de chaves, gravado no espelho legado
 * (`fluxo_pagamento.repasse`). `null` quando o objeto é aceitável; senão a
 * mensagem.
 *
 * É a fonte ÚNICA desta regra, pelo mesmo motivo do `erroComponentePagamento`
 * acima: `validarFluxoPagamento` (a fronteira de escrita) e
 * `erroFormularioPagamento` (o modal) a chamam, e o leitor do motor
 * (`destinoSaldoChaves`) é fail-closed sobre o mesmo domínio. Três leitores
 * com regras diferentes para o mesmo campo foram o achado mais caro da
 * armadilha 14 do `CLAUDE.md`.
 *
 * Os três campos são opcionais (ausente = 100% banco). Presente, tem de ser
 * NÚMERO — `typeof`, nunca `Number(v)`: `Number('')` vale 0 e mandaria o saldo
 * inteiro para a carteira. Com `pct_banco < 100` a carteira existe, e o prazo
 * passa a ser obrigatório.
 */
export function erroDestinoSaldoChaves(repasse: unknown): string | null {
  // O espelho legado já teve `repasse` como lista (`[{ pct, mesesAposObra }]`)
  // e como `null`; nenhum dos dois carrega o destino, e os dois continuam
  // aceitos sem reinterpretação.
  if (!repasse || typeof repasse !== 'object' || Array.isArray(repasse)) return null;
  const r = repasse as Record<string, unknown>;
  const presente = (k: string) => r[k] !== undefined && r[k] !== null;
  if (presente('pct_banco') && !percentual(r.pct_banco)) {
    return 'repasse.pct_banco (repasse bancário) deve ser um percentual entre 0 e 100 do saldo de chaves';
  }
  if (presente('carteira_parcelas') && (!inteiro(r.carteira_parcelas) || r.carteira_parcelas < 1)) {
    return 'repasse.carteira_parcelas (carteira própria) deve ser um número inteiro de parcelas maior que zero';
  }
  if (presente('carteira_carencia_meses') && (!inteiro(r.carteira_carencia_meses) || r.carteira_carencia_meses < 0)) {
    return 'repasse.carteira_carencia_meses (carência da carteira própria) deve ser um número inteiro de meses, zero ou mais';
  }
  if (presente('pct_banco') && (r.pct_banco as number) < 100 && !presente('carteira_parcelas')) {
    return 'com repasse bancário abaixo de 100%, a carteira própria precisa de repasse.carteira_parcelas';
  }
  return null;
}

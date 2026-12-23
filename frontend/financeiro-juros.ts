// A regra da taxa de tabela do estudo, sem DOM: a tela Financeiro mostra o erro ao
// digitar, e o "Salvar alterações" (`rascunho-gravacao.ts`) não manda taxa inválida.

/**
 * #585 — a taxa de tabela do estudo é válida?
 *
 * ⚠️ **Esta função existe porque a #585 REMOVEU uma validação e precisava
 * devolvê-la.** Enquanto a taxa era do plano, quem barrava taxa negativa era
 * `erroFormularioPagamento` (*"Revisao da #428, B2 — a taxa alimenta TODO
 * componente financiado do plano, e ate aqui nada a validava"*). O campo saiu do
 * modal e a validação saiu junto; sem ela, digitar `-5` aqui aplicava juros
 * NEGATIVOS a todo componente financiado de todo o estudo, sem erro nenhum.
 * Medido pelo caminho real: `parseNumeroBR('-5')` devolve `-5` (o regex de
 * `viab-format.ts` preserva o sinal), `viab-num` não tem piso, e
 * `taxaMensalDeAnual(-5)` devolve `-0,004265…`.
 *
 * A defesa de domínio do motor (`taxaMensalDeAnual`, que devolve `0` para
 * `aa <= -100` em vez de `NaN`) continua onde estava e cobre outra coisa: ela
 * impede o `NaN` de virar `null` no JSON. Ela **não** cobre a faixa
 * `-100 < aa < 0`, que é justamente a que um usuário digita sem querer.
 *
 * `null`/vazio é válido — significa "não configurado", e o motor lê 0.
 */
/**
 * #585: teto do domínio da coluna `estudos.juros_tabela_aa_padrao` —
 * `decimal(5,2)` no `schema.json`, logo 999,99. O mesmo número vive em
 * `TETO_COLUNA_AA` na migração `037` e na guarda do PATCH; os três não
 * compartilham código porque rodam em runtimes diferentes.
 */
export const TETO_JUROS_TABELA_AA = 999.99;

export function erroJurosTabelaEstudo(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  // ⚠️ Não é `Number(v)`. Ele aceita `'0x10'` (→ 16), `'1e3'` (→ 1000), `'  '`
  // (→ 0), `true` (→ 1) e `[]` (→ 0) — nenhum é percentual digitado, e todos
  // acabariam na coluna que governa os juros de todas as linhas. É o mesmo
  // predicado de `percentualEstrito` (backend) e `numeroLimpo` (migração
  // `037`); os três não compartilham código porque rodam em runtimes
  // diferentes, e o que os mantém alinhados é a tabela de entradas exercitada
  // nos três — ver o teste `#585 os três validadores da coluna concordam`.
  if (typeof v === 'number' ? !Number.isFinite(v)
    : typeof v !== 'string' || !/^\s*[+-]?(\d+(\.\d*)?|\.\d+)\s*$/.test(v)) {
    return `Os juros de tabela devem ser um percentual ao ano entre 0 e ${TETO_JUROS_TABELA_AA}.`;
  }
  // #585 (revisor externo, rodada 6): o TETO também é domínio. A coluna é
  // `decimal(5,2)` no `schema.json`, cujo máximo é 999,99 — e a migração `037`
  // já rejeita voto fora dessa faixa. Sem esta linha, `1000` passava pela tela e
  // pelo PATCH e só estourava no INSERT do Postgres: o usuário via um 500 em vez
  // de "taxa inválida", e o erro chegava sem nome. Validar só o piso é validar
  // metade do domínio.
  const num = Number(v);
  if (num < 0 || num > TETO_JUROS_TABELA_AA) {
    return `Os juros de tabela devem ser um percentual ao ano entre 0 e ${TETO_JUROS_TABELA_AA}.`;
  }
  return null;
}

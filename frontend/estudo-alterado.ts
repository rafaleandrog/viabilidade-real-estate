// ─────────────────────────────────────────────────────────────────────────
// O canal de edição do estudo Avançado: `viab:estudo-alterado`.
//
// Toda tela do Avançado que grava algo que o cálculo do estudo lê avisa,
// DEPOIS de o servidor confirmar, quais partes mudaram. Quem escuta é o
// contexto do estudo (`estudo-avancado-contexto.ts`), que relê o estudo e
// refaz o cálculo uma vez (inteiro: o servidor muda mais do que a parte
// avisada — ver o topo daquele arquivo). O número muda depois de cada
// gravação: rascunho não salvo não sai daqui, e gravação recusada (`erro` na
// resposta) também não.
//
// O que a pessoa digitou e não salvou não passa por aqui: mora no rascunho do
// estudo (`premissas-rascunho.ts`). O "Salvar alterações" avisa uma vez, no fim,
// com as partes de tudo o que gravou (`tela-estudo.ts`).
//
// A emissão é `avisarSeGravou(this, partes, await gravar(...))`, embrulhando a
// própria chamada de gravação: ela não emite sem a resposta da gravação. Que
// nenhuma gravação fique de fora não é garantia do tipo — é a trava
// `frontend/estudo-alterado.test.ts`, que confere, tela por tela, que toda
// chamada de gravação está embrulhada e com `await`, e varre o frontend
// versionado atrás de arquivo que grave pela API fora do canal sem motivo
// declarado.
// ─────────────────────────────────────────────────────────────────────────

/** Nome do evento. Borbulha e atravessa shadow roots (`composed`). */
export const EVENTO_ESTUDO_ALTERADO = 'viab:estudo-alterado';

/**
 * As partes do estudo que o contexto carrega e que uma gravação pode mudar.
 * Curvas e benchmarks são cadastros globais do Painel, não do estudo: nenhuma
 * tela do estudo os grava.
 */
export type ParteEstudo =
  | 'estudo' | 'cronograma' | 'parametros' | 'tipologias'
  | 'receitas' | 'custos' | 'funding';

export const PARTES_ESTUDO: readonly ParteEstudo[] = [
  'estudo', 'cronograma', 'parametros', 'tipologias', 'receitas', 'custos', 'funding',
];

export interface DetalheEstudoAlterado {
  /** O que mudou, sem repetição. */
  partes: ParteEstudo[];
}

/**
 * Emite `viab:estudo-alterado` a partir de `origem` quando `resposta` é de uma
 * gravação aceita, e devolve a resposta intacta — a tela segue tratando-a como
 * antes. Gravação aceita é a que não traz `erro`, a mesma régua que as telas
 * já usam (`if (res?.erro) …`). Uma exceção da chamada não chega aqui.
 *
 * `partes` exige ao menos uma parte: uma emissão que não diz o que mudou não
 * serviria ao contexto, e o tipo barra o esquecimento na compilação.
 */
export function avisarSeGravou<T>(
  origem: EventTarget,
  partes: readonly [ParteEstudo, ...ParteEstudo[]],
  resposta: T,
): T {
  const r = resposta as { erro?: unknown } | null | undefined;
  if (!(r && r.erro)) {
    const detalhe: DetalheEstudoAlterado = { partes: [...new Set(partes)] };
    origem.dispatchEvent(new CustomEvent<DetalheEstudoAlterado>(EVENTO_ESTUDO_ALTERADO, {
      detail: detalhe, bubbles: true, composed: true,
    }));
  }
  return resposta;
}

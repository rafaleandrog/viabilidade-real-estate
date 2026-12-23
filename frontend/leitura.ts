// Falha de leitura não é lista vazia. `urbiVerso.api` LANÇA em resposta não-2xx e sem rede (docs do
// SDK, `overview.md`), e quem trata isso é o `catch` de cada tela. A conferência abaixo cobre a
// resposta que chegar RESOLVIDA com `{ erro }`. Nos dois casos a tela diz que não leu, em vez de
// convidar a cadastrar de novo.
import { html, type TemplateResult } from 'lit';

/** Alguma das respostas é um erro. Rejeição do `api()` é o `catch` de quem chama. */
export const algumaFalhou = (...respostas: any[]): boolean => respostas.some((r) => !!r?.erro);

/** `oQue` completa a frase: "os estudos", "os produtos do estudo". */
export const avisoLeitura = (oQue: string): TemplateResult => html`
  <urbi-banner class="falha-leitura" variante="alerta">Não foi possível ler ${oQue}. Recarregue a página para tentar de novo.</urbi-banner>`;

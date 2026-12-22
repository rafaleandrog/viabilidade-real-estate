// Falha de leitura não é lista vazia. `urbiVerso.api` RESOLVE `{ erro: true }` em resposta não-2xx
// (e só lança sem rede): quem lê `res?.dados || []` publica "Nenhum estudo ainda" para quem tem
// estudos, e convida a cadastrar tudo de novo. A tela que não leu mostra este aviso no lugar.

import { html, type TemplateResult } from 'lit';

/** Alguma das respostas é um erro. Rejeição do `api()` é o `catch` de quem chama. */
export const algumaFalhou = (...respostas: any[]): boolean => respostas.some((r) => !!r?.erro);

/** `oQue` completa a frase: "os estudos", "os produtos do estudo". */
export const avisoLeitura = (oQue: string): TemplateResult => html`
  <urbi-banner class="falha-leitura" variante="alerta">Não foi possível ler ${oQue}. Recarregue a página para tentar de novo.</urbi-banner>`;

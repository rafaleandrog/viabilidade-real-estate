// Falha de leitura não é lista vazia. `urbiVerso.api` LANÇA em resposta não-2xx e sem rede (docs do
// SDK, `overview.md`); a resposta também pode chegar RESOLVIDA com `{ erro }`. Nos dois casos a tela
// diz o que não leu e por quê, e oferece "Tentar de novo", em vez de convidar a cadastrar de novo.
//
// O aviso é um só no app inteiro, e fica na tela até a leitura dar certo. Ele é de LEITURA: gravação
// que falhou tem a mensagem dela, na notificação de quem grava.
import { html, type TemplateResult } from 'lit';

/**
 * O que não foi lido ("os custos do estudo") e o motivo, quando o servidor ou a rede deram um.
 * `naConta`: as leituras vieram, e a conta com elas é que quebrou; o aviso não a chama de leitura.
 */
export interface FalhaLeitura { oQue: string; motivo: string; naConta?: true }

/** Alguma das respostas é um erro. Rejeição do `api()` é o `catch` de quem chama, ou `semLancar`. */
export const algumaFalhou = (...respostas: any[]): boolean => respostas.some((r) => !!r?.erro);

/**
 * O motivo de uma exceção (`message`) ou de uma resposta `{ erro, mensagem }`. A rede e o servidor já chegam
 * traduzidos (`erro-api.ts`), como `Error`; outro nome (`TypeError`) é defeito de programa, em inglês: não vai à tela.
 */
const motivoDe = (r: any): string => (r instanceof Error && r.name !== 'Error' ? '' : String(r?.mensagem ?? r?.message ?? '').trim());

/** A leitura que lança, ou volta sem corpo, vira a resposta `{ erro, mensagem }`: assim dá para dizer QUAL falhou. */
export const semLancar = (leitura: Promise<any>): Promise<any> =>
  leitura.then((r) => r ?? { erro: true, mensagem: '' }, (e: any) => ({ erro: true, mensagem: motivoDe(e), status: e?.status, codigo: e?.codigo }));

/** Uma falha só, de uma exceção ou de uma resposta. */
export const falhaDe = (oQue: string, causa?: any): FalhaLeitura => ({ oQue, motivo: motivoDe(causa) });

/** A conta que quebrou. O motivo é erro de programa, em inglês: vai para o console de quem chama, não para a tela. */
export const falhaNaConta = (oQue: string): FalhaLeitura => ({ oQue, motivo: '', naConta: true });

/**
 * As leituras que falharam, numa falha só: "os custos e as tipologias". Mais de duas, `geral` ("os
 * dados de Custos"). `null` = todas deram certo. O motivo é o da primeira que trouxe um; sem rede,
 * todas trazem o mesmo.
 */
export function falhaDasLeituras(geral: string, leituras: readonly (readonly [string, any])[]): FalhaLeitura | null {
  const falhas = leituras.filter(([, r]) => !!r?.erro);
  if (falhas.length === 0) return null;
  const nomes = [...new Set(falhas.map(([oQue]) => oQue))];
  return {
    oQue: nomes.length > 2 ? geral : nomes.join(' e '),
    motivo: falhas.map(([, r]) => motivoDe(r)).find(Boolean) ?? '',
  };
}

/** "Não foi possível ler os custos do estudo. Sem conexão com a internet." */
export function textoDaFalha(falha: FalhaLeitura): string {
  const frase = falha.motivo && falha.motivo[0].toUpperCase() + falha.motivo.slice(1);
  const motivo = frase && !/[.!?…]$/.test(frase) ? `${frase}.` : frase;
  return `Não foi possível ${falha.naConta ? 'calcular' : 'ler'} ${falha.oQue}.${motivo ? ` ${motivo}` : ''}`;
}

/**
 * Sai do botão e sobe até a casca do estudo (`tela-preliminar.ts`, `tela-avancado.ts`), que relê o
 * que ELA não conseguiu ler (a faixa do topo e os sinais das etapas): um clique resolve os dois.
 */
export const EVENTO_TENTAR_DE_NOVO = 'viab:tentar-de-novo';

/**
 * O botão do aviso. `tentar` é obrigatório: aviso sem saída manda recarregar a página, que joga
 * fora o que a pessoa digitou.
 */
export const botaoTentarDeNovo = (tentar: () => unknown): TemplateResult => html`<urbi-botao slot="acao"
  class="tentar-de-novo" variante="secundario" pequeno icone="fa-solid fa-rotate" @click=${(e: Event) => {
    e.currentTarget?.dispatchEvent(new CustomEvent(EVENTO_TENTAR_DE_NOVO, { bubbles: true, composed: true }));
    void tentar();
  }}>Tentar de novo</urbi-botao>`;

/** O que está na tela veio de antes da falha: a releitura não apaga o que já estava lido nem o digitado. */
export const LEITURA_ANTERIOR = 'O que está na tela é da última leitura.';

/** `complemento` diz o que a falha muda na tela, quando não é óbvio. */
export const avisoLeitura = (falha: FalhaLeitura, tentar: () => unknown, complemento = ''): TemplateResult => html`
  <urbi-banner class="falha-leitura" variante="alerta">${textoDaFalha(falha)}${complemento ? ` ${complemento}` : ''}${botaoTentarDeNovo(tentar)}</urbi-banner>`;

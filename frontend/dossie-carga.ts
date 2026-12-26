// Os complementos do dossiê que as telas de resultado NÃO carregam sozinhas — Apelo Comercial
// (só no Preliminar), cenários salvos e análise de mercado (só no Avançado) —, lidos pelas MESMAS
// rotas que as abas respectivas usam (`buscarApelo`, `listarCenarios`, `buscarAnaliseMercado`).
// Nenhuma rota nova.
//
// Cada complemento falha sozinho: uma rota fora do ar tira a SEÇÃO correspondente do dossiê, e não
// o documento inteiro — quem exporta é avisado do que ficou de fora e por quê.
import { buscarApelo, listarCenarios, buscarAnaliseMercado } from './viabilidade-api.js';
import { falhaDe, semLancar, textoDaFalha } from './leitura.js';

async function ler<T>(rotulo: string, rota: () => Promise<any>, extrair: (res: any) => T, vazio: T): Promise<T> {
  const res = await semLancar(rota());
  if (!res?.erro) return extrair(res);
  console.error(`[viabilidade] dossiê: ${rotulo} não carregou`, res.mensagem);
  (globalThis as any).urbiVerso?.notificar?.(`${textoDaFalha(falhaDe(rotulo, res))} O dossiê saiu sem essa parte: exporte de novo para incluí-la.`, 'alerta');
  return vazio;
}

/** `res.apelo` de `GET /estudos/:id/apelo-comercial`, ou `null`. */
export const carregarApelo = (estudoId: number): Promise<any | null> =>
  ler('o Apelo Comercial', () => buscarApelo(estudoId), (res) => res?.apelo ?? null, null);

/** Os dois complementos do dossiê do Avançado, lidos em paralelo. O Apelo Comercial não entra
 *  (#1049): a página saiu do Avançado, e o dossiê não traz o que a tela não mostra. */
export async function carregarComplementosAvancado(estudoId: number): Promise<{
  cenarios: any[]; mercado: { analise: any; regiao: any; localidade?: string } | null;
}> {
  const [cenarios, mercado] = await Promise.all([
    ler('os cenários salvos', () => listarCenarios(estudoId), (res) => (res?.dados || []) as any[], [] as any[]),
    ler('a análise de mercado', () => buscarAnaliseMercado(estudoId),
      (res) => ({ analise: res?.analise ?? null, regiao: res?.regiao ?? null, localidade: String(res?.localidade ?? '') }), null),
  ]);
  return { cenarios, mercado };
}

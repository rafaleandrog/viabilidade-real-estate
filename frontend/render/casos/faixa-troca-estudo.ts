// Caso de render: a faixa do Avançado ao trocar de estudo, sair da tela e voltar.
//
// `viab-tela-avancado` de verdade, com dois estudos na API do caso: o segundo tem o
// preço 20% maior e só responde quando a sonda manda. A sonda confere que:
//   1. trocado o estudo, e antes de o novo chegar, a faixa não mostra número do
//      anterior: sai "—", com a dica de que está calculando;
//   2. chegado o novo, ela mostra o número dele;
//   3. fora da árvore não sobra inscrição no contexto nem carga; uma gravação feita
//      nesse meio-tempo é relida ao voltar.
//
// Apagar o `inscrever` ou o cancelamento em `tela-avancado.ts`, ou ler o estado sem
// conferir o estudo, deixa este caso vermelho.

import '../../tela-avancado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { avisarSeGravou } from '../../estudo-alterado.js';
import { esperarAte, lerFaixa, pausa } from './faixa-apoio.js';

const OUTRO = ESTUDO_AVANCADO.id + 1;
let el: any;
let soltar: () => void = () => {};
let chamadas: string[] = [];
let fator = 1.2;

export const caso = {
  nome: 'faixa-troca-estudo',
  exigir: [{ seletor: 'urbi-hospedeiro.faixa-indicadores urbi-kpi', minimo: 4 }],
  async montar(raiz: HTMLElement): Promise<void> {
    chamadas = []; fator = 1.2;
    const porta = new Promise<void>((r) => { soltar = r; });
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      chamadas.push(rota);
      const doOutro = rota.startsWith(`/estudos/${OUTRO}`);
      if (doOutro) await porta;
      const dados = respostasEstudoAvancado(true);
      if (doOutro) {
        dados.estudo = { ...dados.estudo, id: OUTRO };
        for (const g of dados.receitas.dados) g.tipologias = (g.tipologias ?? []).map((t: any) => ({ ...t, preco_m2: t.preco_m2 * fator }));
      }
      return structuredClone(respostaDaRota(rota.replace(`/estudos/${OUTRO}`, `/estudos/${ESTUDO_AVANCADO.id}`), dados)) ?? { dados: [] };
    };
    el = document.createElement('viab-tela-avancado');
    el.estudo = { ...ESTUDO_AVANCADO };
    el.podeEditar = true;
    el.status = 'rascunho';
    el.aba = 'resumo';
    raiz.appendChild(el);
    await esperarAte(() => lerFaixa(el).valores.resultado !== '—');
  },
  async medir(raiz: HTMLElement) {
    const ler = () => lerFaixa(el);
    const primeiro = ler();
    el.estudo = { ...ESTUDO_AVANCADO, id: OUTRO };
    await el.updateComplete;
    await pausa(60);
    const esperando = ler();
    soltar();
    await esperarAte(() => ler().valores.resultado !== '—');
    const segundo = ler();

    const inscritosDentro = el.contexto._inscritos.size;
    el.remove();
    const inscritosFora = el.contexto._inscritos.size;
    fator = 1.5;
    const marca = chamadas.length;
    // Uma gravação com a tela fora da árvore não busca nada…
    avisarSeGravou(el, ['receitas'], { id: 1 });
    await pausa(60);
    const buscasFora = chamadas.length - marca;
    raiz.appendChild(el);
    // …e a gravação feita logo depois de voltar chega à faixa.
    await el.updateComplete;
    avisarSeGravou(el, ['receitas'], { id: 1 });
    await esperarAte(() => ler().valores.resultado !== segundo.valores.resultado);
    return { primeiro, esperando, segundo, inscritosDentro, inscritosFora, buscasFora, inscritosDeVolta: el.contexto._inscritos.size, deVolta: ler() };
  },
};

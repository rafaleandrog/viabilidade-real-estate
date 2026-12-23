// Caso de render: o atalho "Ver em Terrenos" de um estudo leva a `/terrenos/{id}`. O app inteiro
// (`app-viabilidade`) lê a rota; o Painel espera a lista e abre o terreno.

// Sem extensão de propósito: depois de um build, `frontend/index.js` existe e é o pacote gerado, não esta fonte.
import '../../index';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe, montarCaso } from './painel-terrenos-regularizacao.js';
import { assentar } from './painel-terrenos-parametros.js';

export const caso = {
  nome: 'painel-terrenos-rota',
  exigir: [{ seletor: 'app-viabilidade', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, 'urbi-banner.variante', 'urbi-botao.icone'],
  montar: montarCaso('ok'),
  async medir(raiz: HTMLElement) {
    const u = (globalThis as any).urbiVerso;
    const avisos: string[] = [];
    u.notificar = (m: string) => { avisos.push(m); };
    let ouvir: (s: string) => void = () => {};
    let atual = '';
    u.subRota = () => atual;
    u.escutarRota = (f: (s: string) => void) => { ouvir = f; return () => {}; };
    let app: any;
    const painel = () => app.shadowRoot.querySelector('viab-tela-dashboard');
    const esperar = async () => { for (let i = 0; i < 3; i++) { await app.updateComplete; await assentar(painel()); } };
    const entrar = async (rota: string) => {
      atual = rota;
      app = document.createElement('app-viabilidade');
      raiz.replaceChildren(app);
      await esperar();
    };
    const ir = async (rota: string) => { ouvir(rota); await esperar(); };
    const aberto = () => {
      const cartao = painel().shadowRoot.querySelector('#detalhe-terreno urbi-card');
      return cartao?.titulo ?? cartao?.getAttribute('titulo') ?? '';
    };
    await entrar('/terrenos');
    const semId = aberto();
    await entrar('/terrenos/7');
    const aoAbrir = aberto();
    const avisosAoAbrir = [...avisos];
    await ir('/terrenos/999');
    const fora = aberto();
    await ir('/terrenos/3');
    const depois = aberto();
    return { aoAbrir, avisosAoAbrir, depois, fora, avisos, semId };
  },
};

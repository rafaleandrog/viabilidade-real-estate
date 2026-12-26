// Caso de render: a sub-rota `/empresas` abre a aba Empresas do Painel, e escolher a aba navega para ela.
// Monta a raiz do app, que é quem lê a sub-rota.

// `.ts` de propósito: com o build no disco, `index.js` é o pacote gerado, que pode ser de código antigo.
import '../../index.ts';

const esperar = () => new Promise((r) => setTimeout(r, 0));

export const caso = {
  nome: 'empresas-rota',
  exigir: [{ seletor: '.nova-empresa', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir', 'urbi-botao.icone', 'urbi-botao.variante',
    'urbi-linha.gap', 'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-prosa.papel',
    'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const g = globalThis as any;
    g.__navegou = [];
    g.urbiVerso.api = async () => ({ dados: [], total: 0 });
    g.urbiVerso.contexto = () => ({ nivel: 'escrita', roles: [], carregado: true });
    g.urbiVerso.subRota = () => '/empresas';
    g.urbiVerso.escutarRota = (fn: (sub: string) => void) => { g.__rota = fn; return () => {}; };
    g.urbiVerso.navegarSub = (sub: string) => { g.__navegou.push(sub); };
    const el = document.createElement('app-viabilidade') as any;
    raiz.appendChild(el);
    await el.updateComplete; await esperar(); await el.updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = raiz.querySelector('app-viabilidade') as any;
    const painel = () => el.shadowRoot.querySelector('viab-tela-dashboard') as any;
    const aberta = painel().aba;
    const tela = !!painel().shadowRoot.querySelector('viab-tela-empresas');
    painel().shadowRoot.querySelector('urbi-abas').dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: 'empresas' } }));
    // Trocar de rota remonta a aba: vai numa segunda raiz, para a que o harness mede ficar como montou.
    const outra = document.createElement('app-viabilidade') as any;
    raiz.appendChild(outra);
    await outra.updateComplete;
    const ir = async (sub: string) => { g.__rota(sub); await esperar(); await outra.updateComplete; return outra.shadowRoot.querySelector('viab-tela-dashboard').aba; };
    const pelaRota = [await ir('/'), await ir('/empresas')];
    outra.remove();
    return { aberta, tela, navegou: g.__navegou, pelaRota };
  },
};

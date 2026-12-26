// Caso de render: a aba Empresas sem nenhuma, para quem pode criar; a leitura que falhou; e o nível no app
// que chega depois da lista.

import '../../tela-empresas.js';

const esperar = () => new Promise((r) => setTimeout(r, 0));

export const caso = {
  nome: 'empresas-vazio',
  exigir: [{ seletor: '.nova-empresa', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-botao.icone', 'urbi-botao.variante', 'urbi-estado-vazio.icone', 'urbi-estado-vazio.mensagem', 'urbi-estado-vazio.submensagem', 'urbi-linha.gap', 'urbi-linha.justificar',
    'urbi-linha.quebrar', 'urbi-prosa.papel',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const g = globalThis as any;
    g.urbiVerso.contexto = () => ({ nivel: 'escrita', roles: [] });
    g.urbiVerso.api = async () => ({ dados: [], total: 0 });
    const el = document.createElement('viab-tela-empresas') as any;
    raiz.appendChild(el);
    await el.updateComplete; await esperar(); await el.updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = raiz.querySelector('viab-tela-empresas') as any;
    const v = el.shadowRoot.querySelector('urbi-estado-vazio');
    const vazio = [v.getAttribute('mensagem'), v.getAttribute('submensagem')];
    const certa = g.urbiVerso.api;
    g.urbiVerso.api = async () => { throw new Error('O servidor não respondeu.'); };
    const outra = document.createElement('viab-tela-empresas') as any;
    raiz.appendChild(outra);
    await outra.updateComplete; await esperar(); await outra.updateComplete;
    const falha = outra.shadowRoot.querySelector('.falha-leitura')?.textContent.replace(/\s+/g, ' ').trim();
    const convite = !!outra.shadowRoot.querySelector('urbi-estado-vazio, .nova-empresa');
    g.urbiVerso.api = certa;
    outra.shadowRoot.querySelector('.tentar-de-novo').click();
    await esperar(); await outra.updateComplete;
    const releu = !!outra.shadowRoot.querySelector('urbi-estado-vazio');
    outra.remove();
    // O nível chega depois da lista, e muda com a tela aberta: só o evento da plataforma avisa.
    const contexto = g.urbiVerso.contexto;
    const ver = (t: any) => [!!t.shadowRoot.querySelector('urbi-loading'), !!t.shadowRoot.querySelector('.nova-empresa')];
    const avisar = async (t: any, ctx: any) => { g.urbiVerso.contexto = () => ctx; window.dispatchEvent(new CustomEvent('urbi:contexto-app', { detail: ctx })); await t.updateComplete; return ver(t); };
    g.urbiVerso.contexto = () => ({ nivel: null, roles: [], carregado: false });
    const tarde = document.createElement('viab-tela-empresas') as any;
    raiz.appendChild(tarde);
    await tarde.updateComplete; await esperar(); await tarde.updateComplete;
    const nivel = [ver(tarde), await avisar(tarde, { nivel: 'escrita', roles: [], carregado: true }), await avisar(tarde, { nivel: 'leitura', roles: [], carregado: true })];
    tarde.remove();
    g.urbiVerso.contexto = contexto;
    el.requestUpdate(); await el.updateComplete;
    return { vazio, falha, convite, releu, nivel };
  },
};

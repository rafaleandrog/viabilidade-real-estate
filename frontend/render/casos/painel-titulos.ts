// Caso de render: o título da página em cada uma das cinco abas do Painel.
//
// Monta um Painel só e troca de aba, como quem usa a tela. Lê o que chegou ao
// `urbi-shell-page` e os títulos de dentro de cada aba, para a página não dizer
// a mesma coisa duas vezes.

import '../../tela-dashboard.js';
import '../../viabilidade-config-benchmarks.js';
import '../../viabilidade-config-curvas.js';
import '../../viabilidade-config-mercado.js';
import { forcarEstado } from './dados.js';

export interface TituloDaAba { aba: string; rotulo: string; titulo: string | null; conteudo: string | null; internos: string[] }

const assentar = async (el: any) => {
  for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 0)); await el.updateComplete; }
};

export const caso = {
  nome: 'painel-titulos',
  // A medição termina na última aba, e o stub de `urbi-abas` não reproduz `ativa`:
  // a âncora prova que o Painel foi montado.
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-abas.expandir',
    'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async () => ({ dados: [] });
    const el = document.createElement('viab-tela-dashboard');
    forcarEstado(el, { aba: 'estudos' });
    raiz.appendChild(el);
    const ancora = document.createElement('div');
    ancora.id = 'ancora-painel';
    ancora.textContent = 'Painel';
    raiz.appendChild(ancora);
    await assentar(el);
  },
  async medir(raiz: HTMLElement): Promise<TituloDaAba[]> {
    const el = raiz.querySelector('viab-tela-dashboard') as any;
    const saida: TituloDaAba[] = [];
    const rotulos: { id: string; label: string }[] = el.shadowRoot.querySelector('urbi-abas').abas;
    for (const { id, label } of rotulos) {
      el.aba = id;
      await assentar(el);
      const conteudo = el.shadowRoot.querySelector('urbi-hospedeiro[slot]');
      const internos = [conteudo, ...(conteudo?.querySelectorAll('*') ?? [])]
        .flatMap((e: any) => [...(e?.shadowRoot ?? e)?.querySelectorAll('h1, h2, h3') ?? []])
        .map((h: any) => h.textContent.replace(/\s+/g, ' ').trim());
      saida.push({
        aba: id, rotulo: label,
        titulo: el.shadowRoot.querySelector('urbi-shell-page').getAttribute('titulo'),
        conteudo: conteudo?.getAttribute('slot') ?? null,
        internos: [...new Set<string>(internos)],
      });
    }
    return saida;
  },
};

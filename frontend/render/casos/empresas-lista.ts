// Caso de render: a aba Empresas do Painel com Empresas — cartões, números alinhados, menu,
// criar, editar e excluir; e o que quem só lê vê. A geometria é a dos primitivos (`aplicarGeometria`).

import '../../tela-empresas.js';
import { aplicarGeometria } from './geometria-real.js';

const NOME_LONGO = 'Incorporadora Parque das Águas Claras Participações e Empreendimentos S.A.';
export const EMPRESAS = [
  { id: 1, nome: NOME_LONGO, descricao: 'Estudos da zona norte com sócio local, incluindo os que dependem de desapropriação', autor_nome: 'Maria Aparecida', criado_em: '2026-12-01T12:00:00Z', estudos_alocados: 120, estudos_aprovados: 48 },
  { id: 2, nome: 'Sul', descricao: null, autor_nome: 'Ana', criado_em: '2026-12-02T12:00:00Z', estudos_alocados: 1, estudos_aprovados: 0 },
  { id: 3, nome: 'Vazia', descricao: null, autor_nome: null, criado_em: null, estudos_alocados: 0, estudos_aprovados: 0 },
];
const esperar = () => new Promise((r) => setTimeout(r, 0));

export const caso = {
  nome: 'empresas-lista',
  exigir: [{ seletor: 'urbi-card[data-empresa]', minimo: 3 }],
  aceitaNaoReproduzido: [
    'urbi-avatar.icone', 'urbi-avatar.nome', 'urbi-avatar.tamanho', 'urbi-botao.ariaLabel', 'urbi-botao.icone',
    'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.clicavel', 'urbi-grid.expandir', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-linha.gap',
    'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-prosa.papel', 'urbi-prosa.truncar',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const g = globalThis as any;
    g.__api = []; g.__avisos = []; g.__nivel = 'escrita';
    g.urbiVerso.contexto = () => ({ nivel: g.__nivel, roles: [] });
    g.urbiVerso.notificar = (m: string) => { g.__avisos.push(m); };
    g.urbiVerso.api = async (rota: string, op: any = {}) => {
      g.__api.push([op.method ?? 'GET', rota, op.body ? JSON.parse(op.body) : null]);
      return rota.endsWith('/remover') ? { ok: true, estudos_desalocados: 120 } : { dados: structuredClone(EMPRESAS), total: 3 };
    };
    const el = document.createElement('viab-tela-empresas') as any;
    raiz.appendChild(el);
    await el.updateComplete; await esperar(); await el.updateComplete;
    // O medidor da lista responde depois do quadro, e troca a disposição do cartão.
    await new Promise((r) => setTimeout(r, 60)); await el.updateComplete;
    aplicarGeometria(el.shadowRoot);
  },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = raiz.querySelector('viab-tela-empresas') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const x = (n: Element) => Math.round(n.getBoundingClientRect().left * 10) / 10;
    const cartoes = [...sr.querySelectorAll('urbi-card[data-empresa]')] as HTMLElement[];
    const geometria = cartoes.map((c) => {
      const k = c.getBoundingClientRect(); const nome = c.querySelector('[data-campo="nome"]')!;
      const menu = c.querySelector('.cartao-menu')!.getBoundingClientRect();
      const bloco = c.querySelector('[data-numero="estudos"]')!.parentElement!.getBoundingClientRect();
      // Borda direita do número e a do rótulo, contra a da coluna deles.
      const sobras = [...c.querySelectorAll('[data-numero]')].flatMap((n) => [...n.querySelectorAll('urbi-prosa')]
        .map((p) => { const r = document.createRange(); r.selectNodeContents(p); return Math.round(n.getBoundingClientRect().right - r.getBoundingClientRect().right); }));
      return {
        sobras, inicioDosNumeros: (bloco.left - k.left) / k.width, passo: x(c.querySelector('[data-numero="aprovados"]')!) - x(c.querySelector('[data-numero="estudos"]')!), larguraDoBloco: bloco.width,
        estudos: x(c.querySelector('[data-numero="estudos"]')!), aprovados: x(c.querySelector('[data-numero="aprovados"]')!),
        foto: x(c.querySelector('urbi-avatar')!), nomeAltura: Math.round(nome.getBoundingClientRect().height),
        nomeLargura: Math.round(nome.getBoundingClientRect().width),
        empilhado: c.querySelector('[data-numero="estudos"]')!.getBoundingClientRect().top >= nome.getBoundingClientRect().bottom,
        menuDentro: menu.width > 0 && menu.left >= k.left && menu.right <= Math.min(k.right, innerWidth) + 0.5,
      };
    });
    const textos = cartoes.map((c) => [...c.querySelectorAll('[data-numero] strong')].map((n) => n.textContent));
    const links = cartoes.map((c) => c.hasAttribute('clicavel') && !!c.querySelector('.cartao-abrir'));
    const clicar = async (s: string) => { (sr.querySelector(s) as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); await esperar(); await el.updateComplete; };
    const menu = sr.querySelector('urbi-menu-contexto') as any;
    let itens: string[] = [];
    menu.abrirEm = (_x: number, _y: number, i: any[]) => { itens = i.map((o) => o.id); };
    // Para onde cada clique leva: o cartão, a seta (uma vez só) e o menu, que não abre a página.
    const destinos: string[] = [];
    const navegar = g.urbiVerso.navegarSub;
    g.urbiVerso.navegarSub = (r: string) => destinos.push(r);
    cartoes[1].dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true }));
    // O cartão real dispara `urbi:card-click` ao receber o clique: quem ouve aqui faz o papel dele.
    const comoCartao = (c: Element) => c.addEventListener('click', () => c.dispatchEvent(new CustomEvent('urbi:card-click')));
    cartoes.forEach(comoCartao);
    for (const s of ['.cartao-abrir', '.cartao-menu']) cartoes[2].querySelector(s)!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    g.urbiVerso.navegarSub = navegar;
    const escolher = async (id: string) => { menu.dispatchEvent(new CustomEvent('urbi:menu-escolha', { detail: { id } })); await el.updateComplete; };
    const digitar = async (campo: string, valor: string) => { sr.querySelector(campo)!.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } })); await el.updateComplete; };
    const escritas = () => g.__api.splice(0).filter((p: any[]) => p[0] !== 'GET');

    await clicar('.nova-empresa');
    await digitar('urbi-modal urbi-input', ' Leste ');
    await digitar('urbi-modal urbi-textarea', 'Nova');
    await clicar('.salvar-empresa');
    const criou = escritas();
    await clicar('[data-empresa="2"] .cartao-menu');
    await escolher('editar');
    await digitar('urbi-modal urbi-input', 'Sul II');
    await clicar('.salvar-empresa');
    const editou = escritas();
    await clicar('[data-empresa="1"] .cartao-menu');
    await escolher('excluir');
    const confirmacao = sr.querySelector('[data-campo="excluir"]')!.textContent!.replace(/\s+/g, ' ').trim();
    const antesDeConfirmar = escritas();
    await clicar('.confirmar-excluir');
    const excluiu = escritas();
    const avisos = g.__avisos;
    // Quem só lê.
    g.__nivel = 'leitura';
    el.requestUpdate(); await el.updateComplete;
    const leitor = sr.querySelectorAll('.nova-empresa, .cartao-menu').length;
    g.__nivel = 'escrita';
    el.requestUpdate(); await el.updateComplete;
    aplicarGeometria(sr);
    menu.rotulo = ''; // o stub escreve o rótulo na tela; o menu real fechado não ocupa lugar
    return { geometria, textos, links, destinos, ids: cartoes.map((c) => (c as HTMLElement).dataset.empresa), itens, criou, editou, confirmacao, antesDeConfirmar, excluiu, avisos, leitor };
  },
};

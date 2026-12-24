// Caso de render: os cartões da tela de Estudos — colunas de VGV, Margem, ROI e
// status na mesma posição em todos os cartões, com valores curtos, longos,
// negativos, calculando e "—"; nome longo em uma linha; menu, clique e total.
//
// A geometria é a dos primitivos, posta nos stubs por `aplicarGeometria`.

import '../../tela-dashboard.js';
import { aplicarGeometria } from './geometria-real.js';

export const NOME_60 = 'Residencial Parque das Águas Claras Torre Norte e Torre Sul 2';

const estudo = (id: number, nome: string, nivel: string, extra: Record<string, unknown> = {}) => ({
  id, nome, nivel_analise: nivel, tipo_empreendimento: id % 2 ? 'incorporacao' : 'loteamento', status: 'rascunho',
  autor_nome: 'Ana', terreno_manual_area: 1200, atualizado_em: '2026-12-01T12:00:00Z', _funcao: 'aprovador', ...extra,
});
const ESTUDOS = [
  estudo(1, NOME_60, 'avancado', { status: 'em_analise', autor_nome: 'Maria Aparecida dos Santos', terreno_manual_area: 1_250_000 }),
  estudo(2, 'Lote 7', 'avancado', { _funcao: 'leitor' }),
  estudo(3, 'Sem receita', 'preliminar', { status: 'reprovado', terreno_manual_area: 0 }),
  estudo(4, 'Com falha', 'avancado', { status: 'aprovado' }),
  estudo(5, 'Calculando', 'avancado', { status: 'aprovado' }),
];
const CALCULOS = {
  1: { vgv: 12_345_678_900, resultado: -1, margemPct: -132.6, roiPct: -1129.2, areaLiquidaVenda: 1_184_000 },
  2: { vgv: 48_000, resultado: 1, margemPct: 0.2, roiPct: null, areaLiquidaVenda: 90 },
  4: 'indisponivel',
};

const esperar = () => new Promise((r) => setTimeout(r, 0));
const quadro = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const tela = () => document.querySelector('viab-tela-dashboard') as any;

export const caso = {
  nome: 'painel-estudos-cartoes',
  exigir: [{ seletor: 'urbi-card[data-estudo]', minimo: 5 }],
  aceitaNaoReproduzido: ['urbi-banner.variante', 
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir', 'urbi-avatar.foto', 'urbi-avatar.icone', 'urbi-avatar.nome',
    'urbi-avatar.tamanho', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno',
    'urbi-botao.variante', 'urbi-card.clicavel', 'urbi-grid.expandir', 'urbi-grid.gap', 'urbi-grid.min',
    'urbi-linha.gap', 'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-prosa.papel',
    'urbi-prosa.truncar', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const g = globalThis as any;
    g.__api = []; g.__navegou = []; g.__menus = [];
    g.urbiVerso.api = async (rota: string, op: any = {}) => {
      g.__api.push(`${op?.method ?? 'GET'} ${rota}`);
      // As leituras do Avançado ficam sem resposta: os números do caso são os fixados abaixo.
      if (/^\/avancado|\/avancado|\/funding/.test(rota)) return new Promise(() => {});
      return rota.startsWith('/estudos') && (op?.method ?? 'GET') === 'GET' ? { dados: structuredClone(ESTUDOS) } : { id: 9, dados: [] };
    };
    g.urbiVerso.navegarSub = (r: string) => { g.__navegou.push(r); };
    const el = document.createElement('viab-tela-dashboard') as any;
    el.aba = 'estudos';
    // A página dá altura à tela; sem isso a cadeia flex do conteúdo colapsa.
    raiz.style.display = 'flex'; raiz.style.flexDirection = 'column'; raiz.style.height = '2400px';
    raiz.appendChild(el);
    await el.updateComplete; await esperar(); await el.updateComplete;
    el.calculosAvancado = CALCULOS;
    // A tela mede a lista e escolhe o arranjo do cartão; a geometria vem depois disso.
    await quadro(); await el.updateComplete;
    aplicarGeometria(el.shadowRoot);
  },
  async medir(): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = tela(); const raiz = el.shadowRoot as ShadowRoot;
    const cartoes = [...raiz.querySelectorAll('urbi-card[data-estudo]')] as HTMLElement[];
    const direita = (n: Element) => { const r = document.createRange(); r.selectNodeContents(n); return Math.round(r.getBoundingClientRect().right * 10) / 10; };
    const colunas = cartoes.map((c) => Object.fromEntries([...c.querySelectorAll('[data-numero]')].map((n) => {
      const alvo = n.querySelector('strong');
      return [n.getAttribute('data-numero'), alvo ? direita(alvo) : Math.round(n.querySelector('urbi-badge')!.getBoundingClientRect().right * 10) / 10];
    })));
    // A caixa do TEXTO de cada número: borda esquerda, topo e número de linhas.
    const caixa = (n: Element) => { const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); return { x: Math.round(b.left * 10) / 10, dir: b.right, y: Math.round(b.top), linhas: r.getClientRects().length }; };
    const fileiras = cartoes.map((c) => {
      const s = c.querySelector('[data-numero="status"] urbi-badge')!.getBoundingClientRect();
      return {
        foto: Math.round(c.querySelector('urbi-avatar')!.getBoundingClientRect().left * 10) / 10,
        numeros: ['vgv', 'margem', 'roi'].map((k) => caixa(c.querySelector(`[data-numero="${k}"] strong`)!)),
        rotulos: ['vgv', 'margem', 'roi'].map((k) => caixa(c.querySelector(`[data-numero="${k}"] [papel="fraco"]`)!).x),
        status: { x: Math.round(s.left * 10) / 10, y: Math.round(s.top) },
      };
    });
    const topos = cartoes.map((c) => ({
      nome: c.querySelector('[data-campo="nome"]')!.getBoundingClientRect().top - c.getBoundingClientRect().top,
      vgv: c.querySelector('[data-numero="vgv"]')!.getBoundingClientRect().top - c.getBoundingClientRect().top,
    }));
    const valores = cartoes.map((c) => [...c.querySelectorAll('[data-numero] strong')].map((n) => n.textContent!.replaceAll('\u00a0', ' ')));
    const dicas = cartoes.map((c) => [...c.querySelectorAll('[data-numero][title]')].map((n) => n.getAttribute('title')!.replaceAll('\u00a0', ' ')));
    const nome = cartoes[0].querySelector('[data-campo="nome"]')!;
    const longo = { linhas: Math.round(nome.getBoundingClientRect().height / parseFloat(getComputedStyle(cartoes[1].querySelector('[data-campo="nome"]')!).height)), title: nome.getAttribute('title') };
    // Nenhuma ação fora do cartão nem da janela.
    const cortadas = cartoes.flatMap((c) => [...c.querySelectorAll('urbi-botao')].filter((b) => {
      const r = b.getBoundingClientRect(); const k = c.getBoundingClientRect();
      return r.width === 0 || r.left < k.left - 0.5 || r.right > Math.min(k.right, innerWidth) + 0.5;
    }).map((b) => b.className));
    const total = () => raiz.querySelector('[data-campo="total"]')?.textContent?.replaceAll('\u00a0', ' ').trim() ?? null;
    const totalCalculando = total();

    // O menu real é do shell: aqui um `abrirEm` que só anota o que recebeu.
    const menu = raiz.querySelector('urbi-menu-contexto') as any;
    menu.abrirEm = (x: number, y: number, itens: any[]) => { g.__menus.push({ x, y, itens, rotulo: menu.rotulo }); };
    const escolher = async (id: string) => { menu.dispatchEvent(new CustomEvent('urbi:menu-escolha', { detail: { id } })); await esperar(); await el.updateComplete; };
    // O cartão real emite `urbi:card-click` para todo clique que chega nele.
    for (const c of cartoes) c.addEventListener('click', () => c.dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true })));
    const clicar = (n: Element | null) => n!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

    clicar(cartoes[0].querySelector('[data-campo="nome"]'));
    const peloCartao = g.__navegou.splice(0);
    // A seta age sozinha: o clique dela não chega ao cartão.
    let ouviu = 0; cartoes[1].addEventListener('click', () => { ouviu++; });
    clicar(cartoes[1].querySelector('.cartao-abrir'));
    const setaChegouAoCartao = ouviu;
    const pelaSeta = g.__navegou.splice(0);
    clicar(cartoes[0].querySelector('.cartao-menu'));
    const peloMenu = { navegou: g.__navegou.splice(0), rotulo: g.__menus[0]?.rotulo, ids: g.__menus[0]?.itens.map((i: any) => i.id) };
    clicar(cartoes[1].querySelector('.cartao-menu'));
    const doLeitor = g.__menus[1]?.itens.map((i: any) => i.id);
    await escolher('duplicar');
    const leitorNaoDuplica = g.__api.filter((r: string) => r.includes('duplicar'));
    clicar(cartoes[0].querySelector('.cartao-menu'));
    await escolher('abrir');
    const abrirPeloMenu = g.__navegou.splice(0);
    await escolher('remover');
    const confirmar = !!raiz.querySelector('urbi-modal');
    el.removerAlvo = null; await el.updateComplete;
    await escolher('status:aprovado');
    const mudouStatus = g.__api.filter((r: string) => !r.startsWith('GET'));

    await esperar(); await el.updateComplete;

    // O total acompanha o filtro; estudo sem VGV fica fora da soma, e o texto diz.
    el.calculosAvancado = { ...CALCULOS, 5: 'indisponivel' };
    await el.updateComplete;
    const aviso = () => raiz.querySelector('[data-campo="falha"]')?.textContent?.trim() ?? null;
    const totalTodos = total();
    const falhas = [aviso()];
    const comFalha = el.calculosAvancado;
    el.calculosAvancado = { ...CALCULOS, 4: { vgv: 0 }, 5: { vgv: 0 } }; // sem receita não é falha
    await el.updateComplete;
    falhas.push(aviso());
    // Falha na CONTA, pelo caminho real: tudo foi lido, e o motor recebe um dado impossível.
    const apiAntes = g.urbiVerso.api; const erroAntes = console.error;
    console.error = () => {};
    g.urbiVerso.api = async (rota: string) => (/cronograma/.test(rota) ? { dados: [null] } : { dados: [] });
    await el._calcularUmAvancado(ESTUDOS[4], [], el._carga);
    g.urbiVerso.api = apiAntes; console.error = erroAntes;
    await el.updateComplete;
    falhas.push(aviso());
    el.calculosAvancado = comFalha; el._falhaDeCalculo.clear();
    await el.updateComplete;
    clicar(raiz.querySelector('[data-filtro="status"]'));
    await escolher('aprovado');
    const filtrado = { total: total(), cartoes: raiz.querySelectorAll('urbi-card[data-estudo]').length, rotulo: raiz.querySelector('[data-filtro="status"]')!.textContent!.trim() };
    const aninhado = raiz.querySelectorAll('button urbi-botao, urbi-botao urbi-botao, [role="button"] urbi-botao').length;
    // As lentes do harness medem a tela depois daqui: ela volta à lista inteira.
    clicar(raiz.querySelector('[data-filtro="status"]'));
    await escolher('');
    aplicarGeometria(raiz);
    return {
      colunas, fileiras, topos, valores, dicas, longo, cortadas, totalCalculando, peloCartao, pelaSeta, setaChegouAoCartao, peloMenu, doLeitor,
      falhas, leitorNaoDuplica, abrirPeloMenu, confirmar, mudouStatus, totalTodos, filtrado, aninhado,
    };
  },
};

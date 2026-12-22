// Caso de render: aba Curvas do Painel — lista à esquerda, curva selecionada à direita (gráficos,
// tabela, soma e "em quantos estudos"). O que este caso prova é a FIAÇÃO: que os gráficos recebem os
// pontos gravados da curva selecionada, que a soma fora de 100% aparece avisada, que escolher outra
// curva na lista troca o detalhe e que "Duplicar" abre a janela de sempre preenchida e grava pelo
// POST. `curva-pontos.test.ts` cobre a conta; nada dele veria o componente deixar de chamá-la.

import '../../viabilidade-config-curvas.js';

export const CURVAS = [
  { id: 1, nome: 'Curva S', is_padrao: true, estudos_em_uso: 2, valores: [{ mes: 1, pct: 20 }, { mes: 2, pct: 30 }, { mes: 3, pct: 50 }] },
  { id: 2, nome: 'Antecipada com um nome comprido de curva de obra', is_padrao: false, estudos_em_uso: 0, valores: [{ mes: 1, pct: 60 }, { mes: 2, pct: 30 }] },
];

const esperar = async (el: any) => { for (let i = 0; i < 4; i++) { await el.updateComplete; await new Promise((r) => setTimeout(r, 0)); } };

function retrato(sr: ShadowRoot) {
  const series = (sel: string) => (sr.querySelector(sel) as any)?.series?.[0]?.valores ?? null;
  return {
    titulos: [...sr.querySelectorAll('urbi-card')].map((c) => c.getAttribute('titulo')),
    categorias: (sr.querySelector('urbi-grafico-area.curva-acumulada') as any)?.categorias ?? null,
    acumulado: series('urbi-grafico-area.curva-acumulada'),
    mensal: series('urbi-grafico-area.curva-mensal'),
    linhas: ((sr.querySelector('urbi-tabela') as any)?.linhas ?? []).map((p: any) => [p.mes, p.pct, p.acumulado]),
    soma: sr.querySelector('.soma-curva')?.textContent ?? '',
    emUso: sr.querySelector('.em-uso')?.textContent ?? '',
    aviso: (sr.querySelector('.soma-invalida')?.textContent ?? '').trim(),
  };
}

export const caso = {
  nome: 'curvas-aba',
  exigir: [
    { seletor: 'urbi-grafico-area', minimo: 2 },
    { seletor: 'urbi-card', minimo: 1 },
  ],
  // Lista MEDIDA: o que o stub não reproduz e este caso usa.
  aceitaNaoReproduzido: [
    'urbi-2x1.gap',
    'urbi-2x1.largura',
    'urbi-badge.cor',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grafico-area.categorias',
    'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
    'urbi-grafico-area.series',
    'urbi-grafico-area.titulo',
    'urbi-linha.alinhar',
    'urbi-linha.gap',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const chamadas: Array<{ rota: string; metodo: string; corpo: any }> = [];
    // Como o backend: a curva criada entra na leitura seguinte, e o uso só vem quando pedido.
    const gravadas: any[] = [...CURVAS];
    (globalThis as any).urbiVerso.api = async (rota: string, o?: any) => {
      const metodo = o?.method ?? 'GET';
      const corpo = o?.body ? JSON.parse(o.body) : null;
      chamadas.push({ rota, metodo, corpo });
      if (metodo === 'POST') { gravadas.push({ id: 3, is_padrao: false, estudos_em_uso: 0, ...corpo }); return { id: 3 }; }
      if (metodo !== 'GET') return { id: 2 };
      const dados = rota.includes('com_uso=1') ? gravadas : gravadas.map(({ estudos_em_uso, ...c }) => c);
      return { dados, total: dados.length };
    };
    // A altura que o shell dá à tela: sem ela os primitivos de layout (`flex: 1`, `min-height: 0`) colapsam.
    raiz.style.cssText = 'display:flex;flex-direction:column;height:1400px';
    const el = document.createElement('viabilidade-config-curvas') as any;
    raiz.appendChild(el);
    await esperar(el);
    const sr = el.shadowRoot as ShadowRoot;
    const medida: any = { primeira: retrato(sr) };

    const lista = sr.querySelector('urbi-lista') as any;
    medida.itens = lista.itens.map((c: any) => c.nome);
    lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[1], indice: 1 } }));
    await esperar(el);
    medida.segunda = retrato(sr);

    (sr.querySelector('urbi-botao.duplicar') as HTMLElement).click();
    await esperar(el);
    medida.janela = {
      titulo: sr.querySelector('urbi-modal')?.getAttribute('title') ?? '',
      nome: (sr.querySelector('urbi-modal urbi-input') as any)?.valor ?? '',
    };
    // A cópia herda os pontos que não fecham 100%: salvar tem de recusar, como hoje.
    await el._salvar();
    await esperar(el);
    medida.postsAntes = chamadas.filter((c) => c.metodo === 'POST').length;
    el.formValores = [{ mes: 1, pct: 60 }, { mes: 2, pct: 40 }];
    await el._salvar();
    await esperar(el);
    medida.posts = chamadas.filter((c) => c.metodo === 'POST');
    medida.salva = retrato(sr);

    // Editar e Excluir do detalhe, na curva 2: a janela de sempre grava por PATCH; excluir confirma.
    const botao = (texto: string, raizBusca: ParentNode = sr) =>
      [...raizBusca.querySelectorAll('urbi-botao')].find((b) => (b.textContent ?? '').trim() === texto) as HTMLElement;
    el.selecionadaId = 2;
    await esperar(el);
    botao('Editar').click();
    await esperar(el);
    medida.editar = sr.querySelector('urbi-modal')?.getAttribute('title') ?? '';
    el.formValores = [{ mes: 1, pct: 70 }, { mes: 2, pct: 30 }];
    await el._salvar();
    await esperar(el);
    medida.patches = chamadas.filter((c) => c.metodo === 'PATCH');
    (sr.querySelector('.acoes-curva urbi-botao[variante="perigo"]') as HTMLElement).click();
    await esperar(el);
    medida.confirmacao = sr.querySelector('urbi-modal')?.getAttribute('title') ?? '';
    botao('Excluir', sr.querySelector('urbi-modal')!).click();
    await esperar(el);
    medida.exclusoes = chamadas.filter((c) => c.metodo === 'DELETE').map((c) => c.rota);
    // Volta à primeira para o harness medir a tela inteira (soma certa, sem janela).
    el.selecionadaId = 1;
    await esperar(el);
    (globalThis as any).__medidaCurvas = medida;
  },
  async medir() { return (globalThis as any).__medidaCurvas; },
};

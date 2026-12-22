// Caso de render: a aba Regiões monitoradas — a fileira de KPIs e um cartão por
// região. A tabela que havia antes saía cortada no celular; aqui se mede que os
// cartões cabem na tela e que cada região chega com situação, data e ações.

import '../../viabilidade-config-mercado.js';

export const caso = {
  nome: 'regioes-celular',
  exigir: [
    { seletor: 'viabilidade-config-mercado', minimo: 1 },
  ],
  // O stub não reproduz o layout interno destes primitivos (grade, linha, selo,
  // cartão): o que este caso trava é o CONTEÚDO que chega a eles. A largura real
  // no celular é medida com os primitivos de verdade pelo smoke
  // (`scripts/celular/rodar.mjs`).
  aceitaNaoReproduzido: [
    'urbi-badge.cor',
    'urbi-botao.icone',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grafico-linha.categorias',
    'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda',
    'urbi-grafico-linha.marcadores',
    'urbi-grafico-linha.minY',
    'urbi-grafico-linha.series',
    'urbi-grafico-linha.titulo',
    'urbi-grid.min',
    'urbi-kpi.formato',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => (rota.endsWith('/coletas-recentes') ? {
      // A primeira região tem série; a segunda não tem registro na janela.
      desde: '2026-12-07', ate: '2026-12-22',
      regioes: [{ regiao_id: 1, coletas: 7, serie: [{ data: '2026-12-08', itens: 3 }, { data: '2026-12-21', itens: 4 }] }],
    } : {
      dados: [
        { id: 1, nome: 'Plano Piloto e Sudoeste', uf: 'DF', ativa: true, ordem: 0,
          palavras_chave: 'apartamento lançamento Sudoeste Noroeste Asa Norte',
          ultima_coleta_em: '2026-12-21T12:00:00.000Z', ultima_coleta_status: 'ok', ultima_coleta_itens: 42,
          ultima_coleta_msg: 'Coleta diária concluída com 42 anúncios de três portais' },
        { id: 2, nome: 'Goiânia Setor Marista', uf: 'GO', ativa: null, ordem: 1, palavras_chave: '',
          ultima_coleta_status: 'sem_fonte_externa', ultima_coleta_itens: 0,
          ultima_coleta_msg: 'Nenhuma fonte externa configurada para esta região' },
      ],
    });
    const el = document.createElement('viabilidade-config-mercado') as any;
    raiz.appendChild(el);
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
    }
  },
  /** Roda no navegador: o que a aba de fato publicou. */
  async medir(raiz: HTMLElement): Promise<{ kpis: string[]; cartoes: any[]; editarMarcado: boolean | null }> {
    const el = raiz.querySelector('viabilidade-config-mercado') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const texto = (e: Element | null) => (e?.textContent || '').replace(/\s+/g, ' ').trim();
    const medida = {
      kpis: [...sr.querySelectorAll('urbi-kpi')].map((k: any) => `${k.getAttribute('rotulo')}=${k.valor}`),
      cartoes: [...sr.querySelectorAll('urbi-card[data-regiao]')].map((c: any) => ({
        titulo: c.getAttribute('titulo'),
        ativa: texto(c.querySelector('[data-campo="ativa"]')),
        situacao: texto(c.querySelector('[data-campo="situacao"]')),
        data: texto(c.querySelector('[data-campo="data"]')),
        botoes: c.querySelectorAll('urbi-botao').length,
        curva: [...c.querySelectorAll('urbi-grafico-linha')].map((g: any) =>
          `${(g.categorias || []).join(',')}=${(g.series || [])[0]?.valores.map((v: number | null) => v ?? 'lacuna').join(',')}`),
      })),
    };
    // Abre a edição da região sem valor de `ativa`: o interruptor tem de sair
    // desmarcado, como o selo, senão salvar sem tocar nele a poria na coleta.
    (sr.querySelectorAll('urbi-card[data-regiao]')[1].querySelectorAll('urbi-botao')[1] as HTMLElement).click();
    await el.updateComplete;
    // `null` = a janela nem abriu: não pode se passar por "desmarcado".
    const interruptor = sr.querySelector('urbi-checkbox');
    const editarMarcado = interruptor ? interruptor.hasAttribute('marcado') : null;
    el.editando = null;
    await el.updateComplete;
    return { ...medida, editarMarcado };
  },
};

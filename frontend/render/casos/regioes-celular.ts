// Caso de render: a tabela de Regiões monitoradas num celular. Com as quatro
// colunas e os três botões de ação (que não quebram), a tabela passava 3px da
// borda em 390 e 360px e a coluna de ações saía cortada, sem rolagem. Achado
// pelo smoke de celular (`scripts/celular/rodar.mjs`) depois que ele passou a
// semear regiões: sem nenhuma, a rota só desenhava o estado vazio.

import '../../viabilidade-config-mercado.js';

export const caso = {
  nome: 'regioes-celular',
  exigir: [
    { seletor: 'viabilidade-config-mercado', minimo: 1 },
  ],
  // Só nome acessível, ícone e variante: nenhuma restringe a LARGURA, que é o que este
  // caso mede.
  aceitaNaoReproduzido: [
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async () => ({
      dados: [
        { id: 1, nome: 'Plano Piloto e Sudoeste', uf: 'DF', ativa: true, ordem: 0,
          palavras_chave: 'apartamento lançamento Sudoeste Noroeste Asa Norte',
          ultima_coleta_status: 'ok', ultima_coleta_itens: 42,
          ultima_coleta_msg: 'Coleta diária concluída com 42 anúncios de três portais' },
        { id: 2, nome: 'Goiânia Setor Marista', uf: 'GO', ativa: true, ordem: 1, palavras_chave: '',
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
  /**
   * Roda no navegador: a tabela está dentro de um scroller declarado. A
   * asserção é estrutural de propósito: o `urbi-botao` do stub é mais estreito
   * que o real, e com ele a tabela cabe nos 390px mesmo sem o conserto — o
   * corte só aparece com os primitivos reais, que é o que o smoke de celular
   * mede. Aqui o que se trava é que, quando ela passar da tela, ela rola.
   */
  async medir(raiz: HTMLElement): Promise<{ linhas: number; rola: boolean }> {
    const el = raiz.querySelector('viabilidade-config-mercado') as any;
    const wrap = el.shadowRoot.querySelector('table')?.parentElement as HTMLElement | null;
    return {
      linhas: el.shadowRoot.querySelectorAll('tbody tr').length,
      rola: !!wrap && getComputedStyle(wrap).overflowX === 'auto',
    };
  },
};

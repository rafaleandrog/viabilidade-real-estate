// Caso de render: os botões de ação do cabeçalho do estudo vão DIRETO no slot
// `actions` do `urbi-shell-page`, sem invólucro (#1028).
//
// O defeito só aparece com o primitivo REAL: a `div slot="actions"` com
// `display:flex` crescia até caber os botões numa linha, e o topo do
// `urbi-shell-page` cortava o excesso — em 390px, "Membros" e "Criar estudo
// Avançado" ficavam fora da tela. Com os botões postos direto no slot, o
// primitivo real quebra a linha (medido num harness com o bundle da instância).
// O stub deste harness não reproduz o corte, então o que este caso prova é a
// ESTRUTURA que o primitivo precisa receber: todo filho do slot `actions` é um
// `urbi-botao`, filho direto do `urbi-shell-page`. Repor a `div` deixa o caso
// vermelho.
//
// Estado com o MAIOR número de botões: aprovador num estudo Em análise —
// Aprovar, Reprovar, Devolver ao rascunho, Criar estudo Avançado e Membros.

import { ACEITA_NAO_REPRODUZIDO, ESTUDO_PRELIMINAR, montarEstudo } from './estudo-derivar-botao.js';

export const caso = {
  nome: 'estudo-acoes-celular',
  exigir: [
    { seletor: 'urbi-botao[icone="fa-solid fa-users"]', minimo: 1 },
  ],
  // Medido só no celular, onde a lista lateral de páginas (urbi-nav) sai de
  // cena desde a #1035: as duas props dela ficariam declaradas à toa.
  aceitaNaoReproduzido: ACEITA_NAO_REPRODUZIDO.filter((p) => !p.startsWith('urbi-nav.')),
  async montar(raiz: HTMLElement): Promise<void> {
    await montarEstudo(raiz, {
      estudo: {
        ...ESTUDO_PRELIMINAR,
        status: 'em_analise',
        _permissao: { podeEditar: true, podeAprovar: true, funcao: 'aprovador' },
      },
    });
  },
  /** Roda no navegador: o que o `urbi-shell-page` do estudo recebe no slot `actions`. */
  async medir(raiz: HTMLElement): Promise<{
    noSlot: string[]; foraDaPagina: string[]; rotulos: string[];
    status: { tag: string; texto: string; diretoNaPagina: boolean }[]; titulo: string; subtitulo: string;
  }> {
    const tela = raiz.querySelector('viab-tela-estudo') as any;
    const pagina = tela.shadowRoot.querySelector('urbi-shell-page') as HTMLElement;
    const noSlot = [...tela.shadowRoot.querySelectorAll('[slot="actions"]')] as HTMLElement[];
    return {
      noSlot: noSlot.map((e) => e.tagName.toLowerCase()),
      foraDaPagina: noSlot.filter((e) => e.parentElement !== pagina).map((e) => e.tagName.toLowerCase()),
      rotulos: noSlot.map((e) => (e.textContent ?? '').trim()),
      // Rodada 18, fase 4: o status vai ao lado do título (slot `header-extra`),
      // e nível, tipo e função, no subtítulo.
      status: ([...tela.shadowRoot.querySelectorAll('[slot="header-extra"]')] as HTMLElement[]).map((e) => ({
        tag: e.tagName.toLowerCase(), texto: (e.textContent ?? '').trim(), diretoNaPagina: e.parentElement === pagina,
      })),
      titulo: (pagina as any).titulo ?? '',
      subtitulo: (pagina as any).subtitulo ?? '',
    };
  },
};

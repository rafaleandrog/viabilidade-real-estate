// Caso de render: a operação ESCOLHIDA na tabela — escolher, trocar, o cartão
// embaixo dela, Subir e Descer, Excluir, leitor, Nova operação e os estados
// vazios.
//
// ⚠️ O que este caso existe para pegar: a fiação entre a tabela e a tela. O
// conteúdo é testado como função pura (`funding-cartao-dados.test.ts`) e a
// montagem da página em `funding-pagina`. Aqui cada passo dispara o evento REAL
// que a pessoa dispara (o clique na linha, no botão do nome e nos botões do
// cartão e da janela) e lê o DOM de volta — apagar `@urbi:tabela-click` ou a
// troca de estado deixa este caso vermelho.
//
// O teclado: a linha da `urbi-tabela` não entra na ordem do Tab, então quem o dá
// é o `urbi-botao` do nome, cujo clique (e o Enter e o Espaço do botão nativo
// dentro dele) sobe até a linha. O stub do botão não é focável; a tecla de
// verdade é medida por `scripts/celular/rodar.mjs`, com os primitivos reais.
//
// A janela de criar e editar tem caso próprio (`funding-janela`); aqui só a
// ponta dela que toca a tabela: criar deixa a operação criada escolhida.

import '../../tela-funding.js';
import type { OperacaoFunding } from '../../funding-motor.js';
import { CRONO, DATA_INICIO, CUSTOS, RECEITAS, abrirLinha, estadoFundingCarregado, forcarEstado, linhasDaTabela, listaDoStubRedesenha } from './dados.js';

const DIVIDA = {
  id: 1, ordem: 0, tipo: 'divida', nome: 'Capital de giro',
  valor: 5_000_000, inicio_mes: 0, taxa_anual: 20, periodo_amortizacao_meses: 36, periodo_carencia_meses: 12,
} as OperacaoFunding & { id: number; ordem: number };
const EQUITY = {
  id: 3, ordem: 2, tipo: 'equity', nome: 'Investidor',
  valor: 3_000_000, inicio_mes: 0, modo_retorno: 'permuta_financeira', pct_retorno: 15,
} as OperacaoFunding & { id: number; ordem: number };
const fap = (ativo: boolean) => ({
  id: 2, ordem: 1, tipo: 'financiamento_producao', nome: 'Financiamento à produção', ativo,
  taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80, amortizar_com_caixa_disponivel: true,
}) as any;

const esperar = async (tela: any) => {
  await tela.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await tela.updateComplete;
};

/** Monta uma `viab-funding` já carregada, com as operações dadas. */
async function tela(raiz: HTMLElement, ops: any[], editavel: boolean): Promise<any> {
  const el = document.createElement('viab-funding') as any;
  forcarEstado(el, {
    estudo: { nivel_analise: 'avancado' }, // sem `id` — não carrega sozinha
    carregando: false,
    ...estadoFundingCarregado(ops),
    editavel,
  });
  raiz.appendChild(el);
  await el.updateComplete;
  el._recalcular();
  await esperar(el);
  return el;
}

const sr = (el: any): ShadowRoot => el.shadowRoot;
const ids = (el: any) => linhasDaTabela(el).map((l) => l.dataset.id);
const cartoes = (el: any) => [...sr(el).querySelectorAll('.cartao-operacao .detalhe-linha')] as HTMLElement[];
const escolhida = (el: any) => cartoes(el).map((c) => c.dataset.id);
/** As operações que a tabela marca como escolhida, pelo botão do nome. */
const marcadas = (el: any) => linhasDaTabela(el).filter((l) => {
  const b = l.querySelector('urbi-botao.escolher') as any;
  return b.getAttribute('variante') === 'primario' && /, operação escolhida$/.test(b.ariaLabel ?? '');
}).map((l) => l.dataset.id);
const botoes = (raiz: ParentNode) => [...raiz.querySelectorAll('urbi-botao')] as HTMLElement[];
const porTexto = (raiz: ParentNode, texto: string) => botoes(raiz).find((b) => b.textContent?.trim() === texto);

export const caso = {
  nome: 'funding-operacoes',
  exigir: [
    { seletor: 'div.linha-render', minimo: 2 },
    // O cartão da escolhida: os termos da operação e o painel "Visão do investidor".
    { seletor: '.cartao-operacao urbi-grid.termos-grupo urbi-linha', minimo: 6 },
    { seletor: '.cartao-operacao urbi-grid.indicadores urbi-kpi', minimo: 6 },
  ],
  aceitaNaoReproduzido: [
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-badge.cor',
    'urbi-botao.ariaLabel',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.gap',
    'urbi-grid.min',
    'urbi-grid.sem-expandir',
    'urbi-kpi.formato',
    'urbi-kpi.variante',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.clicavel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const el = await tela(raiz, [DIVIDA, fap(false), EQUITY], true);
    await abrirLinha(el, DIVIDA.id);
  },
  async medir(raiz: HTMLElement) {
    const principal = raiz.querySelector('viab-funding') as any;
    const detalhe = cartoes(principal)[0];
    const editor = {
      botoes: botoes(detalhe).map((b) => b.textContent?.trim()),
      campos: detalhe.querySelectorAll('viab-num, urbi-input, urbi-select, urbi-checkbox').length,
      resumoKpis: detalhe.querySelectorAll('urbi-grid.resumo-kpis urbi-kpi').length,
      grafico: !!detalhe.querySelector('viab-funding-grafico-operacao'),
      // O cartão fica EMBAIXO da tabela, na mesma aba.
      abaixo: detalhe.getBoundingClientRect().top >= sr(principal).querySelector('urbi-card.operacoes')!.getBoundingClientRect().bottom - 1,
      marcadas: marcadas(principal),
    };

    // O resto roda em telas à parte, montadas fora da principal.
    const montagem = document.createElement('div');
    raiz.appendChild(montagem);
    const ANTECIPACAO = { id: 4, ordem: 4, tipo: 'antecipacao_recebiveis', nome: 'Cessão', inicio_mes: 40, pct_carteira_cedida: 50, taxa_anual: 18 };
    const nav = await tela(montagem, [DIVIDA, fap(true), EQUITY, ANTECIPACAO], true);
    const dica = () => !!sr(nav).querySelector('.escolha-uma');
    const inicio = { escolhida: escolhida(nav), dica: dica() };
    // Pelo teclado (o clique do botão do nome) e pelo mouse (a célula do valor).
    const passos: unknown[] = [];
    const resumos: Record<number, unknown> = {};
    for (const id of [1, 4, 3, 2]) {
      await abrirLinha(nav, id);
      const porNome = [escolhida(nav), marcadas(nav), sr(nav).querySelector('.cartao-operacao')?.getAttribute('titulo')];
      // O resumo do cartão, com os termos do tipo e o par "antes → depois" num valor só.
      const cartao = cartoes(nav)[0];
      resumos[id] = {
        termos: [...cartao.querySelectorAll('.termos-resumo urbi-linha > urbi-prosa:first-child')].map((e) => e.textContent?.trim()),
        pares: [...cartao.querySelectorAll('urbi-kpi')].map((k: any) => String(k.valor ?? k.getAttribute('valor') ?? '')).filter((v) => v.includes('→')).length,
      };
      nav.linhaAbertaId = null;
      await esperar(nav);
      linhasDaTabela(nav).find((l) => l.dataset.id === String(id))!.querySelector('[data-coluna="valor"]')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      await esperar(nav);
      passos.push({ porNome, porLinha: [escolhida(nav), marcadas(nav), sr(nav).querySelector('.cartao-operacao')?.getAttribute('titulo')] });
    }
    // O cartão do Financiamento à produção: só o resumo e o caminho para a aba.
    const cartaoFap = {
      botoes: botoes(cartoes(nav)[0]).map((b) => b.textContent?.trim()),
      kpis: [...cartoes(nav)[0].querySelectorAll('urbi-kpi')].map((k) => k.getAttribute('rotulo')),
    };
    // Clicar de novo na escolhida mantém o cartão.
    await abrirLinha(nav, 2);
    const repetido = escolhida(nav);
    // Operação escolhida que deixa de existir (recarga): nenhum cartão.
    nav.linhaAbertaId = '12345';
    await esperar(nav);
    const fantasma = { escolhida: escolhida(nav), dica: dica() };
    nav.remove();

    // ── Leitor: vê a tabela e o cartão, sem Nova operação, Excluir, Editar nem setas ──
    const leitor = await tela(montagem, [DIVIDA, fap(true), EQUITY], false);
    const leitorTabela = { novaOperacao: !!porTexto(sr(leitor), 'Nova operação'), linhas: ids(leitor).length };
    await abrirLinha(leitor, DIVIDA.id);
    const leitorCartao = {
      escolhida: escolhida(leitor),
      botoes: botoes(cartoes(leitor)[0]).length,
      painel: cartoes(leitor)[0].querySelectorAll('urbi-grid.indicadores urbi-kpi').length,
    };
    leitor.remove();

    // ── Sem operação além do Financiamento à produção, ligado e desligado ──
    const vazioLigado = await tela(montagem, [fap(true)], true);
    const msgLigado = sr(vazioLigado).querySelector('.sem-operacao')?.textContent?.trim() ?? null;
    const linhasLigado = ids(vazioLigado);
    vazioLigado.remove();

    // ── Nova operação: abre a janela; criar (com os padrões) deixa a criada escolhida ──
    let lst: any[] = [{ ...DIVIDA }, fap(false)];
    let criado: any = null;
    let removido: string | null = null;
    (globalThis as any).urbiVerso.api = async (rota: string, opts?: any) => {
      if (opts?.method === 'POST') {
        criado = JSON.parse(opts.body);
        const nova = { ...criado, id: 99 };
        lst = [...lst, nova];
        return nova;
      }
      if (opts?.method === 'PATCH' && rota.endsWith('/remover')) {
        removido = rota;
        lst = lst.filter((o) => !rota.includes(`/funding/${o.id}/`));
        return { ok: true };
      }
      if (rota.includes('/avancado/funding')) return { dados: lst.map((o) => ({ ...o })) };
      if (rota.includes('/avancado/cronograma')) return { dados: CRONO };
      if (rota.includes('/avancado/parametros')) return { data_inicio_projeto: DATA_INICIO, taxa_desconto_aa: 12 };
      if (rota.includes('/avancado/receitas')) return { dados: RECEITAS };
      if (rota.includes('/avancado/custos')) return { dados: CUSTOS };
      return { dados: [] };
    };
    const ed = await tela(montagem, lst, true);
    porTexto(sr(ed), 'Nova operação')!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    await esperar(ed);
    const jn = sr(ed).querySelector('viab-funding-janela') as any;
    await jn?.updateComplete;
    const modal = jn?.shadowRoot?.querySelector('urbi-modal');
    const janela = {
      aberta: !!modal,
      titulo: modal?.getAttribute('title') ?? null,
      tipos: ((jn?.shadowRoot?.querySelector('urbi-select[data-campo="tipo"]') as any)?.opcoes ?? []).map((o: any) => o.rotulo),
      escritas: criado === null ? 0 : 1,
    };
    jn.shadowRoot.querySelector('urbi-botao.confirmar')!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    for (let i = 0; i < 5; i++) await esperar(ed);
    const aposCriar = {
      corpo: criado,
      janelaFechada: !sr(ed).querySelector('viab-funding-janela'),
      escolhida: escolhida(ed),
      ids: ids(ed),
    };

    // ── Excluir a escolhida tira a linha e o cartão ──
    const lixeira = porTexto(cartoes(ed)[0], 'Excluir')!;
    lixeira.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    await esperar(ed);
    const confirmar = porTexto(sr(ed).querySelector('urbi-modal')!, 'Remover')!;
    confirmar.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    for (let i = 0; i < 5; i++) await esperar(ed);
    const aposRemover = { removido, escolhida: escolhida(ed), ids: ids(ed) };
    ed.remove();

    // ── Subir e Descer: recalculam o "antes → depois" na ordem nova e mantêm a escolha ──
    const OUTRA = { ...DIVIDA, id: 5, ordem: 3, nome: 'Segunda dívida', valor: 2_000_000 };
    lst = [{ ...DIVIDA }, { ...OUTRA }, fap(false)];
    // O PATCH de `ordem` entra na lista, como no servidor.
    const apiAnterior = (globalThis as any).urbiVerso.api;
    (globalThis as any).urbiVerso.api = async (rota: string, opts?: any) => {
      if (opts?.method === 'PATCH' && !rota.endsWith('/remover')) {
        const corpo = JSON.parse(opts.body);
        lst = lst.map((o) => (rota.endsWith(`/funding/${o.id}`) ? { ...o, ...corpo } : o));
        return { ok: true };
      }
      return apiAnterior(rota, opts);
    };
    const mv = await tela(montagem, lst, true);
    await abrirLinha(mv, OUTRA.id);
    const ordemPassos = () => (mv.sequencia?.passos ?? []).map((p: any) => String(p.operacao.id));
    const estado = () => ({ ids: ids(mv), passos: ordemPassos(), escolhida: escolhida(mv), marcadas: marcadas(mv) });
    const desabilitados = () => botoes(cartoes(mv)[0]).filter((b) => b.hasAttribute('desabilitado')).map((b) => b.textContent?.trim());
    const mover: Record<string, unknown> = { antes: { ...estado(), desabilitados: desabilitados() } };
    for (const [nome, botao] of [['subir', 'Subir'], ['descer', 'Descer']] as const) {
      const focados: string[] = [];
      const focar = HTMLElement.prototype.focus;
      HTMLElement.prototype.focus = function (this: HTMLElement) { focados.push(this.className); };
      porTexto(cartoes(mv)[0], botao)!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      for (let i = 0; i < 6; i++) await esperar(mv);
      HTMLElement.prototype.focus = focar;
      mover[nome] = { ...estado(), focados, desabilitados: desabilitados(), antesDoPrimeiro: mv.sequencia?.passos?.[0]?.antes === mv.sequencia?.base };
    }
    montagem.remove();

    return {
      editor, inicio, passos, cartaoFap, repetido, fantasma, leitorTabela, leitorCartao, resumos,
      msgLigado, linhasLigado, janela, aposCriar, aposRemover, mover,
    };
  },
};

// Caso de render: a LINHA ABERTA — abrir e fechar, uma por vez, o detalhe, os
// controles que não recolhem a linha, leitor, Nova operação, remover e os dois
// estados vazios da lista de operações.
//
// ⚠️ O que este caso existe para pegar: a fiação entre a lista e a tela. O
// conteúdo da linha é testado como função pura (`funding-cartao-dados.test.ts`)
// e a montagem da página em `funding-pagina`. Aqui cada passo dispara o evento
// REAL que a pessoa dispara (`urbi:lista-click`, o clique nos botões e nos
// controles da linha, os botões da janela) e lê o DOM de volta — apagar a
// troca de estado do clique, o `render_item` do detalhe ou o `_parar` dos
// controles deixa este caso vermelho.
//
// O stub de `urbi-lista` não chama `render_item`: `desenharLinhas` o chama e
// põe o resultado na página, num contêiner que ESCUTA o clique como o `.item`
// da lista real (é o que prova que o detalhe e os controles não o deixam
// chegar). O teclado (Enter e Espaço no item, `aria-current` na linha aberta) é
// da `urbi-lista` e está documentado no SDK; aqui só se confere o que a tela
// entrega a ela (`clicavel`, `itemAtivo`).
//
// O `exigir` mede a linha da dívida já ABERTA pelo clique (em leitura, com
// Subir, Descer, Excluir e Editar de quem edita). A janela de criar e editar
// tem caso próprio (`funding-janela`); aqui só a ponta dela que toca a lista:
// "Nova operação" abre a janela, e criar abre a linha da operação criada.

import '../../tela-funding.js';
import type { OperacaoFunding } from '../../funding-motor.js';
import { CRONO, DATA_INICIO, CUSTOS, RECEITAS, abrirLinha, desenharLinhas, estadoFundingCarregado, linhasDe, forcarEstado, listaDoStubRedesenha } from './dados.js';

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
    estudo: { nivel_analise: 'avancado' }, // sem `id` — `updated()` não carrega sozinho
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
const lista = (el: any) => sr(el).querySelector('urbi-lista.linhas-funding') as any;
const ids = (el: any) => (lista(el).itens as { id: string }[]).map((x) => x.id);
const detalhes = (el: any) => [...(linhasDe(el)?.querySelectorAll('urbi-stack.linha-funding[data-aberta="sim"]') ?? [])] as HTMLElement[];
const linhaAberta = (el: any) => detalhes(el).map((l) => l.dataset.id);
const botoes = (raiz: ParentNode) => [...raiz.querySelectorAll('urbi-botao')] as HTMLElement[];
const porTexto = (raiz: ParentNode, texto: string) => botoes(raiz).find((b) => b.textContent?.trim() === texto);

export const caso = {
  nome: 'funding-linha-aberta',
  exigir: [
    { seletor: 'div.linhas-render urbi-stack.linha-funding[data-id="1"] urbi-stack.detalhe-linha', minimo: 1 },
    // O detalhe aberto: os termos da operação e o painel "Visão do investidor".
    { seletor: 'div.linhas-render urbi-stack.detalhe-linha urbi-stack.termos-grupo urbi-linha', minimo: 6 },
    { seletor: 'div.linhas-render urbi-stack.detalhe-linha urbi-grid.indicadores urbi-kpi', minimo: 6 },
  ],
  aceitaNaoReproduzido: [
    'urbi-banner.variante',
    'urbi-badge.cor',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-botao.desabilitado',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-icone.classe',
    'urbi-kpi.variante',
    'urbi-kpi.formato',
    'urbi-linha.alinhar',
    'urbi-linha.justificar',
    'urbi-linha.quebrar',
    'urbi-lista.itens',
    'urbi-lista.render_item',
    'urbi-lista.clicavel',
    'urbi-lista.separador',
    'urbi-lista.indicador',
    'urbi-lista.itemAtivo',
    'urbi-prosa.papel',
    'urbi-prosa.inline',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.responsivo',
    'urbi-toggle.ariaLabel',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const el = await tela(raiz, [DIVIDA, fap(false), EQUITY], true);
    await abrirLinha(el, DIVIDA.id);
  },
  async medir(raiz: HTMLElement) {
    const principal = raiz.querySelector('viab-funding') as any;
    const cont = linhasDe(principal) as HTMLElement;
    const detalhe = cont.querySelector('urbi-stack.linha-funding[data-id="1"] urbi-stack.detalhe-linha')!;
    const editor = {
      subir: porTexto(detalhe, 'Subir') ? 1 : 0,
      descer: porTexto(detalhe, 'Descer') ? 1 : 0,
      excluir: porTexto(detalhe, 'Excluir') ? 1 : 0,
      editar: porTexto(detalhe, 'Editar') ? 1 : 0,
      salvar: porTexto(detalhe, 'Salvar') ? 1 : 0,
      campos: detalhe.querySelectorAll('viab-num, urbi-input, urbi-select, urbi-checkbox').length,
    };
    // O resumo da operação (os termos e os KPIs que o cartão de antes mostrava)
    // e o gráfico da operação vêm junto, no detalhe.
    const conteudo = {
      resumoKpis: detalhe.querySelectorAll('urbi-grid.resumo-kpis urbi-kpi').length,
      grafico: !!detalhe.querySelector('viab-funding-grafico-operacao'),
    };
    // Aberta pelo clique REAL da lista: `itemAtivo` marca só ela (`aria-current`).
    const ativos = (lista(principal).itens as any[]).map((it, i) => lista(principal).itemAtivo(it, i));

    // O resto roda em telas à parte, montadas fora da principal.
    const montagem = document.createElement('div');
    raiz.appendChild(montagem);
    const nav = await tela(montagem, [DIVIDA, fap(false), EQUITY], true);
    const l = lista(nav);
    const eco = { cliques: 0 };
    const c0 = await desenharLinhas(nav);
    // O contêiner faz o papel do `.item` da lista real: recebe o que borbulha.
    c0.addEventListener('click', () => { eco.cliques += 1; });
    const antes = linhaAberta(nav);
    await abrirLinha(nav, DIVIDA.id);
    const abriu = linhaAberta(nav);
    // Uma por vez: abrir a do equity fecha a da dívida.
    await abrirLinha(nav, EQUITY.id);
    const trocou = linhaAberta(nav);
    // O mesmo clique fecha.
    await abrirLinha(nav, EQUITY.id);
    const fechou = linhaAberta(nav);
    // Operação aberta que deixa de existir (recarga): nenhuma linha aberta.
    nav.linhaAbertaId = 12345;
    await nav.updateComplete;
    await desenharLinhas(nav);
    const fantasma = linhaAberta(nav);
    // Clicar nos controles do detalhe (Editar) também não chega ao `.item`; clicar no nome da linha chega.
    await abrirLinha(nav, DIVIDA.id);
    const c2 = await desenharLinhas(nav);
    eco.cliques = 0;
    const editarDetalhe = porTexto(c2.querySelector('urbi-stack.linha-funding[data-id="1"] urbi-stack.detalhe-linha')!, 'Subir')!;
    editarDetalhe.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    const cliquesNoDetalhe = eco.cliques;
    c2.querySelector('urbi-stack.linha-funding[data-id="1"] urbi-prosa')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    const cliquesNoNome = eco.cliques - cliquesNoDetalhe;
    const lista0 = { clicavel: l.hasAttribute('clicavel'), separador: l.hasAttribute('separador') };
    // O FàP: o liga/desliga mora na linha FECHADA e o clique nele não abre nem fecha a linha.
    // (Por último: o clique grava e a tela recarrega.)
    await abrirLinha(nav, DIVIDA.id); // fecha a da dívida
    // O detalhe do Financiamento à produção também não deixa o clique chegar ao item
    // (senão "Salvar" ou uma caixa da base financiável recolheria a linha no meio da edição).
    const cf = await abrirLinha(nav, 2);
    eco.cliques = 0;
    porTexto(cf.querySelector('urbi-stack.linha-funding[data-id="2"] urbi-stack.detalhe-linha')!, 'Salvar')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    const cliquesNoDetalheFap = eco.cliques;
    await abrirLinha(nav, 2); // fecha a do Financiamento
    const c1 = await desenharLinhas(nav);
    eco.cliques = 0;
    const toggleFap = c1.querySelector('urbi-stack.linha-funding[data-id="2"] urbi-toggle') as HTMLElement | null;
    const botaoToggle = (toggleFap?.shadowRoot?.querySelector('button') ?? toggleFap) as HTMLElement | null;
    botaoToggle?.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    const cliquesNoToggle = eco.cliques;
    await esperar(nav);
    nav.remove();

    // ── Leitor: vê as linhas e o detalhe, sem Nova operação, Salvar, Excluir nem setas ──
    const leitor = await tela(montagem, [DIVIDA, fap(false), EQUITY], false);
    const leitorLista = { novaOperacao: !!porTexto(sr(leitor), 'Nova operação'), linhas: ids(leitor).length };
    const cl = await abrirLinha(leitor, DIVIDA.id);
    const det = cl.querySelector('urbi-stack.linha-funding[data-id="1"] urbi-stack.detalhe-linha');
    const leitorDetalhe = {
      aberta: !!det,
      botoes: det ? botoes(det).length : -1,
      painel: det?.querySelectorAll('urbi-grid.indicadores urbi-kpi').length ?? 0,
    };
    leitor.remove();

    // ── Estados vazios: com o FàP ligado e desligado ──
    const vazioLigado = await tela(montagem, [fap(true)], true);
    const msgLigado = sr(vazioLigado).querySelector('.sem-operacao')?.textContent?.trim() ?? null;
    vazioLigado.remove();
    const vazioDesligado = await tela(montagem, [fap(false)], true);
    const msgDesligado = sr(vazioDesligado).querySelector('.sem-operacao')?.textContent?.trim() ?? null;
    vazioDesligado.remove();

    // ── Nova operação: abre a janela; criar (com os padrões) abre a linha da criada ──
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
    await desenharLinhas(ed);
    const aposCriar = {
      corpo: criado,
      janelaFechada: !sr(ed).querySelector('viab-funding-janela'),
      linhaAberta: linhaAberta(ed),
      ids: ids(ed),
    };

    // ── Excluir a operação aberta tira a linha ──
    const lixeira = porTexto(detalhes(ed)[0], 'Excluir')!;
    lixeira.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    await esperar(ed);
    const confirmar = porTexto(sr(ed).querySelector('urbi-modal')!, 'Remover')!;
    confirmar.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    for (let i = 0; i < 5; i++) await esperar(ed);
    await desenharLinhas(ed);
    const aposRemover = { removido, linhaAberta: linhaAberta(ed), ids: ids(ed) };
    ed.remove();

    // ── Subir recalcula a sequência "antes → depois" na ordem nova ──
    const OUTRA = { ...DIVIDA, id: 5, ordem: 3, nome: 'Segunda dívida', valor: 2_000_000 };
    lst = [{ ...DIVIDA }, { ...OUTRA }, fap(false)];
    const mv = await tela(montagem, lst, true);
    const ordemPassos = () => (mv.sequencia?.passos ?? []).map((p: any) => String(p.operacao.id));
    const antesDeMover = ordemPassos();
    await mv._mover(OUTRA.id, 'cima');
    await esperar(mv);
    const mover = {
      antes: antesDeMover,
      depois: ordemPassos(),
      // A linha que passou a ser a primeira mostra, como "antes", o projeto sem funding.
      primeiraLinha: ids(mv)[0] ?? null,
      antesDoPrimeiro: mv.sequencia?.passos?.[0]?.antes === mv.sequencia?.base,
    };
    montagem.remove();

    return {
      editor, conteudo, ativos, mover, antes, abriu, trocou, fechou, fantasma,
      cliquesNoToggle, cliquesNoDetalhe, cliquesNoDetalheFap, cliquesNoNome, lista0,
      leitorLista, leitorDetalhe, msgLigado, msgDesligado, janela, aposCriar, aposRemover,
    };
  },
};

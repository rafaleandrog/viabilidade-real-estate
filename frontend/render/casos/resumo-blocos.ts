// Casos de render do Resumo do Avançado (Rodada 18, fase 6).
//
// `viab-tela-avancado` de verdade, aberto no Resumo, com a API respondendo a
// fixture de número (`frontend/fixtures/estudo-avancado-respostas.ts`). Nada é
// forçado por dentro: o Resumo recebe o contexto do estudo e as situações das
// etapas pela mesma fiação de produção. A medida devolve:
//
//   · a ORDEM dos blocos dentro do Resumo (nota, selos, segunda fileira,
//     cartões de leitura, acumulado + "O que falta", mensal + pizza e
//     medidores, imagem principal);
//   · todos os `urbi-kpi` (rótulo, valor e variante), para o teste comparar
//     com o que o Resumo mostrava ANTES desta fase, na mesma fixture;
//   · o cartão "O que falta": título, itens da lista e o total que a barra de
//     etapas soma nos rótulos;
//   · os cliques: um cartão de leitura e uma linha da lista emitem a navegação
//     que `viab-tela-estudo` transforma em URL; o caso aplica essa URL à tela
//     (aba e sub-aba, como `tela-estudo` faz) e lê a sub-aba aberta;
//   · o recálculo: uma gravação avisada pelo canal do estudo, com o servidor
//     devolvendo outro custo, muda o Resultado do Resumo ao voltar a ele.
//
// Apagar a chamada de `_renderOQueFalta` faz `medir` não achar o cartão (o
// `exigir` não o pede: no stub a lista não tem área); apagar a passagem de
// `.situacoes` em `tela-avancado.ts` deixa a lista vazia (carregando). Nos dois
// casos o teste reprova.

import { render } from 'lit';
import '../../tela-avancado.js';
import { avisarSeGravou } from '../../estudo-alterado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';

/** Uma imagem de 1×1 px, para o data room ter imagem principal sem rede. */
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

export interface OpcoesCasoResumo {
  comFunding: boolean;
  /**
   * Grupo com Absorção e Fluxo de pagamento aplicados: a primeira pendência de
   * Viabilidade passa a ser a taxa de desconto vazia, que mora na sub-aba
   * Financeiro (e não na Receitas, que é a sub-aba padrão da página).
   */
  gruposAplicados: boolean;
}

export function casoResumo(nome: string, o: OpcoesCasoResumo) {
  return {
    nome,
    exigir: [
      { seletor: 'viab-tela-resumo', minimo: 1 },
      { seletor: 'urbi-grid.selos', minimo: 1 },
      { seletor: 'urbi-grid.selos-mais', minimo: 1 },
      { seletor: 'urbi-kpi', minimo: 7 },
      { seletor: 'urbi-grid.cartoes-leitura', minimo: 1 },
      { seletor: 'urbi-card.leitura', minimo: 4 },
      // O cartão "O que falta" não entra aqui: o stub de `urbi-lista` não
      // desenha os itens, e o cartão fica sem área (o harness o conta como
      // oculto). Quem prova que ele foi chamado, com as oito etapas, é `medir`.
      { seletor: 'svg[aria-label="Fluxo de caixa acumulado"]', minimo: 1 },
      { seletor: 'svg[aria-label="Fluxo de caixa mensal"]', minimo: 1 },
      { seletor: 'urbi-card.imagem-principal', minimo: 1 },
    ],
    // Medida de fiação e de ordem: a página é montada inteira, e o que o stub
    // não reproduz nela não pesa no que este caso afere (a geometria real é a
    // do smoke `scripts/celular/rodar.mjs`, com os primitivos de verdade).
    aceitaNaoReproduzido: [
      // Os badges e os itens do "O que falta" não entram: o stub de
      // `urbi-lista` não chama `render_item` (a medida lê os itens e o
      // desenho de cada um em `medir`).
      'urbi-abas.abas', 'urbi-abas.ativa',
      'urbi-card.clicavel', 'urbi-card.titulo',
      'urbi-grafico-pizza.categorias', 'urbi-grafico-pizza.formato', 'urbi-grafico-pizza.series',
      'urbi-grid.min',
      'urbi-kpi.variante',
      'urbi-prosa.papel',
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      const dados = respostasEstudoAvancado(o.comFunding);
      if (o.gruposAplicados) {
        for (const g of dados.receitas.dados) {
          g.absorcao = { ...g.absorcao, aplicado: true };
          // `componentes` presente: o plano sai do formato antigo, que seria a
          // primeira pendência do grupo (e iria para Receitas).
          g.fluxo_pagamento = { ...g.fluxo_pagamento, componentes: [], aplicado: true };
        }
      }
      (globalThis as any).__resumoDados = dados;
      (globalThis as any).urbiVerso.api = async (rota: string) => {
        if (rota.endsWith('/empreendimento/documentos')) {
          return { dados: [{ id: 9, categoria: 'imagem_principal', nome_arquivo: 'capa.gif', url: PIXEL }] };
        }
        const r = respostaDaRota(rota, dados);
        return r === undefined ? { dados: [] } : structuredClone(r);
      };
      const el = document.createElement('viab-tela-avancado') as any;
      el.estudo = { ...ESTUDO_AVANCADO };
      el.podeEditar = true;
      el.status = 'rascunho';
      el.aba = 'resumo';
      raiz.appendChild(el);
      const resumo = () => el.shadowRoot.querySelector('viab-tela-resumo') as any;
      for (let i = 0; i < 300; i++) {
        const r = resumo();
        if (r && !r.carregando && r.situacoes && r.extras && r.shadowRoot?.querySelector('urbi-card.imagem-principal')) break;
        await new Promise((ok) => setTimeout(ok, 10));
        await el.updateComplete;
        await r?.updateComplete;
      }
      await resumo()?.updateComplete;
    },
    async medir(raiz: HTMLElement) {
      const el = raiz.querySelector('viab-tela-avancado') as any;
      const sr = () => el.shadowRoot as ShadowRoot;
      const resumo = () => sr().querySelector('viab-tela-resumo') as any;
      const esperar = async (cond: () => boolean) => {
        for (let i = 0; i < 300 && !cond(); i++) {
          await new Promise((r) => setTimeout(r, 10));
          await el.updateComplete;
          await resumo()?.updateComplete;
        }
      };
      const assentar = async () => {
        for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 0)); await el.updateComplete; }
        // O stub do `urbi-abas` repinta os slots quando `ativa` muda (ver
        // `medirEtapas` em `paginas-celular.ts`).
        const b = sr().querySelector('urbi-abas.etapas') as any;
        if (b) b.ativa = b.ativa;
      };

      // ── Ordem dos blocos ───────────────────────────────────────────────
      const r0 = resumo();
      const pilha = [...r0.shadowRoot.children].find((x: Element) => x.tagName === 'URBI-STACK') as HTMLElement;
      const marca = (x: Element): string => {
        if (x.matches('urbi-banner.aviso-funding')) return 'aviso-funding';
        if (x.matches('urbi-prosa.kpis-nota')) return 'nota';
        if (x.matches('urbi-grid.selos')) return 'selos';
        if (x.matches('urbi-grid.selos-mais')) return 'selos-mais';
        if (x.matches('urbi-grid.cartoes-leitura')) return 'cartoes';
        if (x.matches('urbi-card.imagem-principal')) return 'imagem';
        if (x.matches('urbi-grid')) {
          const filhos = [...x.children].map((f) => (f.matches('urbi-stack')
            ? `[${[...f.children].map((g) => g.getAttribute('titulo')).join(' + ')}]`
            : String(f.getAttribute('titulo') ?? '').replace(/ · .*$/, '')));
          return filhos.join(' | ');
        }
        return x.tagName.toLowerCase();
      };
      const ordem = [...pilha.children].map(marca);

      const kpis = [...r0.shadowRoot.querySelectorAll('urbi-kpi')]
        .map((k: any) => [k.getAttribute('rotulo'), k.valor, k.getAttribute('variante') ?? '']);
      const cartoes = [...r0.shadowRoot.querySelectorAll('urbi-card.leitura')].map((c: any) => ({
        id: c.dataset.cartao, titulo: c.getAttribute('titulo'), clicavel: c.hasAttribute('clicavel'),
        textos: [...c.querySelectorAll('urbi-prosa')].map((p) => p.textContent?.trim()),
      }));

      // ── O que falta ────────────────────────────────────────────────────
      const card = r0.shadowRoot.querySelector('urbi-card.o-que-falta') as any;
      const lista = card.querySelector('urbi-lista') as any;
      const itens = (lista.itens ?? []) as any[];
      // O que cada linha desenha (o stub não chama `render_item`): o texto do template.
      const desenho = itens.map((it, i) => {
        const tmp = document.createElement('div');
        render(lista.render_item(it, i), tmp);
        return {
          badge: tmp.querySelector('urbi-badge')?.textContent?.trim() ?? null,
          cor: tmp.querySelector('urbi-badge')?.getAttribute('cor') ?? null,
          textos: [...tmp.querySelectorAll('urbi-prosa')].map((x) => x.textContent?.trim()),
        };
      });
      const abas = (sr().querySelector('urbi-abas.etapas') as any).abas as { id: string; label: string }[];
      const totalDaBarra = abas.reduce((t, a) => t + Number(/ · (\d+) pendências?$/.exec(a.label)?.[1] ?? 0), 0);

      // ── Cliques ────────────────────────────────────────────────────────
      const eventos: any[] = [];
      const ouvir = (e: Event) => eventos.push({ tipo: e.type, detalhe: (e as CustomEvent).detail });
      el.addEventListener('viab:aba-topo', ouvir);
      el.addEventListener('viab:subaba-topo', ouvir);
      for (const c of r0.shadowRoot.querySelectorAll('urbi-card.leitura')) {
        c.dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true }));
      }
      const iViab = itens.findIndex((it) => it.etapa === 'viabilidade');
      eventos.push({ tipo: 'marca', detalhe: 'lista' });
      lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: itens[iViab], indice: iViab }, bubbles: true, composed: true }));
      el.removeEventListener('viab:aba-topo', ouvir);
      el.removeEventListener('viab:subaba-topo', ouvir);
      const daLista = eventos[eventos.length - 1];
      // O que `viab-tela-estudo` faz com o evento: a URL vira `aba` e `subAba`.
      el.aba = daLista.detalhe.aba ?? daLista.detalhe.id;
      el.subAba = daLista.detalhe.sub ?? '';
      await assentar();
      const barra = sr().querySelector('urbi-abas.etapas') as any;
      const subAbas = barra.querySelector(':scope > [slot] urbi-abas') as any;
      const aberta = { pagina: barra.ativa, subAba: subAbas?.ativa ?? null };

      // ── Recálculo: gravação em outra página, volta ao Resumo ─────────────
      const resultadoAntes = kpis.find((k) => String(k[0]).startsWith('Resultado'))?.[1];
      const dados = (globalThis as any).__resumoDados;
      for (const l of dados.custos.dados) if (l.grupo === 'obra') l.orcamento_valor = Number(l.orcamento_valor) + 1_000_000;
      const versao = el.contexto.estado?.versao;
      avisarSeGravou(barra, ['custos'], { ok: true });
      await esperar(() => el.contexto.estado?.versao !== versao);
      el.aba = 'resumo';
      el.subAba = '';
      await assentar();
      await esperar(() => !!resumo() && !resumo().carregando);
      const resultadoDepois = [...resumo().shadowRoot.querySelectorAll('urbi-kpi')]
        .find((k: any) => String(k.getAttribute('rotulo')).startsWith('Resultado'))?.valor;

      return {
        ordem, kpis, cartoes,
        oQueFalta: {
          titulo: card.getAttribute('titulo'),
          etapas: itens.map((it) => it.etapa),
          estados: itens.map((it) => it.estado),
          total: itens.reduce((t, it) => t + it.pendencias, 0),
          totalDaBarra,
          viabilidade: itens[iViab],
          clicavel: lista.hasAttribute('clicavel'),
          desenho,
        },
        eventos, aberta,
        resultadoAntes, resultadoDepois,
        listaVazia: itens.length === 0,
      };
    },
  };
}

export const caso = casoResumo('resumo-blocos', { comFunding: true, gruposAplicados: false });

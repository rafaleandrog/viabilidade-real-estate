// Casos de render do Resumo do Avançado em três abas.
//
// `viab-tela-avancado` de verdade, aberto no Resumo, com a API respondendo a
// fixture de número (`frontend/fixtures/estudo-avancado-respostas.ts`). Nada é
// forçado por dentro: o Resumo recebe o contexto do estudo, a aba e as situações
// das etapas pela mesma fiação de produção. A medida devolve:
//
//   · as abas (rótulo e ativa) e o que há em cada uma, na ordem;
//   · todos os `urbi-kpi`, os cartões de leitura e o quadro de benchmark;
//   · a geometria dos dois gráficos (largura, margem esquerda, altura);
//   · a troca de aba: o evento que vira URL, e a aba que a URL reabre;
//   · os endereços antigos: `/fluxo/proforma` e o Resumo sem sub-aba;
//   · "O que falta": título, itens da lista e o total que a barra de etapas soma;
//   · os cliques num cartão de leitura e numa linha da lista;
//   · o recálculo: uma gravação avisada pelo canal do estudo muda o ROI;
//   · a troca de estudo com o Resumo aberto.
//
// Apagar a passagem de `.situacoes` ou de `.aba` em `tela-avancado.ts`, ou a
// chamada de um dos blocos em `tela-resumo.ts`, reprova o teste.

import { render } from 'lit';
import '../../tela-avancado.js';
import { avisarSeGravou } from '../../estudo-alterado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';

import { listaDoStubRedesenha } from './dados.js';
import { vestirGrade } from './faixa-apoio.js';

/** Margem com referência, ROI fora da escala; os outros dois indicadores ficam sem referência. */
const BENCHMARKS = [
  { id: 1, campo: 'margem_liquida', valor: 12, regra_comparacao: 'atingir_ou_superar', medidor_min: 0, medidor_faixa1_ate: 8, medidor_faixa2_ate: 12, medidor_max: 40 },
  { id: 2, campo: 'roi', valor: 5, regra_comparacao: 'nao_exceder', medidor_min: 0, medidor_faixa1_ate: 5, medidor_faixa2_ate: 8, medidor_max: 10 },
];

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
      { seletor: 'urbi-kpi', minimo: 6 },
      { seletor: 'urbi-card.leitura', minimo: 4 },
      { seletor: 'svg[aria-label="Fluxo de caixa acumulado"]', minimo: 1 },
      { seletor: 'svg[aria-label="Fluxo de caixa mensal"]', minimo: 1 },
      { seletor: 'urbi-barra-progresso', minimo: 2 },
    ],
    // O caso abre em Indicadores, a aba que tem geometria a medir. O que o stub não
    // reproduz nela não pesa no que se afere (a geometria com os primitivos de
    // verdade é a do smoke `scripts/celular/rodar.mjs`).
    aceitaNaoReproduzido: [
      'urbi-abas.abas', 'urbi-abas.ativa',
      'urbi-barra-progresso.cor', 'urbi-barra-progresso.limiar',
      'urbi-card.clicavel', 'urbi-card.titulo',
      'urbi-grafico-pizza.categorias', 'urbi-grafico-pizza.formato', 'urbi-grafico-pizza.rosca', 'urbi-grafico-pizza.series',
      'urbi-grid.gap', 'urbi-grid.min',
      'urbi-kpi.formato', 'urbi-kpi.variante',
      'urbi-prosa.papel',
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      listaDoStubRedesenha();
      const dados = respostasEstudoAvancado(o.comFunding);
      dados.benchmarks = { dados: BENCHMARKS };
      // A tipologia das 6 unidades que a fixture dá em permuta: a Proforma as nomeia com a área.
      // Só fora da variante de grupos aplicados, onde ela criaria pendência própria em Receitas.
      if (!o.gruposAplicados) dados.tipologias = { dados: [{ id: 1, nome: 'Torre A', tipo_unidade: 'apartamento', area_privativa_m2: 62, quantidade: 80 }] } as any;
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
        const r = respostaDaRota(rota, dados);
        return r === undefined ? { dados: [] } : structuredClone(r);
      };
      const el = document.createElement('viab-tela-avancado') as any;
      el.estudo = { ...ESTUDO_AVANCADO };
      el.podeEditar = true;
      el.status = 'rascunho';
      el.aba = 'resumo';
      el.subAba = 'indicadores';
      raiz.appendChild(el);
      const resumo = () => el.shadowRoot.querySelector('viab-tela-resumo') as any;
      for (let i = 0; i < 300; i++) {
        const r = resumo();
        if (r && !r.carregando && r.situacoes && r.larguraGrafico > 0) break;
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
        for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 0)); await el.updateComplete; await resumo()?.updateComplete; }
      };

      const r0 = resumo();
      const q = (sel: string) => r0.shadowRoot.querySelector(sel) as HTMLElement;
      const barraDoResumo = q('urbi-abas.abas-resumo') as any;
      const abasDoResumo = { rotulos: barraDoResumo.abas.map((a: any) => a.label), ativa: barraDoResumo.ativa };

      // ── O que há em cada aba ───────────────────────────────────────────
      const conteudo = (slot: string) => [...q(`urbi-hospedeiro[slot="${slot}"] > urbi-grid.blocos`).children]
        .map((x) => x.getAttribute('titulo') ?? x.className ?? x.tagName.toLowerCase());
      const ordem = { proforma: conteudo('proforma'), indicadores: conteudo('indicadores'), pendencias: conteudo('pendencias') };
      const tabela = q('urbi-hospedeiro[slot="proforma"]');
      const proforma = {
        linhas: [...tabela.querySelectorAll('table.proforma tbody tr:not(.espaco)')].map((tr) => [...tr.children].map((td) => td.textContent!.trim().replace(/\s+/g, ' '))),
        graficos: tabela.querySelectorAll('svg').length,
        permuta: tabela.querySelector('.permuta-fisica-resumo')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
      };

      const kpis = [...r0.shadowRoot.querySelectorAll('urbi-kpi')]
        .map((k: any) => [k.getAttribute('rotulo'), k.valor, k.getAttribute('variante') ?? '']);
      const cartoes = [...r0.shadowRoot.querySelectorAll('urbi-card.leitura')].map((c: any) => ({
        id: c.dataset.cartao, titulo: c.getAttribute('titulo'), clicavel: c.hasAttribute('clicavel'),
        textos: [...c.querySelectorAll('urbi-prosa')].map((p) => p.textContent?.trim()),
      }));
      const benchmark = [...r0.shadowRoot.querySelectorAll('.item-benchmark')].map((it: any) => {
        const barra = it.querySelector('urbi-barra-progresso') as any;
        return {
          campo: it.dataset.campo, textos: [...it.querySelectorAll('urbi-prosa')].map((p: any) => p.innerText.trim()),
          barra: barra ? { valor: barra.valor, limiar: barra.limiar, cor: barra.getAttribute('cor'), rotulo: barra.getAttribute('rotulo') } : null,
        };
      });

      // ── Os dois gráficos: a mesma largura, a mesma margem, a mesma altura ──
      const caixa = (rotulo: string) => {
        const svg = q(`svg[aria-label="${rotulo}"]`);
        const r = svg.getBoundingClientRect();
        // A margem do desenho: onde começa a linha do zero (o fim do eixo Y).
        const zero = [...svg.querySelectorAll('line')].map((l) => l.getBoundingClientRect()).sort((a, b) => b.width - a.width)[0];
        // Nenhum texto do desenho sai da borda, onde o `svg` o cortaria.
        const cortados = [...svg.querySelectorAll('text')].filter((t) => {
          const b = t.getBoundingClientRect();
          return b.left < r.left - 0.5 || b.right > r.right + 0.5;
        }).map((t) => t.textContent);
        return {
          cortados, esquerda: Math.round(r.left), largura: Math.round(r.width), altura: Math.round(r.height), eixo: Math.round(zero.left),
          espaco: Math.round((svg.closest('.graf-wrap') as HTMLElement).clientWidth), corpo: Math.round(r0.getBoundingClientRect().width),
        };
      };
      const graficos = { acumulado: caixa('Fluxo de caixa acumulado'), mensal: caixa('Fluxo de caixa mensal') };

      // ── O quadro de benchmark, com a regra de coluna do primitivo ────────
      const linha = q('urbi-grid.linha-benchmark');
      vestirGrade(linha);
      const topos = [...linha.children].map((x) => Math.round(x.getBoundingClientRect().top));
      const linhasBenchmark = new Set(topos).size;

      // ── Trocar de aba vai para a URL, e a URL reabre a aba ───────────────
      const idas: unknown[] = [];
      const anotar = (e: Event) => idas.push((e as CustomEvent).detail);
      el.addEventListener('viab:subaba-topo', anotar);
      barraDoResumo.dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: 'pendencias' }, bubbles: true, composed: true }));
      el.removeEventListener('viab:subaba-topo', anotar);
      await assentar();
      const depoisDoClique = { pagina: (sr().querySelector('urbi-abas.etapas') as any).ativa, aba: barraDoResumo.ativa };
      const aberto = async (aba: string, subAba: string) => {
        el.aba = aba; el.subAba = subAba;
        await assentar();
        return { pagina: (sr().querySelector('urbi-abas.etapas') as any).ativa, aba: (resumo()?.shadowRoot.querySelector('urbi-abas.abas-resumo') as any)?.ativa ?? null };
      };
      // O endereço antigo da sub-aba que saiu abre o Fluxo de Caixa, com a tabela.
      const tabelasDoFluxo = async () => {
        const ver = () => sr().querySelector('viab-fluxo-ver') as any;
        await esperar(() => !!ver()?.shadowRoot?.querySelector('table.fx'));
        return ver()?.shadowRoot?.querySelectorAll('table.fx').length ?? 0;
      };
      const enderecos = {
        proformaAntiga: await aberto('fluxo', 'proforma'),
        resultados: { ...await aberto('resultados', 'analise-financeira'), tabelas: await tabelasDoFluxo() },
        indicadores: await aberto('resumo', 'indicadores'),
      };
      await esperar(() => !!resumo() && !resumo().carregando);
      return { ...await this.medirPendencias(raiz), abasDoResumo, ordem, proforma, kpis, cartoes, benchmark, linhasBenchmark, graficos, idas, depoisDoClique, enderecos };
    },
    async medirPendencias(raiz: HTMLElement) {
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
        for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 0)); await el.updateComplete; await resumo()?.updateComplete; }
      };
      const r0 = resumo();
      const kpiDe = (r: any, rotulo: string) => ([...r.shadowRoot.querySelectorAll('urbi-kpi')] as any[])
        .find((k) => k.getAttribute('rotulo') === rotulo)?.valor;

      // ── O que falta ────────────────────────────────────────────────────
      const card = r0.shadowRoot.querySelector('urbi-card.o-que-falta') as any;
      const lista = card.querySelector('urbi-lista') as any;
      const itens = (lista.itens ?? []) as any[];
      // O que cada linha desenha (o stub não chama `render_item`): o texto do template.
      const desenho = itens.map((it, i) => {
        const tmp = document.createElement('div');
        render(lista.render_item(it, i), tmp);
        return {
          respiro: tmp.firstElementChild?.matches('urbi-hospedeiro') ?? false,
          badge: tmp.querySelector('urbi-badge')?.textContent?.trim() ?? null,
          cor: tmp.querySelector('urbi-badge')?.getAttribute('cor') ?? null,
          textos: [...tmp.querySelectorAll('urbi-prosa')].map((x) => x.textContent?.trim()),
        };
      });
      const abas = (sr().querySelector('urbi-abas.etapas') as any).abas as { id: string; label: string }[];
      const totalDaBarra = abas.reduce((t, a) => t + Number(/ · (\d+)$/.exec(a.label)?.[1] ?? 0), 0);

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
      const roiAntes = kpiDe(r0, 'ROI');
      const dados = (globalThis as any).__resumoDados;
      for (const l of dados.custos.dados) if (l.grupo === 'obra') l.orcamento_valor = Number(l.orcamento_valor) + 1_000_000;
      const versao = el.contexto.estado?.versao;
      avisarSeGravou(barra, ['custos'], { ok: true });
      await esperar(() => el.contexto.estado?.versao !== versao);
      el.aba = 'resumo';
      el.subAba = '';
      await assentar();
      await esperar(() => !!resumo() && !resumo().carregando);
      const roiDepois = kpiDe(resumo(), 'ROI');

      // ── Outro estudo, com o Resumo numa aba que não é a primeira ─────────
      el.subAba = 'indicadores';
      await assentar();
      const doOutro = structuredClone(dados);
      for (const g of doOutro.receitas.dados) for (const t of g.tipologias) t.preco_m2 = 12_000;
      let soltar!: () => void;
      const espera = new Promise<void>((ok) => { soltar = ok; });
      (globalThis as any).urbiVerso.api = async (rota: string) => {
        await espera;
        const r = respostaDaRota(rota.replace('/77', `/${ESTUDO_AVANCADO.id}`), doOutro);
        return r === undefined ? { dados: [] } : structuredClone(r);
      };
      el.subAba = '';
      el.estudo = { ...ESTUDO_AVANCADO, id: 77 };
      await assentar();
      const noMeio = { kpis: resumo().shadowRoot.querySelectorAll('urbi-kpi').length, carregando: !!resumo().shadowRoot.querySelector('urbi-loading') };
      soltar();
      await esperar(() => !resumo().carregando);
      const troca = { noMeio, aba: resumo().shadowRoot.querySelector('urbi-abas.abas-resumo').ativa, vgv: kpiDe(resumo(), 'VGV potencial') };
      // O harness confere o `exigir` depois da medida: a página termina em Indicadores, como começou.
      el.subAba = 'indicadores';
      await assentar();

      return {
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
        roiAntes, roiDepois, troca,
      };
    },
  };
}

export const caso = casoResumo('resumo-blocos', { comFunding: true, gruposAplicados: false });

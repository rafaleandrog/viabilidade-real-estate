// Caso de render: a página da Empresa inteira, com três Avançados de datas diferentes (um deles de nome
// que não cabe e com funding), um Preliminar, um rascunho e um estudo sem acesso. Mede o que a tela
// desenha e o que ela diz; a conta é de `tela-empresa.test.ts`, contra o backend do app.

import '../../tela-empresa.js';
import { respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { aplicarGeometria } from './geometria-real.js';
import { ESTUDO, PRODUTOS } from './dados.js';

const NOME_LONGO = 'Residencial Parque das Águas Claras Torre Norte Segunda Etapa com Mall';
const avancado = (id: number, nome: string, inicio: string) => ({
  id, nome, status: 'aprovado', nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao', empresa_id: 7,
  data_inicio_projeto: inicio, origem_terreno: 'nucleo', terreno_manual_area: 4_800,
  imoveis: [{ imovel_nucleo_id: 70 + id, tipo_imovel: 'lote' }, ...(id === 3 ? [{ imovel_nucleo_id: 71, tipo_imovel: 'lote' }] : [])],
});
export const ESTUDOS = [
  avancado(1, NOME_LONGO, 'jan/2027'), avancado(2, 'Beta', 'jul/2028'), avancado(3, 'Gama', 'mar/2030'),
  { ...ESTUDO, id: 4, nome: 'Preliminar Sul', status: 'aprovado', nivel_analise: 'preliminar', empresa_id: 7, imoveis: [] },
  { ...avancado(5, 'Rascunho Leste', 'jan/2025'), status: 'rascunho' },
  { ...avancado(6, 'De outra Empresa', 'jan/2024'), empresa_id: 8 },
];
export const EMPRESA = { id: 7, nome: 'Incorporadora Norte', descricao: 'Zona norte', estudos_alocados: 6, estudos_aprovados: 5 };

/** O que o stub do harness não desenha, nos dois casos da página. */
export const NAO_REPRODUZIDO = [
  'urbi-badge.ativo', 'urbi-badge.cor', 'urbi-badge.interativo', 'urbi-banner.variante', 'urbi-botao.icone', 'urbi-botao.pequeno',
  'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-kpi.formato', 'urbi-kpi.variante',
  'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo', 'urbi-tabela.colunas', 'urbi-tabela.linhas', 'urbi-tabela.responsivo',
];

const esperar = () => new Promise((r) => setTimeout(r, 10));

/** A API do app para esta página. `quebrar`: rota que falha. */
export function api(rota: string, quebrar?: RegExp): unknown {
  if (quebrar?.test(rota)) throw Object.assign(new Error('fora do ar'), { status: 500 });
  const [caminho] = rota.split('?');
  const m = /^\/estudos\/(\d+)(\/.*)?$/.exec(caminho);
  if (m) {
    const e = ESTUDOS.find((x) => x.id === Number(m[1]))!;
    const d = respostasEstudoAvancado(e.id === 1);
    d.parametros.data_inicio_projeto = (e as any).data_inicio_projeto;
    const r = ({
      '': { ...e, juros_tabela_aa_padrao: 0 }, '/avancado/receitas': d.receitas, '/avancado/custos': d.custos,
      '/avancado/cronograma': d.cronograma, '/avancado/parametros': d.parametros, '/avancado/funding': d.operacoesFunding,
      '/preliminar/produtos': { dados: structuredClone(PRODUTOS) },
    } as Record<string, unknown>)[m[2] ?? ''];
    if (r) return r;
  }
  if (caminho === '/empresas') return { dados: [EMPRESA], total: 1 };
  if (caminho === '/estudos') return { dados: structuredClone(ESTUDOS), total: ESTUDOS.length };
  if (caminho === '/avancado/curvas') return { dados: [] };
  if (caminho.startsWith('/config')) return { parametros: { aliquota_ret_pct: 4 } };
  if (caminho === '/imoveis/situacao') return { dados: [{ imovel_nucleo_id: 71, tipo_imovel: 'lote', situacao: 'comprometido', origem: 'automatica', estudos: [] }] };
  if (caminho.startsWith('/lote-parametros')) return { dados: [] };
  // O imóvel no módulo.
  const id = Number(/(\d+)$/.exec(caminho)?.[1]);
  return { id, id_legivel: `QD 305 LT ${id}`, tipo: 'lote', area: 4_800, area_m2: 4_800 };
}

export async function montarPagina(raiz: HTMLElement, quebrar?: RegExp): Promise<any> {
  const g = globalThis as any;
  g.__navegou = []; g.__avisos = [];
  g.urbiVerso.api = async (rota: string) => api(rota, g.__quebrar ?? quebrar);
  g.urbiVerso.contexto = () => ({ nivel: 'leitura', roles: [], carregado: true });
  g.urbiVerso.navegarSub = (s: string) => { g.__navegou.push(s); };
  g.urbiVerso.href = (s: string) => `/viabilidade${s}`;
  g.urbiVerso.notificar = (m: string) => { g.__avisos.push(m); };
  const el = document.createElement('viab-tela-empresa') as any;
  el.empresaId = 7;
  raiz.appendChild(el);
  for (let i = 0; i < 100 && (el.carregando || (el.dados && !el.situacoes && !el.falhaTerrenos)); i++) await esperar();
  await el.updateComplete; await esperar(); await el.updateComplete;
  aplicarGeometria(el.shadowRoot);
  // O `sem-expandir` do primitivo, que o stub não reproduz: a pilha tem a altura do conteúdo, e quem rola é a página.
  const pilha = el.shadowRoot.querySelector('.blocos[sem-expandir]');
  if (pilha) pilha.shadowRoot.appendChild(document.createElement('style')).textContent = ':host{flex:none!important;overflow:visible!important}';
  return el;
}

const limpo = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

export const caso = {
  nome: 'empresa-pagina',
  exigir: [
    { seletor: 'urbi-kpi', minimo: 6 }, { seletor: '[data-tempo]', minimo: 3 }, { seletor: 'svg .segmento', minimo: 30 },
    { seletor: 'table.fx tbody tr', minimo: 6 },
  ],
  aceitaNaoReproduzido: NAO_REPRODUZIDO,
  async montar(raiz: HTMLElement): Promise<void> { await montarPagina(raiz); },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const el = raiz.querySelector('viab-tela-empresa') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const q = (s: string) => [...sr.querySelectorAll(s)] as HTMLElement[];
    const kpis = q('urbi-kpi').map((k) => [k.getAttribute('rotulo'), k.getAttribute('valor') ?? (k as any).valor]);
    const kpisCabem = q('urbi-kpi').map((k) => [k.getAttribute('rotulo'), k.scrollWidth - k.clientWidth]).filter(([, s]) => (s as number) > 1);
    const blocos = [...sr.querySelector('.blocos')!.children].map((b) => b.getBoundingClientRect()).filter((b) => b.height > 0);
    const vaos = blocos.slice(1).map((b, i) => Math.round(b.top - blocos[i].bottom));
    const legenda = q('.legenda li').map(limpo);
    const avisos = q('[data-aviso]').map((a) => [a.dataset.aviso, limpo(a)]);

    // Linha do tempo: a barra no trilho, na proporção do calendário.
    const r = el.consolidado;
    const prazo = r.mensal.rotulos.length;
    const tempo = r.estudosNoFluxo.map((e: any) => {
      const linha = sr.querySelector(`[data-tempo="${e.id}"]`)!;
      const t = linha.querySelector('.tempo-trilho')!.getBoundingClientRect();
      const b = linha.querySelector('.tempo-barra')!.getBoundingClientRect();
      const nome = linha.querySelector('.tempo-nome') as HTMLElement;
      const datas = linha.querySelector('.tempo-datas') as HTMLElement;
      return {
        inicioErro: Math.abs((b.left - t.left) / t.width - e.inicio / prazo), larguraErro: Math.abs(b.width / t.width - (e.fim - e.inicio + 1) / prazo),
        trilho: Math.round(t.width), dentro: b.right <= t.right + 0.5, nomeInteiro: nome.scrollWidth <= nome.clientWidth + 1 && getComputedStyle(nome).textOverflow !== 'ellipsis',
        datasInteiras: datas.scrollWidth <= datas.clientWidth + 1 && datas.getBoundingClientRect().right <= innerWidth, texto: limpo(datas),
      };
    });

    // Gráfico: rola por dentro abaixo da largura mínima; a linha do zero é uma só para os dois eixos.
    const graf = sr.querySelector('.graf-wrap') as HTMLElement;
    const grafico = {
      visivel: Math.round(graf.clientWidth), desenho: Math.round(graf.scrollWidth), dentro: graf.getBoundingClientRect().right <= innerWidth + 0.5,
      eixosInteiros: q('.graf svg text').every((t) => { const b = t.getBoundingClientRect(); const s = sr.querySelector('.graf svg')!.getBoundingClientRect(); return b.left >= s.left - 0.5 && b.right <= s.right + 0.5; }),
      cores: new Set(q('svg .segmento').map((s) => s.getAttribute('fill'))).size, legenda: q('.legenda li').length,
      pontos: [getComputedStyle(sr.querySelector('.legenda .ponto')!).backgroundColor, getComputedStyle(sr.querySelector('.graf circle')!).fill],
    };

    // Tabela mensal: só a coluna da linha fica presa no celular, e o último mês aparece rolando.
    (sr.querySelector('[data-visao="mensal"]') as HTMLElement | null)?.click();
    el.visao = 'mensal';
    await el.updateComplete;
    const wrap = sr.querySelector('.fx-wrap') as HTMLElement;
    const ths = [...wrap.querySelectorAll('thead th')] as HTMLElement[];
    const presas = ths.filter((th) => getComputedStyle(th).position === 'sticky' && getComputedStyle(th).left !== 'auto');
    wrap.scrollLeft = wrap.scrollWidth;
    const caixa = wrap.getBoundingClientRect();
    const primeira = wrap.querySelector('tbody td.c1')!.getBoundingClientRect();
    const fim = Math.max(...presas.map((t) => t.getBoundingClientRect().right));
    const ultimo = ths[ths.length - 1].getBoundingClientRect();
    const tabela = {
      presas: presas.map((t) => t.className), c1Fixa: Math.abs(primeira.left - caixa.left) <= 1.5, colunas: ths.length,
      ultimoVisivel: ultimo.left >= fim - 1 && ultimo.right <= caixa.right + 1, dentro: caixa.right <= innerWidth + 0.5,
      presasOcupam: (fim - caixa.left) / caixa.width,
      cabe: [...wrap.querySelectorAll('td')].every((c) => c.scrollWidth <= c.clientWidth + 1),
      totalAlinhado: Math.abs(wrap.querySelector('thead .c4')!.getBoundingClientRect().left - wrap.querySelector('tbody .c4')!.getBoundingClientRect().left) < 1,
    };
    wrap.scrollLeft = 0;

    // Abrir uma linha mostra os estudos dela; e o CSV sai com as mesmas células.
    const linhas = () => q('table.fx tbody tr').map((t) => t.dataset.linha);
    const fechadas = linhas();
    (sr.querySelector('tr[data-linha="receita"] .toggle') as HTMLElement).click();
    await el.updateComplete;
    const abertas = linhas();
    const daTela = q('table.fx tbody tr[data-linha^="receita"]').map((t) => [...t.querySelectorAll('td')].map(limpo).slice(1));
    let csv = '';
    const criar = URL.createObjectURL;
    const revogar = URL.revokeObjectURL;
    URL.createObjectURL = ((b: Blob) => { (globalThis as any).__blob = b; return '#'; }) as any;
    URL.revokeObjectURL = () => {};
    (sr.querySelector('.exportar-csv') as HTMLElement).click();
    csv = await ((globalThis as any).__blob as Blob).text();
    URL.createObjectURL = criar; URL.revokeObjectURL = revogar;
    // Nome de linha que quebra: onde começa cada linha de texto do botão.
    const quebra = q('table.fx .toggle').map((b) => {
      const faixa = document.createRange();
      const lefts: number[] = [];
      for (const n of b.childNodes) if (n.nodeType === 3 && n.textContent!.trim()) { faixa.selectNode(n); lefts.push(...[...faixa.getClientRects()].filter((c) => c.width > 1).map((c) => Math.round(c.left))); }
      return lefts;
    });
    const linhasCsv = csv.split('\n');
    const cab = linhasCsv.findIndex((l) => l.startsWith('Linha;'));
    const doCsv = linhasCsv.slice(cab + 1, cab + 1 + daTela.length).map((l) => l.split(';').slice(1));

    // A lista de estudos: o stub da tabela não chama `render`, então as células saem da função da tela.
    const t = sr.querySelector('urbi-tabela') as any;
    const { render } = await import('lit');
    // O stub do botão não tem os 4px de respiro do primitivo: entram aqui, e o nome tem de começar na borda da célula.
    const borda = sr.appendChild(document.createElement('div'));
    render(t.colunas[0].render(t.linhas[0]), borda);
    const botao = borda.querySelector('urbi-botao') as any;
    await botao.updateComplete;
    const respiro = document.createElement('style');
    respiro.textContent = ':host{padding:0 4px!important;border:0!important;margin:0!important} button,.rc-corpo{padding:0!important;border:0!important;margin:0!important}';
    botao.shadowRoot.appendChild(respiro);
    const texto = document.createRange();
    texto.selectNodeContents(botao);
    const nomeNaBorda = Math.round((texto.getBoundingClientRect().left - borda.getBoundingClientRect().left) * 10) / 10;
    borda.remove();
    const celula = (linha: any, id: string) => {
      const col = t.colunas.find((c: any) => c.id === id);
      const d = document.createElement('div');
      render(col.render ? col.render(linha) : col.valor(linha), d);
      return { texto: limpo(d), href: d.querySelector('[href]')?.getAttribute('href') ?? null };
    };
    const estudos = t.linhas.map((l: any) => ({
      nome: celula(l, 'nome'), tipo: celula(l, 'tipo').texto, status: celula(l, 'status').texto, terreno: celula(l, 'terreno').texto, soma: celula(l, 'soma').texto,
    }));
    (sr.querySelector('urbi-botao-voltar') as HTMLElement).dispatchEvent(new CustomEvent('urbi:voltar'));
    el.visao = 'anual'; await el.updateComplete;
    return {
      vaos, legenda, quebra, nomeNaBorda, kpis, kpisCabem, avisos, tempo, grafico, tabela, fechadas, abertas, daTela, doCsv, estudos,
      navegou: (globalThis as any).__navegou, avisosToast: (globalThis as any).__avisos,
    };
  },
};

// Caso de render: a sub-aba Data room de Empreendimento no Avançado. Monta a
// `viab-tela-avancado` (e não o componente solto) porque o que se prova aqui é a FIAÇÃO:
// a sub-aba monta o `viab-data-room` com a permissão de escrita, e cada botão chama a rota
// certa. A API é um servidor em memória que registra toda escrita, e o upload é o `fetch`
// da página. O stub de `urbi-tabela` não desenha linha: `linhasDaTela` executa o `render`
// das colunas de verdade, então os botões clicados são os da tela.

import { render } from 'lit';
import '../../tela-avancado.js';
import { ESTUDO } from './dados.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

export const DOCS_ANTIGOS = [
  { id: 1, categoria: 'imagem_principal', nome_arquivo: 'capa.png', documento: 11, url: '/u/1?token=t', ordem: 0, principal: true, criado_em: '2026-11-02T12:00:00Z' },
  { id: 2, categoria: 'planta', nome_arquivo: 'planta-tipo.pdf', documento: 12, url: '/u/2?token=t', ordem: 1, principal: false, criado_em: '2026-11-03T12:00:00Z' },
];

const DOCS_NOVOS = [
  { id: 3, categoria: null, secao: 'juridico', nome: '<img src=x onerror=alert(1)>', link: 'https://exemplo.com/processo', documento: null, url: null, ordem: 2, principal: false, criado_em: '2026-12-01T12:00:00Z' },
  { id: 4, categoria: null, secao: 'terreno', nome: 'Laudo vencido', nome_arquivo: 'laudo.pdf', documento: null, url: null, ordem: 3, principal: false, criado_em: '2026-12-01T12:00:00Z' },
  { id: 5, categoria: null, secao: 'projeto', nome: 'Fachada', nome_arquivo: 'fachada.webp', documento: 15, url: '/u/5?token=t', ordem: 4, principal: false, criado_em: '2026-12-02T12:00:00Z' },
];

const DOCS_APELO = [
  { id: 7, tipo_dado: 'mercado', nome_arquivo: 'mercado.pdf', documento: 17, texto_adicional: null, criado_em: '2026-11-04T12:00:00Z' },
  { id: 8, tipo_dado: 'anuncios', nome_arquivo: null, documento: null, texto_adicional: 'Anúncios coletados na região' },
];

export const ACEITA = comPainelNaCasca([
  'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-banner.variante', 'urbi-botao.ariaLabel',
  'urbi-botao.compacto', 'urbi-botao.desabilitado', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo',
  'urbi-grid.min', 'urbi-icone.classe', 'urbi-linha.gap', 'urbi-linha.justificar', 'urbi-linha.quebrar',
  'urbi-tabela.colunas', 'urbi-tabela.linhas', 'urbi-tabela.responsivo',
]);

const G = globalThis as any;
let docs: any[] = [];
let escritas: { metodo: string; rota: string; corpo: any }[] = [];
let uploads: { nome: string; tipo: string }[] = [];
let avisos: string[] = [];
let recusarUpload = false;
let recusarEscrita = false;
let confirmar = false;
let perguntas = 0;

function instalarApi(iniciais: any[], apeloFalha: boolean) {
  docs = iniciais.map((d) => ({ ...d }));
  escritas = []; uploads = []; avisos = []; perguntas = 0;
  recusarUpload = recusarEscrita = confirmar = false;
  G.urbiVerso.notificar = (m: string, t: string) => { avisos.push(`${t}: ${m}`); };
  G.urbiVerso.confirmar = async () => { perguntas++; return confirmar; };
  G.fetch = async (rota: string, opts: any) => {
    if (!String(rota).includes('/estudo_documentos/__upload')) throw new Error(`fetch inesperado: ${rota}`);
    const f = opts.body.get('file') as File;
    uploads.push({ nome: f.name, tipo: f.type });
    return { json: async () => (recusarUpload ? { erro: true, mensagem: 'Arquivo muito grande' } : { upload_id: 900 }) };
  };
  G.urbiVerso.api = async (rota: string, opts?: any) => {
    const metodo = opts?.method ?? 'GET';
    if (metodo !== 'GET') {
      const corpo = opts?.body ? JSON.parse(opts.body) : null;
      escritas.push({ metodo, rota, corpo });
      if (recusarEscrita) return { erro: true, mensagem: 'Recusado pelo servidor' };
      const id = Number(/documentos\/(\d+)/.exec(rota)?.[1]);
      if (metodo === 'POST') {
        const novo = { categoria: null, documento: corpo.upload_id ?? null, url: corpo.upload_id ? '/u/9?token=t' : null, principal: false, ...corpo, id: 99 };
        docs = [...docs, novo];
        return novo;
      }
      if (rota.endsWith('/remover')) { docs = docs.filter((d) => d.id !== id); return { ok: true }; }
      const { imagem_principal, ...resto } = corpo;
      docs = docs.map((d) => ({
        ...d, ...(d.id === id ? resto : {}),
        principal: imagem_principal === undefined ? d.principal : imagem_principal && d.id === id,
      }));
      return docs.find((d) => d.id === id);
    }
    if (rota.includes('/empreendimento/documentos')) return { dados: docs.map((d) => ({ ...d })) };
    if (rota.includes('/apelo-comercial')) return apeloFalha ? { erro: 'falhou' } : { apelo: null, documentos: DOCS_APELO };
    return { dados: [] };
  };
}

const painelDe = (el: any) => el.shadowRoot?.querySelector('viab-data-room') as any;

export async function assentar(el: any): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    await painelDe(el)?.updateComplete;
    await painelDe(el)?.shadowRoot?.querySelector('viab-data-room-janela')?.updateComplete;
  }
}

export async function montarDataRoom(
  raiz: HTMLElement,
  { iniciais = [...DOCS_ANTIGOS, ...DOCS_NOVOS], apeloFalha = false, estado = {} as Record<string, unknown> } = {},
): Promise<any> {
  instalarApi(iniciais, apeloFalha);
  const el = document.createElement('viab-tela-avancado') as any;
  el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado' };
  Object.assign(el, { status: 'rascunho', podeEditar: true }, estado);
  el.aba = 'empreendimento';
  el.subAba = 'data-room';
  raiz.appendChild(el);
  await assentar(el);
  return el;
}

/** As células que a tabela de cada seção desenharia, numa caixa fora da tela. */
function linhasDaTela(el: any): { secao: string; item: any; caixa: HTMLElement }[] {
  const saida: { secao: string; item: any; caixa: HTMLElement }[] = [];
  for (const t of painelDe(el).shadowRoot.querySelectorAll('urbi-tabela[data-itens]') as any) {
    for (const item of t.linhas) {
      const caixa = document.createElement('div');
      for (const c of t.colunas) {
        const cel = document.createElement('div');
        cel.setAttribute('data-coluna', c.id);
        render(c.render ? c.render(item) : c.valor(item), cel);
        caixa.appendChild(cel);
      }
      saida.push({ secao: t.getAttribute('data-itens'), item, caixa });
    }
  }
  return saida;
}

const botaoAdicionar = (cartao: Element) =>
  [...cartao.querySelectorAll('urbi-botao')].find((b: any) => /^Adicionar em /.test(b.ariaLabel ?? '')) as HTMLElement | undefined;

/** Clica em cada Abrir e Baixar e devolve o que o navegador receberia, sem abrir aba. */
function abertos(caixa: HTMLElement): string[] {
  const saida: string[] = [];
  const original = window.open;
  try {
    for (const b of caixa.querySelectorAll('urbi-botao[variante=texto]') as any) {
      window.open = ((url: string, alvo: string, opcoes: string) => {
        saida.push([b.textContent.trim(), b.ariaLabel, url, alvo, opcoes].join(' | '));
        return null;
      }) as any;
      b.click();
    }
  } finally { window.open = original; }
  return saida;
}

export function lerPainel(el: any) {
  const sr = painelDe(el).shadowRoot;
  const cartoes = [...sr.querySelectorAll('urbi-card[data-categoria]')] as HTMLElement[];
  return {
    ativa: painelDe(el).ativa === true,
    secoes: cartoes.map((c) => c.getAttribute('data-categoria')),
    // `slot="acoes"` do cartão é a linha do título; fora dele o botão volta a ocupar uma linha.
    comAdicionar: cartoes.filter((c) => botaoAdicionar(c)?.parentElement?.matches('urbi-card > [slot=acoes]') && botaoAdicionar(c)!.getClientRects().length > 0)
      .map((c) => c.getAttribute('data-categoria')),
    vazios: [...sr.querySelectorAll('p.vazio')].map((n: any) => n.textContent.trim()),
    // A marca é um `urbi-icone`: a sonda a traduz pelo ícone de fato desenhado.
    checklist: [...sr.querySelectorAll('.check li')].map((n: any) => {
      const classe = n.querySelector('urbi-icone.marca')?.getAttribute('classe') ?? '';
      const marca = classe.includes('fa-check') ? '✓ ' : classe.includes('fa-circle') ? '○ ' : '';
      return marca + n.textContent.trim().replace(/\s+/g, ' ');
    }),
    itens: linhasDaTela(el).map(({ secao, caixa }) => ({
      secao,
      nome: caixa.querySelector('[data-coluna=nome]')!.textContent!.trim(),
      icone: caixa.querySelector('[data-coluna=nome] urbi-icone')?.getAttribute('classe') ?? '',
      html: caixa.querySelectorAll('img, script').length,
      tipo: caixa.querySelector('[data-coluna=tipo]')!.textContent!.trim().replace(/\s+/g, ' '),
      data: caixa.querySelector('[data-coluna=data]')!.textContent!.trim(),
      links: abertos(caixa),
      acoes: [...caixa.querySelectorAll('urbi-linha[data-acoes] > urbi-botao')].map((b: any) => b.ariaLabel),
      // Os dois grupos nas pontas são o que põe cada ação na mesma posição em toda linha.
      pontas: caixa.querySelector('[data-coluna=acoes] > urbi-linha')?.getAttribute('justificar') ?? '',
      indisponivel: /indisponível/.test(caixa.textContent ?? ''),
    })),
  };
}

type Leitura = ReturnType<typeof lerPainel>;

/** O que Informações mostra, montada e oculta ao lado do Data room: a imagem e as plantas. */
async function lerInformacoes(el: any): Promise<{ imagem: string | null; planta: boolean }> {
  const info = el.shadowRoot.querySelector('viab-empreendimento-info') as any;
  await info.updateComplete;
  const capa = info.shadowRoot.querySelector('viab-imagem-principal') as any;
  await capa.updateComplete;
  return {
    imagem: capa.shadowRoot.querySelector('img')?.getAttribute('src') ?? null,
    planta: /Planta tipo/.test(info.shadowRoot.textContent),
  };
}

/** Troca de sub-aba como a tela do estudo faz: o evento da barra, e a rota que ele devolve. */
async function irPara(el: any, id: string): Promise<void> {
  el.addEventListener('viab:subaba-topo', (e: any) => { el.subAba = e.detail.sub; }, { once: true });
  evento(el.shadowRoot.querySelector('urbi-hospedeiro[slot=data-room]').parentElement, 'urbi:aba-selecionar', { id });
  await assentar(el);
}

async function clicarAcao(el: any, nome: string, acao: RegExp): Promise<void> {
  const linha = linhasDaTela(el).find((l) => l.item.nome === nome)!;
  const botao = [...linha.caixa.querySelectorAll('urbi-botao')].find((b: any) => acao.test(b.ariaLabel)) as HTMLElement;
  botao.click();
  await assentar(el);
}

const janelaDe = (el: any) => painelDe(el).shadowRoot.querySelector('viab-data-room-janela') as any;
const evento = (n: any, tipo: string, detail: any) => n.dispatchEvent(new CustomEvent(tipo, { detail, bubbles: true, composed: true }));

async function abrirAdicionar(el: any, secao: string): Promise<any> {
  botaoAdicionar(painelDe(el).shadowRoot.querySelector(`urbi-card[data-categoria=${secao}]`))!.click();
  await assentar(el);
  return janelaDe(el);
}

async function digitar(el: any, rotulo: string, valor: string): Promise<void> {
  const campo = janelaDe(el).shadowRoot.querySelector(`urbi-input[label=${rotulo}]`);
  evento(campo, 'urbi:input-change', { valor });
  await assentar(el);
}

async function escolher(el: any, rotulo: string, valor: string): Promise<void> {
  evento(janelaDe(el).shadowRoot.querySelector(`urbi-select[label=${rotulo}]`), 'urbi:select-change', { valor });
  await assentar(el);
}

async function confirmarJanela(el: any): Promise<void> {
  const b = [...janelaDe(el).shadowRoot.querySelectorAll('urbi-botao')].at(-1) as HTMLElement;
  b.click();
  await assentar(el);
}

const errosDa = (el: any) => {
  const sr = janelaDe(el)?.shadowRoot;
  if (!sr) return null;
  return [...[...sr.querySelectorAll('urbi-input')].map((i: any) => i.erro), sr.querySelector('urbi-banner')?.textContent].filter(Boolean);
};

export interface MedidaDataRoom {
  inicio: Leitura;
  passos: Record<string, any>;
}

export const caso = {
  nome: 'data-room',
  exigir: [
    { seletor: 'viab-data-room', minimo: 1 },
    { seletor: 'urbi-card[data-categoria]', minimo: 5 },
  ],
  aceitaNaoReproduzido: ACEITA,
  async montar(raiz: HTMLElement): Promise<void> { await montarDataRoom(raiz); },
  /** Roda no navegador: lê a tela e percorre cada ação, com a API em memória. */
  async medir(raiz: HTMLElement): Promise<MedidaDataRoom> {
    const el = raiz.querySelector('viab-tela-avancado') as any;
    const inicio = lerPainel(el);
    const passos: Record<string, any> = {};
    const novas = () => { const e = escritas; escritas = []; return e; };

    // Adicionar link: vazio não chama a API; endereço ruim também não; o bom grava.
    await abrirAdicionar(el, 'juridico');
    passos.titulo = janelaDe(el).shadowRoot.querySelector('urbi-modal').title;
    await escolher(el, 'Tipo', 'link');
    await confirmarJanela(el);
    passos.linkVazio = { erros: errosDa(el), escritas: novas() };
    await digitar(el, 'Nome', 'Processo');
    await digitar(el, 'Endereço', 'javascript:alert(1)');
    await confirmarJanela(el);
    passos.linkRuim = { erros: errosDa(el), escritas: novas() };
    await digitar(el, 'Endereço', ' https://exemplo.com/p ');
    recusarEscrita = true;
    await confirmarJanela(el);
    passos.linkRecusado = { erros: errosDa(el), nome: janelaDe(el).shadowRoot.querySelector('urbi-input[label=Nome]').valor };
    recusarEscrita = false; novas();
    await confirmarJanela(el);
    passos.linkBom = { aberta: !!janelaDe(el), escritas: novas(), avisos: avisos.splice(0), naTela: lerPainel(el).itens.some((i) => i.nome === 'Processo') };

    // Adicionar arquivo: upload que falha não registra nada; tipo vem da extensão.
    await abrirAdicionar(el, 'financeiro');
    const seletor = () => janelaDe(el).shadowRoot.querySelector('urbi-seletor-arquivo');
    evento(seletor(), 'urbi:seletor-arquivo-change', { arquivo: new File(['x'], 'programa.exe') });
    await assentar(el);
    await confirmarJanela(el);
    passos.tipoRuim = { erros: errosDa(el), uploads: uploads.length };
    evento(seletor(), 'urbi:seletor-arquivo-change', { arquivo: new File(['x'], 'fluxo.xlsx') });
    await assentar(el);
    passos.nomeSugerido = janelaDe(el).shadowRoot.querySelector('urbi-input[label=Nome]').valor;
    recusarUpload = true;
    await confirmarJanela(el);
    passos.uploadRecusado = { erros: errosDa(el), escritas: novas() };
    recusarUpload = false; uploads = [];
    await confirmarJanela(el);
    passos.arquivoBom = { aberta: !!janelaDe(el), escritas: novas(), uploads: [...uploads], avisos: avisos.splice(0) };

    // Editar nome e seção.
    await clicarAcao(el, 'planta-tipo.pdf', /^Editar/);
    await digitar(el, 'Nome', 'Planta tipo');
    await escolher(el, 'Seção', 'terreno');
    await confirmarJanela(el);
    passos.editar = { aberta: !!janelaDe(el), escritas: novas(), avisos: avisos.splice(0) };

    // Outra imagem principal.
    await clicarAcao(el, 'Fachada', /imagem principal$/);
    passos.principal = { escritas: novas(), avisos: avisos.splice(0), marcados: lerPainel(el).itens.filter((i) => /Imagem principal/.test(i.tipo)).map((i) => i.nome) };

    // Informações fica montada: ao voltar a ela, a imagem e os anexos são os de agora.
    passos.informacoesOculta = await lerInformacoes(el);
    await irPara(el, 'informacoes');
    passos.informacoesVisivel = await lerInformacoes(el);
    await irPara(el, 'data-room');
    novas(); avisos.splice(0);

    // Remover: sem confirmar não chama a API.
    await clicarAcao(el, 'Fachada', /^Remover/);
    passos.removerNao = { perguntas, escritas: novas() };
    confirmar = true;
    await clicarAcao(el, 'Fachada', /^Remover/);
    passos.removerSim = { perguntas, escritas: novas(), avisos: avisos.splice(0), naTela: lerPainel(el).itens.some((i) => i.nome === 'Fachada') };
    await irPara(el, 'informacoes');
    passos.informacoesSemImagem = await lerInformacoes(el);

    // Quem só lê, e o estudo Aprovado: nenhum botão que grava.
    const leitores: Record<string, Leitura> = {};
    for (const [nome, estado] of [['leitor', { podeEditar: false }], ['aprovado', { status: 'aprovado' }]] as const) {
      const outro = document.createElement('div');
      raiz.appendChild(outro);
      const tela = await montarDataRoom(outro, { estado });
      leitores[nome] = lerPainel(tela);
      // Passou a poder editar com a página aberta: o botão tem de aparecer.
      Object.assign(tela, { podeEditar: true, status: 'rascunho' });
      await assentar(tela);
      leitores[`${nome} que passou a editar`] = lerPainel(tela);
      outro.remove();
    }
    passos.leitores = leitores;

    const vazio = document.createElement('div');
    raiz.appendChild(vazio);
    passos.vazio = lerPainel(await montarDataRoom(vazio, { iniciais: [] }));
    vazio.remove();
    return { inicio, passos };
  },
};

// Caso de render: Empreendimento › Informações no estudo inteiro (`viab-tela-estudo`),
// com um servidor de mentira que guarda o que recebe. Cada bloco de `medir()` é um
// roteiro; as asserções moram em `empreendimento.render.test.ts`.

import '../../tela-estudo.js';
import { esperarAte, pausa } from './faixa-apoio.js';
import {
  abrir, achar, assentar, botaoSalvar, clicarSalvar, digitarNumero, emitir, estadoDoBotao, estudoAvancado, montarTela,
  patches, servidor, type Servidor,
} from './salvar-apoio.js';

const A = 4242;
const B = 4243;

/** Uma imagem de verdade (4:3), que o navegador carrega sem rede. */
const PNG = (n: number) => `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="gray"/><text x="20" y="60" font-size="48">${n}</text></svg>`;

export const imagem = (id: number, mais: Record<string, any> = {}) => ({
  id, categoria: 'render', secao: 'projeto', nome: `Imagem ${id}`, nome_arquivo: `imagem-${id}.png`,
  documento: id, url: PNG(id), principal: false, ...mais,
});

export const OITO = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => imagem(n, n === 5 ? { principal: true, secao: 'comercial' } : {}));

export let el: any;
export let s: Servidor;
const info = () => achar(el.shadowRoot, 'viab-empreendimento-info');
const sr = (): ShadowRoot => info().shadowRoot;
export const q = (seletor: string): any => achar(sr(), seletor);
export const todos = (seletor: string): any[] => [...sr().querySelectorAll(seletor)];
export const texto = (e: any) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
export const dado = (id: string) => texto(q(`.dado.${id} .valor`)) || null;
const rotuloDoDado = (id: string) => texto(q(`.dado.${id} .rotulo`));
export const campo = (classe: string) => q(classe === 'descricao' ? 'urbi-textarea' : `.campo.${classe} urbi-input`);
export const nomesNaFaixa = () => todos('.fileira .legenda').map(texto);
const itensDaTabela = () => (q('.projetos urbi-tabela')?.linhas ?? []).map((i: any) => i.nome);

/** Todos os elementos, atravessando shadow roots. */
function fundo(raiz: ParentNode, seletor: string): number {
  let n = raiz.querySelectorAll(seletor).length;
  for (const e of raiz.querySelectorAll('*')) if (e.shadowRoot) n += fundo(e.shadowRoot, seletor);
  return n;
}

export function estudo(id: number, o: { estudo?: Record<string, any>; docs?: any[]; apelo?: any[]; semDados?: boolean; imoveis?: any[] } = {}) {
  const e: any = estudoAvancado(id, {
    terreno_manual_cidade: 'Goiânia', uf: 'GO', tipo_empreendimento: 'incorporacao', terreno_manual_area: '12500.00',
    imoveis: o.imoveis ?? [], ...o.estudo,
  });
  e.documentos = o.docs ?? [];
  e.apelo = o.apelo ?? [];
  e.dados.tipologias = { dados: o.semDados ? [] : [
    { id: 1, nome: 'A', quantidade: 80, area_privativa_m2: '62.00', vagas: 1 },
    { id: 2, nome: 'B', quantidade: 40, area_privativa_m2: '90.00', vagas: 2 },
  ] };
  if (o.semDados) e.dados.cronograma = { dados: [] };
  return e;
}

/** O servidor do "Salvar alterações", com o Apelo, o módulo imobiliário e a falha de uma rota. */
function instalar(estudos: Record<number, any>, modulo: ((caminho: string) => any) | null = null): void {
  s = servidor(estudos);
  const uv = (globalThis as any).urbiVerso;
  const base = uv.api;
  uv.api = async (rota: string, o: any = {}) => {
    const limpa = rota.split('?')[0];
    const doEstudo = limpa.match(/^\/estudos\/(\d+)\/(.+)$/);
    const e = doEstudo && s.estudos.get(Number(doEstudo[1]));
    if (e && doEstudo![2] === 'apelo-comercial') {
      return s.recusarLeitura(rota) ?? { apelo: null, documentos: structuredClone(e.apelo) };
    }
    if (e && doEstudo![2] === 'imoveis') return { dados: structuredClone(e.dados.estudo.imoveis) };
    const doModulo = limpa.startsWith('/terrenos/') ? modulo?.(limpa) : undefined;
    if (doModulo !== undefined) return doModulo;
    if (limpa === '/lote-parametros') {
      const pedidos = new URLSearchParams(rota.split('?')[1]).get('imoveis')?.split(',').map(Number) ?? [];
      const dados = [{ imovel_nucleo_id: 11, cidade: 'Cidade A', uf: 'DF' }, { imovel_nucleo_id: 12, cidade: 'Cidade B', uf: 'GO' }]
        .filter((c) => pedidos.includes(c.imovel_nucleo_id));
      return { dados, total: dados.length };
    }
    const imovel = limpa.match(/^\/terrenos\/imoveis\/(\d+)$/);
    if (imovel) return { id: Number(imovel[1]), id_legivel: `Q${imovel[1]}-L01`, area: 500 };
    if (limpa.startsWith('/terrenos/')) return { dados: [], total: 0, total_paginas: 1 };
    return base(rota, o);
  };
}

export async function montar(raiz: HTMLElement, estudos: Record<number, any>, id = A, modulo: ((caminho: string) => any) | null = null): Promise<void> {
  raiz.textContent = '';
  instalar(estudos, modulo);
  el = await montarTela(raiz, id, 'empreendimento', 'informacoes');
  await lido();
}

/** Espera a página ter lido o que mostra. */
async function lido(): Promise<void> {
  await esperarAte(() => !!info() && !!q('.gerais') && !achar(sr(), 'urbi-loading'));
  await assentar(el);
}

export async function renomearPeloLapis(nome: string): Promise<void> {
  const lapis = [...el.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => b.title === 'Renomear estudo') as any;
  lapis.click();
  await assentar(el, 2);
  const modal = [...el.shadowRoot.querySelectorAll('urbi-modal')].find((m: any) => m.getAttribute('title') === 'Editar nome do estudo') as any;
  await emitir(el, modal.querySelector('urbi-input'), 'urbi:input-change', { valor: nome });
  ([...modal.querySelectorAll('urbi-botao')].find((b: any) => texto(b) === 'Salvar') as any).click();
}

export const titulo = () => el.shadowRoot.querySelector('urbi-shell-page')?.getAttribute('titulo') ?? el.shadowRoot.querySelector('urbi-shell-page')?.titulo;

export const caso = {
  nome: 'informacoes-comportamento',
  exigir: [{ seletor: 'viab-empreendimento-info', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado', 'urbi-botao.icone',
    'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir',
    'urbi-banner.variante', 'urbi-input-data.label', 'urbi-input-data.obrigatorio', 'urbi-input.placeholder', 'urbi-select.label',
    'urbi-select.opcoes', 'urbi-input.label', 'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-linha.alinhar', 'urbi-linha.quebrar',
    'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo', 'urbi-textarea.label', 'urbi-textarea.rows',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    await montar(raiz, { [A]: estudo(A, { docs: OITO }) });
  },
  async medir(raiz: HTMLElement) {
    // ── Oito imagens, dados cheios ─────────────────────────────────────────
    const oito = {
      nomes: nomesNaFaixa(),
      imagens: todos('.fileira img').length,
      enviar: fundo(sr(), 'urbi-seletor-arquivo') + fundo(sr(), 'input[type="file"]'),
      dados: ['tipo', 'terreno-origem', 'terreno-nome', 'terreno-cidade', 'terreno-area', 'coef-minimo', 'coef-maximo', 'unidades', 'area-privativa', 'inicio', 'lancamento', 'entrega']
        .map((id) => [id, dado(id)]),
    };
    // Clicar amplia; fechar tira.
    todos('.fileira urbi-botao')[1].click();
    await assentar(el);
    const modal = q('urbi-modal');
    const ampliada = { titulo: modal?.title, src: modal?.querySelector('img')?.getAttribute('src') === PNG(1) };
    modal.dispatchEvent(new CustomEvent('urbi-modal:close', { bubbles: true, composed: true }));
    await assentar(el);
    const fechou = !q('urbi-modal');

    // ── Uma imagem acrescentada e outra removida no Data room ──────────────
    const e = s.estudos.get(A);
    await abrir(el, 'empreendimento', 'data-room');
    e.documentos = [...OITO.filter((d) => d.id !== 2), imagem(9)];
    await abrir(el, 'empreendimento', 'informacoes');
    await esperarAte(() => nomesNaFaixa().includes('Imagem 9'));
    const depoisDoDataRoom = nomesNaFaixa();

    // ── Uma imagem só, que não carrega ─────────────────────────────────────
    await montar(raiz, { [A]: estudo(A, { docs: [imagem(1, { url: 'data:image/png;base64,quebrada' })] }) });
    await esperarAte(() => !q('.fileira img'));
    const quebrada = { nomes: nomesNaFaixa(), texto: texto(q('.fileira')) };

    // ── Arquivos antigos de imagem, render e planta, e projetos e links ────
    await montar(raiz, { [A]: estudo(A, {
      docs: [
        { id: 1, categoria: 'imagem_principal', documento: 1, url: PNG(1), nome_arquivo: 'capa.jpg', principal: true },
        { id: 2, categoria: 'render', documento: 2, url: PNG(2), nome_arquivo: 'fachada.png' },
        { id: 3, categoria: 'planta', documento: 3, url: 'data:application/pdf,x', nome_arquivo: 'planta-tipo.pdf' },
        { id: 4, categoria: 'planta', documento: 4, url: PNG(4), nome_arquivo: 'implantacao.jpg' },
        { id: 5, secao: 'comercial', link: 'https://exemplo.test/pasta', nome: 'Pasta comercial' },
        { id: 6, secao: 'juridico', documento: 6, url: 'data:application/pdf,y', nome_arquivo: 'matricula.pdf' },
      ],
      apelo: [{ id: 7, tipo_dado: 'mercado', documento: 7, url: 'data:application/pdf,z', nome_arquivo: 'mercado.pdf' }],
    }) });
    const antigos = { faixa: nomesNaFaixa(), tabela: itensDaTabela() };

    // ── Sem Data room, sem tipologia, sem cronograma, sem terreno ──────────
    await montar(raiz, { [A]: estudo(A, {
      semDados: true,
      estudo: { terreno_manual_cidade: null, uf: null, matricula: null, descricao: null, terreno_manual_nome: null, terreno_manual_area: null,
        coef_aproveitamento_basico: null, coef_aproveitamento_maximo: null, data_inicio_projeto: null },
    }) });
    s.estudos.get(A).dados.parametros.data_inicio_projeto = null;
    info()._carregar();
    await esperarAte(() => dado('inicio') === '—');
    const vazio = {
      valores: todos('.dado .valor').map(texto),
      imagens: texto(q('.imagens')),
      projetos: texto(q('.projetos')),
      tabela: !!q('.projetos urbi-tabela'),
    };
    // O atalho abre o Data room.
    q('.imagens .atalho').click();
    await assentar(el);
    const atalho = { sub: achar(el.shadowRoot, 'viab-tela-avancado').subAtiva?.empreendimento, navegou: s.navegou.at(-1) };

    // ── Editar: nada grava antes do clique; desfazer; salvar ───────────────
    await montar(raiz, { [A]: estudo(A), [B]: estudo(B, { estudo: { matricula: '99.001', descricao: 'Anápolis' } }) });
    const campos: [string, () => any, string, string][] = [
      ['nome', () => campo('nome'), 'urbi:input-change', 'Residencial Aurora II'],
      ['matricula', () => campo('matricula'), 'urbi:input-change', '45.999'],
      ['uf', () => q('.campo.uf urbi-select'), 'urbi:select-change', 'DF'],
      ['descricao', () => q('urbi-textarea'), 'urbi:input-change', 'Três torres.'],
    ];
    const desfazer: Record<string, string[]> = {};
    for (const [nome, el_, evento, valor] of campos) {
      const original = el_().valor;
      await emitir(el, el_(), evento, { valor });
      const mudou = estadoDoBotao(el);
      await emitir(el, el_(), evento, { valor: original });
      desfazer[nome] = [mudou, estadoDoBotao(el)];
    }
    for (const [, el_, evento, valor] of campos) await emitir(el, el_(), evento, { valor });
    const antesDoClique = { escritas: patches(s).length, titulo: titulo() };
    await clicarSalvar(el, s);
    await lido();
    const salvo = { corpos: patches(s).map((p) => p.corpo), titulo: titulo(), botao: estadoDoBotao(el) };

    // ── Nome vazio não vai ao servidor; recusa do servidor lança ───────────
    await emitir(el, campo('nome'), 'urbi:input-change', { valor: '   ' });
    const marca = patches(s).length;
    const avisoNome = await clicarSalvar(el, s);
    const nomeVazio = { escritas: patches(s).length - marca, aviso: avisoNome, botao: estadoDoBotao(el) };
    await emitir(el, campo('nome'), 'urbi:input-change', { valor: 'Residencial Aurora II' });
    await emitir(el, campo('descricao'), 'urbi:input-change', { valor: 'Palmas' });
    s.recusar = () => Object.assign(new Error('Sem permissão para editar'), { codigo: 'SEM_PERMISSAO' });
    const avisoRecusa = await clicarSalvar(el, s);
    const recusado = { aviso: avisoRecusa, valor: campo('descricao').valor, botao: estadoDoBotao(el) };
    s.recusar = () => undefined;

    // ── Editar durante a gravação ──────────────────────────────────────────
    let soltar = () => {};
    let porta = new Promise<void>((ok) => { soltar = ok; });
    s.segurar = (m) => (m === 'PATCH' ? porta : undefined);
    botaoSalvar(el).click();
    await pausa(20);
    await emitir(el, campo('matricula'), 'urbi:input-change', { valor: '46.000' });
    soltar();
    await esperarAte(() => estadoDoBotao(el) === 'ligado');
    await assentar(el);
    const durante = { matricula: campo('matricula').valor, descricao: campo('descricao').valor, botao: estadoDoBotao(el) };

    // ── Troca de estudo com gravação em voo ────────────────────────────────
    porta = new Promise<void>((ok) => { soltar = ok; });
    const avisos = s.avisos.length;
    botaoSalvar(el).click();
    await pausa(20);
    el.estudoId = B;
    await esperarAte(() => campo('matricula')?.valor === '99.001');
    soltar();
    await esperarAte(() => s.avisos.length > avisos);
    await lido();
    const troca = { matricula: campo('matricula').valor, descricao: campo('descricao').valor, botao: estadoDoBotao(el) };
    s.segurar = () => undefined;

    // ── Renomear pelo lápis com nome pendente ──────────────────────────────
    await emitir(el, campo('nome'), 'urbi:input-change', { valor: 'Digitado e não salvo' });
    await emitir(el, campo('descricao'), 'urbi:input-change', { valor: 'Catalão' });
    await renomearPeloLapis('Nome do lápis');
    await esperarAte(() => titulo() === 'Nome do lápis');
    await assentar(el);
    const lapis = { nome: campo('nome').valor, descricao: campo('descricao').valor, botao: estadoDoBotao(el) };
    // Só o nome pendente: o lápis desliga o botão.
    await clicarSalvar(el, s);
    await emitir(el, campo('nome'), 'urbi:input-change', { valor: 'Outro digitado' });
    await renomearPeloLapis('Segundo lápis');
    await esperarAte(() => titulo() === 'Segundo lápis');
    await assentar(el);
    const soONome = { nome: campo('nome').valor, botao: estadoDoBotao(el) };
    // Lápis com o "Salvar alterações" levando o nome: o do lápis vale.
    await emitir(el, campo('nome'), 'urbi:input-change', { valor: 'Vai pelo botão' });
    porta = new Promise<void>((ok) => { soltar = ok; });
    // Só o primeiro pedido espera: o do lápis, se sair antes, chega primeiro ao servidor.
    let segurou = false;
    s.segurar = (m) => {
      if (m !== 'PATCH' || segurou) return undefined;
      segurou = true;
      return porta;
    };
    const marcaLapis = patches(s).length;
    botaoSalvar(el).click();
    await pausa(20);
    await renomearPeloLapis('Terceiro lápis');
    await pausa(20);
    soltar();
    s.segurar = () => undefined;
    await pausa(30);
    await esperarAte(() => titulo() === 'Terceiro lápis');
    await assentar(el);
    const emVoo = {
      nomes: patches(s).slice(marcaLapis).map((p) => p.corpo.nome),
      campo: campo('nome').valor, gravado: s.estudos.get(B).dados.estudo.nome, botao: estadoDoBotao(el),
    };

    // ── Salvar com Informações aberta relê o que é de outra página ─────────
    await montar(raiz, { [A]: estudo(A) });
    await abrir(el, 'empreendimento', 'cronograma');
    const obra = () => achar(achar(el.shadowRoot, 'viab-fluxo-cronograma')?.shadowRoot, 'viab-num[rotulo-acessivel="Duração de Obra"]');
    await esperarAte(() => !!obra());
    await digitarNumero(el, obra(), '30');
    await abrir(el, 'empreendimento', 'informacoes');
    await lido();
    const entregaAntes = dado('entrega');
    await clicarSalvar(el, s);
    await esperarAte(() => dado('entrega') !== entregaAntes);
    const releitura = { antes: entregaAntes, depois: dado('entrega') };

    // ── Terreno manual: ver, alterar, "por salvar" ─────────────────────────
    await montar(raiz, { [A]: estudo(A) });
    const fechado = { cartao: !!q('.terreno'), numeros: todos('viab-num').length };
    q('.alterar-terreno').click();
    await assentar(el);
    await digitarNumero(el, q('viab-num[label="Área do terreno"]'), '13000');
    const alterando = {
      area: dado('terreno-area'), rotulo: rotuloDoDado('terreno-area'), botao: estadoDoBotao(el),
      numeros: todos('viab-num').map((n) => n.getAttribute('label')),
    };
    await clicarSalvar(el, s);
    await lido();
    const alterado = { corpo: patches(s).at(-1)!.corpo, area: dado('terreno-area'), rotulo: rotuloDoDado('terreno-area') };

    // ── Imóveis do Núcleo: nenhum, e dois; Loteamento sem coeficiente ──────
    const nucleo: Record<string, any> = {};
    for (const [chave, imoveis] of [['nenhum', []], ['dois', [{ id: 1, imovel_nucleo_id: 11 }, { id: 2, imovel_nucleo_id: 12 }]]] as const) {
      // Um estudo por vez: o "Alterar terreno" aberto vale por estudo.
      const id = chave === 'nenhum' ? 5001 : 5002;
      await montar(raiz, { [id]: estudo(id, {
        imoveis: [...imoveis], estudo: { origem_terreno: 'nucleo', area_terreno_nucleo: imoveis.length ? '1000.00' : null },
      }) }, id);
      const terreno = () => achar(sr(), 'viab-terreno-nucleo');
      await esperarAte(() => !!terreno()?.shadowRoot?.querySelector('urbi-card, .lista, urbi-estado-vazio, p'));
      await assentar(el);
      nucleo[chave] = {
        area: dado('terreno-area'), editavel: terreno().editavel, itens: terreno().shadowRoot.querySelectorAll('.item').length,
        nome: dado('terreno-nome'), cidade: dado('terreno-cidade'), imoveis: dado('terreno-imoveis'), origem: dado('terreno-origem'),
        rascunho: !!terreno().rascunho && terreno().rascunho === (terreno().getRootNode() as any).host.rascunho,
      };
      q('.alterar-terreno').click();
      await assentar(el);
      nucleo[chave].aberto = terreno().editavel;
      nucleo[chave].campoCidade = !!campo('terreno-cidade-campo');
    }
    await montar(raiz, { [5003]: estudo(5003, { estudo: { tipo_empreendimento: 'loteamento' } }) }, 5003);
    const loteamento = { tipo: dado('tipo'), coef: [dado('coef-minimo'), dado('coef-maximo')] };

    // ── Quem só lê ─────────────────────────────────────────────────────────
    await montar(raiz, { [5004]: estudo(5004, { estudo: { status: 'aprovado' } }) }, 5004);
    const leitura = {
      campos: todos('urbi-input, urbi-textarea, urbi-select, viab-num').length,
      alterar: !!q('.alterar-terreno'), botao: estadoDoBotao(el),
      valores: ['nome', 'matricula', 'terreno-cidade', 'uf'].map(dado),
    };

    // ── Preliminar ─────────────────────────────────────────────────────────
    const antes = s.escritas.length;
    let pedidos = 0;
    const uv = (globalThis as any).urbiVerso;
    const api = uv.api;
    uv.api = async (...a: any[]) => { pedidos++; return api(...a); };
    const solto = document.createElement('viab-empreendimento-info') as any;
    solto.estudo = { id: 9, nivel_analise: 'preliminar' };
    raiz.appendChild(solto);
    await solto.updateComplete;
    await pausa(30);
    const preliminar = { conteudo: solto.shadowRoot.childElementCount, pedidos, escritas: s.escritas.length - antes };
    solto.remove();
    uv.api = api;

    // Deixa na tela o estado cheio, que é o que o harness mede.
    await montar(raiz, { [A]: estudo(A, { docs: OITO }) });

    return {
      oito, ampliada, fechou, depoisDoDataRoom, quebrada, antigos, vazio, atalho, desfazer, antesDoClique, salvo, nomeVazio,
      recusado, durante, troca, lapis, soONome, emVoo, releitura, fechado, alterando, alterado, nucleo, loteamento, leitura, preliminar,
    };
  },
};

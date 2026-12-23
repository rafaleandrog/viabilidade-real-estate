// Apoio dos casos de gravação de Custos e Tipologias (#1157, #1167): um estudo com
// linhas de todos os jeitos, um servidor de mentira que guarda cada pedido, e as
// mãos que mexem na célula de verdade.
//
// O stub de `urbi-tabela` recebe `colunas` e `linhas` e não desenha nada: a célula é
// desenhada aqui, com as mesmas `colunas` e `linhas` que o template entregou à tabela.

import { render } from 'lit';
import '../../tela-estudo.js';
import { cascaDe, esperarAte, lerFaixa } from './faixa-apoio.js';
import { abrir, achar, botaoSalvar, estadoDoBotao, montarTela, PERMISSAO_EDITOR } from './salvar-apoio.js';
import { respostaDaRota, respostasEstudoAvancado, ESTUDO_AVANCADO } from '../../fixtures/estudo-avancado-respostas.js';

export const ESTUDO_ID = ESTUDO_AVANCADO.id;
export interface Pedido { metodo: string; rota: string; corpo: any }

const base = {
  estudo_id: ESTUDO_ID, subcategoria: null, orcamento_valor: null, orcamento_valor_canonico: null, orcamento_unidade: 'rs',
  curva_id: null, cronograma_evento: 'customizado', fase_ancora_id: null, inicio_mes: 0, duracao_meses: 1, ordem: 0,
  distribuicao_modo: null, permuta_tipologia_id: null, permuta_quantidade: null,
  permuta_financeira_deduzir_imposto: false, permuta_financeira_deduzir_corretagem: false,
};

/** Uma linha de cada jeito. Obra do cronograma: ver `CRONO` em `dados.ts`. */
export const LINHAS = [
  { ...base, id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Valor à vista', orcamento_valor: '9000000.00' },
  { ...base, id: 2, grupo: 'obra', categoria: 'Construção', cronograma_evento: 'obra', inicio_mes: 13, duracao_meses: 24, orcamento_valor: '26540000.00' },
  { ...base, id: 3, grupo: 'diretos', categoria: 'Marketing & Publicidade', orcamento_valor: '300000.00' },
  { ...base, id: 4, grupo: 'diretos', categoria: 'Corretagem de vendas', orcamento_valor: '5.00', orcamento_unidade: 'pct_vgv' },
  { ...base, id: 5, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física', permuta_tipologia_id: 1, permuta_quantidade: 6 },
  { ...base, id: 6, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta financeira', orcamento_valor: '10.00', orcamento_unidade: 'pct_vgv' },
  { ...base, id: 7, grupo: 'indireto', categoria: 'Outro', subcategoria: 'Seguro', orcamento_valor: '120000.00', inicio_mes: 3, duracao_meses: 4 },
  { ...base, id: 8, grupo: 'terreno', categoria: 'Outro', subcategoria: 'Topografia', orcamento_valor: '80000.00' },
  { ...base, id: 9, grupo: 'indireto', categoria: 'Gestão', orcamento_valor: '640000.00', fase_ancora_id: 31, inicio_mes: 14, duracao_meses: 10 },
];

/** Construção como a API a cria sem `cronograma_evento`: mês 0, duração 1. */
export const CONSTRUCAO_DA_API = [
  { ...base, id: 20, grupo: 'obra', categoria: 'Construção', orcamento_valor: '26540000.00' },
  { ...base, id: 21, grupo: 'obra', categoria: 'Construção', orcamento_valor: '1800000.00' },
];

export const CURVAS = [{ id: 21, nome: 'Curva S', valores: [{ mes: 1, pct: 40 }, { mes: 2, pct: 60 }] }];
export const FASES_CRONO = [{ id: 31, tipo: 'cronograma', nome: 'Clube', inicio_mes: 14, duracao_meses: 10, ordem: 0 }];
export const TIPOLOGIAS = [
  { id: 1, nome: 'Studio', tipo_unidade: 'apartamento', area_privativa_m2: '30.00', dormitorios: 1, vagas: 0, quantidade: 40, ordem: 0 },
  { id: 2, nome: '2 dorms', tipo_unidade: 'apartamento', area_privativa_m2: '60.50', dormitorios: 2, vagas: 1, quantidade: 80, ordem: 1 },
];

export interface ServidorGravacao {
  pedidos: Pedido[];
  avisos: string[];
  custos: any[];
  tipologias: any[];
  escritas(): Pedido[];
  /** Resposta no lugar da gravação (`undefined` = grava). */
  recusar: (p: Pedido) => any;
  /** Espera antes de responder (`undefined` = responde já). */
  segurar: (p: Pedido) => Promise<void> | undefined;
}

export function servidorGravacao(custos: any[] = LINHAS, tipologias: any[] = TIPOLOGIAS, mudancas: Record<string, any> = {}): ServidorGravacao {
  const d = respostasEstudoAvancado(true) as any;
  Object.assign(d.estudo, mudancas);
  const s: ServidorGravacao = {
    pedidos: [], avisos: [], custos: structuredClone(custos), tipologias: structuredClone(tipologias),
    escritas: () => s.pedidos.filter((p) => p.metodo !== 'GET'), recusar: () => undefined, segurar: () => undefined,
  };
  let proximo = 900;
  const uv = (globalThis as any).urbiVerso;
  uv.notificar = (mensagem: string, tipo = 'info') => { s.avisos.push(`${tipo}: ${mensagem}`); };
  const responder = (p: Pedido): any => {
    const rota = p.rota.split('?')[0];
    const m = rota.match(/\/avancado\/(custos|tipologias|fases)(?:\/(\d+))?(\/remover)?$/);
    if (rota === '/avancado/curvas') return { dados: CURVAS };
    if (m?.[1] === 'fases') return { dados: FASES_CRONO };
    if (m) {
      const chave = m[1] as 'custos' | 'tipologias';
      if (p.metodo === 'GET') return { dados: s[chave] };
      if (p.metodo === 'POST') {
        const nova = chave === 'custos' ? { ...base, id: proximo++, ...p.corpo } : { nome: null, tipo_unidade: 'apartamento', quantidade: 0, id: proximo++, ...p.corpo };
        s[chave] = [...s[chave], nova];
        return nova;
      }
      const linha = s[chave].find((x) => x.id === Number(m[2]));
      if (!linha) {
        return chave === 'custos' ? { erro: 'CUSTO_NAO_ENCONTRADO', mensagem: 'Linha de custo não encontrada neste estudo' }
          : { erro: 'TIPOLOGIA_NAO_ENCONTRADA', mensagem: 'Tipologia não encontrada neste estudo' };
      }
      if (m[3] || p.metodo === 'DELETE') { s[chave] = s[chave].filter((x) => x !== linha); return { ok: true }; }
      Object.assign(linha, p.corpo);
      if (chave === 'custos') reancorar(linha, p.corpo, d.cronograma.dados);
      return linha;
    }
    if (p.metodo !== 'GET') {
      if (rota.endsWith('/avancado/parametros')) Object.assign(d.parametros, p.corpo);
      return p.corpo ?? {};
    }
    return respostaDaRota(rota, d) ?? { dados: [] };
  };
  uv.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
    const p: Pedido = { metodo: opcoes.method ?? 'GET', rota, corpo: typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : undefined };
    s.pedidos.push(p);
    if (p.metodo === 'GET') { const lido = structuredClone(responder(p)); await s.segurar(p); return lido; }
    await s.segurar(p);
    const r = s.recusar(p) ?? responder(p);
    if (r instanceof Error) throw r;
    // Como o shell: resposta de erro é exceção, com o código do servidor em `codigo`.
    if (r?.erro) throw Object.assign(new Error(r.mensagem), { status: 422, codigo: r.erro });
    return structuredClone(r);
  };
  return s;
}

/** Início e duração saem da âncora quando ela muda, como na rota de verdade. */
function reancorar(linha: any, corpo: any, crono: any[]) {
  const ancora = corpo.fase_ancora_id ? FASES_CRONO.find((f) => f.id === corpo.fase_ancora_id)
    : corpo.cronograma_evento && corpo.cronograma_evento !== 'customizado' ? crono.find((e) => e.evento === corpo.cronograma_evento) : undefined;
  if (corpo.fase_ancora_id) linha.cronograma_evento = 'customizado';
  if (ancora) Object.assign(linha, { inicio_mes: ancora.inicio_mes, duracao_meses: ancora.duracao_meses });
}

export const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function esperar(cond: () => boolean, oque = 'condição'): Promise<void> {
  for (let i = 0; i < 300; i++) { if (cond()) return; await pausa(5); }
  throw new Error(`não aconteceu: ${oque}`);
}
export async function assentar(el: any): Promise<void> { for (let i = 0; i < 3; i++) { await el.updateComplete; await pausa(2); } }

export async function montarCustos(raiz: ParentNode, grupo: string, props: Record<string, any> = {}): Promise<any> {
  const el = document.createElement('viab-fluxo-custos') as any;
  Object.assign(el, { estudo: { ...ESTUDO_AVANCADO }, editavel: true, grupo, ...props });
  (raiz as HTMLElement).appendChild(el);
  await esperar(() => !!el.shadowRoot?.querySelector('urbi-tabela'), 'Custos carregar');
  await assentar(el);
  return el;
}

export async function montarTipologias(raiz: ParentNode, props: Record<string, any> = {}): Promise<any> {
  const el = document.createElement('viab-empreendimento-tipologias') as any;
  Object.assign(el, { estudo: { ...ESTUDO_AVANCADO }, editavel: true, ...props });
  (raiz as HTMLElement).appendChild(el);
  await esperar(() => !!el.shadowRoot?.querySelector('urbi-card'), 'Tipologias carregar');
  await assentar(el);
  return el;
}

/** O estudo inteiro, com a casca, a faixa e o botão do cabeçalho, sobre o mesmo servidor. */
export interface PaginaDoEstudo {
  el: any;
  s: ServidorGravacao;
  /** Vai para a sub-aba e devolve a tela dela. */
  ir(aba: 'custos' | 'tipologias', sub?: string): Promise<any>;
  /** Clica em "Salvar alterações" e devolve o que saiu para o servidor e o aviso. */
  salvar(): Promise<{ gravados: string[]; aviso: string }>;
  botao(): string;
  faixa(): string;
  pendente(): boolean;
}
export async function abrirEstudo(
  raiz: HTMLElement, mudancas: Record<string, any> = {}, custos?: any[], tipologias?: any[],
): Promise<PaginaDoEstudo> {
  const s = servidorGravacao(custos, tipologias, {
    nome: 'Residencial Aurora', status: 'rascunho', _permissao: PERMISSAO_EDITOR, considerar_ret: true, ret_pct: '4.00', imposto_percentual: '6.73', ...mudancas,
  });
  const el = await montarTela(raiz, ESTUDO_ID, 'custos', 'terreno');
  const faixa = () => String(lerFaixa(cascaDe(el)).valores.resultado ?? '—');
  await esperarAte(() => faixa() !== '—');
  const texto1 = (p: Pedido) => `${p.rota.replace(`/estudos/${ESTUDO_ID}/avancado/`, '')} ${JSON.stringify(p.corpo)}`;
  return {
    el, s, faixa,
    botao: () => estadoDoBotao(el),
    pendente: () => el._rascunho.pendente,
    async ir(aba, sub = 'terreno') {
      await abrir(el, aba === 'custos' ? 'custos' : 'empreendimento', aba === 'custos' ? sub : 'tipologias');
      const alvo = () => (aba === 'tipologias' ? achar(el.shadowRoot, 'viab-empreendimento-tipologias')
        : [...cascaDe(el).shadowRoot.querySelectorAll('viab-fluxo-custos')].find((x: any) => x.grupo === sub));
      await esperar(() => !!alvo()?.shadowRoot?.querySelector('urbi-card'), `abrir ${aba} ${sub}`);
      await assentar(alvo());
      return alvo();
    },
    async salvar() {
      const escritas = s.escritas().length;
      const avisos = s.avisos.length;
      botaoSalvar(el).click();
      await esperar(() => s.avisos.length > avisos, 'aviso da gravação');
      await assentar(el);
      await pausa(30);
      return { gravados: s.escritas().slice(escritas).map(texto1), aviso: s.avisos.slice(avisos).join(' | ') };
    },
  };
}

/** Os grupos da tela como a tabela os recebeu. */
const tabelas = (el: any): any[] => [...el.shadowRoot.querySelectorAll('urbi-tabela')];
export function linhaNaTela(el: any, id: number): any {
  for (const t of tabelas(el)) { const l = (t.linhas ?? []).find((x: any) => x.id === id); if (l) return l; }
  return undefined;
}

/** Desenha uma célula da linha, com a função que a tabela chamaria. */
export async function celula(el: any, id: number, coluna: string): Promise<HTMLElement> {
  const t = tabelas(el).find((x) => (x.linhas ?? []).some((l: any) => l.id === id));
  const col = t?.colunas.find((c: any) => c.id === coluna);
  if (!col) throw new Error(`sem a coluna ${coluna} da linha ${id}`);
  const alvo = document.createElement('div');
  alvo.className = 'celula-de-teste';
  el.parentElement.appendChild(alvo);
  render(col.render(linhaNaTela(el, id)), alvo);
  await pausa(2);
  return alvo;
}
export const texto = (e: HTMLElement): string => (e.textContent ?? '').replace(/\s+/g, ' ').trim();

export async function emitir(el: any, campo: any, tipo: string, detail: Record<string, any>): Promise<void> {
  if (!campo) throw new Error(`não há campo para ${tipo}`);
  campo.dispatchEvent(new CustomEvent(tipo, { detail, bubbles: true, composed: true }));
  await assentar(el);
}

/** Digita como a pessoa: o texto entra de uma vez no `<input>` do `viab-num`, sem sair do campo. */
export async function digitar(el: any, campo: any, valor: string): Promise<void> {
  if (!campo) throw new Error(`não há campo para digitar "${valor}"`);
  await campo.updateComplete;
  const input = campo.shadowRoot.querySelector('input') as HTMLInputElement;
  input.focus();
  input.value = valor;
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  await assentar(el);
}

export async function escolher(el: any, id: number, coluna: string, valor: string): Promise<void> {
  await emitir(el, (await celula(el, id, coluna)).querySelector('urbi-select'), 'urbi:select-change', { valor });
}
export async function digitarNaCelula(el: any, id: number, coluna: string, valor: string): Promise<void> {
  await digitar(el, (await celula(el, id, coluna)).querySelector('viab-num'), valor);
}
export async function clicarUnidade(el: any, id: number, rotulo: string): Promise<void> {
  const b = [...(await celula(el, id, 'orcamento')).querySelectorAll('urbi-badge')].find((x) => texto(x as HTMLElement) === rotulo) as any;
  if (!b) throw new Error(`a linha ${id} não oferece ${rotulo}`);
  b.click();
  await assentar(el);
}

type Gesto = [nome: string, tela: string, fazer: (el: any) => Promise<void>];
/** Cada campo das duas telas que hoje grava, com o gesto que o muda. */
export const GESTOS: Gesto[] = [
  ['categoria com troca de unidade', 'diretos', (el) => escolher(el, 3, 'categoria', 'Corretagem de vendas')],
  ['categoria que muda o evento', 'diretos', (el) => escolher(el, 3, 'categoria', 'Manutenção pós-obra')],
  ['subcategoria', 'terreno', (el) => escolher(el, 1, 'subcategoria', 'Permuta física')],
  ['subcategoria em texto livre', 'terreno', async (el) => emitir(el, (await celula(el, 8, 'subcategoria')).querySelector('urbi-input'), 'urbi:input-change', { valor: 'Sondagem' })],
  ['tipologia da permuta física', 'terreno', (el) => escolher(el, 5, 'orcamento', '2')],
  ['quantidade da permuta física', 'terreno', (el) => digitarNaCelula(el, 5, 'orcamento', '4')],
  ['valor em R$ com centavos', 'terreno', (el) => digitarNaCelula(el, 1, 'orcamento', '9.500.000,50')],
  ['valor em % com vírgula', 'diretos', (el) => digitarNaCelula(el, 4, 'orcamento', '3,75')],
  ['valor apagado', 'terreno', (el) => digitarNaCelula(el, 1, 'orcamento', '')],
  ['valor zero', 'terreno', (el) => digitarNaCelula(el, 1, 'orcamento', '0')],
  ['unidade R$ para % VGV', 'diretos', (el) => clicarUnidade(el, 3, '% VGV')],
  ['unidade R$ para R$/m²', 'terreno', (el) => clicarUnidade(el, 1, 'R$/m² terreno')],
  ['deduzir impostos', 'terreno', async (el) => emitir(el, (await celula(el, 6, 'distribuicao')).querySelector('urbi-checkbox[label="impostos"]'), 'urbi:checkbox-change', { marcado: true })],
  ['deduzir corretagem', 'terreno', async (el) => emitir(el, (await celula(el, 6, 'distribuicao')).querySelector('urbi-checkbox[label="corretagem"]'), 'urbi:checkbox-change', { marcado: true })],
  ['Preço por curva', 'terreno', (el) => escolher(el, 1, 'distribuicao', 'curva:21')],
  ['Preço por vendas', 'terreno', (el) => escolher(el, 1, 'distribuicao', 'sales_revenue')],
  ['curva', 'indireto', (el) => escolher(el, 7, 'distribuicao', '21')],
  ['evento do cronograma', 'indireto', (el) => escolher(el, 7, 'cronograma', 'obra')],
  ['fase do cronograma', 'indireto', (el) => escolher(el, 7, 'cronograma', 'fase:31')],
  ['da fase para um evento', 'indireto', (el) => escolher(el, 9, 'cronograma', 'lancamento')],
  ['da fase para customizado', 'indireto', (el) => escolher(el, 9, 'cronograma', 'customizado')],
  ['início', 'indireto', (el) => digitarNaCelula(el, 7, 'inicio', '5')],
  ['duração', 'indireto', (el) => digitarNaCelula(el, 7, 'duracao', '9')],
  ['nome da tipologia', 'tipologias', async (el) => {
    await emitir(el, el.shadowRoot.querySelector('td.nome urbi-input'), 'urbi:input-change', { valor: 'Studio garden' });
  }],
  ['tipo da tipologia', 'tipologias', (el) => emitir(el, el.shadowRoot.querySelector('td.tipo urbi-select'), 'urbi:select-change', { valor: 'loja' })],
  ...['32,5', '2', '1', '45'].map((v, i): Gesto => [`tipologia: ${['área', 'dormitórios', 'vagas', 'unidades'][i]}`, 'tipologias',
    (el) => digitar(el, el.shadowRoot.querySelectorAll('tbody tr')[0].querySelectorAll('viab-num')[i], v)]),
];

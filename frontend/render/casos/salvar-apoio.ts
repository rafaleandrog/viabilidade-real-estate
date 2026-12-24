// Apoio dos casos do "Salvar alterações": um servidor de mentira que guarda o que
// recebe, e as mãos que digitam nos campos de verdade.
//
// O servidor aplica cada PATCH na sua cópia, então reler devolve o que foi gravado.
// Só aceita gravar o que as telas desta base gravam; o resto entra na lista de
// escritas e responde vazio.

import { ESTUDO, PRODUTOS } from './dados.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { esperarAte, pausa } from './faixa-apoio.js';

export interface Escrita { metodo: string; rota: string; corpo: any }
export interface Servidor {
  escritas: Escrita[];
  avisos: { mensagem: string; tipo: string }[];
  /** Rotas para onde a app mandou navegar. */
  navegou: string[];
  estudos: Map<number, any>;
  /** Resposta no lugar da gravação (`undefined` = grava). */
  recusar: (e: Escrita) => any;
  /** Resposta no lugar da leitura (`undefined` = lê). */
  recusarLeitura: (rota: string) => any;
  /** Espera antes de responder qualquer pedido (`undefined` = responde já). */
  segurar: (metodo: string, rota: string) => Promise<void> | undefined;
}

export const PERMISSAO_EDITOR = { podeEditar: true, podeAprovar: true, funcao: 'aprovador' };
export const FASES = [
  { id: 31, tipo: 'cronograma', nome: 'Clube', inicio_mes: 14, duracao_meses: 10, ordem: 0 },
  { id: 32, tipo: 'cronograma', nome: 'Portaria', inicio_mes: 20, duracao_meses: 6, ordem: 1 },
];

/** Um estudo Avançado completo, com cronograma, duas fases e anexos. */
export function estudoAvancado(id: number, mudancas: Record<string, any> = {}) {
  const d = respostasEstudoAvancado(true) as any;
  d.estudo = {
    ...d.estudo, id, nome: 'Residencial Aurora', status: 'rascunho', origem_terreno: 'manual', terreno_manual_nome: 'Quadra 12',
    matricula: '45.210', descricao: 'Duas torres residenciais.', coef_aproveitamento_basico: '1.00', coef_aproveitamento_maximo: '4.00',
    juros_tabela_aa_padrao: '12.00', tem_pre_lancamento: true, considerar_ret: true, ret_pct: '4.00', imposto_percentual: '6.73',
    _permissao: PERMISSAO_EDITOR, ...mudancas,
  };
  // Ancorada, como fica depois da primeira abertura de Custos: a tela não a corrige ao carregar.
  for (const c of d.custos.dados) if (c.grupo === 'obra') c.cronograma_evento = 'obra';
  d.parametros = { ...d.parametros, tem_pre_lancamento: true, imposto_percentual: 6.73 };
  d.estudo.data_inicio_projeto = d.parametros.data_inicio_projeto;
  return { dados: d, fases: structuredClone(FASES), documentos: [{ id: 9, categoria: 'planta', nome: `Planta do estudo ${id}` }] };
}

/** Um estudo Preliminar de Incorporação que cumpre os obrigatórios, com o catálogo dele. */
export function estudoPreliminar(id: number, mudancas: Record<string, any> = {}, produtos: any[] = PRODUTOS) {
  return {
    dados: { estudo: { ...ESTUDO, id, nome: 'Residencial Aurora', nivel_analise: 'preliminar', status: 'rascunho', _permissao: PERMISSAO_EDITOR, ...mudancas } } as any,
    produtos: structuredClone(produtos), fases: [], documentos: [],
  };
}

export function servidor(estudos: Record<number, any>): Servidor {
  const s: Servidor = {
    escritas: [], avisos: [], navegou: [], estudos: new Map(Object.entries(estudos).map(([k, v]) => [Number(k), v])),
    recusar: () => undefined, recusarLeitura: () => undefined, segurar: () => undefined,
  };
  const uv = (globalThis as any).urbiVerso;
  uv.notificar = (mensagem: string, tipo = 'info') => { s.avisos.push({ mensagem, tipo }); };
  uv.navegarSub = (sub: string) => { s.navegou.push(sub); };
  uv.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
    const metodo = opcoes.method ?? 'GET';
    if (metodo === 'GET') {
      // A leitura é o que o servidor tinha QUANDO ela saiu, mesmo que chegue depois.
      const resposta = structuredClone(s.recusarLeitura(rota) ?? ler(s, rota));
      await s.segurar(metodo, rota);
      return entregar(resposta);
    }
    const e: Escrita = { metodo, rota, corpo: typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : undefined };
    s.escritas.push(e);
    await s.segurar(metodo, rota);
    const recusa = s.recusar(e);
    if (recusa instanceof Error) throw recusa;
    return entregar(structuredClone(recusa ?? gravar(s, e)));
  };
  return s;
}

/** `urbiVerso.api` não devolve `{ erro }`: lança, com o código do servidor em `codigo`. */
function entregar(resposta: any): any {
  if (!resposta?.erro) return resposta;
  const codigo = resposta.codigo ?? (typeof resposta.erro === 'string' ? resposta.erro : 'ERRO_INTERNO');
  throw recusado(codigo, resposta.mensagem ?? codigo);
}

const doEstudo = (rota: string) => {
  const m = rota.split('?')[0].match(/^\/estudos\/(\d+)(.*)$/);
  return m ? { id: Number(m[1]), resto: m[2] } : null;
};

function ler(s: Servidor, rota: string): any {
  const r = doEstudo(rota);
  if (rota.endsWith('/config')) return { parametros: { aliquota_ret_pct: 4 } };
  if (!r) return { dados: [] };
  const e = s.estudos.get(r.id);
  if (!e) return { erro: 'ESTUDO_NAO_ENCONTRADO', mensagem: 'Estudo não encontrado' };
  if (r.resto === '') return e.dados.estudo;
  if (r.resto === '/avancado/fases') return rota.includes('tipo=receita') ? e.dados.receitas : { dados: e.fases };
  if (r.resto === '/preliminar/produtos') return { dados: e.produtos };
  if (r.resto.includes('/documentos')) return { dados: e.documentos };
  if (r.resto.includes('analise-mercado')) return { analise: null, regiao: null };
  if (e.dados.parametros === undefined) return { dados: [] };
  return respostaDaRota(`/estudos/${ESTUDO_AVANCADO.id}${r.resto}`, e.dados) ?? { dados: [] };
}

function gravar(s: Servidor, { metodo, rota, corpo }: Escrita): any {
  const r = doEstudo(rota);
  const e = r && s.estudos.get(r.id);
  if (!r || !e) return {};
  if (r.resto === '' && metodo === 'PATCH') {
    const { _permissao: _p, membros: _m, ...linha } = Object.assign(e.dados.estudo, corpo);
    return linha;
  }
  if (r.resto === '/avancado/parametros') {
    Object.assign(e.dados.parametros, corpo);
    Object.assign(e.dados.estudo, corpo);
    return corpo;
  }
  if (r.resto === '/avancado/cronograma') {
    for (const ev of e.dados.cronograma.dados) Object.assign(ev, corpo.eventos[ev.evento] ?? {});
    return { dados: e.dados.cronograma.dados, custos_reancorados: 0 };
  }
  const receita = r.resto.match(/^\/avancado\/fases\/(\d+)(?:\/alocacoes(?:\/(\d+))?)?(\/remover)?$/);
  const grupo = receita && e.dados.receitas?.dados.find((x: any) => x.id === Number(receita[1]));
  if (receita && grupo) return gravarReceita(e, grupo, r.resto, receita[2] ? Number(receita[2]) : null, !!receita[3], corpo);
  const fase = r.resto.match(/^\/avancado\/fases\/(\d+)$/);
  if (fase) {
    const f = e.fases.find((x: any) => x.id === Number(fase[1]));
    if (!f) return { erro: 'FASE_NAO_ENCONTRADA', mensagem: 'Fase não encontrada' };
    if (metodo === 'DELETE') { e.fases = e.fases.filter((x: any) => x !== f); return { ok: true }; }
    return Object.assign(f, corpo);
  }
  const produto = r.resto.match(/^\/preliminar\/produtos\/(\d+)$/);
  if (produto) {
    const p = e.produtos.find((x: any) => x.id === Number(produto[1]));
    if (!p) return { erro: 'PRODUTO_NAO_ENCONTRADO', mensagem: 'Produto não encontrado' };
    if (metodo === 'DELETE') { e.produtos = e.produtos.filter((x: any) => x !== p); return { ok: true }; }
    return Object.assign(p, corpo);
  }
  const operacao = r.resto.match(/^\/avancado\/funding\/(\d+)$/);
  if (operacao && metodo === 'PATCH') {
    const o = e.dados.operacoesFunding.dados.find((x: any) => x.id === Number(operacao[1]));
    return o ? Object.assign(o, corpo) : { erro: true, codigo: 'OPERACAO_NAO_ENCONTRADA', mensagem: 'Operação não encontrada neste estudo' };
  }
  if (r.resto === '/status') { e.dados.estudo.status = corpo.status; return { ok: true }; }
  return {};
}

/** Recusa como a plataforma a entrega: erro LANÇADO, com o código do servidor em `codigo`. */
const recusado = (codigo: string, mensagem: string): Error => Object.assign(new Error(mensagem), { status: 422, codigo });

/** Grupo de receita e alocação, com a conferência de saldo do backend: é ela que recusa a ordem errada. */
function gravarReceita(e: any, grupo: any, resto: string, aid: number | null, remover: boolean, corpo: any): any {
  const grupos = e.dados.receitas.dados as any[];
  if (!resto.includes('/alocacoes')) {
    if (remover) { e.dados.receitas.dados = grupos.filter((g) => g !== grupo); return { ok: true }; }
    return Object.assign(grupo, corpo);
  }
  if (aid === null) {
    const nova = { id: 900 + grupo.alocacoes.length, fase_id: grupo.id, preco_m2: 0, ...corpo };
    grupo.alocacoes.push(nova);
    return nova;
  }
  const a = grupo.alocacoes.find((x: any) => x.id === aid);
  if (!a) throw recusado('ALOCACAO_NAO_ENCONTRADA', 'Alocação não encontrada');
  if (remover) { grupo.alocacoes = grupo.alocacoes.filter((x: any) => x !== a); return { ok: true }; }
  const depois = { ...a, ...corpo };
  const t = e.dados.tipologias.dados.find((x: any) => x.id === depois.tipologia_id);
  if (!t) throw recusado('TIPOLOGIA_NAO_ENCONTRADA', 'Tipologia não encontrada neste estudo');
  const outras = grupos.flatMap((g) => g.alocacoes).filter((x: any) => x !== a && x.tipologia_id === t.id)
    .reduce((soma: number, x: any) => soma + Number(x.unidades), 0);
  if (corpo.unidades !== undefined && outras + depois.unidades > t.quantidade) {
    throw recusado('SALDO_EXCEDIDO', `Só restam ${t.quantidade - outras} unidades de ${t.nome}`);
  }
  // Como a rota: troca de tipologia sem preço no pedido leva o preço da tipologia nova.
  if (corpo.tipologia_id !== undefined && corpo.preco_m2 === undefined) a.preco_m2 = t.preco_m2;
  return Object.assign(a, corpo);
}

/** Só as gravações de campo: a semeadura das linhas fixas de Custos é da carga da tela, e não de um clique. */
export const patches = (s: Servidor): Escrita[] => s.escritas.filter((e) => e.metodo === 'PATCH');

/** Desce pelos shadow roots até o primeiro elemento que casa. */
export function achar(raiz: ParentNode | null | undefined, seletor: string): any {
  if (!raiz) return null;
  const direto = raiz.querySelector(seletor);
  if (direto) return direto;
  for (const el of raiz.querySelectorAll('*')) {
    const r = el.shadowRoot && achar(el.shadowRoot, seletor);
    if (r) return r;
  }
  return null;
}

export const botaoSalvar = (el: any): any => el.shadowRoot.querySelector('.salvar-alteracoes');
/** O botão como a pessoa o vê: ausente, desligado, ligado ou gravando. A cor faz parte: só o desligado é secundário. */
export function estadoDoBotao(el: any): string {
  const b = botaoSalvar(el);
  if (!b) return 'ausente';
  const estado = b.hasAttribute('carregando') ? 'gravando' : b.hasAttribute('desabilitado') ? 'desligado' : 'ligado';
  const variante = b.getAttribute('variante');
  return variante === (estado === 'desligado' ? 'secundario' : 'primario') ? estado : `${estado}, ${variante}`;
}

export async function assentar(el: any, voltas = 6): Promise<void> {
  for (let i = 0; i < voltas; i++) { await el.updateComplete; await pausa(5); }
}

export async function abrir(el: any, aba: string, subAba = ''): Promise<void> {
  el.aba = aba;
  el.subAba = subAba;
  await assentar(el);
}

/** Digita num `viab-num` como a pessoa: tecla a tecla no `<input>` de dentro, sem sair do campo. */
export async function digitarNumero(el: any, campo: any, texto: string): Promise<void> {
  if (!campo) throw new Error(`não há campo para digitar "${texto}"`);
  const input = campo.shadowRoot.querySelector('input') as HTMLInputElement;
  input.focus();
  for (let i = texto === '' ? 0 : 1; i <= texto.length; i++) {
    input.value = texto.slice(0, i);
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  }
  await assentar(el, 2);
}

/** O evento que o primitivo de texto, de data ou de escolha emite ao mudar. */
export async function emitir(el: any, campo: any, tipo: string, detail: Record<string, any>): Promise<void> {
  campo.dispatchEvent(new CustomEvent(tipo, { detail, bubbles: true, composed: true }));
  await assentar(el, 2);
}

export async function clicarSalvar(el: any, s: Servidor): Promise<string> {
  const antes = s.avisos.length;
  botaoSalvar(el).click();
  await esperarAte(() => s.avisos.length > antes);
  await assentar(el);
  return s.avisos.slice(antes).map((a) => `${a.tipo}: ${a.mensagem}`).join(' | ');
}

/** Os botões da pergunta aberta, pelo texto; vazio se não há pergunta. */
export function pergunta(el: any): string[] {
  const modal = [...el.shadowRoot.querySelectorAll('urbi-modal')].find((m: any) => m.getAttribute('title') === 'Há alterações não salvas') as any;
  return modal ? [...modal.querySelectorAll('urbi-botao')].map((b: any) => b.textContent.trim()) : [];
}

export async function responder(el: any, texto: string): Promise<void> {
  const b = [...el.shadowRoot.querySelectorAll('urbi-modal urbi-botao')].find((x: any) => x.textContent.trim() === texto) as any;
  if (!b) throw new Error(`a pergunta não tem o botão "${texto}"`);
  b.click();
  await assentar(el);
}

export async function montarTela(raiz: HTMLElement, estudoId: number, aba: string, subAba = ''): Promise<any> {
  const el = document.createElement('viab-tela-estudo') as any;
  Object.assign(el, { estudoId, aba, subAba });
  raiz.appendChild(el);
  await esperarAte(() => !!achar(el.shadowRoot, 'viab-tela-avancado, viab-tela-preliminar'));
  await assentar(el);
  return el;
}

/** O stub de `urbi-abas` cria os slots ao pintar; depois de o Lit trocar a página, ele precisa repintar. */
export function repintarAbas(raiz: ParentNode): void {
  for (const x of raiz.querySelectorAll('*')) {
    if (x.tagName === 'URBI-ABAS') (x as any)._pintar?.();
    if (x.shadowRoot) repintarAbas(x.shadowRoot);
  }
}

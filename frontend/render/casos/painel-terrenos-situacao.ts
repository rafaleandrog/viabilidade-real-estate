// Caso de render: aba Terrenos do Painel — a situação de cada terreno, o filtro e a marcação à mão.
//
// Usa os primitivos FIÉIS: o `urbi-tabela` do espelho não desenha célula, e aqui se mede o que a pessoa
// lê na coluna. A resposta cruza ids de propósito: existe gleba 3 (usada) e lote 7 (em estudo), que não
// estão na lista de terrenos, ao lado do LOTE-NORMAL (id 3) e da GLEBA-A (id 7). Casar só pelo id trocaria
// a situação dos dois.
//
// Quem apagar a chamada da situação em `tela-dashboard.ts` fica com a coluna toda em "—".

import { carregarFonteDoTema } from './primitivos-fieis.js';
import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoBase, montarCaso } from './painel-terrenos-regularizacao.js';
import { REGISTRO, assentar, botaoDe, selecionarTerreno } from './painel-terrenos-parametros.js';

const OBSERVACAO = 'Vendido em 2025 para a incorporadora vizinha, com escritura já registrada no cartório.';
/** Quem está com a tela aberta. A marca da GLEBA-A é de outra pessoa. */
export const PESSOA = { id: 1, nome: 'Rui Prado' };
const terreno = (tipo_imovel: string, imovel_nucleo_id: number, situacao: string | null, extra: any = {}) => ({
  tipo_imovel, imovel_nucleo_id, situacao, origem: situacao && 'automatica', observacao: null, estudos: [], estudos_sem_acesso: 0, ...extra,
});
const inicial = () => [
  terreno('gleba', 7, 'usado', { origem: 'manual', observacao: OBSERVACAO, autor_id: 9, autor_nome: 'Marina Duarte de Albuquerque' }),
  terreno('lote', 7, 'em_estudo'),
  terreno('gleba', 3, 'usado'),
  terreno('lote', 3, 'em_estudo', {
    estudos: [{ id: 12, nome: 'Residencial Jardim das Acácias', status: 'em_analise' }], estudos_sem_acesso: 2,
  }),
  terreno('lote', 4, 'comprometido', {
    estudos: [{ id: 14, nome: 'Alameda', status: 'rascunho' }, { id: 15, nome: 'Zênite', status: 'aprovado' }],
  }),
  // Só estudo reprovado: livre, e o estudo continua à vista.
  terreno('lote', 2, null, { estudos: [{ id: 16, nome: 'Reprovado', status: 'reprovado' }] }),
  // A GLEBA-B (id 8) não está na resposta: livre.
];

const limpo = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const NOMES = ['GLEBA-A', 'GLEBA-B', 'LOTE-COM-SETOR', 'LOTE-NORMAL', 'LOTE-SEM-PARCELAMENTO'];

export const servidor = {
  situacoes: inicial(), falhar: false, falharGravacao: '', chamadas: [] as [string, string, any][],
  segurar: null as Promise<void> | null,
};

/** Props dos primitivos fiéis (o espelho não sabe que o caso os desenha) e a do link do estudo. */
export const aceitaDosFieis = [
  'urbi-botao.href',
  'urbi-input.icone', 'urbi-input.label', 'urbi-input.placeholder', 'urbi-select.label', 'urbi-select.opcoes',
  'urbi-tabela.clicavel', 'urbi-tabela.colunas', 'urbi-tabela.linhas', 'urbi-tabela.mensagemVazio', 'urbi-tabela.responsivo',
];

export async function montar(raiz: HTMLElement): Promise<void> {
  await carregarFonteDoTema(raiz);
  await montarCaso('ok', [REGISTRO])(raiz);
  const ancora = document.createElement('div');
  ancora.id = 'ancora-painel';
  ancora.textContent = 'Painel de estudos';
  raiz.appendChild(ancora);
  const u = (globalThis as any).urbiVerso;
  u.usuario = () => PESSOA;
  const anterior = u.api;
  u.api = async (rota: string, opts?: any) => {
    if (!rota.startsWith('/imoveis/situacao')) return anterior(rota, opts);
    servidor.chamadas.push([opts?.method ?? 'GET', rota, opts?.body ? JSON.parse(opts.body) : null]);
    if (!opts?.method) {
      const espera = servidor.segurar;
      servidor.segurar = null;
      const dados = structuredClone(servidor.situacoes);
      if (espera) await espera;
      return servidor.falhar ? { erro: true, mensagem: 'sem acesso' } : { dados };
    }
    if (servidor.falharGravacao) return { erro: true, mensagem: servidor.falharGravacao };
    const [, tipo, id] = rota.match(/^\/imoveis\/situacao\/(gleba|lote)\/(\d+)/)!;
    servidor.situacoes = servidor.situacoes.filter((t) => t.tipo_imovel !== tipo || t.imovel_nucleo_id !== Number(id));
    if (opts.method === 'PUT') servidor.situacoes.push(terreno(tipo, Number(id), JSON.parse(opts.body).situacao, {
      origem: 'manual', observacao: JSON.parse(opts.body).observacao, autor_id: PESSOA.id, autor_nome: PESSOA.nome,
    }));
    return { ok: true };
  };
  await (raiz.querySelector('viab-tela-dashboard') as any)._carregarSituacoes();
  servidor.chamadas.length = 0;
  await assentar(raiz.querySelector('viab-tela-dashboard'));
}

export const tela = (raiz: HTMLElement): any => raiz.querySelector('viab-tela-dashboard');
const tabela = (el: any): any => el.shadowRoot.querySelector('urbi-tabela');
/** Cada linha da tabela: a célula Situação como a pessoa a lê. */
export function coluna(el: any): Record<string, string> {
  const t = tabela(el);
  const i = t.colunas.findIndex((c: any) => c.id === 'situacao');
  return Object.fromEntries([...t.shadowRoot.querySelectorAll('tbody tr')]
    .map((tr: any) => [NOMES.find((n) => limpo(tr.cells[0]).startsWith(n)) ?? '?', limpo(tr.cells[i])]));
}
const seletor = (el: any, label: string): any => el.shadowRoot.querySelector(`urbi-select[label="${label}"]`);
export const aviso = (el: any): string => limpo(el.shadowRoot.querySelector('.falha-leitura'));

export const caso = {
  nome: 'painel-terrenos-situacao',
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoBase],
  montar,
  async medir(raiz: HTMLElement) {
    const el = tela(raiz);
    const lida = coluna(el);
    const nomeLink = (b: any) => [limpo(b), b.getAttribute('href')];
    const links = [...tabela(el).shadowRoot.querySelectorAll('td urbi-botao')].map(nomeLink);

    // Clicar no link não pode também selecionar a linha.
    let subiu = 0;
    tabela(el).shadowRoot.querySelector('tbody')!.addEventListener('click', () => { subiu += 1; });
    tabela(el).shadowRoot.querySelector('td urbi-botao').click();

    const filtrar = async (valor: string) => {
      seletor(el, 'Situação').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor } }));
      await assentar(el);
      return Object.keys(coluna(el));
    };
    const opcoes = seletor(el, 'Situação').opcoes.map((o: any) => o.rotulo);
    const filtro: Record<string, string[]> = {};
    for (const s of ['livre', 'em_estudo', 'comprometido', 'usado', '']) filtro[s] = await filtrar(s);

    // Falha de leitura com o filtro ligado: a lista inteira volta, em "—", e o filtro sai da tela.
    await filtrar('livre');
    servidor.falhar = true;
    await el._carregarSituacoes();
    await assentar(el);
    const detalhe = await selecionarTerreno(el, 'GLEBA-A');
    const falha = {
      coluna: coluna(el), aviso: aviso(el), temFiltro: !!seletor(el, 'Situação'),
      detalhe: limpo(detalhe.querySelector('urbi-card')), botao: !!botaoDe(detalhe, /Marcar|Editar marcação|automático/),
    };
    servidor.falhar = false;
    [...el.shadowRoot.querySelectorAll('.falha-leitura urbi-botao')][0].click();
    await assentar(el);
    const depois = { aviso: aviso(el), linhas: Object.keys(coluna(el)) };
    await filtrar('');

    // Volta à aba: a situação é relida, e a resposta atrasada da leitura anterior não a sobrescreve.
    let soltar = () => {};
    servidor.segurar = new Promise<void>((r) => { soltar = r; });
    servidor.chamadas.length = 0;
    el.aba = 'estudos'; await assentar(el);
    el.aba = 'terrenos'; await assentar(el);
    const relidaNaVolta = servidor.chamadas.length;
    servidor.situacoes = servidor.situacoes.map((t) => (t.tipo_imovel === 'lote' && t.imovel_nucleo_id === 3 ? { ...t, situacao: 'comprometido' } : t));
    await el._carregarSituacoes();
    soltar();
    await assentar(el);
    const depoisDaCorrida = coluna(el)['LOTE-NORMAL'];

    // Resposta que não é a lista também é falha.
    const api = (globalThis as any).urbiVerso.api;
    (globalThis as any).urbiVerso.api = async (r: string, o: any) => (r === '/imoveis/situacao' ? { ok: true } : api(r, o));
    await el._carregarSituacoes();
    await assentar(el);
    const semLista = { livres: Object.values(coluna(el)).filter((t) => /Livre/.test(t as string)).length, aviso: aviso(el) };
    return { lida, links, subiu, opcoes, filtro, falha, depois, relidaNaVolta, depoisDaCorrida, semLista };
  },
};

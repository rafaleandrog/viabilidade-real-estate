// Caso de render: a situação do terreno e os OUTROS estudos que o citam, no seletor de terreno do estudo —
// no terreno já vinculado e nos candidatos. É aviso: o terreno usado continua podendo ser escolhido.
//
// O estudo aberto (ESTUDO.id) também cita o terreno, e não pode aparecer entre os outros. A resposta traz
// gleba e lote com o mesmo id, em situações diferentes. Quem apagar a chamada da situação em
// `tela-terreno-nucleo.ts` fica sem selo nenhum.

import { carregarFonteDoTema } from './primitivos-fieis.js';
import '../../tela-terreno-nucleo.js';
import { ESTUDO } from './dados.js';

const limpo = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const aberto = { id: ESTUDO.id, nome: 'O estudo aberto', status: 'rascunho' };
const terreno = (tipo_imovel: string, imovel_nucleo_id: number, situacao: string | null, extra: any = {}) => ({
  tipo_imovel, imovel_nucleo_id, situacao, origem: situacao && 'automatica', observacao: null, estudos: [], estudos_sem_acesso: 0, ...extra,
});
const SITUACOES = [
  terreno('lote', 1, 'em_estudo', {
    estudos: [aberto, { id: 900, nome: 'Residencial Jardim das Acácias', status: 'aprovado' }], estudos_sem_acesso: 1,
  }),
  terreno('gleba', 1, 'usado', { origem: 'manual', observacao: 'Já vendida' }),
  terreno('lote', 2, 'em_estudo', { estudos: [aberto] }),
  terreno('lote', 4, 'usado', { origem: 'manual', observacao: 'Escritura registrada' }),
  terreno('gleba', 6, 'comprometido', { estudos: [{ id: 901, nome: 'Bairro Novo', status: 'aprovado' }] }),
];

export const caso = {
  nome: 'terreno-nucleo-situacao',
  exigir: [{ seletor: 'viab-terreno-nucleo', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-input.label', 'urbi-input.placeholder',
    'urbi-linha.quebrar', 'urbi-lista.clicavel', 'urbi-lista.itens', 'urbi-lista.mensagemVazio', 'urbi-lista.render_item', 'urbi-lista.separador', 'urbi-prosa.papel',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    await carregarFonteDoTema(raiz);
    const mundo = { falhar: false, vinculos: 0 };
    (globalThis as any).__mundo = mundo;
    (globalThis as any).urbiVerso.api = async (rota: string, opts?: any) => {
      if (rota === '/imoveis/situacao') return mundo.falhar ? { erro: true, mensagem: 'sem acesso' } : { dados: structuredClone(SITUACOES) };
      const m = rota.match(/^\/terrenos\/imoveis\/(\d+)/);
      if (m) return { id: Number(m[1]), id_legivel: `Q5-L${m[1]}`, area: 300 };
      if (rota.startsWith('/terrenos/lotes')) return { dados: [{ id: 4, id_legivel: 'L4' }, { id: 5, id_legivel: 'L5' }], total: 2, paginas: 1 };
      if (rota.startsWith('/terrenos/glebas')) return { dados: [{ id: 1, id_legivel: 'G1' }, { id: 6, id_legivel: 'G6' }], total: 2, paginas: 1 };
      if (opts?.method === 'POST') { mundo.vinculos += 1; return { ok: true }; }
      return { dados: [], total: 0, paginas: 1 };
    };
    const el = document.createElement('viab-terreno-nucleo') as any;
    el.estudo = {
      ...ESTUDO, tipo_empreendimento: 'incorporacao', origem_terreno: 'nucleo', status: 'rascunho', area_terreno_nucleo: '600.00',
      // O vínculo 2 é antigo e não guardou o tipo: vale o que o estudo exige.
      imoveis: [{ id: 11, imovel_nucleo_id: 1, tipo_imovel: 'lote' }, { id: 12, imovel_nucleo_id: 2, tipo_imovel: null }],
    };
    el.editavel = true;
    raiz.appendChild(el);
    await new Promise((r) => setTimeout(r, 60));
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-terreno-nucleo') as any;
    const mundo = (globalThis as any).__mundo;
    const sr = el.shadowRoot as ShadowRoot;
    const assentar = async () => { await new Promise((r) => setTimeout(r, 60)); await el.updateComplete; };
    const itens = () => [...sr.querySelectorAll('.imovel')];
    const { render } = await import('lit');
    /** A lista do espelho não desenha item: aqui se desenha o que ela receberia. */
    const candidatos = () => {
      const lista = sr.querySelector('urbi-lista') as any;
      return (lista?.itens ?? []).map((i: any) => { const d = document.createElement('div'); render(lista.render_item(i), d); return limpo(d); });
    };
    const aviso = () => limpo(sr.querySelector('.falha-leitura'));

    const lido = { vinculados: itens().map((i) => limpo(i.querySelector('.situacao'))), candidatos: candidatos(), aviso: aviso() };
    const geometria = itens().map((i) => {
      const c = i.getBoundingClientRect();
      const s = i.querySelector('.situacao')!.getBoundingClientRect();
      return {
        dentro: s.left >= c.left - 0.5 && s.right <= c.right + 0.5 && s.bottom <= c.bottom + 0.5,
        abaixoDoNome: s.top >= i.querySelector('.nome')!.getBoundingClientRect().bottom - 0.5, altura: Math.round(s.height),
      };
    });
    // O respiro entre o nome, o selo, cada texto da situação, os dados do terreno e os botões.
    const respiros = itens().map((i) => {
      const s = i.querySelector('.situacao')!;
      const blocos = [i.querySelector('.item')!, ...s.children, i.querySelector('.detalhes')!, i.lastElementChild!].filter((n) => n.getBoundingClientRect().height > 0);
      return blocos.slice(1).map((n, k) => Math.round(n.getBoundingClientRect().top - blocos[k].getBoundingClientRect().bottom));
    });
    const [um, dois] = itens().map((i) => i.getBoundingClientRect());
    const entreTerrenos = Math.round(dois.top - um.bottom);
    const rolagem = document.documentElement.scrollWidth - document.documentElement.clientWidth;

    // Terreno usado segue escolhível.
    sr.querySelector('urbi-lista')!.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: { valor: '4' } } }));
    await assentar();
    const vinculou = mundo.vinculos;

    mundo.falhar = true;
    el.estudo = { ...el.estudo };
    await assentar();
    const falha = { vinculados: sr.querySelectorAll('.situacao').length, candidatos: candidatos(), aviso: aviso() };
    mundo.falhar = false;
    (sr.querySelector('.falha-leitura urbi-botao') as HTMLElement).click();
    await assentar();
    const depois = { vinculados: sr.querySelectorAll('.situacao').length, aviso: aviso() };

    // Loteamento: a opção do seletor é texto.
    const incorporacao = el.estudo;
    el.estudo = { ...incorporacao, tipo_empreendimento: 'loteamento', imoveis: [] };
    await assentar();
    const glebas = ((sr.querySelector('urbi-select') as any)?.opcoes ?? []).map((o: any) => o.rotulo);
    el.estudo = incorporacao;
    await assentar();
    return { lido, geometria, respiros, entreTerrenos, rolagem, vinculou, falha, depois, glebas };
  },
};

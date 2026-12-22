// Caso de render: aba Terrenos do Painel — selecionar um terreno mostra o detalhe ao lado, com os
// estudos vinculados a ele, sem abrir janela.
//
// Os vínculos foram escolhidos para que cada atalho errado apareça: a GLEBA-A tem id 7 e existe um
// estudo vinculado ao LOTE 7 (casar só pelo id o traria junto) e outro com o terreno digitado à mão
// de nome GLEBA-A (casar pelo nome o traria). A função pura (`estudosDoTerreno`) estar testada não
// prova que o Painel a chama com o terreno selecionado.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoBase, montarCaso } from './painel-terrenos-regularizacao.js';
import { REGISTRO, assentar, linhasDoDetalhe, selecionarTerreno } from './painel-terrenos-parametros.js';

const estudo = (id: number, nome: string, imoveis: any[], extra: any = {}) => ({
  id, nome, nome_exibicao: nome, status: 'rascunho', nivel_analise: 'preliminar', tipo_empreendimento: 'loteamento', imoveis, ...extra,
});
const ESTUDOS = [
  estudo(10, 'Vinculado à gleba', [{ imovel_nucleo_id: 7, tipo_imovel: 'gleba' }]),
  estudo(11, 'Do lote de mesmo id', [{ imovel_nucleo_id: 7, tipo_imovel: 'lote' }]),
  estudo(12, 'Vinculado ao lote A', [{ imovel_nucleo_id: 3, tipo_imovel: 'lote' }]),
  estudo(13, 'Terreno manual', [], { terreno_manual_nome: 'GLEBA-A' }),
  estudo(14, 'Vinculado ao lote B', [{ imovel_nucleo_id: 4, tipo_imovel: 'lote' }, { imovel_nucleo_id: 3, tipo_imovel: 'lote' }]),
];

let lidas = 0;
let falhar = false;
/** Quando definida, a próxima leitura só responde (com lista vazia) depois que ela resolver. */
let espera: Promise<void> | null = null;

export const caso = {
  nome: 'painel-terrenos-detalhe',
  // A medição troca de aba e volta, e o stub de `urbi-abas` não reproduz `ativa`: o slot deixa de ser
  // visível. A âncora (criada em `montar`) prova que o Painel foi montado.
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoBase],
  async montar(raiz: HTMLElement): Promise<void> {
    await montarCaso('ok', [REGISTRO])(raiz);
    const ancora = document.createElement('div');
    ancora.id = 'ancora-painel';
    ancora.textContent = 'Painel de estudos';
    raiz.appendChild(ancora);
    const u = (globalThis as any).urbiVerso;
    const anterior = u.api;
    u.api = async (rota: string, opts?: any) => {
      if (/^\/estudos(\?|$)/.test(rota)) {
        lidas++;
        if (espera) { const e = espera; espera = null; await e; return { dados: [], total: 0 }; }
        return falhar ? { erro: true, mensagem: 'sem acesso' } : { dados: ESTUDOS, total: ESTUDOS.length };
      }
      return anterior(rota, opts);
    };
  },
  async medir(raiz: HTMLElement) {
    const el: any = raiz.querySelector('viab-tela-dashboard');
    const painel = (): HTMLElement => el.shadowRoot.querySelector('#detalhe-terreno');
    const estudosDe = (d: HTMLElement) => ((d.querySelector('urbi-lista') as any)?.itens ?? []).map((e: any) => e.nome);
    const ler = (d: HTMLElement) => ({
      cartoes: [...d.querySelectorAll('urbi-card')].map((c: any) => c.titulo ?? c.getAttribute('titulo')),
      estudos: estudosDe(d), linhas: linhasDoDetalhe(d),
    });
    const estudosLidosAntes = lidas;
    const vazio = (painel().querySelector('urbi-estado-vazio') as any)?.getAttribute('mensagem') ?? '';
    const gleba = ler(await selecionarTerreno(el, 'GLEBA-A'));
    const detalheLote = await selecionarTerreno(el, 'LOTE-NORMAL');
    const lote = ler(detalheLote);
    const tabela = el.shadowRoot.querySelector('urbi-tabela') as any;
    const colNome = tabela.colunas.find((c: any) => c.id === 'nome');
    const selecionados = tabela.linhas.filter((l: any) => colNome.render(l).strings.join('').includes('Selecionado')).map((l: any) => l.id_legivel);
    const modal = !!el.shadowRoot.querySelector('viab-lote-parametros, urbi-modal');
    const estudosLidosDepois = lidas;

    let navegou = '';
    (globalThis as any).urbiVerso.navegarSub = (s: string) => { navegou = s; };
    const lista = detalheLote.querySelector('urbi-lista') as any;
    lista.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: lista.itens[0] }, bubbles: true, composed: true }));

    const semEstudos = (await selecionarTerreno(el, 'GLEBA-B')).textContent ?? '';
    const campo = [...el.shadowRoot.querySelectorAll('urbi-input')].find((i: any) => i.getAttribute('label') === 'Buscar terreno') as any;
    const buscar = async (valor: string) => { campo.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor }, bubbles: true, composed: true })); await assentar(el); };
    await buscar('barcelona');
    const busca = (el.shadowRoot.querySelector('urbi-tabela') as any).linhas.map((l: any) => l.id_legivel);
    await buscar('');

    const voltar = async () => { el.aba = 'curvas'; await assentar(el); el.aba = 'terrenos'; await assentar(el); };
    await voltar();
    const relidosNaVolta = lidas;
    falhar = true;
    await voltar();
    const falha = (painel().textContent ?? '').replace(/\s+/g, ' ');
    falhar = false;
    await voltar();
    await selecionarTerreno(el, 'LOTE-NORMAL');
    // Duas leituras no ar, a primeira responde por último: a resposta velha é descartada.
    let soltar = () => {};
    espera = new Promise<void>((r) => { soltar = r; });
    await voltar();
    await voltar();
    soltar();
    await assentar(el);
    const depoisDaCorrida = estudosDe(painel());
    return { estudosLidosAntes, vazio, gleba, lote, selecionados, modal, estudosLidosDepois, navegou, semEstudos, busca, relidosNaVolta, falha, depoisDaCorrida };
  },
};

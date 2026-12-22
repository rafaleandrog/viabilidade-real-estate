// Caso de render: "Criar estudo" no detalhe do terreno. A janela é a do Painel, com o terreno já
// escolhido; salvar cria o estudo, vincula o terreno e grava a área. Se o vínculo falha, o estudo já
// existe: a tela avisa e abre o estudo, sem deixar a janela aberta para criar um segundo.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe, montarCaso } from './painel-terrenos-regularizacao.js';
import { assentar, botaoDe, selecionarTerreno } from './painel-terrenos-parametros.js';

export const caso = {
  nome: 'painel-terrenos-criar-estudo',
  exigir: [{ seletor: 'urbi-hospedeiro[slot="terrenos"]', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, 'urbi-banner.variante', 'urbi-botao.icone'],
  montar: montarCaso('ok'),
  async medir(raiz: HTMLElement) {
    const el: any = raiz.querySelector('viab-tela-dashboard');
    const u = (globalThis as any).urbiVerso;
    const anterior = { api: u.api, modulo: u.modulo };
    let escritas: any[] = [];
    let aviso: any[] = [];
    let destino = '';
    let falhaVinculo = false;
    u.notificar = (...x: any[]) => { aviso = x; };
    u.navegarSub = (s: string) => { destino = s; };
    u.modulo = async (slug: string, rota: string) => (rota.startsWith('/imoveis/3') ? { id: 3, area: '300.00' } : anterior.modulo(slug, rota));
    u.api = async (rota: string, opts?: any) => {
      if (!opts?.method || opts.method === 'GET') return anterior.api(rota, opts);
      escritas.push([opts.method, rota, JSON.parse(opts.body)]);
      if (rota === '/estudos') return { id: 99 };
      if (falhaVinculo && rota.endsWith('/imoveis')) return { erro: true, mensagem: 'sem acesso ao imóvel' };
      return { ok: true };
    };

    const abrir = async (nome: string) => {
      botaoDe(await selecionarTerreno(el, nome), /Criar estudo/).click();
      await assentar(el);
      return el.shadowRoot.querySelector('urbi-modal');
    };
    const campo = (m: any, tag: string, label: string) => [...m.querySelectorAll(tag)].find((x: any) => x.getAttribute('label') === label) as any;
    const salvar = async (m: any) => {
      campo(m, 'urbi-input', 'Nome do estudo').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'Torre' }, bubbles: true, composed: true }));
      await assentar(el);
      // Clique duplo: o segundo não pode criar outro estudo.
      botaoDe(m, /Salvar|Criar/).click();
      botaoDe(m, /Salvar|Criar/).click();
      await assentar(el); await assentar(el);
    };

    const m = await abrir('LOTE-NORMAL');
    const tipo = campo(m, 'urbi-select', 'Tipo de empreendimento');
    const origem = campo(m, 'urbi-select', 'Origem do terreno');
    const janela = {
      terreno: campo(m, 'urbi-input', 'Terreno').valor, tipo: tipo.valor, tipoTravado: tipo.hasAttribute('desabilitado'),
      origem: origem.valor, origemTravada: origem.hasAttribute('desabilitado'),
    };
    await salvar(m);
    const sucesso = { escritas, aviso, destino };

    const tipoGleba = campo(await abrir('GLEBA-A'), 'urbi-select', 'Tipo de empreendimento').valor;
    el.mostrarForm = false;
    await assentar(el);

    escritas = []; falhaVinculo = true;
    await salvar(await abrir('LOTE-NORMAL'));
    const falha = {
      avisoFalha: aviso, criadosNaFalha: escritas.filter((e) => e[1] === '/estudos').length,
      janelaDepoisDaFalha: !!el.shadowRoot.querySelector('urbi-modal'),
    };
    el._abrirForm();
    await assentar(el);
    const formComum = !!campo(el.shadowRoot.querySelector('urbi-modal'), 'urbi-input', 'Terreno');
    el.mostrarForm = false;
    await assentar(el);
    return { janela, ...sucesso, tipoGleba, ...falha, formComum };
  },
};

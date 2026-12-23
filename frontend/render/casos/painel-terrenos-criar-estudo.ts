// Caso de render: "Criar estudo" no detalhe do terreno. A janela é a do Painel, com o terreno já
// escolhido; salvar cria o estudo, vincula o terreno e grava a área e, no lote,
// os coeficientes do cadastro. A UF nasce da do cadastro, na janela. Se o vínculo falha, o estudo já existe: a tela avisa e abre o estudo, sem deixar a janela aberta para criar um segundo.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe, montarCaso } from './painel-terrenos-regularizacao.js';
import { assentar, botaoDe, REGISTRO, selecionarTerreno } from './painel-terrenos-parametros.js';

export const caso = {
  nome: 'painel-terrenos-criar-estudo',
  exigir: [{ seletor: 'urbi-hospedeiro[slot="terrenos"]', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, 'urbi-banner.variante', 'urbi-botao.icone'],
  montar: montarCaso('ok'),
  async medir(raiz: HTMLElement) {
    const el: any = raiz.querySelector('viab-tela-dashboard');
    const u = (globalThis as any).urbiVerso;
    const anterior = { api: u.api };
    let escritas: any[] = [];
    let aviso: any[] = [];
    let destino = '';
    let falhaVinculo = false;
    let cadastro: any = REGISTRO;
    u.notificar = (...x: any[]) => { aviso = x; };
    u.navegarSub = (s: string) => { destino = s; };
    u.api = async (rota: string, opts?: any) => {
      if (rota.startsWith('/terrenos/imoveis/3')) return { id: 3, tipo: 'lote', id_legivel: 'LOTE-NORMAL', area: '300.00', parcelamento_id: 30, rua: 'Amsterdam', numero_lote: '4910' };
      if (rota.startsWith('/terrenos/imoveis/7')) return { id: 7, tipo: 'gleba', area: '1000.00' };
      if (rota.startsWith('/lote-parametros?imoveis=')) return cadastro ? { dados: [cadastro], total: 1 } : { dados: [], total: 0 };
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

    const ufDaJanela = (m: any) => campo(m, 'urbi-input', 'UF').valor;
    const semUf = ufDaJanela(await abrir('LOTE-NORMAL'));
    el.mostrarForm = false;
    await assentar(el);
    el.parametros = new Map([[3, { ...REGISTRO, uf: 'DF' }], [7, { imovel_nucleo_id: 7, uf: 'GO' }]]);
    const m = await abrir('LOTE-NORMAL');
    const tipo = campo(m, 'urbi-select', 'Tipo de empreendimento');
    const origem = campo(m, 'urbi-select', 'Origem do terreno');
    const janela = {
      terreno: campo(m, 'urbi-input', 'Terreno').valor, tipo: tipo.valor, tipoTravado: tipo.hasAttribute('desabilitado'),
      origem: origem.valor, origemTravada: origem.hasAttribute('desabilitado'),
      uf: ufDaJanela(m), semUf,
    };
    await salvar(m);
    const sucesso = { escritas, aviso, destino };

    escritas = []; cadastro = { ...REGISTRO, coef_minimo: null };
    await salvar(await abrir('LOTE-NORMAL'));
    const semMinimo = { patch: escritas.at(-1), aviso };
    escritas = []; cadastro = { ...REGISTRO, imovel_nucleo_id: 7 };
    await salvar(await abrir('GLEBA-A'));
    const gleba = { patch: escritas.at(-1), aviso };

    const janelaGleba = await abrir('GLEBA-A');
    const tipoGleba = [campo(janelaGleba, 'urbi-select', 'Tipo de empreendimento').valor, ufDaJanela(janelaGleba)];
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
    const comum = el.shadowRoot.querySelector('urbi-modal');
    const formComum = [!!campo(comum, 'urbi-input', 'Terreno'), ufDaJanela(comum)];
    el.mostrarForm = false;
    await assentar(el);
    return { janela, ...sucesso, semMinimo, gleba, tipoGleba, ...falha, formComum };
  },
};

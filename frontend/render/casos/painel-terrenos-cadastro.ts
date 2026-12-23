// Caso de render: cadastro do terreno (cidade, UF e localização) na aba Terrenos, para lote e gleba.
//
// O servidor é de mentira, mas guarda o que recebe e LANÇA a recusa com `codigo`, como `urbiVerso.api`. Os
// campos são mexidos pelo evento dos primitivos da janela, para a ligação do template entrar na medida: a
// função pura (`corpoDoCadastro`, `filtrarTerrenos`, `registrosOrfaos`) estar testada não prova que a tela a chama.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, montarCaso } from './painel-terrenos-regularizacao.js';
import { REGISTRO, assentar, botaoDe, linhasDoDetalhe, selecionarTerreno } from './painel-terrenos-parametros.js';

/** Gleba 7 com localização; lote 3 com parâmetros e sem localização. */
const DA_GLEBA = { id: 60, imovel_nucleo_id: 7, cidade: 'Goiânia', uf: 'GO', localizacao: 'Setor Bueno' };

export const caso = {
  nome: 'painel-terrenos-cadastro',
  exigir: [{ seletor: 'urbi-hospedeiro[slot="terrenos"]', minimo: 1 }],
  // A medida termina com a lista vazia: sem detalhe nem janela na tela.
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoComFiltros, 'urbi-banner.variante'],
  montar: montarCaso('ok', [REGISTRO, DA_GLEBA]),
  async medir(raiz: HTMLElement) {
    const el: any = raiz.querySelector('viab-tela-dashboard');
    const u = (globalThis as any).urbiVerso;
    const anterior = u.api;
    const banco = new Map<number, any>([[3, { ...REGISTRO }], [7, { ...DA_GLEBA }]]);
    const puts: Array<{ rota: string; corpo: any }> = [];
    let recusa: any = null;
    let segurar: Promise<void> | null = null;
    u.api = async (rota: string, opts?: any) => {
      if (opts?.method === 'PUT') {
        const corpo = JSON.parse(opts.body);
        puts.push({ rota, corpo });
        if (segurar) { const s = segurar; segurar = null; await s; }
        if (recusa) throw recusa;
        const id = Number(rota.split('/').pop());
        const { base: _b, ausente: _a, ...campos } = corpo;
        banco.set(id, { id: id + 50, ...banco.get(id), ...campos, imovel_nucleo_id: id });
        return { ...banco.get(id) };
      }
      if (String(rota).startsWith('/lote-parametros')) return { dados: [...banco.values()].map((l) => ({ ...l })), total: banco.size };
      return anterior(rota, opts);
    };
    const avisos: string[] = [];
    u.notificar = (m: string) => { avisos.push(m); };

    const janela = (): any => el.shadowRoot.querySelector('viab-lote-parametros');
    const campos = () => [...janela().shadowRoot.querySelectorAll('urbi-input, urbi-select, viab-num')] as any[];
    const campo = (rotulo: string) => campos().find((c) => (c.getAttribute('label') ?? c.label) === rotulo);
    const digitar = async (rotulo: string, valor: string | number) => {
      const c = campo(rotulo);
      const evento = c.localName === 'urbi-select' ? 'urbi:select-change' : c.localName === 'viab-num' ? 'urbi:input-numero-change' : 'urbi:input-change';
      c.dispatchEvent(new CustomEvent(evento, { detail: { valor }, bubbles: true, composed: true }));
      await assentar(el);
    };
    const clicar = async (texto: RegExp) => { botaoDe(janela().shadowRoot, texto).click(); await assentar(el); };
    const abrir = async (nome: string) => {
      botaoDe(await selecionarTerreno(el, nome), /^\s*Editar\s/)?.click(); await assentar(el);
    };
    const detalhe = async (nome: string) => {
      const d = await selecionarTerreno(el, nome);
      return {
        cartoes: [...d.querySelectorAll('urbi-card')].map((c: any) => c.titulo ?? c.getAttribute('titulo')),
        linhas: linhasDoDetalhe(d), texto: (d.textContent ?? '').replace(/\s+/g, ' '),
        botoes: [...d.querySelectorAll('urbi-botao')].map((b) => (b.textContent ?? '').replace(/\s+/g, ' ').trim()),
      };
    };
    const erroNaJanela = () => janela()?.shadowRoot.querySelector('urbi-banner[variante="erro"]')?.textContent.trim() ?? '';
    const buscar = async (valor: string) => {
      const c = [...el.shadowRoot.querySelectorAll('urbi-input')].find((i: any) => i.getAttribute('label') === 'Buscar terreno') as any;
      c.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor }, bubbles: true, composed: true }));
      await assentar(el);
      const t = el.shadowRoot.querySelector('urbi-tabela') as any;
      return { linhas: t.linhas.map((l: any) => l.id_legivel), vazio: t.getAttribute('mensagem-vazio') };
    };

    const orfaos = /não existe mais/.test(el.shadowRoot.textContent ?? '');
    const gleba = await detalhe('GLEBA-A');
    const glebaSem = await detalhe('GLEBA-B');
    const lote = await detalhe('LOTE-NORMAL');
    const areaInteira = el.shadowRoot.querySelector('urbi-tabela').colunas.find((c: any) => c.id === 'area').valor({ area: '1234567.89' });
    const buscas = { cidade: await buscar('goiania'), local: await buscar('BUENO'), nada: await buscar('curitiba') };
    await buscar('');

    // Gleba sem cadastro: nada digitado não grava; a janela não tem campo de lote.
    await abrir('GLEBA-B');
    const janelaGleba = { titulo: janela().shadowRoot.querySelector('urbi-modal').title, campos: campos().map((c) => c.getAttribute('label') ?? c.label) };
    await clicar(/^\s*Salvar/);
    const vazia = { erro: erroNaJanela(), puts: puts.length };
    await digitar('Cidade', 'x'.repeat(101));
    await clicar(/^\s*Salvar/);
    const longa = { erro: erroNaJanela(), puts: puts.length };
    await digitar('Cidade', 'Anápolis'); await digitar('UF', 'GO');

    // Módulo fora do ar: recusa com código. O aviso aparece, o digitado fica e nada mais é pedido.
    recusa = Object.assign(new Error('O módulo imobiliário não respondeu; nada foi gravado'), { status: 502, codigo: 'MODULO_FALHOU' });
    await clicar(/^\s*Salvar/);
    const foraDoAr = { erro: erroNaJanela(), cidade: campo('Cidade').valor, aberta: !!janela() };
    // Resposta perdida (sem código): o Painel relê, e o que foi digitado continua na janela.
    recusa = new Error('conexão perdida');
    await clicar(/^\s*Salvar/);
    const perdida = { erro: erroNaJanela(), cidade: campo('Cidade').valor };
    recusa = null;
    await clicar(/^\s*Salvar/);
    const glebaSalva = { corpo: puts.at(-1)!.corpo, rota: puts.at(-1)!.rota, linhas: (await detalhe('GLEBA-B')).linhas, fechou: !janela() };

    // Lote com parâmetros: só a localização vai; depois, só o coeficiente; dois salvamentos seguidos.
    await abrir('LOTE-NORMAL');
    await digitar('Bairro, setor ou endereço', 'Quadra 305');
    await clicar(/^\s*Salvar/);
    const soLocal = puts.at(-1)!.corpo;
    await abrir('LOTE-NORMAL');
    await digitar('Coeficiente de aproveitamento máximo', 4);
    await clicar(/^\s*Salvar/);
    const soCoef = puts.at(-1)!.corpo;
    const loteDepois = (await detalhe('LOTE-NORMAL')).linhas;

    // Lote que mudou no módulo: os parâmetros travam, a localização grava.
    const mudarNoModulo = () => { el.parametros = new Map(el.parametros).set(3, { ...banco.get(3), rua: 'Outra' }); };
    mudarNoModulo();
    await abrir('LOTE-NORMAL');
    await clicar(/^\s*Salvar/);                          // sem mexer em nada: ainda assim não leva parâmetro
    const semMexer = puts.at(-1)!.corpo;
    mudarNoModulo();
    await abrir('LOTE-NORMAL');
    const travados = campos().filter((c) => c.hasAttribute('desabilitado')).map((c) => c.getAttribute('label') ?? c.label);
    await digitar('Cidade', 'Brasília');
    await clicar(/^\s*Salvar/);
    const comVinculoMudado = puts.at(-1)!.corpo;

    // Resposta perdida num terreno que já tem cadastro: o Painel relê o mesmo conteúdo, e o digitado continua.
    await abrir('GLEBA-A');
    await digitar('Cidade', 'Inhumas');
    recusa = new Error('conexão perdida');
    await clicar(/^\s*Salvar/);
    const relida = { cidade: campo('Cidade').valor, salva: el.parametros.get(7).cidade };
    // A plataforma reiniciou no meio e a gravação valeu: o erro tem código, e ainda assim o Painel relê.
    banco.set(7, { ...banco.get(7), cidade: 'Inhumas' });
    recusa = Object.assign(new Error('A plataforma reiniciou'), { status: 502, codigo: 'PLATAFORMA_REINICIOU' });
    await clicar(/^\s*Salvar/);
    const reiniciou = { cidade: campo('Cidade').valor, salva: el.parametros.get(7).cidade, erro: erroNaJanela(), aberta: !!janela() };
    recusa = null;
    await clicar(/Cancelar/);

    // Gravação no ar e a pessoa em outro terreno: o resultado não fecha nem marca a janela do outro.
    let soltar = () => {};
    segurar = new Promise<void>((r) => { soltar = r; });
    await abrir('GLEBA-A');
    await digitar('Cidade', 'Trindade');
    await clicar(/^\s*Salvar/);
    el.loteAberto = el.terrenos.find((t: any) => t.id_legivel === 'GLEBA-B');
    await assentar(el);
    const durante = { cidade: campo('Cidade').valor, travada: campo('Cidade').hasAttribute('desabilitado') };
    soltar(); await assentar(el);
    const noAr = { durante, aberta: janela()?.lote?.id_legivel, cidade: campo('Cidade').valor, salva: el.parametros.get(7).cidade };
    await clicar(/Cancelar/);

    // Conflito: outra pessoa gravou antes. O Painel relê e fecha a janela.
    await abrir('GLEBA-A');
    await digitar('Cidade', 'Jataí');
    banco.set(7, { ...banco.get(7), cidade: 'Rio Verde' });
    recusa = Object.assign(new Error('Este terreno foi alterado por outra pessoa'), { status: 400, codigo: 'INVARIANTE' });
    await clicar(/^\s*Salvar/);
    const conflito = { aberta: !!janela(), cidade: (await detalhe('GLEBA-A')).linhas['Cidade'], aviso: avisos.at(-1) };

    // Gleba removida do módulo: o cadastro dela vira aviso; com o módulo sem imóveis, a lista diz que está vazia.
    el.terrenos = el.terrenos.filter((t: any) => t.id !== 7);
    await assentar(el);
    const orfaoGleba = [...el.shadowRoot.querySelectorAll('urbi-banner')].map((b: any) => b.textContent.replace(/\s+/g, ' ').trim()).find((t) => /não existe mais/.test(t)) ?? '';
    el.terrenos = []; await assentar(el);
    const listaVazia = el.shadowRoot.querySelector('urbi-tabela').getAttribute('mensagem-vazio');

    return {
      orfaos, areaInteira, gleba, glebaSem, lote, buscas, janelaGleba, vazia, longa, foraDoAr, perdida, glebaSalva, soLocal, soCoef, loteDepois,
      travados, semMexer, comVinculoMudado, relida, reiniciou, noAr, conflito, orfaoGleba, listaVazia,
    };
  },
};

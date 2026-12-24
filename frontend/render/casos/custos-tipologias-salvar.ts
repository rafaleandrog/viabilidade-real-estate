// "Salvar alterações" em Custos e em Tipologias (#1167), no estudo inteiro: a pessoa
// digita nas células, vê os totais da tela seguirem, e só o clique grava. Cada chave de
// `CENARIOS` é um roteiro com servidor e tela próprios; as asserções moram em
// `custos-tipologias-salvar.render.test.ts`.
import { RascunhoEstudo } from '../../premissas-rascunho.js';
import { achar, repintarAbas } from './salvar-apoio.js';
import '../../tela-fluxo-receitas.js';
import { ESTUDO_AVANCADO } from '../../fixtures/estudo-avancado-respostas.js';
import {
  abrirEstudo, assentar, celula, clicarUnidade, digitar, digitarNaCelula, emitir, escolher, esperar, ESTUDO_ID, linhaNaTela,
  LINHAS, montarCustos, montarTipologias, pausa, servidorGravacao, texto,
} from './gravacao-apoio.js';

const totalDoGrupo = (tela: any) => texto([...tela.shadowRoot.querySelectorAll('.rodape-custo .total-valor')].at(-1) as HTMLElement);
const consolidado = (tela: any) => [...tela.shadowRoot.querySelectorAll('.consolidado urbi-linha')].map((l) => texto(l as HTMLElement));
const tip = (tela: any, linha: number, campo: number) => tela.shadowRoot.querySelectorAll('tbody tr')[linha].querySelectorAll('viab-num')[campo];
const rodapeTip = (tela: any) => texto(tela.shadowRoot.querySelector('tr.total'));
const botao = (tela: any, titulo: string) => [...tela.shadowRoot.querySelectorAll('urbi-botao')].find((b) => texto(b as HTMLElement) === titulo) as any;
const valorNaCelula = async (tela: any, id: number, col: string) =>
  ((await celula(tela, id, col)).querySelector('viab-num, urbi-select') as any)?.valor ?? texto(await celula(tela, id, col));

/** Remove pela lixeira e pela janela, como a pessoa. */
async function remover(tela: any, abrirJanela: () => Promise<any>): Promise<void> {
  (await abrirJanela()).click();
  await assentar(tela);
  botao(tela, 'Remover').click();
  await pausa(20);
  await assentar(tela);
}

const CENARIOS: Record<string, (raiz: HTMLElement) => Promise<any>> = {
  async cincoCampos(raiz) {
    const p = await abrirEstudo(raiz);
    const eventos: string[][] = [];
    const ouvir = (e: any) => eventos.push(e.detail.partes);
    document.addEventListener('viab:estudo-alterado', ouvir);
    const aoAbrir = { escritas: p.s.escritas().length, botao: p.botao(), faixa: p.faixa() };
    const diretos = await p.ir('custos', 'diretos');
    const antes = { total: totalDoGrupo(diretos), consolidado: consolidado(diretos) };
    await digitarNaCelula(diretos, 3, 'orcamento', '350.000,50');
    await escolher(diretos, 3, 'distribuicao', '21');
    await digitarNaCelula(diretos, 4, 'orcamento', '4,5');
    const indireto = await p.ir('custos', 'indireto');
    await digitarNaCelula(indireto, 7, 'inicio', '6');
    await digitarNaCelula(indireto, 7, 'duracao', '8');
    const digitado = {
      escritas: p.s.escritas().length, botao: p.botao(), faixa: p.faixa(), total: totalDoGrupo(diretos), consolidado: consolidado(diretos),
    };
    const salvo = await p.salvar();
    await esperar(() => p.faixa() !== aoAbrir.faixa, 'faixa mudar');
    document.removeEventListener('viab:estudo-alterado', ouvir);
    return { aoAbrir, antes, digitado, salvo, depois: { botao: p.botao(), faixa: p.faixa(), total: totalDoGrupo(diretos) }, eventos };
  },

  /** O clique em Salvar com o cursor ainda no campo leva o último número digitado. */
  async comFoco(raiz) {
    const p = await abrirEstudo(raiz);
    const t = await p.ir('tipologias');
    repintarAbas(p.el.shadowRoot);
    const campo = tip(t, 1, 0);
    await digitar(t, campo, '65,4');
    await digitar(t, campo, '65,45');
    const focado = campo.shadowRoot.activeElement?.tagName;
    return { focado, salvo: await p.salvar(), botao: p.botao() };
  },

  async recusa(raiz) {
    const p = await abrirEstudo(raiz);
    const diretos = await p.ir('custos', 'diretos');
    await digitarNaCelula(diretos, 3, 'orcamento', '777.000');
    const indireto = await p.ir('custos', 'indireto');
    await digitarNaCelula(indireto, 7, 'inicio', '6');
    p.s.recusar = (x) => (x.rota.endsWith('/custos/3') ? { erro: 'CAMPO_INVALIDO', mensagem: 'Orçamento fora do limite' } : undefined);
    const recusado = await p.salvar();
    const depois = { botao: p.botao(), naTela: await valorNaCelula(diretos, 3, 'orcamento'), pendente: p.el._rascunho.dados('custo', 3), outra: p.el._rascunho.tem('custo', 7) };
    p.s.recusar = () => undefined;
    return { recusado, depois, aceito: await p.salvar(), botao: p.botao() };
  },

  async mesInvalido(raiz) {
    const p = await abrirEstudo(raiz);
    const indireto = await p.ir('custos', 'indireto');
    await digitarNaCelula(indireto, 7, 'inicio', '0');
    await digitarNaCelula(indireto, 7, 'duracao', '');
    const vazia = await p.salvar();
    const resta = p.el._rascunho.dados('custo', 7);
    await digitarNaCelula(indireto, 7, 'duracao', '0');
    const zero = await p.salvar();
    const t = await p.ir('tipologias');
    await digitar(t, tip(t, 0, 3), '');
    await digitar(t, tip(t, 0, 0), '33,25');
    const semQuantidade = await p.salvar();
    return { vazia, resta, zero, semQuantidade };
  },

  async criadaEEditada(raiz) {
    const p = await abrirEstudo(raiz);
    const indireto = await p.ir('custos', 'indireto');
    botao(indireto, 'Adicionar Custo').click();
    await esperar(() => !!linhaNaTela(indireto, 900), 'linha nova');
    const criou = { escritas: p.s.escritas().map((x) => x.metodo), avisos: [...p.s.avisos], botao: p.botao() };
    await escolher(indireto, 900, 'categoria', 'Stand de vendas');
    await digitarNaCelula(indireto, 900, 'orcamento', '90.000');
    const salvo = await p.salvar();
    const t = await p.ir('tipologias');
    botao(t, 'Adicionar Tipologia').click();
    await pausa(20);
    await assentar(t);
    await emitir(t, t.shadowRoot.querySelectorAll('td.nome urbi-input')[2], 'urbi:input-change', { valor: 'Cobertura' });
    await digitar(t, tip(t, 2, 3), '4');
    return { criou, salvo, tipologia: await p.salvar(), avisos: p.s.avisos };
  },

  async removidaComMudanca(raiz) {
    const p = await abrirEstudo(raiz);
    const terreno = await p.ir('custos', 'terreno');
    await digitarNaCelula(terreno, 8, 'orcamento', '1');
    const antes = p.botao();
    await remover(terreno, async () => (await celula(terreno, 8, 'acoes')).querySelector('urbi-botao'));
    const custo = { antes, depois: p.botao(), naTela: !!linhaNaTela(terreno, 8), escritas: p.s.escritas().map((x) => x.rota) };
    const t = await p.ir('tipologias');
    await digitar(t, tip(t, 1, 3), '70');
    await remover(t, async () => t.shadowRoot.querySelectorAll('urbi-botao[title="Remover tipologia"]')[1]);
    const saida = { custo, tipologia: { botao: p.botao(), linhas: t.shadowRoot.querySelectorAll('td.nome').length }, avisos: [...p.s.avisos] };
    // Remover o que outra pessoa já removeu: a linha sai da tela do mesmo jeito.
    const terreno2 = await p.ir('custos', 'terreno');
    p.s.custos = p.s.custos.filter((c) => c.id !== 1);
    await remover(terreno2, async () => (await celula(terreno2, 1, 'acoes')).querySelector('urbi-botao'));
    return { ...saida, jaRemovida: { naTela: !!linhaNaTela(terreno2, 1), aviso: p.s.avisos.at(-1) } };
  },

  async removidaPorOutraPessoa(raiz) {
    const p = await abrirEstudo(raiz);
    const terreno = await p.ir('custos', 'terreno');
    await digitarNaCelula(terreno, 8, 'orcamento', '1');
    p.s.custos = p.s.custos.filter((c) => c.id !== 8);
    const aoSalvar = await p.salvar();
    await esperar(() => !linhaNaTela(terreno, 8), 'a linha sair da tela');
    const custo = { aoSalvar, botao: p.botao() };
    // A mesma coisa descoberta por uma leitura: um aviso só, com as cinco sub-abas relendo.
    await digitarNaCelula(terreno, 6, 'orcamento', '11');
    p.s.custos = p.s.custos.filter((c) => c.id !== 6);
    const marca = p.s.avisos.length;
    await p.el.shadowRoot.querySelector('viab-tela-avancado').recarregarPaginas();
    const aoReler = { avisos: p.s.avisos.slice(marca), botao: p.botao() };
    const t = await p.ir('tipologias');
    await digitar(t, tip(t, 1, 3), '70');
    p.s.tipologias = p.s.tipologias.filter((x) => x.id !== 2);
    const tipologia = await p.salvar();
    await esperar(() => t.shadowRoot.querySelectorAll('td.nome').length === 1, 'a tipologia sair da tela');
    return { custo, aoReler, tipologia, botao: p.botao() };
  },

  async custoComTipologiaMudada(raiz) {
    const p = await abrirEstudo(raiz);
    const terreno = await p.ir('custos', 'terreno');
    await escolher(terreno, 5, 'orcamento', '2');
    await digitarNaCelula(terreno, 5, 'orcamento', '85');
    const t = await p.ir('tipologias');
    await digitar(t, tip(t, 1, 3), '90');
    const juntas = await p.salvar();
    // A tipologia escolhida deixa de existir antes de salvar.
    const terreno2 = await p.ir('custos', 'terreno');
    await escolher(terreno2, 5, 'orcamento', '1');
    p.s.recusar = (x) => (x.corpo?.permuta_tipologia_id === 1 ? { erro: 'PERMUTA_TIPOLOGIA_INVALIDA', mensagem: 'A tipologia da permuta não existe neste estudo' } : undefined);
    return { juntas, removida: await p.salvar(), resta: p.el._rascunho.dados('custo', 5) };
  },

  async durante(raiz) {
    const p = await abrirEstudo(raiz);
    const indireto = await p.ir('custos', 'indireto');
    const naRede = () => p.s.escritas().length;
    let soltar = () => {};
    p.s.segurar = (x) => (x.metodo === 'PATCH' ? new Promise<void>((ok) => { soltar = ok; }) : undefined);
    await digitarNaCelula(indireto, 7, 'inicio', '6');
    const salvando = p.salvar();
    await esperar(() => naRede() === 1, 'pedido sair');
    await digitarNaCelula(indireto, 7, 'inicio', '9');
    // Uma leitura que saiu com a gravação no ar traz o valor antigo e chega depois dela.
    let soltarLeitura = () => {};
    p.s.segurar = (x) => (x.metodo === 'GET' && x.rota.endsWith('/custos') ? new Promise<void>((ok) => { soltarLeitura = ok; }) : undefined);
    const lendo = indireto._carregar();
    await pausa(10);
    p.s.segurar = () => undefined;
    soltar();
    const primeiro = await salvando;
    soltarLeitura();
    await lendo;
    await assentar(indireto);
    const depois = { salvoNaTela: indireto.custosSalvos.find((c: any) => c.id === 7).inicio_mes, naTela: await valorNaCelula(indireto, 7, 'inicio'), botao: p.botao() };
    return { primeiro, depois, segundo: await p.salvar(), botao: p.botao() };
  },

  /** Salvou e a releitura não chegou: a tela já mostra o que foi gravado, e não o valor antigo. */
  async semReleitura(raiz) {
    const p = await abrirEstudo(raiz);
    const ler = async (aba: 'custos' | 'tipologias', editar: (t: any) => Promise<void>, valor: (t: any) => Promise<unknown>) => {
      const t = await p.ir(aba, 'indireto');
      await editar(t);
      let soltar = () => {};
      const porta = new Promise<void>((ok) => { soltar = ok; });
      p.s.segurar = (x) => (x.metodo === 'GET' ? porta : undefined);
      await p.salvar();
      const visto = [await valor(t), p.botao()];
      p.s.segurar = () => undefined;
      soltar();
      await pausa(30);
      return visto;
    };
    return {
      custos: await ler('custos', (t) => escolher(t, 7, 'cronograma', 'obra'), async (t) => [await valorNaCelula(t, 7, 'inicio'), await valorNaCelula(t, 7, 'duracao')].join(' ')),
      tipologias: await ler('tipologias', (t) => digitar(t, tip(t, 1, 3), '91'), async (t) => tip(t, 1, 3).valor),
    };
  },

  async criadaDuranteALeitura(raiz) {
    const p = await abrirEstudo(raiz);
    const indireto = await p.ir('custos', 'indireto');
    const terreno = await p.ir('custos', 'terreno');
    const soltar: (() => void)[] = [];
    p.s.segurar = (x) => (x.metodo === 'GET' && x.rota.endsWith('/custos') ? new Promise<void>((ok) => { soltar.push(ok); }) : undefined);
    const lendo = Promise.all([indireto._carregar(), terreno._carregar()]);
    await esperar(() => soltar.length === 2, 'as leituras saírem');
    botao(indireto, 'Adicionar Custo').click();
    await esperar(() => !!linhaNaTela(indireto, 900), 'linha nova');
    await digitarNaCelula(indireto, 900, 'orcamento', '5');
    p.s.segurar = () => undefined;
    // A leitura do Terreno não conhece a linha criada no Indireto, e não pode dá-la como removida.
    soltar[1](); await pausa(10); soltar[0]();
    await lendo;
    return { naTela: !!linhaNaTela(indireto, 900), pendente: p.el._rascunho.dados('custo', 900), avisos: p.s.avisos };
  },

  async trocarDePagina(raiz) {
    const p = await abrirEstudo(raiz);
    await digitarNaCelula(await p.ir('custos', 'diretos'), 4, 'orcamento', '3,75');
    const t = await p.ir('tipologias');
    await emitir(t, t.shadowRoot.querySelector('td.nome urbi-input'), 'urbi:input-change', { valor: 'Studio garden' });
    const custos = await valorNaCelula(await p.ir('custos', 'diretos'), 4, 'orcamento');
    const nome = (await p.ir('tipologias')).shadowRoot.querySelector('td.nome urbi-input').valor;
    return { custos, nome, escritas: p.s.escritas().length, botao: p.botao(), salvo: await p.salvar() };
  },

  async impostoECustos(raiz) {
    const p = await abrirEstudo(raiz, {}, [...LINHAS, { ...LINHAS[3], id: 10, grupo: 'financeiro', categoria: 'Taxas bancárias', orcamento_valor: '1.00', orcamento_unidade: 'pct_receita' }]);
    const fin = await p.ir('custos', 'financeiro');
    const antes = totalDoGrupo(fin);
    await digitar(fin, achar(fin.shadowRoot, '.ret-box viab-num'), '10');
    const comImposto = totalDoGrupo(fin);
    await digitarNaCelula(fin, 10, 'orcamento', '2');
    return { antes, comImposto, salvo: await p.salvar(), botao: p.botao() };
  },

  async totaisDasTipologias(raiz) {
    const p = await abrirEstudo(raiz);
    const t = await p.ir('tipologias');
    const antes = { rodape: rodapeTip(t), aviso: texto(t.shadowRoot.querySelector('urbi-banner')) };
    const faixa = p.faixa();
    await digitar(t, tip(t, 0, 0), '32,50');
    await digitar(t, tip(t, 0, 3), '50');
    const linha = texto(t.shadowRoot.querySelectorAll('tbody tr')[0].querySelectorAll('td')[6]);
    const digitado = { rodape: rodapeTip(t), linha, aviso: texto(t.shadowRoot.querySelector('urbi-banner')), faixaIgual: p.faixa() === faixa };
    await digitar(t, tip(t, 0, 0), '30,00');
    await digitar(t, tip(t, 0, 3), '40');
    return { antes, digitado, devolta: { rodape: rodapeTip(t), botao: p.botao() }, escritas: p.s.escritas().length };
  },

  /** Escolher e voltar atrás antes de salvar deixa a linha como estava. */
  async voltarAtras(raiz) {
    const p = await abrirEstudo(raiz, {}, [...LINHAS, { ...LINHAS[1], id: 11, categoria: 'Decoração' }]);
    const diretos = await p.ir('custos', 'diretos');
    await clicarUnidade(diretos, 3, '% VGV');
    const unidade = { trocada: p.pendente() };
    await clicarUnidade(diretos, 3, 'R$');
    Object.assign(unidade, { devolta: p.pendente() });
    const indireto = await p.ir('custos', 'indireto');
    await digitarNaCelula(indireto, 7, 'inicio', '6');
    await escolher(indireto, 7, 'cronograma', 'obra');
    const ancorada = { inicio: await valorNaCelula(indireto, 7, 'inicio'), duracao: await valorNaCelula(indireto, 7, 'duracao'), pendente: p.el._rascunho.dados('custo', 7) };
    await escolher(indireto, 7, 'cronograma', 'fase:31');
    const naFase = { inicio: await valorNaCelula(indireto, 7, 'inicio'), duracao: await valorNaCelula(indireto, 7, 'duracao') };
    await escolher(indireto, 7, 'cronograma', 'customizado');
    const solta = { inicio: await valorNaCelula(indireto, 7, 'inicio'), pendente: p.pendente() };
    // Decoração na Obra vira Construção: o cronograma só trava depois de salvo.
    const obra = await p.ir('custos', 'obra');
    await escolher(obra, 11, 'categoria', 'Construção');
    const trava = { antes: await valorNaCelula(obra, 11, 'cronograma') };
    await p.salvar();
    Object.assign(trava, { depois: await valorNaCelula(obra, 11, 'cronograma') });
    const terreno = await p.ir('custos', 'terreno');
    await escolher(terreno, 1, 'subcategoria', 'Permuta física');
    await digitarNaCelula(terreno, 1, 'orcamento', '3');
    await escolher(terreno, 1, 'subcategoria', 'Valor à vista');
    return { unidade, ancorada, naFase, solta, trava, permuta: { pendente: p.pendente(), valor: await valorNaCelula(terreno, 1, 'orcamento') } };
  },

  /** % sobre uma base que ainda é zero (Obra sem custo): não há como mostrar em R$, mas o número digitado vale. */
  async semBase(raiz) {
    const linha = { ...LINHAS[1], id: 12, categoria: 'Gestão da obra', cronograma_evento: 'customizado', orcamento_unidade: 'pct_obra' };
    const p = await abrirEstudo(raiz, {}, [{ ...linha, orcamento_valor: null }, { ...linha, id: 13, orcamento_valor: '5.00' }]);
    const obra = await p.ir('custos', 'obra');
    await digitarNaCelula(obra, 12, 'orcamento', '7');
    await digitarNaCelula(obra, 13, 'orcamento', '6');
    const pendente = [p.el._rascunho.dados('custo', 12), p.el._rascunho.dados('custo', 13)];
    await digitarNaCelula(obra, 13, 'orcamento', '5');
    return { pendente, devolta: p.el._rascunho.tem('custo', 13), salvo: await p.salvar() };
  },

  async loteamento(raiz) {
    const p = await abrirEstudo(raiz, { tipo_empreendimento: 'loteamento' });
    const t = await p.ir('tipologias');
    await digitar(t, tip(t, 0, 0), '250,75');
    await digitar(t, tip(t, 0, 1), '41');
    await digitarNaCelula(await p.ir('custos', 'terreno'), 1, 'orcamento', '0');
    return { salvo: await p.salvar(), botao: p.botao() };
  },

  async soLeitura(raiz) {
    const s = servidorGravacao();
    const rascunho = new RascunhoEstudo(ESTUDO_ID);
    const props = { editavel: false, rascunho };
    const campos: Record<string, boolean> = {};
    for (const [grupo, id] of [['terreno', 1], ['diretos', 3], ['indireto', 7]] as const) {
      const el = await montarCustos(raiz, grupo, props);
      for (const col of ['categoria', 'orcamento', 'distribuicao', 'cronograma', 'inicio', 'duracao']) {
        for (const campo of (await celula(el, id, col)).querySelectorAll('urbi-select, viab-num')) {
          campos[`${grupo} ${col}`] = campo.hasAttribute('desabilitado');
          await emitir(el, campo, 'urbi:select-change', { valor: '21' });
          await emitir(el, campo, 'urbi:input-numero-change', { valor: 7 });
        }
      }
      if (grupo !== 'indireto') await clicarUnidade(el, id, grupo === 'terreno' ? 'R$/m² terreno' : '% VGV');
    }
    const t = await montarTipologias(raiz, props);
    await emitir(t, tip(t, 0, 0), 'urbi:input-numero-change', { valor: 7 });
    await emitir(t, t.shadowRoot.querySelector('td.nome urbi-input'), 'urbi:input-change', { valor: 'x' });
    return { habilitados: Object.keys(campos).filter((k) => !campos[k]), lidos: Object.keys(campos).length, escritas: s.escritas().length, pendente: rascunho.pendente };
  },

  /** Clicou em Adicionar e trocou de estudo antes da resposta: a linha é do primeiro estudo, não do segundo. */
  async criadaAntesDaTroca(raiz) {
    const s = servidorGravacao();
    const custos = await montarCustos(raiz, 'terreno', { rascunho: new RascunhoEstudo(ESTUDO_ID) });
    const t = await montarTipologias(raiz, { rascunho: new RascunhoEstudo(ESTUDO_ID) });
    const soltar: (() => void)[] = [];
    s.segurar = (x) => (x.metodo === 'POST' ? new Promise<void>((ok) => { soltar.push(ok); }) : undefined);
    botao(custos, 'Adicionar Custo').click();
    botao(t, 'Adicionar Tipologia').click();
    await esperar(() => soltar.length === 2, 'os pedidos saírem');
    for (const x of [custos, t]) Object.assign(x, { estudo: { ...x.estudo, id: 77 }, rascunho: new RascunhoEstudo(77) });
    await esperar(() => s.pedidos.some((x) => x.rota.startsWith('/estudos/77/avancado/tipologias')), 'ler o outro estudo');
    await pausa(30);
    soltar.forEach((f) => f());
    await pausa(30);
    return [custos.custosSalvos, t.tipologiasSalvas].map((l) => l.some((x: any) => x.id >= 900));
  },

  /** O Grupo criado nasce com o cronograma e os juros do estudo do clique, mesmo com a troca no meio. */
  async grupoCriadoAntesDaTroca(raiz) {
    const criar = async (trocar: boolean) => {
      const s = servidorGravacao();
      const el = document.createElement('viab-fluxo-receitas') as any;
      Object.assign(el, { estudo: { ...ESTUDO_AVANCADO, juros_tabela_aa_padrao: '12.00' }, editavel: true, rascunho: new RascunhoEstudo(ESTUDO_ID) });
      raiz.appendChild(el);
      await esperar(() => !!botao(el, 'Adicionar Grupo') && el.crono.length > 0, 'Receitas carregar');
      s.recusar = (x) => (x.metodo === 'POST' ? { id: 950, tipo: 'receita', ordem: 0, fluxo_pagamento: {} } : undefined);
      let soltar = () => {};
      s.segurar = (x) => (x.metodo === 'POST' ? new Promise<void>((ok) => { soltar = ok; }) : undefined);
      botao(el, 'Adicionar Grupo').click();
      await pausa(20);
      if (trocar) {
        Object.assign(el, { estudo: { ...el.estudo, id: 77, juros_tabela_aa_padrao: '24.00' }, rascunho: new RascunhoEstudo(77) });
        await esperar(() => s.pedidos.some((x) => x.rota.startsWith('/estudos/77/')), 'ler o outro estudo');
        await pausa(30);
      }
      soltar();
      await esperar(() => s.escritas().some((x) => x.metodo === 'PATCH'), 'gravar o plano do Grupo');
      await pausa(30);
      const gravado = s.escritas().find((x) => x.metodo === 'PATCH')!;
      const entrou = el.fases.some((f: any) => f.id === 950);
      el.remove();
      return { gravado: `${gravado.rota} ${JSON.stringify(gravado.corpo)}`, entrou };
    };
    return { semTroca: await criar(false), comTroca: await criar(true) };
  },

  /** Os mesmos ids de linha noutro estudo: o digitado no primeiro não aparece no segundo. */
  async trocarDeEstudo(raiz) {
    const s = servidorGravacao();
    const a = new RascunhoEstudo(ESTUDO_ID);
    const b = new RascunhoEstudo(77);
    const custos = await montarCustos(raiz, 'terreno', { rascunho: a });
    const t = await montarTipologias(raiz, { rascunho: a });
    await digitarNaCelula(custos, 1, 'orcamento', '1.234');
    await digitar(t, tip(t, 0, 3), '99');
    for (const x of [custos, t]) Object.assign(x, { estudo: { ...x.estudo, id: 77 }, rascunho: b });
    await esperar(() => s.pedidos.some((x) => x.rota.startsWith('/estudos/77/avancado/tipologias')), 'ler o outro estudo');
    await pausa(30);
    await Promise.all([assentar(custos), assentar(t)]);
    return { custo: await valorNaCelula(custos, 1, 'orcamento'), unidades: tip(t, 0, 3).valor, pendenteNoPrimeiro: a.pendente, noSegundo: b.pendente };
  },
};

export const caso = {
  nome: 'custos-tipologias-salvar',
  exigir: [{ seletor: 'viab-tela-estudo', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grafico-area.categorias',
    'urbi-grafico-area.formato', 'urbi-grafico-area.legenda', 'urbi-grafico-area.series', 'urbi-grafico-colunas.categorias',
    'urbi-grafico-colunas.formato', 'urbi-grafico-colunas.legenda', 'urbi-grafico-colunas.series', 'urbi-grid.gap',
    'urbi-grid.min', 'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-linha.justificar', 'urbi-prosa.inline',
    'urbi-prosa.papel', 'urbi-select.label', 'urbi-select.opcoes', 'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement) { (await abrirEstudo(raiz)).el.id = 'primeira'; },
  async medir(raiz: HTMLElement) {
    const saida: Record<string, any> = {};
    raiz.querySelector('#primeira')!.remove();
    for (const [nome, fazer] of Object.entries(CENARIOS)) {
      const caixa = document.createElement('div');
      raiz.appendChild(caixa);
      try { saida[nome] = await fazer(caixa); } catch (e: any) { saida[nome] = { erro: e.stack }; }
      (caixa.querySelector('viab-tela-estudo') as any)?._rascunho?.descartarTudo();
      caixa.remove();
    }
    // O harness confere o que a página declara depois de medir.
    await abrirEstudo(raiz);
    return saida;
  },
};

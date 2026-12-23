// Caso de render: os campos do Financiamento à produção pelo "Salvar alterações", com
// `viab-tela-estudo` de verdade e um servidor que guarda o que recebe.
//
// O que ele existe para pegar é fiação: a tela que não recebe o rascunho do estudo, o
// interruptor (que grava na hora) levando ou perdendo o que está digitado, a leitura
// atrasada que devolve o valor antigo, e o valor de um estudo aparecendo no outro.

import '../../tela-estudo.js';
import { cascaDe, esperarAte, lerFaixa, pausa } from './faixa-apoio.js';
import {
  abrir, achar, assentar, botaoSalvar, clicarSalvar, digitarNumero, emitir, estadoDoBotao, estudoAvancado, montarTela,
  patches, repintarAbas, servidor, type Servidor,
} from './salvar-apoio.js';

const A = 4242;
const B = 4243;
let el: any;
let s: Servidor;

const FAP = {
  id: 90, ordem: 9, tipo: 'financiamento_producao', nome: 'Financiamento à produção', ativo: true, valor: 0,
  taxa_anual: '12.50', exposicao_minima: '20.00', percentual_financiavel: '80.00', amortizar_com_caixa_disponivel: true,
  custo_linha_ids: null,
};
const comFap = (id: number, fap: Record<string, any>, mudancas = {}) => {
  const e = estudoAvancado(id, mudancas);
  e.dados.operacoesFunding.dados = [
    ...e.dados.operacoesFunding.dados.filter((o: any) => o.tipo !== 'financiamento_producao'), { ...FAP, ...fap },
  ];
  return e;
};

const tela = () => achar(el.shadowRoot, 'viab-funding');
const no = (seletor: string) => tela()?.shadowRoot.querySelector(`.financiamento ${seletor}`);
const taxa = () => no('viab-num[label="Taxa"]');
const exposicao = () => no('viab-num[label^="Exposição"]');
const custo = (i: number) => [...tela().shadowRoot.querySelectorAll('.financiamento urbi-checkbox')][i + 1] as any;
const juros = () => [...tela().shadowRoot.querySelectorAll('.indicadores urbi-kpi')]
  .find((k: any) => k.getAttribute('rotulo') === 'Total de juros') as any;
const totalJuros = () => juros()?.valor ?? null;
const corpos = (desde: number) => patches(s).slice(desde).map((e) => [e.rota, e.corpo]);
const irAoFap = async () => { await abrir(el, 'funding', 'financiamento-producao'); await esperarAte(() => !!taxa()); await assentar(el); };
const ligar = async (v: boolean) => {
  const avisos = s.avisos.length;
  await emitir(el, no('urbi-toggle'), 'urbi-toggle:change', v as any);
  await esperarAte(() => s.avisos.length > avisos);
  await assentar(el);
};

export const caso = {
  nome: 'salvar-alteracoes-funding',
  exigir: [{ seletor: '.salvar-alteracoes', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado', 'urbi-botao.icone',
    'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grafico-linha.categorias', 'urbi-grafico-linha.formato',
    'urbi-grafico-linha.legenda', 'urbi-grafico-linha.series', 'urbi-grafico-linha.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir',
    'urbi-input.label', 'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-linha.alinhar', 'urbi-linha.justificar', 'urbi-linha.quebrar',
    'urbi-prosa.inline', 'urbi-prosa.papel', 'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo', 'urbi-toggle.ariaLabel',
    'urbi-toggle.checked',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({ [A]: comFap(A, {}), [B]: comFap(B, { id: 91, taxa_anual: '9.00' }, { nome: 'Parque das Águas' }) });
    el = await montarTela(raiz, A, 'funding', 'financiamento-producao');
    await esperarAte(() => (lerFaixa(cascaDe(el)).valores.resultado ?? '—') !== '—' && !!taxa());
  },
  async medir() {
    const semMexer = { botao: estadoDoBotao(el), proprio: !!no('.salvar-fap'), escritas: patches(s).length };

    // Digitar liga o botão e move a prévia; voltar ao valor gravado desliga.
    const jurosAntes = totalJuros();
    await digitarNumero(el, taxa(), '15');
    const digitou = { botao: estadoDoBotao(el), previaMudou: totalJuros() !== jurosAntes, escritas: patches(s).length };
    await digitarNumero(el, taxa(), '12,5');
    await digitarNumero(el, taxa(), '');
    const apagouTaxa = { botao: estadoDoBotao(el), previaDoSalvo: totalJuros() === jurosAntes };
    await digitarNumero(el, taxa(), '12,5');
    const desfez = { botao: estadoDoBotao(el), previaVoltou: totalJuros() === jurosAntes };

    // Marcar e desmarcar uma linha de custo volta à base gravada, em qualquer ordem.
    const marcada = custo(1).hasAttribute('marcado');
    await emitir(el, custo(1), 'urbi:checkbox-change', { marcado: !marcada });
    const baseMudou = estadoDoBotao(el);
    await emitir(el, custo(1), 'urbi:checkbox-change', { marcado: marcada });
    const base = { mudou: baseMudou, desfez: estadoDoBotao(el) };

    // Sair da página e voltar mantém o digitado.
    await digitarNumero(el, taxa(), '15');
    await abrir(el, 'custos', 'terreno');
    const emCustos = estadoDoBotao(el);
    await irAoFap();
    const voltou = { emCustos, taxa: taxa().valor, botao: estadoDoBotao(el) };

    // O interruptor grava só ele, e não leva nem perde o digitado.
    let marca = patches(s).length;
    await ligar(false);
    const desligou = { corpos: corpos(marca), taxa: taxa().valor, botao: estadoDoBotao(el), indicadores: totalJuros() };
    marca = patches(s).length;
    await ligar(true);
    const ligou = { corpos: corpos(marca), taxa: taxa().valor, botao: estadoDoBotao(el), previa: totalJuros() !== jurosAntes };

    // Campo apagado não vira zero: o outro campo grava, ele fica por salvar e o aviso o nomeia.
    await digitarNumero(el, exposicao(), '');
    marca = patches(s).length;
    const avisoApagado = await clicarSalvar(el, s);
    const apagado = { aviso: avisoApagado, corpos: corpos(marca), exposicao: exposicao().valor, taxa: taxa().valor, botao: estadoDoBotao(el) };
    await digitarNumero(el, exposicao(), '20');
    const consertou = estadoDoBotao(el);

    // A leitura que saiu antes da gravação e chega depois não devolve o valor antigo.
    await digitarNumero(el, taxa(), '18');
    let soltarGravacao = () => {};
    let soltarLeitura = () => {};
    const gravacao = new Promise<void>((ok) => { soltarGravacao = ok; });
    const leitura = new Promise<void>((ok) => { soltarLeitura = ok; });
    let lendo = false;
    let saiu = false;
    s.segurar = (metodo, rota) => {
      if (metodo === 'PATCH') return gravacao;
      if (!lendo || saiu || !rota.endsWith('/avancado/funding')) return undefined;
      saiu = true;
      return leitura;
    };
    const avisos = s.avisos.length;
    botaoSalvar(el).click();
    await pausa(20);
    lendo = true;
    // A releitura depois de salvar é impedida de esconder o defeito: só vale a atrasada.
    const casca = achar(el.shadowRoot, 'viab-tela-avancado');
    casca.recarregarPaginas = async () => {};
    const relida = tela()._carregar();
    if (!await esperarAte(() => saiu)) throw new Error('a tela não leu o funding: a corrida não foi exercitada');
    soltarGravacao();
    await esperarAte(() => s.avisos.length > avisos);
    soltarLeitura();
    await relida;
    await assentar(el);
    delete casca.recarregarPaginas;
    s.segurar = () => undefined;
    const atrasada = { taxa: taxa().valor === null ? null : Number(taxa().valor), botao: estadoDoBotao(el) };

    // Outra pessoa gravou o mesmo valor que está digitado: ao reler, deixa de ser mudança.
    await digitarNumero(el, taxa(), '19');
    s.estudos.get(A).dados.operacoesFunding.dados.find((o: any) => o.id === FAP.id).taxa_anual = '19.00';
    await tela()._carregar();
    await assentar(el);
    const conciliou = estadoDoBotao(el);

    // Outro estudo, com mudança pendente neste: nada passa.
    await digitarNumero(el, taxa(), '22');
    el.estudoId = B;
    await esperarAte(() => el.estudo?.id === B && !!taxa() && Number(taxa().valor) === 9);
    await assentar(el);
    const outro = { taxa: Number(taxa()?.valor), botao: estadoDoBotao(el) };
    repintarAbas(el.shadowRoot);
    return { semMexer, digitou, apagouTaxa, desfez, base, voltou, desligou, ligou, apagado, consertou, atrasada, conciliou, outro };
  },
};

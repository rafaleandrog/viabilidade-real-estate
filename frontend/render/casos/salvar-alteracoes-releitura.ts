// Caso de render: a leitura que saiu do servidor ANTES de uma gravação e chega depois
// dela não devolve o valor antigo à tela, e a página aberta relê depois de salvar.
//
// Cada leitura atrasada segue o mesmo roteiro: digitar, clicar em Salvar com a gravação
// presa, reler (o servidor responde o valor antigo), soltar a gravação e só então a leitura.

import '../../tela-estudo.js';
import { cascaDe, esperarAte, lerFaixa, pausa } from './faixa-apoio.js';
import {
  abrir, achar, assentar, botaoSalvar, clicarSalvar, digitarNumero, emitir, estadoDoBotao, estudoAvancado, estudoPreliminar,
  montarTela, repintarAbas, servidor, type Servidor,
} from './salvar-apoio.js';

const A = 4242;
const P = 4250;
let el: any;
let s: Servidor;

const tela = (nome: string) => achar(el.shadowRoot, nome);
const dentro = (nome: string, seletor: string) => achar(tela(nome)?.shadowRoot, seletor);
const matricula = () => dentro('viab-empreendimento-info', '.campo.matricula urbi-input');
const clube = () => dentro('viab-fluxo-cronograma', 'viab-num[rotulo-acessivel="Início de Clube"]');
const preco = () => dentro('viab-tela-premissas', 'viab-num[sufixo="R$/m²"][rotulo-acessivel$="Torre A"]');

async function leituraAtrasada(rotaLida: string, reler: () => Promise<void>, ler: () => unknown) {
  let soltarGravacao = () => {};
  let soltarLeitura = () => {};
  const gravacao = new Promise<void>((ok) => { soltarGravacao = ok; });
  const leitura = new Promise<void>((ok) => { soltarLeitura = ok; });
  // A gravação de um produto também lê o catálogo: só a leitura da tela é presa.
  let relendo = false;
  let leituraSaiu = false;
  s.segurar = (metodo, rota) => {
    if (metodo === 'PATCH') return gravacao;
    if (rota !== rotaLida || !relendo || leituraSaiu) return undefined;
    leituraSaiu = true;
    return leitura;
  };
  const avisos = s.avisos.length;
  botaoSalvar(el).click();
  await pausa(20);
  relendo = true;
  const relida = reler();
  if (!await esperarAte(() => leituraSaiu)) throw new Error(`a tela não leu ${rotaLida}: a corrida não foi exercitada`);
  soltarGravacao();
  await esperarAte(() => s.avisos.length > avisos);
  soltarLeitura();
  await relida;
  await assentar(el);
  s.segurar = () => undefined;
  return { valor: ler(), botao: estadoDoBotao(el), aviso: s.avisos.at(-1)?.mensagem };
}

export const caso = {
  nome: 'salvar-alteracoes-releitura',
  exigir: [{ seletor: '.salvar-alteracoes', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado', 'urbi-botao.icone',
    'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.gap', 'urbi-grid.min',
    'urbi-input.placeholder', 'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-select.opcoes', 'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({ [A]: estudoAvancado(A), [P]: estudoPreliminar(P) });
    el = await montarTela(raiz, A, 'empreendimento', 'informacoes');
    await esperarAte(() => (lerFaixa(cascaDe(el)).valores.resultado ?? '—') !== '—');
  },
  async medir() {
    await emitir(el, matricula(), 'urbi:input-change', { valor: '45.777' });
    const estudo = await leituraAtrasada(`/estudos/${A}`, () => el._carregar(), () => matricula()?.valor);

    await abrir(el, 'empreendimento', 'cronograma');
    await esperarAte(() => !!clube());
    await digitarNumero(el, clube(), '17');
    const fase = await leituraAtrasada(
      `/estudos/${A}/avancado/fases?tipo=cronograma`, () => tela('viab-fluxo-cronograma')._carregarCronograma(), () => clube()?.valor);

    // O imposto muda em Custos; quem sai para o Fluxo de Caixa e salva ali vê a página refeita.
    await abrir(el, 'custos', 'financeiro');
    await esperarAte(() => !!achar(el.shadowRoot, '.ret-box viab-num'));
    await digitarNumero(el, achar(el.shadowRoot, '.ret-box viab-num'), '6');
    await abrir(el, 'resultados', 'fluxo-caixa');
    const pagina = () => tela('viab-fluxo-ver')?.shadowRoot.textContent.replace(/\s+/g, ' ') ?? '';
    await esperarAte(() => pagina().length > 500);
    await pausa(50);
    const antes = pagina();
    await clicarSalvar(el, s);
    await esperarAte(() => pagina() !== antes);
    const paginaRelida = pagina() !== antes;

    el.estudoId = P;
    await esperarAte(() => !!tela('viab-tela-preliminar'));
    await abrir(el, 'premissas', 'produtos');
    await esperarAte(() => !!preco());
    await digitarNumero(el, preco(), '11500');
    const produto = await leituraAtrasada(
      `/estudos/${P}/preliminar/produtos`, () => tela('viab-tela-premissas')._init(), () => preco()?.valor);
    repintarAbas(el.shadowRoot);
    return { estudo, fase, produto, paginaRelida };
  },
};

// Caso de render: a rota de leitura FALHA e a tela diz que não leu — nunca o estado vazio, que
// convida a cadastrar de novo o que já existe. Cada cenário derruba UMA rota (as outras respondem
// vazio, como um estudo recém-criado): é a fiação daquela leitura que está em prova, não só a do
// bloco inteiro. O controle monta cada tela sem falha e não pode mostrar o aviso. Depois a rota volta,
// "Tentar de novo" é clicado, e o aviso tem de sumir.

import '../../tela-dashboard.js';
import '../../viabilidade-config-curvas.js';
import '../../viabilidade-config-benchmarks.js';
import '../../viabilidade-config-mercado.js';
import '../../tela-proforma.js';
import '../../tela-cenarios.js';
import '../../tela-estudo.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';

const PRELIMINAR = { id: 1, nome: 'Estudo', nivel_analise: 'preliminar', tipo_empreendimento: 'loteamento', status: 'rascunho' };
const AVANCADO = { ...PRELIMINAR, nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' };

interface Cenario {
  nome: string;
  tag: string;
  props: Record<string, any>;
  /** Fim do caminho de cada rota que, sozinha, tem de acender o aviso. */
  rotas: string[];
  /** A casca do estudo avisa do que ELA não leu, e a página, do dela: podem ser dois avisos. */
  casca?: boolean;
  /** Com o estudo preenchido: num vazio, a tela não chega ao que depende da rota. */
  cheio?: boolean;
}

const DOS_FLUXOS = ['/avancado/receitas', '/avancado/custos', '/avancado/curvas', '/avancado/cronograma', '/avancado/parametros'];

export const CENARIOS: Cenario[] = [
  { nome: 'Painel', tag: 'viab-tela-dashboard', props: { aba: 'estudos' }, rotas: ['/estudos'] },
  { nome: 'Curvas', tag: 'viabilidade-config-curvas', props: {}, rotas: ['/avancado/curvas?com_uso=1'] },
  { nome: 'Benchmark', tag: 'viabilidade-config-benchmarks', props: { tipoFixo: 'loteamento' }, rotas: ['/benchmarks'] },
  { nome: 'Regiões', tag: 'viabilidade-config-mercado', props: {}, rotas: ['/mercado/regioes'] },
  { nome: 'Proforma', tag: 'viab-tela-proforma', props: { estudo: PRELIMINAR }, rotas: ['/preliminar/produtos', '/benchmarks', '/config'] },
  { nome: 'Sensibilidade', tag: 'viab-tela-proforma', props: { estudo: PRELIMINAR, secao: 'cenarios' }, rotas: ['/preliminar/produtos'] },
  { nome: 'Gráficos', tag: 'viab-tela-graficos', props: { estudo: PRELIMINAR }, rotas: ['/preliminar/produtos', '/benchmarks', '/config'] },
  ...(['terreno', 'custos', 'produtos', 'permutas'] as const).map((secao) => (
    { nome: `Premissas ${secao}`, tag: 'viab-tela-premissas', props: { estudo: PRELIMINAR, secao, editavel: true }, rotas: ['/preliminar/produtos', '/benchmarks', '/config'] })),
  { nome: 'Custos', tag: 'viab-fluxo-custos', props: { estudo: AVANCADO, editavel: true, grupo: 'obra' },
    rotas: ['/avancado/custos', '/avancado/curvas', '/avancado/cronograma', '/avancado/parametros', '/avancado/tipologias', '/avancado/receitas'] },
  { nome: 'Cronograma', tag: 'viab-fluxo-cronograma', props: { estudo: AVANCADO, editavel: true }, rotas: ['/avancado/cronograma', '/avancado/parametros'] },
  { nome: 'Tipologias', tag: 'viab-empreendimento-tipologias', props: { estudo: AVANCADO, editavel: true }, rotas: ['/avancado/tipologias', '/avancado/receitas'] },
  { nome: 'Receitas', tag: 'viab-fluxo-receitas', props: { estudo: AVANCADO, editavel: true },
    rotas: ['/avancado/fases', '/avancado/cronograma', '/avancado/parametros', '/avancado/tipologias', '/avancado/custos'] },
  { nome: 'Mercado do Avançado', tag: 'viab-tela-analise-mercado', props: { estudo: AVANCADO, editavel: true },
    rotas: ['/analise-mercado', '/mercado/regioes', ...DOS_FLUXOS] },
  { nome: 'Mercado do Preliminar', tag: 'viab-tela-analise-mercado', props: { estudo: PRELIMINAR, editavel: true },
    rotas: ['/analise-mercado', '/mercado/regioes', '/preliminar/produtos'] },
  { nome: 'Informações', tag: 'viab-empreendimento-info', props: { estudo: AVANCADO, editavel: true, podeEditar: true }, rotas: ['/empreendimento/documentos'], casca: true },
  { nome: 'Data room', tag: 'viab-data-room', props: { estudo: AVANCADO, editavel: true, ativa: true }, rotas: ['/empreendimento/documentos', '/apelo-comercial'] },
  { nome: 'Fluxo de Caixa', tag: 'viab-fluxo-ver', props: { estudo: AVANCADO }, rotas: [...DOS_FLUXOS, '/avancado/tipologias'] },
  { nome: 'Funding', tag: 'viab-funding', props: { estudo: AVANCADO, editavel: true }, rotas: [...DOS_FLUXOS, '/avancado/funding'] },
  { nome: 'Casca do Preliminar', tag: 'viab-tela-preliminar', props: { estudo: PRELIMINAR, estudoSalvo: PRELIMINAR, podeEditar: true, status: 'rascunho', aba: 'premissas' },
    rotas: ['/preliminar/produtos', '/config', '/analise-mercado'], casca: true },
  { nome: 'Casca no Empreendimento', tag: 'viab-tela-avancado', props: { estudo: AVANCADO, podeEditar: true, status: 'rascunho', aba: 'empreendimento' },
    rotas: ['/avancado/custos', '/avancado/funding', '/analise-mercado', '/avancado/cenarios'], casca: true },
  { nome: 'Resumo', tag: 'viab-tela-avancado', props: { estudo: AVANCADO, podeEditar: true, status: 'rascunho', aba: 'resumo' },
    rotas: [...DOS_FLUXOS, '/avancado/cenarios'], casca: true },
  { nome: 'Cenários', tag: 'viab-tela-cenarios', props: { estudo: AVANCADO, editavel: true }, rotas: [...DOS_FLUXOS, '/avancado/cenarios', '/benchmarks'], cheio: true },
];

/** O aviso é de quem lê também: metade dos cenários roda sem permissão de editar. */
const SO_LEITURA = { editavel: false, podeEditar: false };

let derrubada: { rota: string; comoRejeicao: boolean } | null = null;
let escritas: string[] = [];
let cheio = false;

function api(rota: string, o?: any): Promise<any> {
  const metodo = o?.method ?? 'GET';
  if (metodo !== 'GET') escritas.push(`${metodo} ${rota}`);
  const caminho = derrubada?.rota.includes('?') ? rota : rota.split('?')[0];
  if (derrubada && caminho.endsWith(derrubada.rota)) {
    // O caminho do SDK: `api()` lança em não-2xx, com `status`.
    if (derrubada.comoRejeicao) return Promise.reject(Object.assign(new Error('Falha'), { status: 500, codigo: 'ERRO_INTERNO' }));
    return Promise.resolve({ erro: true, status: 500, codigo: 'ERRO_INTERNO', mensagem: 'Falha' });
  }
  const doEstudo = cheio && metodo === 'GET' ? respostaDaRota(rota.replace('/estudos/1/', `/estudos/${ESTUDO_AVANCADO.id}/`), respostasEstudoAvancado()) : undefined;
  if (doEstudo !== undefined) return Promise.resolve(doEstudo);
  if (rota === '/estudos/1') return Promise.resolve({ ...AVANCADO });
  return Promise.resolve({ dados: [], total: 0, parametros: { aliquota_ret_pct: 4 }, analise: null, regiao: null, coletas: [], apelo: null, documentos: [] });
}

/** Duas leituras que só saem de um clique: a janela de coletas e o Dossiê do Preliminar. */
async function extras(raiz: HTMLElement): Promise<Record<string, any>> {
  const globais = (globalThis as any).urbiVerso;
  const avisados: string[] = [];
  globais.notificar = (m: string) => { avisados.push(m); };

  // Coletas: a lista de regiões vem, as coletas da região clicada não.
  derrubada = { rota: '/coletas', comoRejeicao: false };
  await montarCenario(raiz, CENARIOS.find((c) => c.nome === 'Regiões')!);
  const regioes = raiz.firstElementChild as any;
  await regioes._verColetas({ id: 3, nome: 'Águas Claras' });
  await assentar(regioes);
  const janela = nos(regioes).filter((n) => n.matches('urbi-banner.falha-leitura, urbi-modal urbi-estado-vazio'))
    .map((n) => n.getAttribute('mensagem') ?? (n.textContent ?? '').trim());

  // Dossiê do Preliminar: sem o catálogo, nenhum documento sem receita.
  derrubada = { rota: '/preliminar/produtos', comoRejeicao: true };
  let escrito = '';
  let fechada = false;
  const abrir = window.open;
  window.open = (() => ({
    closed: false, focus() {}, print() {}, close() { fechada = true; },
    document: { open() {}, close() {}, write(h: string) { escrito += h; } },
  })) as any;
  avisados.length = 0;
  await (customElements.get('viab-tela-proforma') as any).exportarDossie({ ...PRELIMINAR });
  window.open = abrir;
  derrubada = null;

  // 1º acesso ao Benchmark: a semeadura grava e a releitura falha.
  let leituras = 0;
  globais.api = (rota: string, o?: any) =>
    (o?.method ?? 'GET') === 'GET' && rota.startsWith('/benchmarks') && ++leituras > 1
      ? Promise.reject(new Error('sem rede'))
      : api(rota, o);
  const semeado = await montarCenario(raiz, CENARIOS.find((c) => c.nome === 'Benchmark')!);
  globais.api = api;

  return { semeado: { ...semeado, leituras }, janela, dossie: { fechada, montado: escrito.length > 500, avisados: [...avisados] } };
}

/** Todo nó, atravessando os shadow roots. */
function nos(el: Element): Element[] {
  const filhos = [...(el.shadowRoot?.children ?? []), ...el.children];
  return [el, ...filhos.flatMap(nos)];
}

const assentar = async (el: any) => {
  for (let i = 0; i < 8; i++) {
    await Promise.all(nos(el).map((n: any) => n.updateComplete ?? null));
    await new Promise((r) => setTimeout(r, 0));
  }
};

const TENTAR = 'urbi-botao.tentar-de-novo';

export interface Retrato {
  /** Avisos que sobraram depois de a rota voltar e "Tentar de novo" ser clicado uma vez. */
  depois: string[];
  avisos: string[];
  vazios: string[];
  botoes: string[];
  escritas: string[];
}

async function montarCenario(raiz: HTMLElement, c: Cenario, props: Record<string, any> = {}, tentar = true): Promise<Retrato> {
  raiz.replaceChildren();
  escritas = [];
  cheio = !!c.cheio;
  const el = document.createElement(c.tag) as any;
  Object.assign(el, c.props, props);
  raiz.appendChild(el);
  await assentar(el);
  const todos = nos(el);
  const texto = (n: Element) => (n.textContent ?? '').replace(/\s+/g, ' ').trim();
  const retrato: Retrato = {
    depois: [],
    // O stub das abas monta todas de uma vez: o mesmo aviso em três abas é um só na tela.
    avisos: [...new Set(todos.filter((n) => n.matches('urbi-banner.falha-leitura')).map(texto))],
    vazios: todos.map((n) => n.getAttribute('mensagem') ?? (n as any).mensagemVazio ?? '')
      .concat(todos.filter((n) => n.matches('p.sec')).map(texto))
      .filter((m) => /nenhum|defina /i.test(m)),
    botoes: todos.filter((n) => n.matches('urbi-botao')).map(texto),
    escritas: [...escritas],
  };
  if (derrubada && tentar) {
    const caida = derrubada;
    derrubada = null;
    // O último é o da página: o clique nele também resolve o que faltou à casca.
    (todos.filter((n) => n.matches(TENTAR)).at(-1) as HTMLElement | undefined)?.click();
    await assentar(el);
    retrato.depois = nos(el).filter((n) => n.matches('urbi-banner.falha-leitura')).map(texto);
    derrubada = caida;
  }
  return retrato;
}

export const caso = {
  nome: 'falha-leitura',
  exigir: [{ seletor: 'urbi-banner.falha-leitura', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir', 'urbi-banner.variante',
    'urbi-shell-page.titulo', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const globais = (globalThis as any).urbiVerso;
    globais.api = api;
    raiz.style.cssText = 'display:flex;flex-direction:column;height:900px';
    const medida: Record<string, Retrato> = {};
    for (const c of CENARIOS) {
      derrubada = null;
      medida[`${c.nome} | sem falha`] = await montarCenario(raiz, c);
      for (const rota of c.rotas) {
        // Os dois jeitos de a leitura falhar: o SDK lança; e a resposta resolvida com `{ erro }`.
        for (const comoRejeicao of [true, false]) {
          derrubada = { rota, comoRejeicao };
          medida[`${c.nome} | ${rota} | ${comoRejeicao ? 'lança' : 'resolve'}`] =
            await montarCenario(raiz, c, comoRejeicao ? {} : SO_LEITURA);
        }
      }
    }
    medida['extras'] = await extras(raiz) as any;
    // O harness mede o que ficou na tela: o Painel com a lista não lida.
    derrubada = { rota: '/estudos', comoRejeicao: false };
    await montarCenario(raiz, CENARIOS.find((c) => c.nome === 'Painel')!, {}, false);
    (globalThis as any).__medidaFalha = medida;
  },
  async medir() { return (globalThis as any).__medidaFalha; },
};

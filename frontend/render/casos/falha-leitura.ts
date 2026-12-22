// Caso de render: a rota de leitura FALHA e a tela diz que não leu — nunca o estado vazio, que
// convida a cadastrar de novo o que já existe. Cada cenário derruba UMA rota (as outras respondem
// vazio, como um estudo recém-criado): é a fiação daquela leitura que está em prova, não só a do
// bloco inteiro. O controle monta cada tela sem falha e não pode mostrar o aviso.

import '../../tela-dashboard.js';
import '../../viabilidade-config-curvas.js';
import '../../viabilidade-config-benchmarks.js';
import '../../viabilidade-config-mercado.js';
import '../../tela-proforma.js';
import '../../tela-cenarios.js';

const PRELIMINAR = { id: 1, nome: 'Estudo', nivel_analise: 'preliminar', tipo_empreendimento: 'loteamento', status: 'rascunho' };
const AVANCADO = { ...PRELIMINAR, nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' };

interface Cenario {
  nome: string;
  tag: string;
  props: Record<string, any>;
  /** Fim do caminho de cada rota que, sozinha, tem de acender o aviso. */
  rotas: string[];
}

const DOS_FLUXOS = ['/avancado/receitas', '/avancado/custos', '/avancado/curvas', '/avancado/cronograma', '/avancado/parametros'];

export const CENARIOS: Cenario[] = [
  { nome: 'Painel', tag: 'viab-tela-dashboard', props: { aba: 'estudos' }, rotas: ['/estudos'] },
  { nome: 'Curvas', tag: 'viabilidade-config-curvas', props: {}, rotas: ['/avancado/curvas?com_uso=1'] },
  { nome: 'Benchmark', tag: 'viabilidade-config-benchmarks', props: { tipoFixo: 'loteamento' }, rotas: ['/benchmarks'] },
  { nome: 'Regiões', tag: 'viabilidade-config-mercado', props: {}, rotas: ['/mercado/regioes'] },
  { nome: 'Proforma', tag: 'viab-tela-proforma', props: { estudo: PRELIMINAR }, rotas: ['/preliminar/produtos', '/benchmarks', '/config'] },
  { nome: 'Sensibilidade', tag: 'viab-tela-proforma', props: { estudo: PRELIMINAR, secao: 'cenarios' }, rotas: ['/preliminar/produtos'] },
  { nome: 'Cenários', tag: 'viab-tela-cenarios', props: { estudo: AVANCADO, editavel: true }, rotas: [...DOS_FLUXOS, '/avancado/cenarios', '/benchmarks'] },
];

let derrubada: { rota: string; comoRejeicao: boolean } | null = null;
let escritas: string[] = [];

function api(rota: string, o?: any): Promise<any> {
  const metodo = o?.method ?? 'GET';
  if (metodo !== 'GET') escritas.push(`${metodo} ${rota}`);
  const caminho = derrubada?.rota.includes('?') ? rota : rota.split('?')[0];
  if (derrubada && caminho.endsWith(derrubada.rota)) {
    // O caminho do SDK: `api()` lança em não-2xx, com `status`.
    if (derrubada.comoRejeicao) return Promise.reject(Object.assign(new Error('Falha'), { status: 500, codigo: 'ERRO_INTERNO' }));
    return Promise.resolve({ erro: true, status: 500, codigo: 'ERRO_INTERNO', mensagem: 'Falha' });
  }
  return Promise.resolve({ dados: [], total: 0, parametros: {}, analise: null, regiao: null, coletas: [], apelo: null, documentos: [] });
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

export interface Retrato {
  avisos: string[];
  vazios: string[];
  botoes: string[];
  escritas: string[];
}

async function montarCenario(raiz: HTMLElement, c: Cenario): Promise<Retrato> {
  raiz.replaceChildren();
  escritas = [];
  const el = document.createElement(c.tag) as any;
  Object.assign(el, c.props);
  raiz.appendChild(el);
  await assentar(el);
  const todos = nos(el);
  const texto = (n: Element) => (n.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    avisos: todos.filter((n) => n.matches('urbi-banner.falha-leitura')).map(texto),
    vazios: todos.map((n) => n.getAttribute('mensagem') ?? (n as any).mensagemVazio ?? '')
      .concat(todos.filter((n) => n.matches('p.sec')).map(texto))
      .filter((m) => /nenhum|defina /i.test(m)),
    botoes: todos.filter((n) => n.matches('urbi-botao')).map(texto),
    escritas: [...escritas],
  };
}

export const caso = {
  nome: 'falha-leitura',
  exigir: [{ seletor: 'urbi-banner.falha-leitura', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.expandir', 'urbi-banner.variante', 'urbi-botao.ariaLabel',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const globais = (globalThis as any).urbiVerso;
    globais.api = api;
    globais.modulo = async () => ({ dados: [], total: 0 });
    raiz.style.cssText = 'display:flex;flex-direction:column;height:900px';
    const medida: Record<string, Retrato> = {};
    for (const c of CENARIOS) {
      derrubada = null;
      medida[`${c.nome} | sem falha`] = await montarCenario(raiz, c);
      for (const rota of c.rotas) {
        // Os dois jeitos de a leitura falhar: o SDK lança; e a resposta resolvida com `{ erro }`.
        for (const comoRejeicao of [true, false]) {
          derrubada = { rota, comoRejeicao };
          medida[`${c.nome} | ${rota} | ${comoRejeicao ? 'lança' : 'resolve'}`] = await montarCenario(raiz, c);
        }
      }
    }
    medida['extras'] = await extras(raiz) as any;
    // O harness mede o que ficou na tela: o Painel com a lista não lida.
    derrubada = { rota: '/estudos', comoRejeicao: false };
    await montarCenario(raiz, CENARIOS.find((c) => c.nome === 'Painel')!);
    (globalThis as any).__medidaFalha = medida;
  },
  async medir() { return (globalThis as any).__medidaFalha; },
};

// Caso de render: o Resumo do Avançado nos estudos que não são o de vitrine.
//
// Cada cenário monta `viab-tela-avancado` de verdade no Resumo, com a API
// respondendo a fixture mudada, e devolve o que cada aba mostra. O stub da API
// LANÇA quando a leitura falha, como `urbiVerso.api` faz na instância.

import '../../tela-avancado.js';
import { listaDoStubRedesenha } from './dados.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { rascunhoDoEstudo } from '../../premissas-rascunho.js';
import { ETAPAS } from '../../etapas-estado.js';

interface Cenario {
  nome: string;
  /** Muda as respostas da API. */
  mudar?: (d: any) => void;
  /** Rotas (final do caminho) que falham na primeira leitura. */
  falham?: string[];
  props?: Record<string, unknown>;
  comFunding?: boolean;
}

const vezesCusto = (d: any, fator: number) => { for (const c of d.custos.dados) c.orcamento_valor *= fator; };

// O terreno custa por m² de terreno: a área passa a mudar os números.
const terrenoPorM2 = (d: any) => { Object.assign(d.custos.dados.find((c: any) => c.id === 1), { orcamento_valor: 2_000, orcamento_unidade: 'rs_m2_terreno' }); };
// Terreno vinculado ao cadastro: a área chega do banco, como texto, e não há área digitada.
const TERRENO_REAL = { origem_terreno: 'nucleo', terreno_manual_area: null, area_terreno_nucleo: '4800.00' };

/** As colunas decimais que o Resumo usa, como o banco as entrega: texto com duas casas. */
const DECIMAIS = new Set(['orcamento_valor', 'preco_m2', 'area_privativa_m2', 'taxa_desconto_aa', 'ret_pct', 'terreno_manual_area',
  'juros_tabela_aa_padrao', 'valor', 'taxa_anual', 'pct_retorno', 'exposicao_minima', 'percentual_financiavel', 'taxa_estruturacao_pct', 'pct_carteira_cedida']);
function decimaisEmTexto(o: any): void {
  for (const [k, v] of Object.entries(o ?? {})) {
    if (typeof v === 'number' && DECIMAIS.has(k)) o[k] = v.toFixed(2);
    else if (v && typeof v === 'object') decimaisEmTexto(v);
  }
}

const CENARIOS: Cenario[] = [
  { nome: 'normal' },
  { nome: 'vazio', comFunding: false, mudar: (d) => { d.receitas.dados = []; d.custos.dados = []; d.cronograma.dados = []; d.parametros.data_inicio_projeto = null; } },
  { nome: 'semCronograma', mudar: (d) => { d.cronograma.dados = []; d.parametros.data_inicio_projeto = null; } },
  { nome: 'semReceita', comFunding: false, mudar: (d) => { d.receitas.dados = []; } },
  { nome: 'semCusto', comFunding: false, mudar: (d) => { d.custos.dados = []; } },
  { nome: 'prejuizo', comFunding: false, mudar: (d) => vezesCusto(d, 3) },
  { nome: 'soLeitura', props: { podeEditar: false, status: 'aprovado' } },
  { nome: 'loteamento', mudar: (d) => { d.estudo.tipo_empreendimento = 'loteamento'; }, props: { estudo: { ...ESTUDO_AVANCADO, tipo_empreendimento: 'loteamento' } } },
  { nome: 'terrenoDigitado', mudar: terrenoPorM2 },
  { nome: 'terrenoReal', mudar: (d) => { terrenoPorM2(d); Object.assign(d.estudo, TERRENO_REAL); }, props: { estudo: { ...ESTUDO_AVANCADO, ...TERRENO_REAL } } },
  { nome: 'decimaisEmTexto', mudar: decimaisEmTexto },
  { nome: 'falhaEssencial', falham: ['/avancado/custos'] },
  { nome: 'fundingIlegivel', falham: ['/avancado/funding'] },
  { nome: 'benchmarkIlegivel', falham: ['/benchmarks'] },
];

/** Situações das etapas com `n` pendências, todas em Viabilidade. */
const situacoesCom = (n: number) => Object.fromEntries(ETAPAS.map((e) => [e.id, {
  estado: e.id === 'viabilidade' && n > 0 ? 'pendente' : 'concluida',
  pendencias: e.id === 'viabilidade'
    ? Array.from({ length: n }, (_, i) => ({ etapa: 'viabilidade', codigo: `x${i}`, mensagem: `Falta ${i + 1}`, subAba: 'financeiro' })) : [],
}]));

// Pelo painel, e não pela altura: o stub da lista não desenha as linhas de Pendências.
const visivel = (painel: Element) => getComputedStyle(painel).display !== 'none';

export const caso = {
  nome: 'resumo-estados',
  exigir: [{ seletor: 'viab-tela-resumo', minimo: 1 }, { seletor: 'table.proforma', minimo: 1 }],
  aceitaNaoReproduzido: ['urbi-badge.cor', 'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-kpi.formato', 'urbi-kpi.variante'],

  async montar(raiz: HTMLElement): Promise<void> {
    listaDoStubRedesenha();
    const saida: Record<string, any> = {};
    for (const c of [...CENARIOS.slice(1), CENARIOS[0]]) saida[c.nome] = await this.cenario(raiz, c);
    (globalThis as any).__resumoEstados = saida;
  },

  async cenario(raiz: HTMLElement, c: Cenario) {
    raiz.replaceChildren();
    const dados: any = respostasEstudoAvancado(c.comFunding ?? true);
    c.mudar?.(dados);
    let falhar = c.falham ?? [];
    const escritas: string[] = [];
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes?: any) => {
      if (opcoes?.method && opcoes.method !== 'GET') escritas.push(`${opcoes.method} ${rota}`);
      if (falhar.some((f) => rota.split('?')[0].endsWith(f))) throw new Error('Sem resposta do servidor');
      const r = respostaDaRota(rota, dados);
      return r === undefined ? { dados: [] } : structuredClone(r);
    };
    const el = document.createElement('viab-tela-avancado') as any;
    Object.assign(el, { estudo: { ...ESTUDO_AVANCADO }, podeEditar: true, status: 'rascunho', aba: 'resumo', ...c.props });
    raiz.appendChild(el);
    const resumo = () => el.shadowRoot.querySelector('viab-tela-resumo') as any;
    const assentar = async () => {
      for (let i = 0; i < 4; i++) { await new Promise((ok) => setTimeout(ok, 0)); await el.updateComplete; await resumo()?.updateComplete; }
    };
    const esperar = async () => {
      for (let i = 0; i < 300 && !(resumo() && !resumo().carregando && resumo().situacoes); i++) {
        await new Promise((ok) => setTimeout(ok, 10));
        await el.updateComplete;
      }
      await assentar();
    };
    await esperar();
    const abaDeEntrada = resumo().shadowRoot.querySelector('urbi-abas.abas-resumo').ativa;
    const ler = async () => {
      const r = resumo();
      const aba = (slot: string) => r.shadowRoot.querySelector(`urbi-hospedeiro[slot="${slot}"]`) as HTMLElement;
      const texto = (e: Element | null) => (e?.textContent ?? '').trim().replace(/\s+/g, ' ');
      const porAba: Record<string, any> = {};
      for (const slot of ['proforma', 'indicadores', 'pendencias']) {
        el.subAba = slot;
        await assentar();
        const h = aba(slot);
        porAba[slot] = {
          visivel: visivel(h),
          vazio: h.querySelector(':scope > urbi-estado-vazio')?.getAttribute('mensagem') ?? null,
          avisos: [...h.querySelectorAll('urbi-banner')].map(texto),
          tentar: !!h.querySelector('.tentar-de-novo'),
        };
      }
      const tudo = ['proforma', 'indicadores', 'pendencias'].map((s) => aba(s).textContent).join(' ')
        + [...r.shadowRoot.querySelectorAll('urbi-kpi')].map((k: any) => k.valor).join(' ');
      return {
        porAba,
        kpis: Object.fromEntries([...r.shadowRoot.querySelectorAll('urbi-kpi')].map((k: any) => [k.dataset.kpi, [String(k.valor).replace(/\u00a0/g, ' '), k.getAttribute('variante') ?? '', k.getAttribute('title') ?? '']])),
        proforma: [...aba('proforma').querySelectorAll('table.proforma tbody tr:not(.espaco)')].map((tr) => [...tr.children].map(texto)),
        benchmark: [...r.shadowRoot.querySelectorAll('.item-benchmark')].map(texto),
        benchmarkIlegivel: texto(r.shadowRoot.querySelector('urbi-card.benchmark > urbi-banner.falha-leitura')),
        barras: r.shadowRoot.querySelectorAll('urbi-barra-progresso').length,
        leitura: [...r.shadowRoot.querySelectorAll('urbi-card.leitura')].map((x: any) => texto(x)),
        naoNumero: /\bNaN\b|\bnull\b|undefined|Infinity/.test(tudo),
        abas: r.shadowRoot.querySelector('urbi-abas.abas-resumo').abas.map((a: any) => a.label),
        pendenciasLinhas: (aba('pendencias').querySelector('urbi-lista') as any)?.itens?.map((l: any) => [l.rotulo, l.estado, l.texto]) ?? [],
        pendenciasTitulo: aba('pendencias').querySelector('urbi-card')?.getAttribute('titulo'),
      };
    };
    const lido: any = { abaDeEntrada, ...await ler(), escritas };

    if (c.falham) {
      // "Tentar de novo" relê e a página volta com os números.
      falhar = [];
      const botao = resumo().shadowRoot.querySelector('.tentar-de-novo');
      if (botao) {
        botao.click();
        for (let i = 0; i < 300 && !resumo().shadowRoot.querySelector('urbi-kpi'); i++) { await new Promise((ok) => setTimeout(ok, 10)); await assentar(); }
        lido.depoisDeTentar = (await ler()).kpis.roi?.[0] ?? null;
      }
    }
    if (c.nome === 'normal') {
      // Digitado e não salvo em Custos: o Resumo segue com o que está salvo.
      const rascunho = rascunhoDoEstudo(ESTUDO_AVANCADO.id);
      rascunho.mudar({ tipo: 'custo', id: 2, rotulo: 'Construção' }, 'orcamento_valor', 99_000_000, 28_000_000);
      await assentar();
      lido.comPendente = (await ler()).kpis.roi[0];
      rascunho.descartarTudo();
      // 0, 1 e muitas pendências, pelo mesmo caminho das situações da barra.
      const r = resumo();
      lido.quantidades = {};
      for (const n of [0, 1, 12]) {
        r.situacoes = situacoesCom(n);
        await assentar();
        const h = r.shadowRoot.querySelector('urbi-hospedeiro[slot="pendencias"]');
        lido.quantidades[n] = {
          aba: r.shadowRoot.querySelector('urbi-abas.abas-resumo').abas.at(-1).label,
          frase: h.querySelector('.sem-pendencia')?.textContent.trim() ?? null,
          linhas: h.querySelector('urbi-lista').itens.length,
        };
      }
      el.subAba = 'proforma';
      await assentar();
    }
    return lido;
  },

  async medir() { return (globalThis as any).__resumoEstados; },
};

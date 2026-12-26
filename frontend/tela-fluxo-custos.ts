import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { CASAS_DECIMAIS_MONETARIAS, fmtR$, fmtNum, fmtPctOuIndef } from './viab-format.js';
import { consolidarCustos } from './custos-consolidado.js';
import { valoresEmMilhoes } from './fluxo-graficos.js';
import { permutaFisicaPorTipologia } from './fluxo-invariantes.js';
import {
  rotuloMesRelativo, EVENTO_LABEL, CATEGORIA_CORRETAGEM, eCorretagem, ePrecoTerreno, ePermutaFisica, ePermutaFinanceira,
  CATEGORIA_CONSTRUCAO, CATEGORIA_MANUTENCAO_POS_OBRA, eConstrucao, regimeCronogramaLinha, LINHAS_OBRIGATORIAS, type LinhaObrigatoria,
  vgvLinha, receitaLiquidaLinha, areaPrivativaTotalLinhas, resolverCustoTotal, totalConstrucaoCustos, type EventoCrono, type ContextoCusto,
  impostoDoEstudoAvancado, type ImpostoReceita,
} from './fluxo-shared.js';
import {
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado, listarReceitasAvancado,
  listarCurvas, listarCustosAvancado, criarCustoAvancado, removerCustoAvancado,
  listarFasesAvancado, listarTipologiasCatalogo,
} from './viabilidade-api.js';
import { avisoDoEstudo } from './aviso-estudo.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { avisoLeitura, falhaDasLeituras, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { sumiu } from './rascunho-gravacao.js';
import { calcularFluxo, vgvVendavelPorLinha, vgvVendavelTotalBase, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import {
  OPCOES_REGIME_IMPOSTO, ROTULO_CAMPO_IMPOSTO, aliquotaDoRegime, avisoRegimeOculto, erroAliquotaImposto,
  formImpostoAlterado, formImpostoComRascunho, formImpostoDeParametros,
  patchImpostoAvancado, rotuloAliquotaImposto, type FormImposto, type RegimeImposto,
} from './imposto-regime.js';
import { converterUnidade, dadosDaTrocaDeUnidade, numeroDaColuna, type ConvUnidade, type CtxConversao } from './premissas-conversao.js';
import { RascunhoEstudo, REGISTRO_UNICO, type EventoRascunho } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import './viab-num.js';
import { minDaFileira } from './grade-fileira.js';
import { larguraNaTabela, type TipoColuna } from './larguras-coluna.js';
import './larguras-coluna.js';
import { areaDoTerreno } from './terreno-estudo.js';

// Sub-tela "Custos" do nível Avançado (Viabilidade › Custos): cinco seções
// fixas (Terreno / Obra / Diretos / Indiretos / Financeiro) com linhas de custo
// editáveis inline — categoria/subcategoria, orçamento (unidade por badge +
// valor, com conversão automática igual ao Preliminar), curva de distribuição e
// ancoragem no cronograma. Nada aqui toca o estudo Preliminar.

type GrupoId = 'terreno' | 'obra' | 'diretos' | 'indireto' | 'financeiro';

interface Grupo {
  id: GrupoId;
  titulo: string;
  /** Nome da sub-aba, usado no título do consolidado. */
  curto: string;
  subtitulo: string;
  eventoPadrao: string;
}

const GRUPOS: Grupo[] = [
  { id: 'terreno', curto: 'Terreno', titulo: 'Custos do Terreno', subtitulo: 'Aquisição do terreno, permutas e estruturas de pagamento', eventoPadrao: 'planejamento' },
  { id: 'obra', curto: 'Obras', titulo: 'Custos de Obra', subtitulo: 'Custos de construção e desenvolvimento físico', eventoPadrao: 'obra' },
  { id: 'diretos', curto: 'Diretos', titulo: 'Custos Diretos', subtitulo: 'Custos diretamente ligados à entrega do produto', eventoPadrao: 'obra' },
  { id: 'indireto', curto: 'Indiretos', titulo: 'Custos Indiretos', subtitulo: 'Custos pré-desenvolvimento e administrativos do projeto', eventoPadrao: 'planejamento' },
  { id: 'financeiro', curto: 'Financeiro', titulo: 'Financeiro', subtitulo: 'Juros, taxas, estruturação de dívida e investidores', eventoPadrao: 'obra' },
];

// Categorias e subcategorias por grupo. Categoria "Outro" libera texto livre na
// subcategoria. Divisão em 5 abas (Lote 5, #17): "Obra" concentra a obra física
// (opção do autor "Obra = tudo de construção"); "Diretos" recebe os custos de
// entrega do produto — inclui Decoração/Gestão da obra para as linhas migradas
// da migração 002. "Financeiro" nasce sem dados legados.
const CATEGORIAS: Record<GrupoId, { nome: string; subs: string[] }[]> = {
  terreno: [
    // "Compra" → "Preço" (#193): nome alinhado à referência visual da planilha
    // de bugs ("View Custos Terreno") — mesma linha obrigatória, mesmas
    // subcategorias.
    // #257: quatro subcategorias canônicas — "Permuta" genérica saiu (o motor
    // sempre tratava como financeira; a legada foi migrada para o rótulo
    // correto) e "Permuta física" entrou como preparação da fonte nova de
    // permuta física por tipologia (#258, ainda não implementada — a UI
    // oferece a opção, mas o motor não a trata de forma diferente da
    // financeira até o #268 existir).
    { nome: 'Preço', subs: ['Valor à vista', 'Parcelado', 'Permuta física', 'Permuta financeira'] },
    { nome: 'Registro', subs: [] },
    { nome: 'Outro', subs: [] },
  ],
  obra: [
    { nome: 'Construção', subs: [] },
    // Outorga onerosa é contrapartida do potencial construtivo — custo de
    // desenvolvimento da obra, não de aquisição do terreno (#180).
    { nome: 'Outorga', subs: [] },
    { nome: 'Decoração', subs: [] },
    { nome: 'Gestão da obra', subs: [] },
    { nome: 'Contingência', subs: [] },
    { nome: 'Outro', subs: [] },
  ],
  diretos: [
    { nome: 'Marketing & Publicidade', subs: [] },
    { nome: 'Corretagem de vendas', subs: [] },
    { nome: 'Projetos', subs: [] },
    { nome: 'Licenças e Aprovações', subs: [] },
    { nome: CATEGORIA_MANUTENCAO_POS_OBRA, subs: [] },
    { nome: 'Outro', subs: [] },
  ],
  indireto: [
    { nome: 'Marketing global', subs: [] },
    { nome: 'Stand de vendas', subs: [] },
    { nome: 'Gestão', subs: [] },
    { nome: 'Outro', subs: [] },
  ],
  financeiro: [
    { nome: 'Juros de financiamento', subs: [] },
    { nome: 'Taxas bancárias', subs: [] },
    { nome: 'Estruturação de dívida', subs: [] },
    { nome: 'Investidores', subs: [] },
    { nome: 'Outro', subs: [] },
  ],
};

// Descritor de conversão por unidade de orçamento (mesma base do motor em
// `resolverCustoTotal`): R$ absoluto, R$/m² × área privativa, R$/m² × terreno,
// % do VGV, % da receita (VGL — receita líquida, mesma base do motor; cai no VGV
// só quando não há receita definida). Alimenta a troca de unidade por badge.
const CONV_UNIDADE: Record<string, ConvUnidade> = {
  rs: { tipo: 'identidade' },
  rs_m2_priv: { tipo: 'por_area', link: 'areaPrivativa' },
  rs_m2_terreno: { tipo: 'por_area', link: 'areaTerreno' },
  pct_vgv: { tipo: 'pct', link: 'vgv' },
  pct_receita: { tipo: 'pct', link: 'receita' },
  // #514: link=obra — mesma grandeza que o motor aplica (resolverCustoTotal/
  // fluxo-shared.ts, case 'pct_obra'). Era 'vgv' (apelido de display, mas
  // também usado na ESCRITA por `_editarOrcamento`/`dadosDaTrocaDeUnidade`),
  // erro de 3,4× no valor calculado.
  pct_obra: { tipo: 'pct', link: 'obra' },
  // Receita recebida (Σ do recebimento bruto, com juros de tabela) e custo de
  // construção (Construção + Decoração + Gestão da obra) — as mesmas bases que
  // o motor aplica em `resolverCustoTotal`.
  pct_recebido: { tipo: 'pct', link: 'recebido' },
  pct_constr: { tipo: 'pct', link: 'construcao' },
};

const UNIDADES = [
  { valor: 'rs', rotulo: 'R$' },
  { valor: 'rs_m2_priv', rotulo: 'R$/m² priv' },
  { valor: 'rs_m2_terreno', rotulo: 'R$/m² terreno' },
  { valor: 'pct_vgv', rotulo: '% VGV' },
  { valor: 'pct_receita', rotulo: '% Receita' },
  { valor: 'pct_obra', rotulo: '% Obra' },
  { valor: 'pct_recebido', rotulo: '% Recebido' },
  { valor: 'pct_constr', rotulo: '% Construção' },
];

// Unidades que só existem onde a categoria as lista em `UNIDADES_CAT`: o
// fallback "todas as unidades" de `_unidsPerm` (linha sem categoria, ou
// categoria fora do catálogo do grupo — ex.: Decoração e Gestão da obra que a
// migração `002` deixou em `diretos`) não as oferece. Fail-closed: sem isso,
// uma Decoração em `diretos` poderia virar `% Construção` da própria base.
const UNIDADES_SO_POR_CATEGORIA = new Set(['pct_recebido', 'pct_constr']);

// Unidades permitidas por grupo+categoria. Ausência = todas as unidades, menos
// as de `UNIDADES_SO_POR_CATEGORIA`.
// Garante coerência entre a opção visível e o que o motor calcula.
const UNIDADES_CAT: Partial<Record<GrupoId, Record<string, string[]>>> = {
  terreno: {
    'Preço':   ['rs', 'rs_m2_terreno'],
    'Registro':['rs', 'rs_m2_priv'],
    'Outro':   ['rs', 'pct_vgv'],
  },
  obra: {
    'Construção':    ['rs', 'rs_m2_priv'],
    'Outorga':       ['rs', 'pct_vgv'],
    'Decoração':     ['rs', 'rs_m2_priv'],
    'Gestão da obra':['rs', 'pct_obra'],
    'Contingência':  ['rs', 'pct_vgv'],
    'Outro':         ['rs', 'pct_vgv'],
  },
  diretos: {
    'Marketing & Publicidade': ['rs', 'pct_vgv', 'pct_recebido'],
    'Corretagem de vendas':    ['pct_vgv'],
    'Projetos':                ['rs', 'rs_m2_priv', 'pct_vgv', 'pct_constr'],
    'Licenças e Aprovações':   ['rs', 'rs_m2_priv'],
    [CATEGORIA_MANUTENCAO_POS_OBRA]: ['rs', 'pct_vgv', 'pct_recebido'],
    'Outro':                   ['rs', 'pct_vgv', 'pct_recebido'],
  },
  indireto: {
    'Marketing global': ['rs', 'pct_vgv', 'pct_recebido'],
    'Stand de vendas':  ['rs', 'pct_vgv'],
    'Gestão':           ['rs', 'pct_vgv', 'pct_recebido'],
    'Outro':            ['rs', 'pct_vgv', 'pct_recebido'],
  },
  // #181: Financeiro não tinha entrada aqui — sem restrição, `_unidsPerm` caía
  // no fallback "todas as unidades" e oferecia badges sem sentido para custo
  // financeiro (R$/m² terreno, % Obra). Mesmo padrão de Indiretos: R$ ou % VGV.
  financeiro: {
    'Juros de financiamento':  ['rs', 'pct_vgv'],
    'Taxas bancárias':         ['rs', 'pct_vgv'],
    'Estruturação de dívida':  ['rs', 'pct_vgv'],
    'Investidores':            ['rs', 'pct_vgv'],
    'Outro':                   ['rs', 'pct_vgv'],
  },
};

const EVENTOS_ANCORA = [
  { valor: 'planejamento', rotulo: 'Planejamento' },
  { valor: 'pre_lancamento', rotulo: 'Pré-lançamento' },
  { valor: 'lancamento', rotulo: 'Lançamento' }, // BUG7-31
  { valor: 'obra', rotulo: 'Obra' },
  { valor: 'pos_obra', rotulo: 'Pós-obras' }, // BUG7-20
  { valor: 'customizado', rotulo: 'Customizado' },
];

// Modos de distribuição do Preço do Terreno (#194): "Fixo" segue o cronograma
// normal (evento + curva, igual às demais linhas); "Unit Delivery" e "Sales
// Revenue" não têm cronograma próprio — o motor rateia proporcionalmente à
// receita em caixa (entrada+parcelas+repasse) ou ao VGV vendido, respectivamente.
// #459: base econômica da permuta financeira — dois checkboxes independentes
// (a EVI declara exatamente essa dupla, `Premissas!N17`/`N18`, aba #43 da
// planilha de bugs). Os dois desmarcados (default) preservam o resultado de
// todo estudo existente — cada um, marcado, deduz sua própria série (imposto
// ou corretagem) da receita antes de aplicar o percentual da permuta.

// Linhas obrigatórias por grupo: o catálogo `LINHAS_OBRIGATORIAS` mora em
// `fluxo-shared.ts`, porque o backend usa o MESMO catálogo para tornar a
// semeadura idempotente (#802) — o porquê de cada linha e a armadilha do #178
// estão documentados lá.
// Categorias do grupo Obra referenciadas por nome no código (#192): a
// Construção é a linha obrigatória/ancorada e a Gestão da obra é a série
// opcional empilhada nos gráficos de avanço.
const CATEGORIA_GESTAO_OBRA = 'Gestão da obra';

// #802: semeadura em voo, por estudo, no MÓDULO (não na instância). A guarda
// `carregado` de `updated()` só impede reentrada dentro de UMA instância; uma
// remontagem do componente (ou duas instâncias na mesma página) rodava a
// semeadura duas vezes em paralelo, e as duas criavam "Preço". A 2ª chamada
// para o mesmo estudo espera a 1ª em vez de semear de novo. Entre abas do
// navegador quem protege é o servidor (o POST é idempotente para a semeadura).
const semeaduraEmVoo = new Map<number, Promise<any[]>>();

// Devolve a lista de custos do estudo, semeando as linhas padrão só no estudo que
// ainda não tem NENHUMA linha: abrir Custos de um estudo existente não grava nada
// (#1157). A lista local pode ser velha, então o que falta nela é conferido no
// servidor antes.
async function semearObrigatorias(estudoId: number, locais: any[]): Promise<any[]> {
  const falta = (lista: any[]) => Object.entries(LINHAS_OBRIGATORIAS).some(([grupo, obrigs]) =>
    obrigs.some((o) => !lista.some((c) => c.grupo === grupo && c.categoria === o.categoria)));
  let custos = locais;
  if (!falta(custos)) return custos;
  const atual = await listarCustosAvancado(estudoId);
  if (!atual || atual.erro) return custos;
  custos = atual.dados || [];
  if (custos.length > 0) return custos;
  for (const [grupo, obrigatorias] of Object.entries(LINHAS_OBRIGATORIAS)) {
    for (const obrig of obrigatorias) {
      const existe = custos.some((c) => c.grupo === grupo && c.categoria === obrig.categoria);
      if (existe) continue;
      const dados: Record<string, any> = {
        grupo,
        categoria: obrig.categoria,
        cronograma_evento: grupo === 'obra' ? 'obra' : 'customizado',
        ordem: obrig.posicao,
      };
      if (obrig.unidade) dados.orcamento_unidade = obrig.unidade;
      // Declara o pedido como semeadura: só assim o servidor devolve a linha
      // existente em vez de criar outra (o POST comum cria sempre).
      dados.semeadura = true;
      const res = await criarCustoAvancado(estudoId, dados);
      // O servidor devolve a linha EXISTENTE quando outra aba já semeou —
      // não a acrescente duas vezes à lista.
      if (!res?.erro && !custos.some((c) => c.id === res.id)) custos = [...custos, res];
    }
  }
  return custos;
}

// O que a coluna vazia significa: escolher de volta esse valor não é mudança.
const SEM_VALOR: Record<string, unknown> = {
  distribuicao_modo: 'fixo', orcamento_unidade: 'rs', cronograma_evento: 'customizado',
  permuta_financeira_deduzir_imposto: false, permuta_financeira_deduzir_corretagem: false,
};

function obrigatoriasDoGrupo(grupo: string | null | undefined): readonly LinhaObrigatoria[] {
  return LINHAS_OBRIGATORIAS[grupo as GrupoId] ?? [];
}

// Ordena as linhas de um grupo: obrigatórias primeiro (na ordem declarada),
// seguidas pelas demais na ordem original.
function ordenarLinhas(grupo: GrupoId, linhas: any[]): any[] {
  const obrigatorias = obrigatoriasDoGrupo(grupo);
  if (obrigatorias.length === 0) return linhas;
  const obrig: any[] = [];
  for (const cat of obrigatorias) {
    // Prioriza a linha marcada pelo servidor; cai para categoria só em dado
    // legado ainda não migrado (backfill roda na 006_linhas_custo_obrigatoria).
    const linha = linhas.find((c) => c.obrigatoria === true && c.categoria === cat.categoria)
      ?? linhas.find((c) => c.categoria === cat.categoria);
    if (linha) obrig.push(linha);
  }
  // Comparação por identidade: uma 2ª linha com a mesma categoria (dado legado)
  // continua listada, logo após a obrigatória, em vez de sumir da tabela.
  const resto = linhas.filter((c) => !obrig.includes(c));
  return [...obrig, ...resto];
}

@customElement('viab-fluxo-custos')
export class ViabFluxoCustos extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  // Grupo único a exibir (uma das 5 sub-abas de Custos). Vazio/ausente → todos
  // os grupos empilhados (fallback, ex.: uso fora da sub-navegação).
  @property({ type: String }) grupo: GrupoId | '' = '';

  /** As linhas como estão gravadas; o que foi digitado mora no rascunho do estudo (#1167). */
  @state() private custosSalvos: any[] = [];
  @state() private curvas: any[] = [];
  @state() private tipologiasCatalogo: any[] = []; // #266: opções do single-select de permuta física
  // Fases do Cronograma (tipo='cronograma', #168) — âncora alternativa aos 5
  // eventos fixos para a coluna Distribuição (#167).
  @state() private fasesCronograma: any[] = [];
  @state() private crono: EventoCrono[] = [];
  @state() private dataInicio: string | null = null;
  // #834: regime do imposto (RET ou imposto padrão do estudo), global do
  // estudo. `impostoSalvo` é o que está gravado; o que foi digitado mora no
  // rascunho do estudo e é gravado pelo "Salvar alterações" do cabeçalho.
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho, (e) => this._aoEventoDoRascunho(e));
  @state() private impostoSalvo: FormImposto = { regime: 'padrao', retPct: 4, padraoPct: 0 };
  // #834: o que alimenta o cálculo (ctxCusto/FluxoConfig) é o imposto já
  // resolvido — RET ou imposto padrão do estudo —, nunca o `ret` acima: fora
  // do RET ele deduziria zero.
  private imposto: ImpostoReceita | undefined = undefined;
  @state() private carregando = true;
  @state() private falha: FalhaLeitura | null = null;
  /** As leituras deste estudo já deram certo uma vez: falhar depois não tira da tela o que se leu. */
  private _lido = false;
  @state() private removerAlvo: any = null;
  // #192: empilha "Gestão da obra" junto da Construção nos gráficos de avanço.
  @state() private incluirGestaoObra = false;
  private ctxCusto: ContextoCusto = { areaPrivativaTotal: 0, areaTerreno: 0, vgvTotal: 0, vgvVendavel: 0 };
  // #192: insumos do motor guardados para os gráficos de avanço da obra —
  // rodar `calcularFluxo` aqui é o que garante que os valores batam com a
  // linha Construção do Fluxo de Caixa, em vez de redistribuir por conta.
  private linhasReceita: any[] = [];
  private taxaDesconto = 12;
  /** O estudo que está na tela: outro estudo relê do zero. */
  private _idCarregado: number | null = null;
  /** Ordena as leituras: a resposta mais velha não vence a mais nova. */
  private _seq = 0;
  /** Linhas removidas aqui: uma leitura que saiu antes da remoção não as traz de volta. */
  private readonly _removidas = new Set<number>();

  private _memoNaTela: { chave: unknown[]; valor: any[] } | null = null;
  /**
   * As linhas como estão na tela: as salvas com o digitado por cima. A mesma lista
   * (por identidade) enquanto nada muda, porque as bases memorizadas dependem dela.
   */
  private get custos(): any[] {
    const chave = [this.custosSalvos, this.rascunho, this.rascunho.versao, this.crono, this.fasesCronograma];
    if (this._memoNaTela && this._memoNaTela.chave.every((v, i) => v === chave[i])) return this._memoNaTela.valor;
    const valor = this.rascunho.tem('custo') ? this.custosSalvos.map((c) => this._linhaNaTela(c)) : this.custosSalvos;
    this._memoNaTela = { chave, valor };
    return valor;
  }

  /** Âncora trocada e ainda não salva: início e duração já aparecem como o servidor os gravará. */
  private _linhaNaTela(salva: any): any {
    const c = this.rascunho.aplicar('custo', salva, Number(salva.id));
    const digitado = this.rascunho.dados('custo', Number(salva.id));
    if (!('fase_ancora_id' in digitado) && !('cronograma_evento' in digitado)) return c;
    const ancora = c.fase_ancora_id
      ? this.fasesCronograma.find((f) => Number(f.id) === Number(c.fase_ancora_id))
      : this.crono.find((ev) => ev.evento === c.cronograma_evento);
    return ancora ? { ...c, inicio_mes: ancora.inicio_mes, duracao_meses: ancora.duracao_meses } : c;
  }

  private _salva(id: unknown): any {
    return this.custosSalvos.find((c) => Number(c.id) === Number(id));
  }

  /**
   * O regime do cronograma na tela. A trava da Construção na Obra só vale para a linha
   * gravada assim: escolhida e ainda não salva, a pessoa pode voltar atrás.
   */
  private _regime(c: any): ReturnType<typeof regimeCronogramaLinha> {
    const regime = regimeCronogramaLinha(c);
    if (regime !== 'fixo_obra') return regime;
    const salva = this._salva(c.id);
    return !salva || regimeCronogramaLinha(salva) === 'fixo_obra' ? regime : 'evento_fixo';
  }

  private _memoImposto: { chave: unknown[]; valor: ImpostoReceita | undefined } | null = null;
  /** O imposto que as contas desta tela usam: o digitado, quando é válido; senão, o salvo. */
  private get _impostoNaTela(): ImpostoReceita | undefined {
    const chave = [this.imposto, this.impostoSalvo, this.rascunho, this.rascunho.versao];
    if (this._memoImposto && this._memoImposto.chave.every((v, i) => v === chave[i])) return this._memoImposto.valor;
    const form = formImpostoComRascunho(this.impostoSalvo, this.rascunho.dados('parametros'));
    const valor = formImpostoAlterado(form, this.impostoSalvo) && !erroAliquotaImposto(aliquotaDoRegime(form))
      ? impostoDoEstudoAvancado(patchImpostoAvancado(form)) : this.imposto;
    this._memoImposto = { chave, valor };
    return valor;
  }

  // Total do grupo Obra excluindo linhas com pct_obra (base para % Obra).
  // `excluirId`: durante a CONVERSÃO de uma linha PARA pct_obra ela ainda está
  // com a unidade ANTIGA em `this.custos` no momento do cálculo — sem excluí-la
  // explicitamente por id, ela entraria na própria base, e o % gravado divergiria
  // do que a tela mostra assim que o filtro por unidade passa a excluí-la
  // (achado de revisão do PR #643, #514/#590).
  private _totalObra(excluirId?: number): number {
    return this.custos
      .filter((c) => c.grupo === 'obra' && c.id !== excluirId && (c.orcamento_unidade || 'rs') !== 'pct_obra')
      .reduce((s, c) => s + resolverCustoTotal(c, this._ctxBase()), 0);
  }

  // Receita recebida (base de `pct_recebido`): a `receitaBruta` do MESMO
  // `calcularFluxo` que produz o Fluxo de Caixa — Σ do recebimento bruto, com
  // juros de tabela —, para a tela não ter uma segunda conta da base. Ela não
  // depende do valor de nenhum custo, então não há circularidade. Memorizada
  // pelos insumos: `_ctxConversao` e `_ctx` são chamados por linha no render.
  private _memoRecebida: { chave: unknown[]; valor: number | undefined } | null = null;
  private _receitaRecebida(): number | undefined {
    const chave = [this.custos, this.linhasReceita, this.crono, this.curvas, this.dataInicio, this.estudo?.juros_tabela_aa_padrao];
    if (this._memoRecebida && this._memoRecebida.chave.every((v, i) => v === chave[i])) return this._memoRecebida.valor;
    const valor = this._calcObra()?.receitaBruta;
    this._memoRecebida = { chave, valor };
    return valor;
  }

  // Contexto sem as bases que dependem de outros custos (`totalObra`,
  // `totalConstrucao`) — o ponto de partida das duas.
  private _ctxBase(): ContextoCusto {
    return { ...this.ctxCusto, receitaTotal: this._receitaTotal(), receitaRecebida: this._receitaRecebida(), vgvVendavel: this._vgvVendavel() };
  }

  // Base de `% do VGV`: o VGV VENDÁVEL (potencial menos a permuta física), a
  // mesma grandeza que o motor usa em `pct_vgv`. Calculada a cada leitura,
  // como `_receitaTotal()`: as linhas de permuta física mudam sem recarregar.
  private _vgvVendavel(): number {
    return vgvVendavelTotalBase(this.linhasReceita, this.custos);
  }

  // Base de `% Receita`: o VGV VENDÁVEL de cada linha (a permuta física fica
  // fora, como no motor — `vgvVendavelPorLinha`) líquido do imposto que o
  // motor aplica (RET ou padrão). Antes a tela usava o VGV
  // total e, com permuta física, mostrava um custo maior que o do fluxo.
  private _memoReceitaTotal: { chave: unknown[]; valor: number } | null = null;
  private _receitaTotal(): number {
    const chave = [this.custos, this.linhasReceita, this._impostoNaTela];
    if (this._memoReceitaTotal && this._memoReceitaTotal.chave.every((v, i) => v === chave[i])) return this._memoReceitaTotal.valor;
    const vendavel = vgvVendavelPorLinha(this.linhasReceita, this.custos);
    const vgvVendavelDe = (i: number): number => vendavel[i] ?? 0;
    const valor = this.linhasReceita.reduce(
      (s: number, _l: any, i: number) => s + receitaLiquidaLinha(vgvVendavelDe(i), this._impostoNaTela), 0);
    this._memoReceitaTotal = { chave, valor };
    return valor;
  }

  // Contexto completo incluindo totalObra e totalConstrucao (usado no
  // render/cálculos — nenhuma linha específica sendo convertida, então sem
  // exclusão). Mesma ordem do motor: `totalConstrucao` depois de `totalObra`.
  private _ctx(): ContextoCusto {
    const ctx: ContextoCusto = { ...this._ctxBase(), totalObra: this._totalObra() };
    ctx.totalConstrucao = totalConstrucaoCustos(this.custos, ctx);
    return ctx;
  }

  // Unidades permitidas para o combo grupo+categoria. Sem categoria (ou fora do
  // catálogo do grupo) → todas, menos as de `UNIDADES_SO_POR_CATEGORIA`.
  private _unidsPerm(grupo: GrupoId, categoria: string | null | undefined): string[] {
    const todas = UNIDADES.map((u) => u.valor).filter((v) => !UNIDADES_SO_POR_CATEGORIA.has(v));
    if (!categoria) return todas;
    return UNIDADES_CAT[grupo]?.[categoria] ?? todas;
  }

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .secoes { display: flex; flex-direction: column; gap: 16px; }
    .card-cab { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px; }
    .card-cab .titulos { flex: 1; }
    .card-cab h3 { margin: 0; }
    .card-cab p { margin: 2px 0 0; }
    /* #198: a linha de totais ficava só com um margin-top, sem separação visual
       da tabela acima — border + fundo destacam que ali fecha a soma do grupo,
       igual ao tratamento que fluxo-tabela.ts/tela-proforma.ts já dão às linhas
       de resultado/total (border-top 2px + leve destaque de fundo). */
    .rodape-custo {
      display: flex; align-items: center; gap: 24px; flex-wrap: wrap;
      margin-top: 10px; padding: 10px 12px 4px;
      border-top: 2px solid var(--cor-borda);
      background: var(--cor-superficie-hover);
      border-radius: 0 0 8px 8px;
    }
    .rodape-custo .espaco { flex: 1; }
    /* #834: regime do imposto, único controle global exibido dentro do grupo Financeiro. */
    .ret-box { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    /* #1031: o seletor de regime tomava a largura da opção mais longa (442px)
       e saía cortado no celular. O SDK documenta que o container precisa deixar
       o urbi-select encolher — min-width: 0 no item da caixa flex — e o select
       interno já tem max-width: 100% (ui-componentes-conteudo.md, urbi-select). */
    .ret-box > urbi-select { min-width: 0; }
    .total-rotulo { color: var(--cor-texto-sec); font-size: var(--texto-rotulo, 0.75rem); margin-right: 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    .total-valor { font-weight: 700; font-size: 1.05rem; font-variant-numeric: tabular-nums; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; }
    /* #192: gráficos de avanço da obra (barras mensais + área acumulada) + tabela mensal. */
    .avanco-ctrl { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .graf-bloco { margin-top: 12px; }
    .graf-bloco h4 {
      margin: 0 0 6px; font-size: var(--texto-rotulo, 0.75rem); font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.04em;
      color: var(--cor-texto-sec);
    }
    .avanco-tabela-wrap { overflow-x: auto; margin-top: 16px; }
    .avanco-tabela { border-collapse: collapse; font-variant-numeric: tabular-nums; width: max-content; min-width: 100%; }
    .avanco-tabela th, .avanco-tabela td {
      padding: 5px 8px; font-size: 0.75rem; white-space: nowrap; text-align: right;
      border-bottom: 1px solid var(--cor-borda-sutil);
    }
    .avanco-tabela th {
      color: var(--cor-texto-sec); font-weight: 600;
      border-bottom: 1px solid var(--cor-borda);
    }
    .avanco-tabela th:first-child, .avanco-tabela td:first-child { text-align: left; font-weight: 600; }
  `];

  // #834: as cinco sub-abas de Custos são instâncias vivas ao mesmo tempo (uma
  // por slot do `urbi-abas`, `tela-avancado.ts`), e cada uma carrega o imposto
  // uma vez só. Gravado o regime, a tela do estudo devolve o `estudo` novo a
  // TODAS as instâncias — e é aqui que as irmãs o aplicam, senão a base `% Receita` e a
  // conversão R$ ↔ % delas seguiriam com o imposto antigo (achado do App do
  // Codex na revisão do PR 948).
  willUpdate(changed: PropertyValues) {
    if (changed.has('estudo') && this._idCarregado !== null && this._idCarregado === this.estudo?.id) this._impostoDoEstudo();
  }

  private _impostoDoEstudo() {
    const e = this.estudo;
    if (!e || !('considerar_ret' in e)) return;
    const colunas = { considerar_ret: e.considerar_ret === true, ret_pct: e.ret_pct, imposto_percentual: e.imposto_percentual };
    const salvo = formImpostoDeParametros(colunas);
    if (!formImpostoAlterado(salvo, this.impostoSalvo)) return;
    this.impostoSalvo = salvo;
    this.imposto = impostoDoEstudoAvancado(colunas);
  }

  updated() {
    const id = this.estudo?.id ?? null;
    if (id === null || id === this._idCarregado) return;
    this._idCarregado = id;
    this._removidas.clear();
    this.custosSalvos = [];
    this.falha = null;
    this._lido = false;
    this._carregar();
  }

  private async _carregar() {
    const id = this.estudo.id;
    const seq = ++this._seq;
    const rascunho = this.rascunho;
    const desde = rascunho.versao;
    const pendentes = new Set(rascunho.pendentes().filter((r) => r.tipo === 'custo').map((r) => r.id));
    const conhecidas = new Set(this.custosSalvos.map((c) => c.id));
    if (!this._lido) this.carregando = true;
    try {
      const [custos, curvas, fases, crono, params, receitas, tipologiasCatalogo] = await Promise.all([
        semLancar(listarCustosAvancado(id)),
        semLancar(listarCurvas()),
        semLancar(listarFasesAvancado(id, 'cronograma')),
        semLancar(buscarCronogramaAvancado(id)),
        semLancar(buscarParametrosAvancado(id)),
        semLancar(listarReceitasAvancado(id)),
        semLancar(listarTipologiasCatalogo(id)),
      ]);
      if (this._idCarregado !== id || seq !== this._seq) return;
      // Uma só que falhe barra a tela inteira: total, base de percentual e conversão R$ ↔ % usam as
      // sete, e a conversão é gravada. Nada é semeado nem conciliado sobre leitura que falhou.
      this.falha = falhaDasLeituras('os dados de Custos', [
        ['os custos do estudo', custos], ['as curvas de distribuição', curvas], ['as fases do cronograma', fases],
        ['o cronograma', crono], ['os parâmetros do estudo', params], ['as receitas', receitas],
        ['as tipologias', tipologiasCatalogo],
      ]);
      if (this.falha) return;
      // Linha criada ou removida aqui enquanto a leitura viajava: vale o que se fez aqui.
      const lidas = (custos.dados || []).filter((c: any) => !this._removidas.has(Number(c.id)));
      const criadas = this.custosSalvos.filter((c) => !conhecidas.has(c.id) && !lidas.some((l: any) => l.id === c.id));
      this.custosSalvos = [...lidas, ...criadas];
      // Estudo novo, sem nenhuma linha de custo, recebe as linhas padrão.
      if (this.editavel) await this._garantirLinhasObrigatorias();
      if (this._idCarregado !== id || seq !== this._seq) return;
      this.curvas = curvas.dados || [];
      this.fasesCronograma = fases.dados || [];
      this.tipologiasCatalogo = tipologiasCatalogo.dados || [];
      this.crono = crono.dados || [];
      this.dataInicio = params.data_inicio_projeto ?? null;
      this.taxaDesconto = Number(params.taxa_desconto_aa ?? 12);
      this.impostoSalvo = formImpostoDeParametros(params);
      this.imposto = impostoDoEstudoAvancado(params);
      const linhas = receitas.dados || [];
      this.linhasReceita = linhas;
      // Contexto de resolução idêntico ao do motor (fluxo-caixa-motor.ts). A
      // RECEITA total (base de `% Receita`) não mora aqui: ela depende das
      // linhas de permuta física, que mudam sem recarregar, e é calculada por
      // `_receitaTotal()` a cada leitura do contexto (#834, issue #118).
      this.ctxCusto = {
        areaPrivativaTotal: areaPrivativaTotalLinhas(linhas),
        areaTerreno: areaDoTerreno(this.estudo),
        vgvTotal: linhas.reduce((s: number, l: any) => s + vgvLinha(l.tipologias), 0),
        // Placeholder: a base viva de `pct_vgv` sai de `_vgvVendavel()` em `_ctxBase()`.
        vgvVendavel: 0,
      };
      // O que foi gravado enquanto a leitura viajava pode não estar nela.
      rascunho.gravadosDesde(desde).forEach((e) => this._aoEventoDoRascunho(e));
      this._conciliar(rascunho, pendentes);
      this._lido = true;
    } finally {
      if (this._idCarregado === id && seq === this._seq) this.carregando = false;
    }
  }

  /**
   * Linha com mudança que a leitura não trouxe foi removida por outra pessoa. Só conta
   * a que já estava no rascunho quando a leitura saiu: a criada depois, em outra
   * sub-aba, existe e apenas não chegou aqui.
   */
  private _conciliar(rascunho: RascunhoEstudo, pendentesNoPedido: Set<number>) {
    const lidas = new Set(this.custosSalvos.map((c) => Number(c.id)));
    const depois = rascunho.pendentes()
      .filter((r) => r.tipo === 'custo' && !lidas.has(r.id) && !pendentesNoPedido.has(r.id)).map((r) => ({ id: r.id }));
    const perdidas = rascunho.conciliarLista('custo', [...this.custosSalvos, ...depois]);
    if (perdidas.length > 0) {
      urbiVerso.notificar(`${perdidas.join(', ')}: a linha foi removida, e a mudança nela foi descartada.`, 'alerta');
    }
  }

  private _aoEventoDoRascunho(e: EventoRascunho) {
    if (e.tipo !== 'gravado' || e.registro.tipo !== 'custo') return;
    // A resposta traz início e duração reancorados quando a âncora muda.
    this.custosSalvos = this.custosSalvos.map((c) => (Number(c.id) === e.registro.id ? { ...c, ...e.dados, ...e.resposta } : c));
  }

  render() {
    if (this.carregando) return html`<urbi-loading mensagem="Carregando custos..."></urbi-loading>`;
    if (this.falha && !this._lido) return avisoLeitura(this.falha, () => this._carregar());
    const grupos = this.grupo ? GRUPOS.filter((g) => g.id === this.grupo) : GRUPOS;
    return html`
      <div class="secoes">
        ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
        ${grupos.map((g) => this._renderGrupo(g))}
      </div>
      ${this.removerAlvo ? this._renderConfirmRemover() : nothing}
    `;
  }

  private _renderGrupo(g: Grupo): TemplateResult {
    const linhas = ordenarLinhas(g.id, this.custos.filter((c) => c.grupo === g.id));
    const ctx = this._ctx();
    const total = linhas.reduce((s, c) => s + resolverCustoTotal(c, ctx), 0);
    // #338: Permuta física não entra no total monetário ("Sem valor
    // monetário") — mostra a área permutada total como segundo par
    // rótulo/valor no rodapé de Terreno, a fonte já usada na aba Fluxo.
    const areaPermutada = g.id === 'terreno'
      ? permutaFisicaPorTipologia(this.custos, this.tipologiasCatalogo)
        .reduce((s, p) => s + p.areaPermutada, 0)
      : 0;
    return html`
      <urbi-card>
        <div class="card-cab">
          <div class="titulos">
            <h3>${g.titulo}</h3>
            <p class="sec">${g.subtitulo}</p>
          </div>
          <urbi-botao variante="secundario" pequeno desabilitado icone="fa-solid fa-upload"
            title="Em breve">Importar Planilha</urbi-botao>
        </div>

        ${g.id === 'financeiro' ? this._renderImposto() : nothing}

        <urbi-tabela
          expandir
          responsivo="multiline"
          .colunas=${this._colunas(g)}
          .linhas=${linhas}
          mensagem-vazio="Nenhum custo nesta seção."
        ></urbi-tabela>

        <div class="rodape-custo">
          ${this.editavel ? html`
            <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-plus"
              @click=${() => this._adicionar(g)}>Adicionar Custo</urbi-botao>` : nothing}
          <span class="espaco"></span>
          ${areaPermutada > 0 ? html`
            <span><span class="total-rotulo">Área permutada</span><span class="total-valor">${fmtNum(areaPermutada)} m²</span></span>
          ` : nothing}
          <span><span class="total-rotulo">Total ${g.titulo}</span><span class="total-valor">${fmtR$(total)}</span></span>
        </div>
      </urbi-card>
      <urbi-grid min=${minDaFileira('320px', g.id === 'obra' ? 2 : 1)}>
        ${this._renderConsolidado(g, ctx)}
        ${g.id === 'obra' ? this._renderAvancoObra() : nothing}
      </urbi-grid>
    `;
  }

  // Consolidado do grupo: só leitura. Cada linha é resolvida por
  // `resolverCustoTotal` (a mesma conta do rodapé da tabela); a fração do custo
  // total é sobre as linhas dos cinco grupos, então as cinco sub-abas somam
  // 100%. R$ de tabela, em 2 casas (não é cartão de KPI).
  private _renderConsolidado(g: Grupo, ctx: ContextoCusto): TemplateResult {
    const c = consolidarCustos(this.custos, ctx, this.ctxCusto.vgvTotal, this.ctxCusto.areaPrivativaTotal)[g.id];
    const termo = (rotulo: string, valor: string) => html`
      <urbi-linha justificar="entre">
        <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
        <urbi-prosa inline>${valor}</urbi-prosa>
      </urbi-linha>`;
    return html`
      <urbi-card class="consolidado" titulo=${`Consolidado — ${g.curto}`}>
        <urbi-stack>
          ${termo('Total do grupo', fmtR$(c.total))}
          ${termo('% do custo total', fmtPctOuIndef(c.pctDoCusto))}
          ${termo('Custo do grupo / VGV', fmtPctOuIndef(c.pctVgv))}
          ${termo('R$/m² privativo', c.porM2Privativo === null ? '—' : fmtR$(c.porM2Privativo))}
        </urbi-stack>
      </urbi-card>`;
  }

  // #834: regime do imposto sobre a receita — controle global do estudo
  // (`estudos.considerar_ret` escolhe; `ret_pct` ou `imposto_percentual` é a
  // alíquota). O que se muda aqui vai ao rascunho do estudo. O texto só fala em
  // RET quando o regime é RET.
  private _renderImposto(): TemplateResult {
    const dis = !this.editavel;
    const f = formImpostoComRascunho(this.impostoSalvo, this.rascunho.dados('parametros'));
    const erro = erroAliquotaImposto(aliquotaDoRegime(f));
    return html`
      <div class="ret-box">
        <urbi-select
          label="Imposto sobre a receita"
          ?desabilitado=${dis}
          .valor=${f.regime}
          .opcoes=${OPCOES_REGIME_IMPOSTO}
          @urbi:select-change=${(e: CustomEvent) => this._mudarImposto({ ...f, regime: e.detail.valor as RegimeImposto })}
        ></urbi-select>
        <viab-num label=${rotuloAliquotaImposto(f.regime)} sufixo="%" casas-minimas="2" ?desabilitado=${dis}
          .valor=${aliquotaDoRegime(f)} erro=${erro ?? ''}
          @urbi:input-numero-change=${(e: CustomEvent) => {
            const v = e.detail.valor;
            this._mudarImposto(f.regime === 'ret' ? { ...f, retPct: v } : { ...f, padraoPct: v });
          }}
        ></viab-num>
      </div>
      ${!dis && avisoRegimeOculto(f) ? html`<urbi-banner class="aviso-imposto" variante="alerta">${avisoRegimeOculto(f)}</urbi-banner>` : nothing}
    `;
  }

  // ── #192: gráficos de avanço da obra (só a linha Projetado) ──────────────
  //
  // Escopo decidido pelo autor (2026-07-27): a referência visual da planilha
  // traz Projetado/Realizado/Desvio/Forecast, mas "Realizado" não existe em
  // schema, backend nem motor — só o Projetado entra, sem migração.
  //
  // Requisito duro da issue: os valores têm de bater EXATAMENTE com a linha
  // Construção do Fluxo de Caixa. Por isso não há distribuição própria aqui —
  // roda-se o MESMO motor (`calcularFluxo`) com os mesmos insumos já
  // carregados por `_carregar`, e lê-se `c.linhasCusto`. Qualquer regra de
  // distribuição (curva, âncora de cronograma, unidade de orçamento) sai de
  // graça e não pode divergir por construção.
  // #459: total da linha na base econômica OPOSTA (flags invertidos), para auditoria.
  // Vem do MESMO `calcularFluxo` que produz o número do fluxo (`_calcObra`),
  // então não há risco de a tela mostrar uma conta paralela que diverge do
  // motor. `null` quando a linha não é permuta em % VGV, ou quando ainda não
  // há insumo suficiente para rodar o fluxo.
  private _permutaAlternativa(c: any): number | null {
    if (!ePermutaFinanceira(c) || (c.orcamento_unidade || 'rs') !== 'pct_vgv') return null;
    const calc = this._calcObra();
    if (!calc) return null;
    // A permuta financeira é DEDUÇÃO DE RECEITA no motor, não linha de custo:
    // `calcDeducoesReceita` entra em `linhasReceita` (motor:1431).
    const linha: any = calc.linhasReceita?.find((l: any) => l.id === c.id);
    const alt = linha?.permutaAlternativa;
    return alt ? alt.total : null;
  }

  private _calcObra(): FluxoCalc | null {
    if (this.crono.length === 0 && this.custos.length === 0) return null;
    const config: FluxoConfig = {
      dataInicio: this.dataInicio,
      taxaDescontoAa: this.taxaDesconto,
      cronograma: this.crono,
      linhasReceita: this.linhasReceita,
      linhasCusto: this.custos,
      curvas: this.curvas,
      areaTerreno: this.ctxCusto.areaTerreno,
      ret: this._impostoNaTela,
      // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
      // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
      // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
      jurosTabelaAaEstudo: Number(this.estudo?.juros_tabela_aa_padrao) || 0,
    };
    return calcularFluxo(config);
  }

  private _renderAvancoObra(): TemplateResult {
    const c = this._calcObra();
    // `linhasCusto` do motor carrega o nome de exibição já montado
    // (`nomeLinhaCusto`), que para o grupo `obra` é a própria categoria.
    const doGrupo = (cat: string) => (c?.linhasCusto ?? []).filter(
      (l) => l.grupo === 'obra' && l.nome === cat);
    const somar = (linhas: { mensal: number[] }[], prazo: number) => {
      const out = new Array<number>(prazo).fill(0);
      for (const l of linhas) for (let i = 0; i < prazo; i++) out[i] += l.mensal[i] ?? 0;
      return out;
    };
    const construcao = doGrupo(CATEGORIA_CONSTRUCAO);
    if (!c || construcao.length === 0 || this.crono.length === 0) {
      return html`
        <urbi-card titulo="Avanço da obra">
          <urbi-estado-vazio icone="fa-solid fa-chart-column"
            mensagem="Defina o Cronograma e a linha de custo Construção para ver o avanço da obra."></urbi-estado-vazio>
        </urbi-card>`;
    }
    const gestao = doGrupo(CATEGORIA_GESTAO_OBRA);
    const temGestao = gestao.length > 0;
    const incluirGestao = this.incluirGestaoObra && temGestao;

    const mensalConstrucao = somar(construcao, c.prazo);
    const mensalGestao = incluirGestao ? somar(gestao, c.prazo) : null;
    // Acumulado do que está no gráfico de barras — soma as séries exibidas.
    const acumulado: number[] = [];
    let corrente = 0;
    for (let i = 0; i < c.prazo; i++) {
      corrente += mensalConstrucao[i] + (mensalGestao?.[i] ?? 0);
      acumulado.push(corrente);
    }

    const series = [
      { rotulo: CATEGORIA_CONSTRUCAO, valores: mensalConstrucao, cor: 'var(--cor-primaria-solida)' },
      ...(mensalGestao ? [{ rotulo: CATEGORIA_GESTAO_OBRA, valores: mensalGestao, cor: 'var(--cor-alerta)' }] : []),
    ];
    // O gráfico empilhado da plataforma recusa valor negativo (um estorno na Gestão): aí as colunas ficam lado a lado.
    const temNegativo = series.some((s) => s.valores.some((v) => v < 0));
    const totalExibido = acumulado[acumulado.length - 1] ?? 0;

    return html`
      <urbi-card titulo="Avanço da obra">
        <div class="avanco-ctrl">
          <urbi-checkbox
            label="Incluir Gestão da obra"
            ?marcado=${incluirGestao}
            ?desabilitado=${!temGestao}
            @urbi:checkbox-change=${(e: CustomEvent) => { this.incluirGestaoObra = e.detail.marcado; }}
          ></urbi-checkbox>
          ${!temGestao ? html`
            <span class="sec">Sem linha "Gestão da obra" neste estudo.</span>` : nothing}
        </div>

        <div class="graf-bloco">
          <h4>Custo mensal da obra (R$ milhões)</h4>
          <urbi-grafico-colunas
            ?empilhado=${incluirGestao && !temNegativo}
            legenda="sempre"
            formato="numero"
            .categorias=${c.meses}
            .series=${series.map((s) => ({ ...s, valores: valoresEmMilhoes(s.valores) }))}
          ></urbi-grafico-colunas>
        </div>

        <div class="graf-bloco">
          <h4>Desembolso acumulado (R$ milhões)</h4>
          <urbi-grafico-area
            formato="numero"
            legenda="sempre"
            .categorias=${c.meses}
            .series=${[{ rotulo: 'Acumulado', valores: valoresEmMilhoes(acumulado), cor: 'var(--cor-primaria-solida)' }]}
          ></urbi-grafico-area>
        </div>

        <div class="avanco-tabela-wrap">
          <table class="avanco-tabela">
            <thead>
              <tr>
                <th>Linha</th>
                <th>Total</th>
                ${c.meses.map((m) => html`<th>${m}</th>`)}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Projetado</td>
                <td class="num">${fmtR$(totalExibido)}</td>
                ${mensalConstrucao.map((v, i) => html`
                  <td class="num">${fmtR$(v + (mensalGestao?.[i] ?? 0))}</td>`)}
              </tr>
              <tr>
                <td>Projetado acumulado</td>
                <td class="num">${fmtR$(totalExibido)}</td>
                ${acumulado.map((v) => html`<td class="num">${fmtR$(v)}</td>`)}
              </tr>
            </tbody>
          </table>
        </div>
      </urbi-card>
    `;
  }

  private _colunas(g: Grupo) {
    const dis = !this.editavel;
    const cats = CATEGORIAS[g.id];
    const colunas: any[] = [
      {
        id: 'categoria', label: 'Categoria',
        // #335 (reverte #179): todas as linhas ficam iguais — categoria
        // sempre editável por seletor, com a lista completa da aba. Uma
        // categoria repetida no mesmo grupo vira alerta na Reconciliação
        // (validarCustosDuplicados, fluxo-invariantes.ts), não bloqueio.
        render: (c: any) => html`
          <urbi-select ?desabilitado=${dis} placeholder="Selecione…"
            .valor=${c.categoria || ''}
            .opcoes=${cats.map((x) => ({ valor: x.nome, rotulo: x.nome }))}
            @urbi:select-change=${(e: CustomEvent) => this._mudarCategoria(c, g.id, e.detail.valor)}
          ></urbi-select>`,
      },
      {
        id: 'subcategoria', label: 'Subcategoria',
        render: (c: any) => {
          const cat = cats.find((x) => x.nome === c.categoria);
          if (c.categoria === 'Outro') {
            return html`
              <urbi-input placeholder="Descreva…" ?desabilitado=${dis} .valor=${c.subcategoria || ''}
                @urbi:input-change=${(e: CustomEvent) => this._mudar(c, { subcategoria: e.detail.valor })}
              ></urbi-input>`;
          }
          if (!cat || cat.subs.length === 0) return html`<span class="sec">—</span>`;
          return html`
            <urbi-select ?desabilitado=${dis} placeholder="Selecione…"
              .valor=${c.subcategoria || ''}
              .opcoes=${cat.subs.map((s) => ({ valor: s, rotulo: s }))}
              @urbi:select-change=${(e: CustomEvent) => this._mudar(c, { subcategoria: e.detail.valor })}
            ></urbi-select>`;
        },
      },
      {
        id: 'orcamento', label: 'Orçamento',
        render: (c: any) => {
          const modo = c.orcamento_unidade || 'rs';
          // #238: Permuta financeira aceita % VGV OU R$ — não R$/m² terreno
          // (as demais subcategorias de Preço), porque o valor é uma DEDUÇÃO
          // proporcional à receita, não um preço de aquisição por área.
          const perm = ePermutaFinanceira(c) ? ['rs', 'pct_vgv'] : this._unidsPerm(g.id, c.categoria);
          const unidsFilt = UNIDADES.filter((u) => perm.includes(u.valor));
          return html`
            <span class="orc">
              ${ePermutaFisica(c) ? html`
                <span class="orc-permuta-fisica">
                  <urbi-select placeholder="Tipologia…" ?desabilitado=${dis}
                    .valor=${c.permuta_tipologia_id ? String(c.permuta_tipologia_id) : ''}
                    .opcoes=${this.tipologiasCatalogo.map((t) => ({ valor: String(t.id), rotulo: t.nome || `Tipologia ${t.id}` }))}
                    @urbi:select-change=${(e: CustomEvent) =>
                      this._mudar(c, { permuta_tipologia_id: e.detail.valor ? Number(e.detail.valor) : null })}
                  ></urbi-select>
                  <viab-celula tipo="quantidade"><viab-num ?desabilitado=${dis} casas-decimais="0" sufixo="un."
                    .valor=${c.permuta_quantidade !== null && c.permuta_quantidade !== undefined ? Number(c.permuta_quantidade) : null}
                    @urbi:input-numero-change=${(e: CustomEvent) => this._mudar(c, { permuta_quantidade: e.detail.valor })}
                  ></viab-num></viab-celula>
                </span>
              ` : html`
                ${c.categoria ? html`
                  <span class="orc-badges" role="group" aria-label="Unidade do orçamento">
                    ${unidsFilt.map((u) => html`
                      <urbi-badge cor=${dis && u.valor !== modo ? 'padrao' : 'info'} ?interativo=${!dis} ?ativo=${u.valor === modo} aria-current=${dis && u.valor === modo ? 'true' : nothing}
                        @click=${() => { if (!dis) this._trocarUnidade(c, u.valor); }}
                      >${u.rotulo}</urbi-badge>`)}
                  </span>
                ` : nothing}
                <viab-num ?desabilitado=${dis}
                  casas-decimais=${String(CASAS_DECIMAIS_MONETARIAS)}
                  casas-minimas=${String(CASAS_DECIMAIS_MONETARIAS)}
                  .valor=${this._valorExibido(c)}
                  @urbi:input-numero-change=${(e: CustomEvent) => this._editarOrcamento(c, e.detail.valor)}
                ></viab-num>
              `}
            </span>`;
        },
      },
      {
        id: 'resultado', label: 'Resultado',
        // #175: sempre mostra o total resolvido em R$ — em `rs` é o próprio
        // orcamento_valor (sem conversão), mas ainda é o número que entra no
        // fluxo; escondê-lo ali deixava a coluna vazia na maioria das linhas.
        render: (c: any) => ePermutaFisica(c)
          ? html`<span class="res-calc sec">Sem valor monetário</span>`
          : html`<span class="res-calc">${fmtR$(resolverCustoTotal(c, this._ctx()))}</span>`,
      },
      {
        id: 'distribuicao', label: 'Distribuição',
        render: (c: any) => {
          if (eCorretagem(c)) return html`
            <span class="mes-calc" title="A corretagem é paga integralmente no mês em que a unidade é vendida">
              Mês da venda <urbi-icone class="cadeado" classe="fa-solid fa-lock"></urbi-icone></span>`;
          if (ePermutaFisica(c)) return html`
            <span class="mes-calc" title="A entrega da unidade não segue curva de distribuição — é a transferência da tipologia selecionada">
              Entrega de unidades <urbi-icone class="cadeado" classe="fa-solid fa-lock"></urbi-icone></span>`;
          if (ePermutaFinanceira(c)) {
            // #459: a distribuição é travada (sai conforme a receita entra), mas
            // a BASE é escolha da linha — dois checkboxes independentes (a EVI
            // declara exatamente essa dupla, `Premissas!N17`/`N18`, aba #43 da
            // planilha de bugs), no lugar do enum único bruta/líquida da #238.
            // Só faz sentido em % VGV: em R$ o total é fixo e nenhuma
            // combinação de flags muda o valor (ver nota de
            // permutaFinanceiraDeduzidaMensal).
            const ePct = (c.orcamento_unidade || 'rs') === 'pct_vgv';
            const alt = this._permutaAlternativa(c);
            return html`
              <div class="dist-preco">
                <span class="mes-calc" title="A permuta financeira sai proporcionalmente à receita de caixa do mês — não segue curva nem evento próprio">
                  Receita das vendas <urbi-icone class="cadeado" classe="fa-solid fa-lock"></urbi-icone></span>
                ${ePct ? html`
                  <div class="permuta-flags">
                    <span class="sec">Deduzir das permutas financeiras:</span>
                    <urbi-checkbox
                      label="corretagem"
                      ?marcado=${c.permuta_financeira_deduzir_corretagem === true}
                      ?desabilitado=${dis}
                      @urbi:checkbox-change=${(e: CustomEvent) => this._mudar(c, { permuta_financeira_deduzir_corretagem: e.detail.marcado })}
                    ></urbi-checkbox>
                    <urbi-checkbox
                      label="impostos"
                      ?marcado=${c.permuta_financeira_deduzir_imposto === true}
                      ?desabilitado=${dis}
                      @urbi:checkbox-change=${(e: CustomEvent) => this._mudar(c, { permuta_financeira_deduzir_imposto: e.detail.marcado })}
                    ></urbi-checkbox>
                  </div>
                  ${alt !== null ? html`
                    <span class="sec" title="Valor que esta linha teria com os dois flags invertidos — disponível para auditoria (#459)">
                      base oposta: ${fmtR$(alt)}</span>` : nothing}
                ` : nothing}
              </div>`;
          }
          if (ePrecoTerreno(c)) {
            // #337: um único select achata `distribuicao_modo` + `curva_id` — os
            // dois campos não são duplicata (modo × curva-quando-fixo), mas o
            // autor pediu um seletor só. Codifica os dois no valor da opção;
            // o motor continua lendo os dois campos como estão
            // (fluxo-shared.ts), só o render muda.
            const modo = c.distribuicao_modo || 'fixo';
            const valorAtual = modo === 'fixo' ? (c.curva_id ? `curva:${c.curva_id}` : 'fixo') : modo;
            const opcoes = [
              { valor: 'fixo', rotulo: 'Linear' },
              ...this.curvas.map((k) => ({ valor: `curva:${k.id}`, rotulo: k.nome })),
              { valor: 'unit_delivery', rotulo: 'Unit Delivery' },
              { valor: 'sales_revenue', rotulo: 'Sales Revenue' },
            ];
            return html`
              <urbi-select ?desabilitado=${dis} .valor=${valorAtual} .opcoes=${opcoes}
                @urbi:select-change=${(e: CustomEvent) => {
                  const v = String(e.detail.valor);
                  if (v.startsWith('curva:')) {
                    this._mudar(c, { distribuicao_modo: 'fixo', curva_id: Number(v.slice(6)) });
                  } else if (v === 'fixo') {
                    this._mudar(c, { distribuicao_modo: 'fixo', curva_id: null });
                  } else {
                    this._mudar(c, { distribuicao_modo: v, curva_id: null });
                  }
                }}
              ></urbi-select>`;
          }
          return html`
            <urbi-select ?desabilitado=${dis}
              .valor=${c.curva_id ? String(c.curva_id) : ''}
              .opcoes=${[{ valor: '', rotulo: 'Linear' },
                ...this.curvas.map((k) => ({ valor: String(k.id), rotulo: k.nome }))]}
              @urbi:select-change=${(e: CustomEvent) =>
                this._mudar(c, { curva_id: e.detail.valor ? Number(e.detail.valor) : null })}
            ></urbi-select>`;
        },
      },
      {
        id: 'cronograma', label: 'Cronograma',
        render: (c: any) => {
          // #255: a classificação vive em regimeCronogramaLinha (fluxo-shared, via `_regime`),
          // fonte única para as três colunas. Corretagem segue as vendas (#121);
          // permuta e Preço distribuído seguem sua curva (#194).
          const regime = this._regime(c);
          if (regime === 'sem_cronograma') return html`<span class="sec">—</span>`;
          if (regime === 'fixo_obra') {
            // Construção: cronograma fixo em "Obra" (sem seletor) — #120.
            return html`<span class="mes-calc"><strong>Obra</strong>
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title="Cronograma fixo na Obra"></urbi-icone></span>`;
          }
          // #167: além dos 5 eventos fixos, ancora numa fase do Cronograma
          // (tipo='cronograma', lista separada da de Receitas desde o #168).
          const valorAtual = c.fase_ancora_id ? `fase:${c.fase_ancora_id}` : (c.cronograma_evento || 'customizado');
          // #330: some do combo quando o estudo não tem Pré-lançamento — a
          // menos que esta linha já esteja ancorada nele (legado), caso em
          // que fica visível para não quebrar o select num valor sem opção.
          const temPreLancamento = this.crono.some((ev) => ev.evento === 'pre_lancamento');
          const eventosAncora = temPreLancamento || valorAtual === 'pre_lancamento'
            ? EVENTOS_ANCORA
            : EVENTOS_ANCORA.filter((ev) => ev.valor !== 'pre_lancamento');
          const opcoes = [...eventosAncora, ...this.fasesCronograma.map((f) => ({
            valor: `fase:${f.id}`, rotulo: f.nome || 'Fase',
          }))];
          return html`
            <urbi-select ?desabilitado=${dis} .valor=${valorAtual} .opcoes=${opcoes}
              @urbi:select-change=${(e: CustomEvent) => {
                const v = String(e.detail.valor);
                if (v.startsWith('fase:')) {
                  this._mudar(c, { fase_ancora_id: Number(v.slice(5)), cronograma_evento: 'customizado' });
                } else {
                  this._mudar(c, { cronograma_evento: v, fase_ancora_id: null });
                }
              }}
            ></urbi-select>`;
        },
      },
      {
        id: 'inicio', label: 'Início',
        render: (c: any) => {
          const regime = this._regime(c);   // #255: fonte única
          if (regime === 'sem_cronograma') return html`<span class="sec">—</span>`;
          if (regime === 'fixo_obra') {
            // O da própria linha, que é o que o cálculo usa; o servidor o acompanha com a Obra.
            return html`<span class="mes-calc mes-crono">${rotuloMesRelativo(this.dataInicio, Number(c.inicio_mes) || 0)}
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title="Derivado do cronograma (Obra)"></urbi-icone></span>`;
          }
          if (regime === 'fase_ancora') {
            // Início derivado da fase-âncora do Cronograma, bloqueado — #167.
            const fase = this.fasesCronograma.find((f) => Number(f.id) === Number(c.fase_ancora_id));
            return html`<span class="mes-calc mes-crono">${rotuloMesRelativo(this.dataInicio, Number(c.inicio_mes))}
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title=${`Ancorado na fase "${fase?.nome || c.fase_ancora_id}"`}></urbi-icone></span>`;
          }
          if (regime === 'evento_fixo') {
            return html`<span class="mes-calc mes-crono">${rotuloMesRelativo(this.dataInicio, Number(c.inicio_mes))}
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title=${`Ancorado em ${EVENTO_LABEL[c.cronograma_evento] || c.cronograma_evento}`}></urbi-icone></span>`;
          }
          return html`
            <viab-num casas-decimais="0" sufixo="º mês" ?desabilitado=${dis}
              .valor=${Number(c.inicio_mes) || 0}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudar(c, { inicio_mes: e.detail.valor })}
            ></viab-num>`;
        },
      },
      {
        id: 'duracao', label: 'Duração',
        render: (c: any) => {
          const regime = this._regime(c);   // #255: fonte única
          if (regime === 'sem_cronograma') return html`<span class="sec">—</span>`;
          if (regime === 'fixo_obra') {
            const dur = Number(c.duracao_meses) || 1;
            return html`<span class="mes-calc mes-crono">${dur} ${dur === 1 ? 'mês' : 'meses'}
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title="Derivado do cronograma (Obra)"></urbi-icone></span>`;
          }
          // #249: simétrico ao Início — duração também trava quando ancorada a
          // uma fase ou a um evento fixo (antes só Construção bloqueava aqui;
          // fase-âncora e demais eventos deixavam o campo editável mesmo com o
          // backend agora recusando a alteração, o que produzia 422 silencioso
          // na tela ao salvar).
          if (regime === 'fase_ancora') {
            const fase = this.fasesCronograma.find((f) => Number(f.id) === Number(c.fase_ancora_id));
            const dur = Number(c.duracao_meses) || 1;
            return html`<span class="mes-calc mes-crono">${dur} ${dur === 1 ? 'mês' : 'meses'}
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title=${`Ancorado na fase "${fase?.nome || c.fase_ancora_id}"`}></urbi-icone></span>`;
          }
          if (regime === 'evento_fixo') {
            const dur = Number(c.duracao_meses) || 1;
            return html`<span class="mes-calc mes-crono">${dur} ${dur === 1 ? 'mês' : 'meses'}
              <urbi-icone class="cadeado" classe="fa-solid fa-lock" title=${`Ancorado em ${EVENTO_LABEL[c.cronograma_evento] || c.cronograma_evento}`}></urbi-icone></span>`;
          }
          return html`
            <viab-num casas-decimais="0" sufixo="meses" ?desabilitado=${dis}
              .valor=${Number(c.duracao_meses) || 1}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudar(c, { duracao_meses: e.detail.valor })}
            ></viab-num>`;
        },
      },
    ];
    if (!dis) {
      colunas.push({
        id: 'acoes', label: '',
        render: (c: any) => html`
          <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover custo'} title="Remover custo"
            @click=${() => { this.removerAlvo = c; }}></urbi-botao>`,
      });
    }
    // #1165: cada coluna com a largura do seu tipo (larguras-coluna.ts). Resultado,
    // Início e Duração têm largura fixa, igual em toda linha, digitada ou derivada
    // do cronograma; a sobra vai para os seletores e o Orçamento.
    const TIPO_DA_COLUNA: Record<string, TipoColuna> = {
      categoria: 'seletor', subcategoria: 'seletor', orcamento: 'orcamento', resultado: 'resultado',
      distribuicao: 'distribuicao', cronograma: 'seletor', inicio: 'mes', duracao: 'mes', acoes: 'acoes',
    };
    for (const col of colunas) {
      const tipo = TIPO_DA_COLUNA[col.id];
      if (!tipo) continue;
      if (tipo === 'mes' || tipo === 'resultado' || tipo === 'acoes') col.largura = larguraNaTabela(tipo);
      const render = col.render;
      // Tipologia da permuta física, fase do Cronograma e subcategoria livre são
      // nomes digitados: o campo pode mostrá-los em parte, inteiros no `title`.
      const doTipo = (c: any): TipoColuna => (
        (col.id === 'subcategoria' && c.categoria === 'Outro') || (col.id === 'orcamento' && ePermutaFisica(c))
          || (col.id === 'cronograma' && this._faseDaLinha(c)) ? 'seletorNome'
          : tipo === 'orcamento' && Math.abs(Number(this._valorExibido(c))) >= 1e9 ? 'orcamentoBilhao'
            : tipo === 'resultado' && Math.abs(resolverCustoTotal(c, this._ctx())) >= 1e9 ? 'resultadoBilhao' : tipo);
      col.render = (c: any) => html`<viab-celula tipo=${doTipo(c)} title=${this._nomeInteiro(col.id, c) || nothing}
        .texto=${doTipo(c).startsWith('seletor') ? this._opcaoEscolhida(col.id, c) : ''}>${render(c)}</viab-celula>`;
    }
    // #173: Subcategoria só existe de fato em Terreno (Preço tem uma lista real
    // de subs); nos demais grupos a coluna ficava com "—" ou um campo de texto
    // livre sem função clara. Some para todo grupo que não seja Terreno.
    return g.id === 'terreno' ? colunas : colunas.filter((col) => col.id !== 'subcategoria');
  }

  /** Texto da opção escolhida no seletor da coluna: dá a largura dela (`viab-celula`, #1165). */
  private _opcaoEscolhida(coluna: string, c: any): string {
    if (coluna === 'categoria') return c.categoria || 'Selecione…';
    // Texto livre: sem régua, para a coluna não mudar de largura a cada tecla.
    if (coluna === 'subcategoria') return c.categoria === 'Outro' ? '' : c.subcategoria || '';
    if (coluna === 'orcamento') {
      const t = this.tipologiasCatalogo.find((x) => Number(x.id) === Number(c.permuta_tipologia_id));
      return t ? t.nome || `Tipologia ${t.id}` : 'Tipologia…';
    }
    if (this._regime(c) === 'sem_cronograma' || this._regime(c) === 'fixo_obra') return '';
    if (c.fase_ancora_id) return this._faseDaLinha(c)?.nome || 'Fase';
    return EVENTOS_ANCORA.find((ev) => ev.valor === (c.cronograma_evento || 'customizado'))?.rotulo ?? '';
  }

  private _faseDaLinha(c: any): any {
    if (!c.fase_ancora_id || ['sem_cronograma', 'fixo_obra'].includes(this._regime(c))) return undefined;
    return this.fasesCronograma.find((f) => Number(f.id) === Number(c.fase_ancora_id));
  }

  /** Nome digitado que o campo pode mostrar em parte: vai inteiro no `title` (#1165). */
  private _nomeInteiro(coluna: string, c: any): string {
    if (coluna === 'subcategoria') return c.categoria === 'Outro' ? c.subcategoria || '' : '';
    if (coluna === 'orcamento') return ePermutaFisica(c) && c.permuta_tipologia_id ? this._opcaoEscolhida(coluna, c) : '';
    if (coluna === 'cronograma') return this._faseDaLinha(c)?.nome || '';
    if (coluna !== 'distribuicao' || !c.curva_id) return '';
    return this.curvas.find((k) => Number(k.id) === Number(c.curva_id))?.nome ?? '';
  }

  /** Leva ao rascunho o que mudou no imposto; quem grava é o "Salvar alterações". */
  private _mudarImposto(form: FormImposto) {
    const antes = patchImpostoAvancado(this.impostoSalvo);
    for (const [campo, valor] of Object.entries(patchImpostoAvancado(form))) {
      this.rascunho.mudar(
        { tipo: 'parametros', id: REGISTRO_UNICO, rotulo: ROTULO_CAMPO_IMPOSTO[campo] },
        campo, valor, antes[campo as keyof typeof antes]);
    }
  }

  // Cria as linhas padrão (de todos os grupos) do estudo que não tem nenhuma linha.
  // Corretagem nasce sem âncora de cronograma: quem manda no seu calendário é a
  // absorção das vendas, resolvida no motor (#121).
  //
  // #802: single-flight por estudo (`semeaduraEmVoo`) + reconsulta do servidor
  // antes de criar — a lista local foi carregada antes, e outra instância pode
  // ter semeado nesse intervalo.
  private async _garantirLinhasObrigatorias() {
    const estudoId = this.estudo.id;
    let voo = semeaduraEmVoo.get(estudoId);
    if (!voo) {
      voo = semearObrigatorias(estudoId, this.custosSalvos).finally(() => semeaduraEmVoo.delete(estudoId));
      semeaduraEmVoo.set(estudoId, voo);
    }
    let custos: any[];
    try {
      custos = await voo;
    } catch (e: any) {
      // Gravação que falhou, e não leitura: os custos foram lidos, e a tela segue com eles.
      if (this.estudo?.id === estudoId) {
        urbiVerso.notificar(`As linhas padrão de custo não foram criadas. ${e?.message || ''}`.trim(), 'erro');
      }
      return;
    }
    if (this.estudo?.id !== estudoId) return;
    // Mescla por `id` em vez de substituir: o voo pode ser de OUTRA instância,
    // e uma linha que esta já tinha (ou criou no intervalo) não pode sumir.
    const novas = custos.filter((c) => !this.custosSalvos.some((atual) => atual.id === c.id));
    if (novas.length > 0) this.custosSalvos = [...this.custosSalvos, ...novas];
  }

  private async _adicionar(g: Grupo) {
    const estudoId = this.estudo.id;
    const avisar = avisoDoEstudo(this);
    try {
      const res = avisarSeGravou(this, ['custos'], await criarCustoAvancado(estudoId, {
        grupo: g.id,
        cronograma_evento: g.eventoPadrao,
        ordem: this.custos.filter((c) => c.grupo === g.id).length,
      }));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao criar custo', 'erro'); return; }
      if (this.estudo?.id !== estudoId) return;
      this.custosSalvos = [...this.custosSalvos, res];
      avisar('Custo adicionado.', 'sucesso');
    } catch (e: any) {
      avisar(e?.message || 'Erro ao criar custo', 'erro');
    }
  }

  // Grandezas de ligação p/ conversão (do contexto já carregado). `receita` usa a
  // receita líquida real (VGL) — a mesma base que `resolverCustoTotal` aplica para
  // `pct_receita` —, então a conversão por badge e o Resultado ficam coerentes
  // entre si (#118). Sem receita definida, cai no VGV (fallback do motor).
  // `excluirId`: passe o id da linha sendo lida/convertida — sem isso, converter
  // ESSA MESMA linha PARA `pct_obra` a conta na própria base (ela só some do
  // filtro por unidade depois de trocada), e o % gravado diverge do que
  // a tela mostra a seguir. Todo chamador abaixo tem a linha `c` em mãos, então
  // passa `c.id` sempre — não há caso de conversão sem uma linha de origem.
  private _ctxConversao(excluirId?: number): CtxConversao {
    return {
      areaPrivativa: this.ctxCusto.areaPrivativaTotal,
      areaTerreno: this.ctxCusto.areaTerreno,
      vgv: this._vgvVendavel(),
      receita: this._receitaTotal(),
      // #514: mesma base que o motor usa para `pct_obra`.
      obra: this._totalObra(excluirId),
      recebido: this._receitaRecebida(),
      // `excluirId` pelo mesmo motivo do `pct_obra`: a linha que vai PARA
      // `pct_constr` ainda carrega a unidade antiga e entraria na própria base.
      construcao: totalConstrucaoCustos(this.custos,
        { ...this._ctxBase(), totalObra: this._totalObra(excluirId) }, excluirId),
    };
  }

  // Muda a categoria e, no mesmo conjunto, a unidade que ela não aceita.
  private _mudarCategoria(c: any, grupo: GrupoId, novaCategoria: string) {
    const dados: Record<string, any> = { categoria: novaCategoria, subcategoria: null };
    // A manutenção pós-obra só existe depois das chaves: a categoria já nasce
    // ancorada no evento Pós-obras. O deslocamento fino (ex.: um mês depois)
    // continua sendo Customizado, escolhido pelo usuário.
    if (novaCategoria === CATEGORIA_MANUTENCAO_POS_OBRA) {
      dados.cronograma_evento = 'pos_obra';
      dados.fase_ancora_id = null;
    }
    const unidAtual = c.orcamento_unidade || 'rs';
    const perm = this._unidsPerm(grupo, novaCategoria);
    // #442: este é o SEGUNDO escritor de `orcamento_unidade`, e tinha o mesmo
    // defeito da badge — trocava a unidade e deixava `orcamento_valor` como
    // estava. Caminho concreto: `diretos`/`Marketing & Publicidade` em `rs` com
    // R$ 300.000 passa a `Corretagem de vendas`, cuja única unidade permitida é
    // `pct_vgv`, e os 300.000 viravam "300.000 %". Mesma decisão, mesmo caminho.
    if (!perm.includes(unidAtual)) {
      Object.assign(dados,
        dadosDaTrocaDeUnidade(c, perm[0] ?? 'rs', CONV_UNIDADE, this._ctxConversao(c.id))
        ?? { orcamento_unidade: perm[0] ?? 'rs' });
    }
    this._mudar(c, dados);
  }

  private _valorCanonico(c: any): number | null {
    // Mesma coerção da troca de unidade (`numeroDaColuna`): antes daqui havia
    // duas, e elas DISCORDAVAM em coluna vazia — `Number('')` é 0 e finito, então
    // uma linha em branco virava R$ 0,00 num caminho e "sem valor" no outro.
    const salvo = numeroDaColuna(c.orcamento_valor_canonico);
    if (salvo !== null) return salvo;
    const valor = numeroDaColuna(c.orcamento_valor);
    if (valor === null) return null;
    return converterUnidade(CONV_UNIDADE[c.orcamento_unidade || 'rs'], CONV_UNIDADE.rs, valor, this._ctxConversao(c.id));
  }

  private _valorExibido(c: any): number | null {
    const canonico = this._valorCanonico(c);
    if (canonico === null) return null;
    return converterUnidade(CONV_UNIDADE.rs, CONV_UNIDADE[c.orcamento_unidade || 'rs'], canonico, this._ctxConversao(c.id));
  }

  private _editarOrcamento(c: any, valor: number | null) {
    const unidade = c.orcamento_unidade || 'rs';
    const canonico = valor === null ? null
      : converterUnidade(CONV_UNIDADE[unidade], CONV_UNIDADE.rs, Number(valor), this._ctxConversao(c.id));
    // Edição consciente: o campo antigo recebe exatamente o que foi digitado, na
    // unidade ativa. A badge tem regra própria — ver `_trocarUnidade`.
    this._mudar(c, { orcamento_valor: valor, orcamento_valor_canonico: canonico });
  }

  // #442: a badge troca a unidade E acerta o campo legado, que antes ficava
  // congelado na unidade ANTIGA. A decisão inteira — inclusive a fiação — mora
  // em `dadosDaTrocaDeUnidade`, pura e testada; aqui só se despacha.
  private _trocarUnidade(c: any, nova: string) {
    if (!this.editavel) return;
    const dados = dadosDaTrocaDeUnidade(c, nova, CONV_UNIDADE, this._ctxConversao(c.id));
    if (dados) this._mudar(c, dados);
  }

  /** Como o aviso de falha chama a linha: "Preço, Permuta física (Terreno)". */
  private _rotuloDaLinha(c: any): string {
    const nome = [c.categoria || 'Custo sem categoria', c.subcategoria].filter(Boolean).join(', ');
    return `${nome} (${GRUPOS.find((g) => g.id === c.grupo)?.curto ?? 'Custos'})`;
  }

  /**
   * Leva uma edição ao rascunho; quem grava é o "Salvar alterações". `dados` é o
   * conjunto inteiro que a regra muda (a categoria e o evento, a unidade e o valor),
   * e vai todo num pedido só.
   */
  private _mudar(c: any, dados: Record<string, any>) {
    const salva = this._salva(c.id);
    if (!this.editavel || !salva) return;
    const id = Number(c.id);
    const nova = { ...c, ...dados };
    // Valor, unidade e o equivalente em R$ andam juntos: de volta à unidade e ao número
    // que a tela mostrava, os três voltam ao que está gravado. Percentual de base ainda zero
    // não tem o que mostrar: aí vale o número digitado.
    if ('orcamento_valor' in dados || 'orcamento_unidade' in dados) {
      const campos = ['orcamento_valor', 'orcamento_valor_canonico', 'orcamento_unidade'];
      const mostra = (l: any) => { const v = this._valorExibido(l) ?? numeroDaColuna(l.orcamento_valor); return v === null ? null : v.toFixed(CASAS_DECIMAIS_MONETARIAS); };
      if ((nova.orcamento_unidade || 'rs') === (salva.orcamento_unidade || 'rs') && mostra(nova) === mostra(salva)) {
        dados = { ...dados, ...Object.fromEntries(campos.map((k) => [k, salva[k]])) };
      }
    }
    // Presa a uma âncora, a linha não tem início nem duração próprios; fora da permuta
    // física, não tem tipologia. O que estava digitado neles não vale mais.
    const semUso = [
      ...(nova.fase_ancora_id || (nova.cronograma_evento || 'customizado') !== 'customizado' ? ['inicio_mes', 'duracao_meses'] : []),
      ...(ePermutaFisica(nova) ? [] : ['permuta_tipologia_id', 'permuta_quantidade']),
    ];
    this.rascunho.descartar('custo', id, semUso);
    for (const [campo, valor] of Object.entries(dados)) {
      this.rascunho.mudar({ tipo: 'custo', id, rotulo: this._rotuloDaLinha(salva) }, campo, valor, salva[campo] ?? SEM_VALOR[campo]);
    }
  }

  private _renderConfirmRemover(): TemplateResult {
    const c = this.removerAlvo;
    return html`
      <urbi-modal title="Remover custo" maxWidth="420px" @urbi-modal:close=${() => this.removerAlvo = null}>
        <p>Remover o custo <strong>${c.categoria || 'sem categoria'}${c.subcategoria ? ` — ${c.subcategoria}` : ''}</strong>?</p>
        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.removerAlvo = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemocao}>Remover</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _confirmarRemocao = async () => {
    const c = this.removerAlvo;
    const avisar = avisoDoEstudo(this);
    this.removerAlvo = null;
    try {
      const res = avisarSeGravou(this, ['custos'], await removerCustoAvancado(this.estudo.id, c.id));
      if (res?.erro) { avisar(res.mensagem || 'Erro ao remover', 'erro'); return; }
    } catch (e: any) {
      // Outra pessoa já tinha removido: a linha sai daqui também.
      if (!sumiu('custo', e?.codigo)) { avisar(e?.message || 'Erro ao remover', 'erro'); return; }
    }
    this._removidas.add(Number(c.id));
    this.custosSalvos = this.custosSalvos.filter((x) => x.id !== c.id);
    this.rascunho.esquecer('custo', Number(c.id));
    avisar('Custo removido.', 'sucesso');
  };
}

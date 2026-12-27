import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { avisoLeitura, botaoTentarDeNovo, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { customElement, state, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { STATUS_LABEL, TIPO_LABEL, NIVEL_LABEL, COR_STATUS } from './viab-shared.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtNum, fmtM2 } from './viab-format.js';
import { calcularProforma } from './proforma.js';
import { calcularFluxo, linhasReceitaComPermutaReservada, type FluxoConfig } from './fluxo-caixa-motor.js';
import { areaPrivativaTotalLinhas, areaVendavelTotalLinhas, impostoDoEstudoAvancado } from './fluxo-shared.js';
import { proformaAvancado } from './proforma-avancado.js';
import { podeCriarEstudo, nomeDoEstudo } from './estudo-status.js';
import { LARGURA_LADO_A_LADO, avisoDeFalha, cartaoEstudo, menuDoEstudo, totalDoFiltro, type ItemMenu, type ResumoDoCartao } from './estudo-cartao.js';
import {
  urbiVerso, listarEstudos, criarEstudo, duplicarEstudo, removerEstudo, transicaoStatus,
  listarGlebasNucleo, listarLotesNucleo, listarParcelamentosNucleo, listarLoteParametros, salvarLoteParametros, importarLoteParametros,
  listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  buscarCronogramaAvancado, buscarParametrosAvancado, listarFundingOperacoes,
  vincularImovel, atualizarEstudo, listarEmpresas, marcarSituacaoTerreno, voltarSituacaoAoAutomatico,
} from './viabilidade-api.js';
import {
  coletarPaginas, idsParcelamentosRegularizacao, loteForaDaRegularizacao, filtrarTerrenos, estudosDoTerreno,
} from './terrenos-nucleo.js';
import {
  indexarParametros, MAX_ITENS_IMPORTACAO, statusVinculo, registrosOrfaos, ROTULO_STATUS, paraNumero, areaMaxConstruida, type LoteNucleo, type StatusVinculo,
} from './lote-parametros.js';
import {
  avisoDoAutor, lerSituacoesDosTerrenos, ROTULO_SITUACAO, seloSituacao, situacaoDe, textoSemAcesso, type SituacaoDoTerreno, type Situacoes,
} from './terrenos-situacao.js';
import './tela-lote-parametros.js';
import './tela-situacao-terreno.js';
import './tela-lote-parametros-importar.js';
import { chaveDaEmpresa, LIMITE_NO_FILTRO, nomeCurto, opcoesDeFiltro, type Empresa } from './empresas.js';
import './tela-empresas.js';
import './viabilidade-config-benchmarks.js';
import './viabilidade-config-curvas.js';
import './viabilidade-config-mercado.js';
import { areaDoTerreno, coeficientesDoTerreno, imovelDoTerreno, textoDasFaltas, ufDoTerreno } from './terreno-estudo.js';
import { lerImoveisDoTerreno } from './terreno-leitura.js';

/**
 * As grandezas que a listagem mostra, prontas — as mesmas que a sub-aba Proforma
 * do estudo mostra, para a tabela nunca contar história diferente da tela.
 *
 * `areaLiquidaVenda` e `roiPct` entraram com o Painel de estudos. As duas saem
 * da MESMA definição nos dois níveis, o que é o ponto: coluna que compara
 * Preliminar com Avançado precisa comparar a mesma conta.
 *   - `areaLiquidaVenda` (#677) = a área VENDÁVEL, convenção C1
 *     (`referencia/padrao-incorporacao.md:3095`, "só a fechada é
 *     vendável"): no Loteamento, a ALV da cascata (`proforma.ts`); na
 *     Incorporação Preliminar, `area_pvt_r_fechada + area_pvt_nr_fechada`
 *     (exclui as parcelas abertas); no Avançado, o helper irmão
 *     `areaVendavelTotalLinhas` (`fluxo-shared.ts`), que tira as unidades da
 *     permuta física — `areaPrivativaTotalLinhas` as mantém, por ser base de
 *     custo.
 *   - `roiPct` = resultado / (custo direto + indireto) × 100 — a fórmula do
 *     Preliminar, aplicada às séries do Avançado.
 */
export interface ResumoListagem {
  vgv: number;
  resultado: number;
  margemPct: number;
  areaLiquidaVenda: number;
  /**
   * #611: `null` quando o denominador não existe (`investimentoTotal <= 0`).
   * NÃO é `number` com fallback: ver o comentário do call site em
   * `resumoListagem`, que explica por que o `?? 0` daqui foi um defeito.
   */
  roiPct: number | null;
}

/** Busca do Painel: sem acento e sem maiúscula ("agua" acha "Água Branca"). */
export function semAcento(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * #578: filtro da listagem de Estudos, SEM segmentação por autor. Até este PR
 * a tabela escondia estudo de outros membros da equipe atrás do chip "Meus
 * estudos" (o padrão ao abrir a aba); o pedido do autor foi literal — "Tirar
 * isso e deixar como estava antes, sempre mostra a tabela com os estudos
 * direto". `GET /estudos` (`backend/rotas/estudos.ts:560-615`) já resolve
 * QUEM enxerga cada linha por membership; o recorte por autor era uma
 * segunda peneira só do cliente, por cima disso — removê-la não expõe nada
 * que o backend não tivesse mandado, só para de esconder o que ele mandou.
 * A regra transversal da leva (Rodada 10, 2026-08-26) é que a mudança vale
 * para estudo JÁ PERSISTIDO: não há coluna nova nem migração aqui, então todo
 * estudo existente já sai visível assim que este filtro deixa de aplicar
 * `autor_id`. Pura e exportada pelo mesmo motivo de
 * `resumoListagem`: prova de mutação sem montar o componente Lit.
 */
export function linhasEstudosFiltradas(
  estudos: any[],
  filtros: { tipo?: string; status?: string; empresa?: string; busca?: string },
  mostrarArquivados: boolean,
): any[] {
  const termo = semAcento(filtros.busca ?? '').trim();
  return estudos.filter((e) =>
    (!termo || semAcento(String(e.nome || '')).includes(termo)) &&
    (!filtros.tipo || e.tipo_empreendimento === filtros.tipo) &&
    (!filtros.status || e.status === filtros.status) &&
    (!filtros.empresa || chaveDaEmpresa(e.empresa_id) === filtros.empresa) &&
    // Arquivado é o estado "fora do radar": some da lista a menos que o botão
    // de arquivados esteja ligado. Filtrar por status "Arquivado" no seletor
    // continua funcionando — quem pediu explicitamente quer ver.
    (mostrarArquivados || filtros.status === 'arquivado' || e.status !== 'arquivado'));
}

/**
 * #406: um estudo Avançado não tem os campos fixos que `calcularProforma`
 * (motor do Preliminar) lê — por isso a listagem mostrava "—" em VGV,
 * Resultado e Margem para todo estudo Avançado, mesmo com os números prontos
 * na sub-aba Proforma. `calculosAvancado` é preenchido de forma assíncrona
 * (`_calcularUmAvancado`, cálculo pesado — várias chamadas de API + motor),
 * então esta função tem TRÊS desfechos possíveis para um estudo Avançado,
 * não dois:
 *
 *   - a chave está ausente do mapa → ainda não terminou de calcular;
 *   - a chave é `'indisponivel'` → calculou e deu erro, ou não há receita
 *     modelada (`vgv <= 0`, mesmo guard do Preliminar);
 *   - a chave tem o resultado → pronto para exibir.
 *
 * Pura e exportada para ter teste sem precisar montar o componente Lit —
 * mesmo padrão de `linhasFinanciaveisPadrao`/`instrumentoDeRegistro` em
 * `capital-stack-motor.ts`: a lógica de decisão fica testável, a tela só
 * consome o resultado.
 */
export function resumoListagem(
  linha: any,
  calculosAvancado: Record<number, ResumoListagem | 'indisponivel'>,
): ResumoListagem | null | 'carregando' {
  if (linha.nivel_analise === 'avancado') {
    const calc = calculosAvancado[linha.id];
    if (calc === undefined) return 'carregando';
    if (calc === 'indisponivel') return null;
    return calc.vgv > 0 ? calc : null;
  }
  const p = calcularProforma(linha);
  return p.vgv > 0
    ? {
        vgv: p.vgv,
        resultado: p.resultado,
        // #571: `margemLiquidaPct` só é `null` quando `vgv <= 0` — o `? :`
        // acima já garante `p.vgv > 0` aqui, então o `?? 0` é só para o
        // typechecker (que não relaciona os dois campos); nunca dispara.
        margemPct: p.margemLiquidaPct ?? 0,
        // #677: `p.areaVendavel` já resolve por tipo dentro do motor — a ALV da
        // cascata no Loteamento, as parcelas fechadas na Incorporação. A tela
        // não tem (e não pode ter) uma segunda opinião sobre qual é a base.
        areaLiquidaVenda: p.areaVendavel,
        // #611: `roiPct` é `null` quando `investimentoTotal <= 0`, e aqui ele
        // PASSA DIRETO — sem `?? 0`.
        //
        // ⚠️ Este call site já teve `p.roiPct ?? 0`, justificado como "a MESMA
        // convenção que `margemPct` usa acima". A justificativa era FALSA, e a
        // diferença é o PREDICADO, não a forma do código: o `? :` desta função
        // testa `p.vgv > 0`, que é exatamente a condição de `margemLiquidaPct`
        // (daí o `?? 0` dela nunca disparar) — mas NÃO diz nada sobre
        // `investimentoTotal`, que é o denominador do ROI e grandeza ortogonal
        // ao VGV.
        //
        // Medido: catálogo precificado e nenhum campo de custo preenchido — o
        // estado default de um estudo recém-criado, porque a receita entra
        // antes do orçamento — dá `vgv = 10.000.000` e `investimentoTotal = 0`.
        // A linha passava a guarda e o Painel publicava `0,0%`: um ROI medido
        // que não foi medido, justamente nos estudos novos, que aparecem no
        // topo da lista.
        roiPct: p.roiPct,
      }
    : null;
}

const ROTULO_TIPO_TERRENO: Record<string, string> = { gleba: 'Gleba', lote: 'Lote' };
const nomeTerreno = (t: any): string => t.id_legivel || `#${t.id}`;
const areaTerreno = (t: any): string => `${fmtNum(Number(t.area) || 0)} m²`;

@customElement('viab-tela-dashboard')
export class ViabTelaDashboard extends LitElement {
  // BUG7-16: 'curvas' — dupla exposição igual ao Benchmark (aba de topo aqui +
  // telas_config.curvas em Admin → Apps, inalterado).
  // #437: 'regioes' — dupla exposição igual a Benchmark e Curvas (aba de topo
  // aqui + telas_config.mercado_regioes em Admin → Apps, inalterado).
  @property({ type: String }) aba: 'estudos' | 'empresas' | 'terrenos' | 'benchmark' | 'curvas' | 'regioes' = 'estudos';

  /** O terreno que a rota pede para abrir na aba Terrenos. */
  @property({ attribute: false }) terrenoId: number | null = null;

  @state() private estudos: any[] = [];
  @state() private falhaEstudos: FalhaLeitura | null = null;
  /** As Empresas, para o nome no cartão e o filtro. `null` = ainda não lidas. */
  @state() private empresas: Empresa[] | null = null;
  @state() private falhaEmpresas: FalhaLeitura | null = null;
  private _cargaEmpresas = 0;
  /** O motivo da última leitura de números que falhou, para o aviso que conta quantos ficaram sem. */
  private _motivoNumeros = '';
  // #406: VGV/Resultado/Margem dos estudos Avançados, preenchidos sob demanda
  // (não bloqueia o primeiro render da lista — os cartões Preliminar aparecem
  // na hora, os Avançados mostram "…" até o próprio cálculo resolver).
  @state() private calculosAvancado: Record<number, ResumoListagem | 'indisponivel'> = {};
  /** Dos `'indisponivel'`, os que foram lidos e falharam na conta: recarregar não resolve. */
  private readonly _falhaDeCalculo = new Set<number>();
  @state() private carregando = true;
  @state() private filtros: Record<string, string> = {};
  /** Arquivado sai da lista por padrão — é o estado "fora do radar". */
  @state() private mostrarArquivados = false;
  @state() private statusEmCurso: number | null = null;
  @state() private mostrarForm = false;
  @state() private form: Record<string, any> = {};
  @state() private salvando = false;
  /** O que fazer com o item escolhido no menu aberto (há um só `urbi-menu-contexto` na tela). */
  private _aoEscolher: ((id: string) => void) | null = null;
  /** A leitura de `/estudos` mais recente: a resposta de uma anterior, da lista ou de um cálculo, é descartada. */
  private _carga = 0;
  /** Lista estreita: os números de cada cartão ficam abaixo do nome. */
  @state() private empilhado = false;
  /** Mede a linha de filtros, que tem a largura da lista e cuja altura não depende dos cartões. */
  private _medidor: ResizeObserver | null = null;
  private _medida: Element | null = null;
  @state() private formErro = '';
  @state() private removerAlvo: any = null;
  @state() private terrenos: any[] = [];
  @state() private filtroTerreno = '';
  @state() private buscaTerreno = '';
  /** Terreno mostrado no painel de detalhe da aba Terrenos. */
  @state() private terrenoSel: { id: number; _tipo: string } | null = null;
  /** Estudos que a pessoa acessa, com os imóveis de cada um. `null` = ainda não lidos (só se lê ao selecionar um terreno). */
  @state() private estudosTerreno: any[] | null = null;
  @state() private falhaEstudosTerreno: FalhaLeitura | null = null;
  private estudosTerrenoSeq = 0;
  /** Situação de cada terreno. `null` = não lida: a coluna mostra "—" e o filtro sai da tela. */
  @state() private situacoes: Situacoes | null = null;
  @state() private falhaSituacoes: FalhaLeitura | null = null;
  @state() private filtroSituacao = '';
  private situacoesSeq = 0;
  /** O terreno cuja janela de marcação está aberta. */
  @state() private marcando: any = null;
  /** O terreno cuja volta ao automático espera a confirmação. */
  @state() private desmarcando: any = null;
  @state() private situacaoSalvando = false;
  @state() private situacaoErro = '';
  /** A mesma largura em que a tabela de terrenos vira uma coluna só (o `multiline` do `urbi-tabela`). */
  private _telaEstreita: MediaQueryList | null = null;
  private _aoMudarLargura = () => this.requestUpdate();
  @state() private terrenosCarregando = false;
  @state() private terrenosDisponivel = true;
  @state() private terrenosMotivo = '';
  /** Vazio = regularização resolvida. Preenchido = lotes escondidos (fail-closed) e este é o motivo. */
  @state() private terrenosAvisoLotes = '';
  private terrenosCarregados = false;
  /** Cadastro do terreno no app, por id do imóvel (lote ou gleba) no módulo: tabela `lote_parametros`. */
  @state() private parametros = new Map<number, any>();
  /** Preenchido quando a leitura dos parâmetros falhou — a lista de terrenos segue valendo. */
  @state() private parametrosAviso = '';
  /** Lotes ATIVOS do módulo, sem o filtro de regularização: a importação casa contra todos. */
  @state() private lotesTodos: LoteNucleo[] = [];
  /** Lote ou gleba cuja janela de cadastro está aberta. */
  @state() private loteAberto: any = null;
  /** Um PUT (ou a importação) está em voo. Vive aqui, e não no modal, para sobreviver a ele sair da tela. */
  @state() private parametrosSalvando = false;
  @state() private parametrosErro = '';
  @state() private importarAberto = false;
  @state() private importarResumo: { ok: number; falhas: string[] } | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .form-campos { display: flex; flex-direction: column; gap: 12px; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
    .nivel-campo label { display: block; font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); margin-bottom: 6px; }
    .nivel-badges { display: flex; gap: 6px; }
    .nivel-apoio { margin-top: 6px; font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); }
  `];

  private readonly _abas = [
    { id: 'estudos', label: 'Estudos', icone: 'fa-solid fa-chart-line' },
    { id: 'empresas', label: 'Empresas', icone: 'fa-solid fa-building' },
    { id: 'terrenos', label: 'Terrenos', icone: 'fa-solid fa-map-location-dot' },
    { id: 'benchmark', label: 'Benchmark', icone: 'fa-solid fa-gauge-high' },
    { id: 'curvas', label: 'Curvas', icone: 'fa-solid fa-wave-square' },
    // O mesmo ícone que a própria tela usa (`viabilidade-config-mercado.ts:90`),
    // e distinto do `fa-map-location-dot` de Terrenos: duas abas de topo com o
    // mesmo ícone é exatamente o tipo de coisa que faz não achar a página.
    { id: 'regioes', label: 'Regiões monitoradas', icone: 'fa-solid fa-location-dot' },
  ];

  /** O título da página é o rótulo da aba aberta, lido da mesma lista que desenha as abas. */
  private get _tituloPagina(): string {
    return (this._abas.find((a) => a.id === this.aba) ?? this._abas[0]).label;
  }

  connectedCallback() {
    super.connectedCallback();
    this._telaEstreita ??= matchMedia('(max-width: 600px)');
    this._telaEstreita.addEventListener('change', this._aoMudarLargura);
    // A primeira carga é a de `updated()`: na primeira atualização `aba` conta como
    // mudada. Carregar aqui também lia `/estudos` duas vezes a cada abertura (e, no
    // Avançado, refazia cada cálculo). Só o elemento reconectado ao DOM, que não passa
    // por uma mudança de `aba`, carrega daqui. Nas outras abas, nada de estudos (#683).
    if (this.hasUpdated && this.aba === 'estudos') { this._carregar(); void this._carregarEmpresas(); }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._telaEstreita?.removeEventListener('change', this._aoMudarLargura);
    this._medidor?.disconnect();
    this._medida = null;
  }

  /** Passa a medir a linha de filtros que está na tela (ela some e volta com a aba). */
  private _medirLista() {
    const linha = this.renderRoot.querySelector('[data-campo="filtros"]');
    if (linha === this._medida) return;
    this._medidor ??= new ResizeObserver(([m]) => {
      const largura = m.contentRect.width;
      if (largura > 0) this.empilhado = largura < LARGURA_LADO_A_LADO;
    });
    this._medidor.disconnect();
    this._medida = linha;
    if (linha) this._medidor.observe(linha);
  }

  updated(changed: Map<string, unknown>) {
    this._medirLista();
    if (changed.has('aba') && this.aba === 'estudos') { this._carregar(); void this._carregarEmpresas(); }
    // Não recarrega com o PUT do modal em voo: o recarregamento zeraria `terrenoAberto` e o cache sob ele.
    // De volta à aba, os estudos do terreno selecionado são relidos: um vínculo pode ter mudado lá fora.
    if (changed.has('aba') && this.aba === 'terrenos' && this.terrenoSel) this._carregarEstudosTerreno();
    // A situação muda com os estudos, que mudam fora desta aba: é relida a cada entrada.
    if (changed.has('aba') && this.aba === 'terrenos') this._carregarSituacoes();
    if (changed.has('aba') && this.aba === 'terrenos' && !this.terrenosCarregados && !this.terrenosCarregando
      && !this.parametrosSalvando) this._carregarTerrenos();
    else if (changed.has('terrenoId') && this.aba === 'terrenos' && this.terrenosCarregados) this._abrirTerrenoDaRota();
  }

  // Glebas: todas. Lotes: todos que não são de regularização fundiária (`frontend/terrenos-nucleo.ts`).
  // Pagina tudo em 200 (teto do Núcleo) porque o corte é no cliente.
  private async _carregarTerrenos() {
    this.terrenosCarregando = true;
    this.terrenosDisponivel = true;
    this.terrenosMotivo = '';
    this.terrenosAvisoLotes = '';
    this.parametrosAviso = '';
    this.loteAberto = null;
    this.parametrosErro = '';
    try {
      const POR = 200;
      // Não derruba a aba: sem os parâmetros a lista de terrenos continua valendo.
      // Resposta que não é a lista nunca vira "lista vazia": o modal abriria em branco sobre um registro que existe.
      const parametrosP = listarLoteParametros()
        .then((r: any) => {
          if (r?.erro || !Array.isArray(r?.dados)) throw new Error(r?.mensagem || 'resposta inesperada');
          return indexarParametros(r.dados);
        })
        .catch((e: any) => {
          this.parametrosAviso = `não foi possível ler a localização e os parâmetros (${e?.message || 'indisponível'}).`;
          return new Map<number, any>();
        });
      const [glebas, lotes] = await Promise.all([
        coletarPaginas((p) => listarGlebasNucleo('', p, POR), POR),
        coletarPaginas((p) => listarLotesNucleo('', p, POR), POR),
      ]);
      let idsRegularizacao: Set<number> | null = null;
      // Falha de leitura (flag não concedida, rede) deixa `terrenosCarregados` falso: voltar à
      // aba tenta de novo, e conceder a permissão passa a valer sem recarregar o app.
      let falhaTransitoria = false;
      try {
        const parcelamentos = await coletarPaginas((p) => listarParcelamentosNucleo(p, POR), POR);
        idsRegularizacao = idsParcelamentosRegularizacao(parcelamentos);
      } catch (e: any) {
        falhaTransitoria = true;
        this.terrenosAvisoLotes = `não foi possível ler os parcelamentos (${e?.message || 'indisponível'}). `
          + 'Se a leitura não estiver liberada, um administrador a libera em Admin → Instaláveis → Apps → viabilidade → Núcleo.';
      }
      const g = glebas.map((o: any) => ({ ...o, _tipo: 'gleba' }));
      const l = lotes
        .filter((o: any) => loteForaDaRegularizacao(o, idsRegularizacao))
        .map((o: any) => ({ ...o, _tipo: 'lote' }));
      this.terrenos = [...g, ...l];
      this.lotesTodos = lotes.filter((o: any) => !o.removido_em) as LoteNucleo[];
      this.parametros = await parametrosP;
      // Falha ao ler os parâmetros também deixa a aba "não carregada": voltar a ela tenta de novo.
      this.terrenosCarregados = !falhaTransitoria && !this.parametrosAviso;
    } catch (e: any) {
      this.terrenosDisponivel = false;
      this.terrenosMotivo = e?.message || '';
    }
    this.terrenosCarregando = false;
    this._abrirTerrenoDaRota();
  }

  /** O atalho de um estudo (`/terrenos/{id}`) abre o terreno, uma vez, depois que a lista chega. */
  private _abrirTerrenoDaRota() {
    const id = this.terrenoId;
    if (id === null || !this.terrenosDisponivel) return;
    this.terrenoId = null;
    const terreno = this.terrenos.find((t) => Number(t.id) === id);
    if (terreno) void this._selecionarTerreno(terreno);
    else urbiVerso.notificar('Este terreno não aparece na lista de Terrenos.', 'alerta');
  }

  private async _carregarEstudosTerreno() {
    const seq = ++this.estudosTerrenoSeq;
    this.estudosTerreno = null;
    this.falhaEstudosTerreno = null;
    try {
      const res = await listarEstudos({});
      if (res?.erro || !Array.isArray(res?.dados)) throw new Error(res?.mensagem || 'resposta inesperada');
      if (seq === this.estudosTerrenoSeq) this.estudosTerreno = res.dados;
    } catch (e: any) {
      if (seq === this.estudosTerrenoSeq) this.falhaEstudosTerreno = falhaDe('os estudos deste terreno', e);
    }
  }

  private async _carregarSituacoes() {
    const seq = ++this.situacoesSeq;
    try {
      const lidas = await lerSituacoesDosTerrenos();
      if (seq !== this.situacoesSeq) return;
      this.situacoes = lidas;
      this.falhaSituacoes = null;
    } catch (e: any) {
      if (seq !== this.situacoesSeq) return;
      this.situacoes = null;
      this.falhaSituacoes = falhaDe('a situação dos terrenos', e);
    }
  }

  private _situacao(t: any): SituacaoDoTerreno | null { return situacaoDe(this.situacoes, t._tipo, t.id); }

  /** Marca ou desmarca e relê a situação, também quando falha: a resposta pode ter se perdido depois de gravar. */
  private async _gravarSituacao(gravar: () => Promise<any>): Promise<string> {
    this.situacaoSalvando = true;
    let falha = '';
    try {
      const r = await gravar();
      if (r?.erro) falha = r.mensagem || 'Não foi possível gravar a situação.';
    } catch (e: any) {
      falha = e?.message || 'Não foi possível gravar a situação.';
    }
    await this._carregarSituacoes();
    this.situacaoSalvando = false;
    return falha;
  }

  private async _marcarSituacao(dados: { situacao: string; observacao: string }) {
    if (this.situacaoSalvando) return;
    const t = this.marcando;
    this.situacaoErro = '';
    const falha = await this._gravarSituacao(() => marcarSituacaoTerreno(t._tipo, Number(t.id), dados));
    if (falha) { this.situacaoErro = falha; return; }
    this.marcando = null;
    urbiVerso.notificar('Situação marcada.', 'sucesso');
  }

  /** Só a janela de confirmação chama: o terreno é o que ela mostra. */
  private _voltarAoAutomatico = async () => {
    const t = this.desmarcando;
    if (!t || this.situacaoSalvando) return;
    this.situacaoErro = '';
    const falha = await this._gravarSituacao(() => voltarSituacaoAoAutomatico(t._tipo, Number(t.id)));
    // A releitura decide: sem a marca, a volta valeu mesmo que a resposta tenha se perdido.
    if (falha && this._situacao(t)?.manual !== false) { this.situacaoErro = falha; return; }
    this.desmarcando = null;
    urbiVerso.notificar('A situação voltou a seguir os estudos.', 'sucesso');
  };

  private _renderConfirmVoltar(t: any): TemplateResult {
    const s = this._situacao(t);
    const autor = avisoDoAutor(s, urbiVerso.usuario?.()?.id);
    const fechar = () => { if (!this.situacaoSalvando) this.desmarcando = null; };
    return html`
      <urbi-modal class="confirmar-volta" title="Voltar ao automático" maxWidth="440px" @urbi-modal:close=${fechar}>
        <div class="form-campos">
          <urbi-prosa data-campo="aviso">A marcação de <strong>${nomeTerreno(t)}</strong>${s && !s.observacao
            ? ' será apagada' : ' e a observação serão apagadas'}, e a situação volta a seguir os estudos.</urbi-prosa>
          ${autor ? html`<urbi-prosa data-campo="autor">${autor}</urbi-prosa>` : nothing}
          ${this.situacaoErro ? html`<urbi-banner variante="erro">${this.situacaoErro}</urbi-banner>` : nothing}
          <div class="form-acoes">
            <urbi-botao variante="fantasma" ?desabilitado=${this.situacaoSalvando} @click=${fechar}>Cancelar</urbi-botao>
            <urbi-botao variante="perigo" ?carregando=${this.situacaoSalvando} @click=${this._voltarAoAutomatico}>Apagar marcação</urbi-botao>
          </div>
        </div>
      </urbi-modal>`;
  }

  private async _selecionarTerreno(l: any) {
    if (l?.id == null) return;
    this.terrenoSel = { id: Number(l.id), _tipo: l._tipo };
    if (this.estudosTerreno == null) this._carregarEstudosTerreno();
    await this.updateComplete;
    // Empilhado (o corte do `urbi-2x1`), o detalhe fica abaixo da lista inteira: sem rolar até ele, o toque pareceria não fazer nada.
    if (matchMedia('(max-width: 900px)').matches) {
      this.renderRoot.querySelector('#detalhe-terreno')?.scrollIntoView({ block: 'start' });
    }
  }

  // O ciclo de salvamento do modal mora AQUI: se o modal sair da tela com o PUT em voo (troca de aba),
  // o cache `parametros` ainda é atualizado e reabrir mostra o valor gravado. Fechar e erro só valem
  // para o lote que foi salvo: se o usuário já abriu OUTRO, o resultado não toca o modal dele.
  private async _salvarParametros(d: { imovelId: number; corpo: Record<string, any> }) {
    if (this.parametrosSalvando) return;
    const mesmoLote = () => this.loteAberto != null && Number(this.loteAberto.id) === d.imovelId;
    this.parametrosSalvando = true;
    this.parametrosErro = '';
    let ambiguo = false;
    try {
      // `urbiVerso.api` LANÇA em erro. Só é recusa certa (nada gravado) o 4xx e a falha ao conferir o imóvel no
      // módulo, que vem antes da escrita. O resto pode ter gravado, mesmo com código: reinício da plataforma
      // (`PLATAFORMA_REINICIOU`), 5xx da rota, conexão perdida.
      const res = await salvarLoteParametros(d.imovelId, d.corpo).catch((e: any) => {
        const recusou = (e?.status >= 400 && e.status < 500) || /^MODULO_/.test(e?.codigo ?? '');
        if (!recusou) throw e;
        return { erro: true, codigo: e.codigo, mensagem: e.message };
      });
      if (res?.erro || res?.imovel_nucleo_id == null) {
        // INVARIANTE: o servidor viu o registro diferente do que o modal viu. O cache está velho: relê, fecha o
        // modal (reabrir mostra o valor atual) e avisa, em vez de deixar a pessoa salvar contra a mesma base velha.
        if (res?.codigo === 'INVARIANTE') {
          urbiVerso.notificar(res?.mensagem || 'O terreno foi alterado por outra pessoa.', 'alerta');
          if (mesmoLote()) this.loteAberto = null;
          ambiguo = true;
          return;
        }
        if (mesmoLote()) this.parametrosErro = res?.mensagem || 'Erro ao salvar';
        // Resposta de erro do servidor (400/403/…) não gravou nada; resposta sem corpo reconhecível pode ter.
        ambiguo = !res?.erro;
        return;
      }
      this.parametros = new Map(this.parametros).set(Number(res.imovel_nucleo_id), res);
      urbiVerso.notificar('Cadastro do terreno salvo.', 'sucesso');
      if (mesmoLote()) this.loteAberto = null;
    } catch (e: any) {
      if (mesmoLote()) this.parametrosErro = e?.message || 'Erro ao salvar';
      ambiguo = true; // a requisição pode ter gravado e a resposta se perdido
    } finally {
      // Salvamento ambíguo: reabrir o modal mostraria o registro de antes e um novo Salvar desfaria o que
      // ficou gravado. Relê o cache, e se não der, trata como importação: avisa e bloqueia a edição.
      if (ambiguo) await this._reler('o salvamento');
      this.parametrosSalvando = false;
    }
  }

  /** Relê os parâmetros; se falhar, o cache é desconhecido: aviso, edição bloqueada e aba recarrega ao voltar. */
  private async _reler(oque: string) {
    try {
      const atual = await listarLoteParametros();
      if (atual?.erro || !Array.isArray(atual?.dados)) throw new Error(atual?.mensagem || 'resposta inesperada');
      this.parametros = indexarParametros(atual.dados);
    } catch (e: any) {
      this.parametrosAviso = `${oque} pode ter gravado, mas a lista não pôde ser atualizada (${e?.message || 'indisponível'}).`;
      this.terrenosCarregados = false;
    }
  }

  // A importação segue a mesma regra: o Painel faz a requisição e relê os registros ao final, para o
  // cache refletir exatamente o que ficou gravado (inclusive o que foi atualizado em vez de criado).
  // O backend aceita até 300 lotes por chamada: uma planilha maior vai em blocos, e o resultado é o
  // conjunto de todos.
  private async _importarParametros(d: { itens: Record<string, any>[]; origem: string }) {
    if (this.parametrosSalvando) return;
    this.parametrosSalvando = true;
    this.parametrosErro = '';
    let enviou = false;
    const resultados: any[] = [];
    try {
      for (let i = 0; i < d.itens.length; i += MAX_ITENS_IMPORTACAO) {
        enviou = true;
        const res = await importarLoteParametros(d.itens.slice(i, i + MAX_ITENS_IMPORTACAO));
        if (res?.erro || !Array.isArray(res?.resultados)) {
          // Os blocos anteriores já foram gravados: o resumo diz quantos, e o erro explica o resto.
          this.parametrosErro = `${res?.mensagem || 'Erro ao importar'}${resultados.length ? ` (${resultados.filter((r) => r.ok).length} lote(s) de blocos anteriores já foram gravados)` : ''}`;
          break;
        }
        resultados.push(...res.resultados);
      }
      const falhas = resultados.filter((r) => !r.ok).map((r) => `lote ${r.imovel_nucleo_id}: ${r.erro}`);
      if (resultados.length > 0) this.importarResumo = { ok: resultados.length - falhas.length, falhas };
      if (this.importarResumo) {
        urbiVerso.notificar(`${this.importarResumo.ok} lote(s) importado(s).`, falhas.length || this.parametrosErro ? 'alerta' : 'sucesso');
      }
    } catch (e: any) {
      // Pedido rejeitado no meio: os blocos anteriores já foram gravados e o resumo precisa dizer quais.
      this.parametrosErro = e?.message || 'Erro ao importar';
      if (resultados.length > 0) {
        const falhas = resultados.filter((r) => !r.ok).map((r) => `lote ${r.imovel_nucleo_id}: ${r.erro}`);
        this.importarResumo = { ok: resultados.length - falhas.length, falhas };
        this.parametrosErro += ` (${this.importarResumo.ok} lote(s) de blocos anteriores já foram gravados)`;
      }
    } finally {
      // Qualquer pedido enviado pode ter gravado (inclusive um que falhou na volta): o cache é relido SEMPRE,
      // sucesso ou falha. Se a releitura falha, o cache é desconhecido e o modal NÃO pode editar sobre ele —
      // o próximo Salvar mandaria os valores antigos e desfaria o que já foi gravado.
      if (enviou) await this._reler('a importação');
      this.parametrosSalvando = false;
    }
  }

  private async _carregar() {
    const carga = ++this._carga;
    this.carregando = true;
    const res = await semLancar(listarEstudos({}));
    if (carga !== this._carga) return;
    this.carregando = false;
    if (!res || res.erro) {
      // A lista já lida fica, com os números dela: só o que ficou sem número é calculado de novo.
      console.error('Erro ao listar estudos:', res?.mensagem);
      this.falhaEstudos = falhaDe('os estudos', res);
    } else {
      this.falhaEstudos = null;
      this.estudos = res.dados || [];
      this.calculosAvancado = {};
    }
    this._calcularAvancados(carga);
  }

  /** Os nomes das Empresas. Falhou: a lista de estudos segue valendo, e os nomes já lidos ficam. */
  private async _carregarEmpresas(): Promise<void> {
    const carga = ++this._cargaEmpresas;
    const res = await semLancar(listarEmpresas());
    if (carga !== this._cargaEmpresas) return;
    if (res?.erro || !Array.isArray(res?.dados)) { this.falhaEmpresas = falhaDe('as Empresas', res); return; }
    this.falhaEmpresas = null;
    this.empresas = res.dados;
    // Empresa excluída enquanto era o filtro: a lista voltaria vazia sem dizer por quê.
    if (this.filtros.empresa && !(this.filtros.empresa in opcoesDeFiltro(res.dados))) this.filtros = { ...this.filtros, empresa: '' };
  }

  /** "Tentar de novo" dos números: relê só os estudos cuja leitura falhou. */
  private _tentarNumeros = () => {
    this.calculosAvancado = Object.fromEntries(Object.entries(this.calculosAvancado)
      .filter(([id, c]) => c !== 'indisponivel' || this._falhaDeCalculo.has(Number(id)))) as typeof this.calculosAvancado;
    return this._calcularAvancados(this._carga);
  };

  /**
   * #406: dispara o cálculo de VGV/Resultado/Margem de todo estudo Avançado
   * da página — em paralelo, sem bloquear `_carregar()`. `listarCurvas()` é
   * GLOBAL (não por estudo), então é buscada UMA vez aqui e compartilhada
   * entre todas as linhas, em vez de N vezes dentro de cada uma.
   */
  private async _calcularAvancados(carga: number) {
    const avancados = this.estudos.filter((e) => e.nivel_analise === 'avancado' && this.calculosAvancado[e.id] === undefined);
    if (avancados.length === 0) return;
    const curvasRes = await semLancar(listarCurvas());
    // `null`: as curvas não foram lidas. Não é o mesmo que "não há curva".
    const curvas = curvasRes && !curvasRes.erro ? (curvasRes.dados || []) : null;
    if (curvasRes?.mensagem) this._motivoNumeros = curvasRes.mensagem;
    await Promise.all(avancados.map((e) => this._calcularUmAvancado(e, curvas, carga)));
  }

  /**
   * Reproduz exatamente o caminho da aba Proforma do Resumo (`tela-resumo.ts`
   * `_aplicar`) — para que o número da listagem nunca divirja
   * do que o usuário vê ao abrir o estudo. Cada linha resolve de forma
   * independente: uma falha não derruba as demais.
   *
   * Resultado, Margem e ROI são os da Proforma, ANTES do funding (decisão do
   * dono: a mesma base em toda tela). As operações de Funding continuam sendo
   * lidas porque definem o PRAZO do fluxo (`operacoesFunding` do config), como
   * nas outras telas; nenhum valor delas entra nas colunas.
   */
  private async _calcularUmAvancado(estudo: any, curvas: any[] | null, carga: number) {
    let lido = false;
    try {
      const [receitas, custos, crono, params, operacoes] = await Promise.all([
        listarReceitasAvancado(estudo.id),
        listarCustosAvancado(estudo.id),
        buscarCronogramaAvancado(estudo.id),
        buscarParametrosAvancado(estudo.id),
        listarFundingOperacoes(estudo.id),
      ]);
      if (carga !== this._carga) return;
      // Falha na leitura das operações NÃO é "estudo sem funding": o prazo do
      // fluxo poderia sair mais curto que o da tela do estudo. Vira erro, e o
      // estudo cai no estado `indisponivel` do catch abaixo.
      if (operacoes?.erro) throw new Error(operacoes.mensagem || '');
      // O mesmo vale para as outras quatro: uma lista vazia no lugar da que
      // falhou daria um número plausível e errado.
      const ilegivel = [receitas, custos, crono, params].find((r) => !r || r.erro);
      if (ilegivel !== undefined) throw new Error(ilegivel?.mensagem || '');
      const ops = operacoes?.dados || [];
      const linhasReceita = receitas.dados || [];
      const linhasCusto = custos.dados || [];
      // Sem o cadastro de curvas, a linha de custo presa a uma curva seria
      // distribuída por igual. Quem não usa curva tem o número certo e segue.
      if (!curvas && linhasCusto.some((c: any) => c.curva_id != null)) throw new Error(this._motivoNumeros);
      const cronograma = crono.dados || [];
      const taxaDescontoAa = Number(params.taxa_desconto_aa ?? 12);
      const config: FluxoConfig = {
        dataInicio: params.data_inicio_projeto ?? null,
        taxaDescontoAa,
        cronograma,
        linhasReceita,
        linhasCusto,
        curvas: curvas ?? [],
        areaTerreno: areaDoTerreno(estudo),
        ret: impostoDoEstudoAvancado(params),
        // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
        // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
        // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
        jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
        // #446: o horizonte cobre a quitação das operações de funding.
        operacoesFunding: ops,
      };
      lido = true;
      const c = calcularFluxo(config);

      const p = proformaAvancado(c, areaPrivativaTotalLinhas(linhasReceita));
      // #677: área VENDÁVEL do Avançado (`areaVendavelTotalLinhas`), NUNCA
      // `areaPrivativaTotalLinhas` (usada acima só para `proformaAvancado`/custo).
      // Sem as unidades da permuta física (reservadas pelos Custos, como no
      // motor): a área líquida de venda é a do incorporador.
      const areaVendavel = areaVendavelTotalLinhas(linhasReceitaComPermutaReservada(linhasReceita, linhasCusto));
      // #427 — a EVI fecha com TRÊS leituras (Resultado / +Perm. Financ. /
      // +Permutas — ver `proforma-avancado.ts`). O Painel só declara UMA: esta
      // continua sendo `p.resultado`/`p.margemPct`, a leitura "= Resultado"
      // (sem permutas) — igual ao que já vale para o Preliminar
      // (`p.margemLiquidaPct` em `resumoListagem` acima). Não muda de valor.
      this.calculosAvancado = {
        ...this.calculosAvancado,
        [estudo.id]: {
          vgv: p.vgv,
          resultado: p.resultado,
          // #604: `margemPct` virou `number | null` (indefinido com Receita
          // Bruta ≤ 0). O `?? 0` aqui é a MESMA convenção que o Preliminar já
          // usa em `resumoListagem` acima, e pelo mesmo motivo: `resumoListagem`
          // devolve `null` — some do Painel — quando `calc.vgv <= 0`, então
          // esta linha nunca chega à tela com a base inválida. **O Painel não
          // muda de comportamento com esta issue.** Trocá-lo por "—" é decisão
          // de desenho de uma tabela compacta, e vale igualmente para o
          // Preliminar: fica fora desta issue, de propósito.
          margemPct: p.margemPct ?? 0,
          areaLiquidaVenda: areaVendavel,
          // #611: idem para o Avançado — `roiPct` passa DIRETO, sem `?? 0`,
          // pelo mesmo motivo do ramo Preliminar: a guarda `calc.vgv > 0` de
          // `resumoListagem` não diz nada sobre `investimentoTotal`.
          //
          // ⚠️ Note o CONTRASTE com `margemPct` logo acima, que MANTÉM o
          // `?? 0` e está certo em mantê-lo: o denominador dela é a Receita
          // Bruta, que a guarda de VGV de fato cobre. Dois campos vizinhos, a
          // mesma forma de código, garantias OPOSTAS — é por isso que "mesma
          // convenção" tem de ser conferida pelo predicado, nunca pela forma.
          roiPct: p.roiPct,
        },
      };
    } catch (e: any) {
      if (carga !== this._carga) return;
      if (!lido) this._motivoNumeros = e?.message || '';
      console.error(`Erro ao calcular VGV/Resultado/Margem do estudo ${estudo.id}:`, e);
      if (lido) this._falhaDeCalculo.add(estudo.id); else this._falhaDeCalculo.delete(estudo.id);
      this.calculosAvancado = { ...this.calculosAvancado, [estudo.id]: 'indisponivel' };
    }
  }

  render() {
    return html`
      <urbi-shell-page dashboard titulo=${this._tituloPagina}>
        <!-- Sem a lista, não se convida a criar: o estudo pode já existir. -->
        ${this.aba === 'estudos' && !this.falhaEstudos && this._podeCriar ? html`
          <urbi-botao
            slot="actions"
            variante="primario"
            icone="fa-solid fa-plus"
            @click=${this._abrirForm}
          >Novo estudo</urbi-botao>` : nothing}

        <urbi-abas
          expandir
          .abas=${this._abas}
          .ativa=${this.aba}
          @urbi:aba-selecionar=${(e: CustomEvent) => {
            const id = e.detail?.id;
            urbiVerso.navegarSub(
              id === 'terrenos' ? '/terrenos'
                : id === 'empresas' ? '/empresas'
                : id === 'benchmark' ? '/benchmarks'
                : id === 'curvas' ? '/curvas'
                : id === 'regioes' ? '/regioes'
                : '/');
          }}
        >
          <!-- #683: os 5 slots eram montados INCONDICIONALMENTE, mesma
               instância de ViabTelaDashboard para as 5 abas. Slot é projeção
               de light DOM: o filho existe assim que este componente
               renderiza, independente de qual aba urbi-abas mostra por
               dentro — então os 3 connectedCallback de
               viabilidade-config-benchmarks/curvas/mercado (cada um chama
               _carregar() sem guard nenhum) disparavam juntos, na primeira
               renderização, não só quando a aba correspondente é aberta.
               Gateado por this.aba, igual ao padrão já usado no slot
               actions acima — trocar de aba agora MONTA e DESMONTA o
               conteúdo (fetch lazy ao entrar). Os 3 JÁ TINHAM estado de
               formulário aberto (mostrarNovo/editando + campos, ex.
               viabilidade-config-curvas.ts) — a diferença é que antes esse
               estado SOBREVIVIA à troca de aba, porque o componente nunca
               desconectava (os 5 hospedeiros ficavam sempre montados); agora
               ele é perdido de verdade a cada desmontagem. É uma tela
               admin-only, o dado nunca foi persistido (reabrir e preencher
               de novo resolve), e nenhum dos 3 tem confirmação de descarte
               — registrado como tradeoff aceito, não como algo a proteger
               nesta issue. -->
          ${this.aba === 'estudos' ? html`
            <urbi-hospedeiro slot="estudos">${this._renderEstudos()}</urbi-hospedeiro>` : nothing}
          ${this.aba === 'empresas' ? html`
            <urbi-hospedeiro slot="empresas"><viab-tela-empresas></viab-tela-empresas></urbi-hospedeiro>` : nothing}
          ${this.aba === 'terrenos' ? html`
            <urbi-hospedeiro slot="terrenos">${this._renderTerrenos()}</urbi-hospedeiro>` : nothing}
          ${this.aba === 'benchmark' ? html`
          <urbi-hospedeiro slot="benchmark">
            <viabilidade-config-benchmarks
              .somenteLeitura=${urbiVerso.contexto()?.nivel !== 'admin'}
            ></viabilidade-config-benchmarks>
          </urbi-hospedeiro>` : nothing}
          ${this.aba === 'curvas' ? html`
          <urbi-hospedeiro slot="curvas">
            <viabilidade-config-curvas></viabilidade-config-curvas>
          </urbi-hospedeiro>` : nothing}
          ${this.aba === 'regioes' ? html`
          <urbi-hospedeiro slot="regioes">
            <viabilidade-config-mercado></viabilidade-config-mercado>
          </urbi-hospedeiro>` : nothing}
        </urbi-abas>
      </urbi-shell-page>

      ${this.aba === 'estudos' ? html`
        <urbi-menu-contexto
          @urbi:menu-escolha=${(e: CustomEvent) => this._aoEscolher?.(String(e.detail?.id ?? ''))}
        ></urbi-menu-contexto>` : nothing}
      ${this.mostrarForm ? this._renderForm() : nothing}
      ${this.removerAlvo ? this._renderConfirmRemover() : nothing}
    `;
  }

  /** Abre o menu da tela logo abaixo do botão que o chamou; ao fechar, o foco volta a ele. */
  private _abrirMenu(gatilho: HTMLElement, rotulo: string, itens: ItemMenu[], aoEscolher: (id: string) => void) {
    const menu = this.renderRoot.querySelector('urbi-menu-contexto') as
      (HTMLElement & { rotulo: string; abrirEm(x: number, y: number, itens: ItemMenu[]): void }) | null;
    if (!menu) return;
    const r = gatilho.getBoundingClientRect();
    this._aoEscolher = aoEscolher;
    menu.rotulo = rotulo;
    menu.abrirEm(r.left, r.bottom + 4, itens);
  }

  private _abrirEstudo(l: any) {
    if (l?.id) urbiVerso.navegarSub(`/detalhe/${l.id}`);
  }

  private _menuDoEstudo(gatilho: HTMLElement, l: any) {
    const itens = menuDoEstudo(l, this.statusEmCurso === l.id);
    this._abrirMenu(gatilho, `Ações de ${nomeDoEstudo(l)}`, itens, (id) => {
      // Só age o que o menu ofereceu habilitado a esta pessoa.
      if (!itens.some((i) => i.id === id && !i.desabilitado && !i.separador)) return;
      if (id === 'abrir') this._abrirEstudo(l);
      else if (id === 'duplicar') this._duplicar(l.id);
      else if (id === 'remover') this.removerAlvo = l;
      else if (id.startsWith('status:')) this._mudarStatus(l, id.slice('status:'.length));
    });
  }

  /** Um filtro da linha: botão com a escolha atual no rótulo, e as opções no menu da tela. */
  private _renderFiltro(chave: 'tipo' | 'status' | 'empresa', rotulo: string, todos: string, opcoes: Record<string, string>, extras: ItemMenu[] = [], sufixo = '') {
    const atual = this.filtros[chave] ?? '';
    const marca = (id: string) => (id === atual ? 'fa-solid fa-check' : 'fa-solid');
    const itens: ItemMenu[] = [
      { id: '', rotulo: todos, icone: marca('') },
      ...Object.entries(opcoes).map(([id, r]) => ({ id, rotulo: r, icone: marca(id) })),
      ...extras,
    ];
    const escolha = opcoes[atual] ?? atual;
    return html`
      <urbi-botao data-filtro=${chave} title=${atual ? `${rotulo}: ${escolha}` : `Filtrar por ${rotulo.toLowerCase()}`} variante="secundario" icone="fa-solid fa-filter"
        @click=${(e: Event) => this._abrirMenu(e.currentTarget as HTMLElement, `Filtrar por ${rotulo.toLowerCase()}`, itens, (id) => {
          if (id === 'arquivados') this.mostrarArquivados = !this.mostrarArquivados;
          else this.filtros = { ...this.filtros, [chave]: id };
        })}
      >${rotulo}${atual ? `: ${nomeCurto(escolha, LIMITE_NO_FILTRO)}` : ''}${sufixo}</urbi-botao>`;
  }

  /** Selo de status: só informa. O status muda pelas transições do menu "⋯", que seguem a alçada do servidor. */
  private _renderStatus(l: any) {
    const cor = COR_STATUS[l.status] ?? 'padrao';
    const rotulo = STATUS_LABEL[l.status] || l.status;
    return html`<urbi-badge cor=${cor}>${rotulo}</urbi-badge>`;
  }

  private async _mudarStatus(l: any, novo: string) {
    if (!novo || novo === l.status) return;
    this.statusEmCurso = l.id;
    const anterior = l.status;
    try {
      await transicaoStatus(l.id, novo);
      this.estudos = this.estudos.map((e) => (e.id === l.id ? { ...e, status: novo } : e));
      urbiVerso.notificar(`Status de "${nomeDoEstudo(l)}" agora é ${STATUS_LABEL[novo] || novo}.`, 'sucesso');
    } catch (e: any) {
      // O backend recusou (transição inválida ou falta de alçada). A linha volta
      // ao que era — sem isso o select ficaria mostrando um estado que o servidor
      // não tem, que é pior que a recusa.
      this.estudos = this.estudos.map((x) => (x.id === l.id ? { ...x, status: anterior } : x));
      urbiVerso.notificar(e?.message || 'Não foi possível mudar o status desse estudo.', 'erro');
    }
    this.statusEmCurso = null;
  }

  private _linhasFiltradas() {
    return linhasEstudosFiltradas(this.estudos, this.filtros, this.mostrarArquivados);
  }

  private _renderEstudos(): TemplateResult {
    const tentar = () => this._carregar();
    if (this.falhaEstudos && this.estudos.length === 0) return avisoLeitura(this.falhaEstudos, tentar);
    // A releitura depois de uma ação mantém a lista na tela: a página não salta.
    const primeiraCarga = this.carregando && this.estudos.length === 0;
    const linhas = this._linhasFiltradas().map((l) => ({ l, r: resumoListagem(l, this.calculosAvancado) as ResumoDoCartao }));
    const buscando = !!(this.filtros.busca || this.filtros.tipo || this.filtros.status || this.filtros.empresa);
    const total = totalDoFiltro(linhas.map((x) => x.r));
    const falhos = linhas.filter(({ l }) => this.calculosAvancado[l.id] === 'indisponivel');
    const deCalculo = falhos.filter(({ l }) => this._falhaDeCalculo.has(l.id)).length;
    const deLeitura = falhos.length - deCalculo;
    const falha = avisoDeFalha(deLeitura, deCalculo, this._motivoNumeros);
    const comEmpresas = (this.empresas?.length ?? 0) > 0;
    const arquivados = this.mostrarArquivados ? 0 : this.estudos.filter((e) => e.status === 'arquivado').length;
    return html`
      ${this.falhaEstudos ? avisoLeitura(this.falhaEstudos, tentar, LEITURA_ANTERIOR) : nothing}
      ${this.falhaEmpresas ? avisoLeitura(this.falhaEmpresas, () => this._carregarEmpresas(),
        this.empresas ? 'Os nomes na tela são os da última leitura.' : 'A Empresa de cada estudo e o filtro por Empresa não aparecem.') : nothing}
      <urbi-linha quebrar justificar="entre" gap="12px" data-campo="filtros">
        <urbi-linha quebrar gap="12px">
          <urbi-input
            icone="fa-solid fa-magnifying-glass"
            placeholder="Buscar estudo"
            .valor=${this.filtros.busca ?? ''}
            @urbi:input-change=${(e: CustomEvent) => { this.filtros = { ...this.filtros, busca: String(e.detail.valor ?? '') }; }}
          ></urbi-input>
          <urbi-linha quebrar gap="12px">
            ${this._renderFiltro('tipo', 'Tipo', 'Todos os tipos', TIPO_LABEL)}
            ${this._renderFiltro('status', 'Status', 'Todos os status', STATUS_LABEL, [
              { id: 'sep-arquivados', rotulo: '', separador: true },
              { id: 'arquivados', icone: 'fa-solid fa-box-archive', rotulo: this.mostrarArquivados ? 'Ocultar arquivados' : 'Mostrar arquivados' },
            ], this.mostrarArquivados ? ' (com arquivados)' : '')}
            ${comEmpresas ? this._renderFiltro('empresa', 'Empresa', 'Todas as Empresas', opcoesDeFiltro(this.empresas!)) : nothing}
          </urbi-linha>
        </urbi-linha>
        ${primeiraCarga ? nothing : html`
          <urbi-prosa papel="secundario" data-campo="total" title=${total.title}>${total.texto}</urbi-prosa>`}
      </urbi-linha>
      ${falha ? html`<urbi-banner variante="alerta" data-campo="falha">${falha}${deLeitura > 0 ? botaoTentarDeNovo(this._tentarNumeros) : nothing}</urbi-banner>` : nothing}
      ${primeiraCarga
        ? html`<urbi-loading mensagem="Carregando estudos..."></urbi-loading>`
        : linhas.length > 0 ? html`
          <urbi-stack role="list">
            ${repeat(linhas, ({ l }) => l.id, ({ l, r }) => cartaoEstudo(l, r, this.calculosAvancado[l.id] === 'indisponivel', {
              abrir: () => this._abrirEstudo(l),
              menu: (gatilho) => this._menuDoEstudo(gatilho, l),
            }, this.empilhado, this.empresas))}
          </urbi-stack>`
        : buscando ? html`<urbi-estado-vazio icone="fa-solid fa-magnifying-glass"
            mensagem="Nenhum estudo encontrado"
            submensagem="Nenhum estudo bate com a busca e os filtros. Limpe-os para ver a lista inteira."></urbi-estado-vazio>`
        : arquivados > 0 ? html`<urbi-estado-vazio icone="fa-solid fa-box-archive"
            mensagem="Só há estudos arquivados"
            submensagem="Use Status e “Mostrar arquivados” para ver a lista."></urbi-estado-vazio>`
        : html`<urbi-estado-vazio icone="fa-solid fa-chart-line"
            mensagem=${this._podeCriar ? 'Nenhum estudo ainda' : 'Nenhum estudo disponível para você'}
            submensagem=${this._podeCriar ? 'Clique em “Novo estudo” para criar o primeiro.' : ''}></urbi-estado-vazio>`}
    `;
  }

  /** Relê a aba Terrenos. Com um cadastro sendo gravado, espera: a releitura traria o valor de antes. */
  private _tentarTerrenos = () => { if (!this.parametrosSalvando) return this._carregarTerrenos(); };

  private _renderTerrenos(): TemplateResult {
    if (this.terrenosCarregando) {
      return html`<urbi-loading mensagem="Carregando imóveis do Núcleo..."></urbi-loading>`;
    }
    if (!this.terrenosDisponivel) {
      return html`
        <urbi-card titulo="Terrenos (via Núcleo)">
          ${avisoLeitura({ oQue: 'os imóveis do Núcleo', motivo: this.terrenosMotivo }, this._tentarTerrenos,
            'Se a leitura não estiver liberada, um administrador a libera em Admin → Instaláveis → Apps → viabilidade → Núcleo. '
            + 'Enquanto isso, cadastre o terreno no estudo pelo modo “Inserir novo”.')}
        </urbi-card>
      `;
    }
    // O tipo vai sob o nome: uma coluna a mais não cabe em meia tela.
    const tipo = (l: any) => html`<urbi-badge cor=${l._tipo === 'gleba' ? 'info' : 'padrao'}>${ROTULO_TIPO_TERRENO[l._tipo]}</urbi-badge>`;
    // O `multiline` mantém o alinhamento da coluna: empilhada, cada célula iria para um lado.
    const alinhar = (lado: 'direita' | 'centro') => (this._telaEstreita?.matches ? undefined : lado);
    const colunas = [
      {
        id: 'nome', label: 'Imóvel',
        // A tabela não tem estado de linha selecionada: o selo é o que marca o terreno do painel ao lado.
        render: (l: any) => (this._ehSelecionado(l)
          ? html`<urbi-linha quebrar><span>${nomeTerreno(l)}</span>${tipo(l)}<urbi-badge cor="sucesso">Selecionado</urbi-badge></urbi-linha>`
          : html`<urbi-linha quebrar><span>${nomeTerreno(l)}</span>${tipo(l)}</urbi-linha>`),
      },
      { id: 'area', label: 'Área', alinhamento: alinhar('direita'), valor: (l: any) => areaTerreno(l).replace(' ', '\u00a0') }, // o "m²" não cai sozinho para a linha de baixo
      // Meia tela não comporta os demais parâmetros sem rolar de lado: eles ficam no painel de detalhe.
      { id: 'coef_maximo', label: 'Coef. máx.', alinhamento: alinhar('direita'), valor: (l: any) => this._parametro(l, 'coef_maximo') },
      // Sem `colapsarMobile`: numa coluna só, ele põe as outras lado a lado no celular, e o nome do imóvel sai cortado.
      { id: 'situacao', label: 'Situação', render: (l: any) => this._celulaSituacao(l) },
      { id: 'vinculo', label: 'Vínculo', alinhamento: alinhar('centro'), render: (l: any) => this._vinculoLote(l) },
    ];
    const linhas = filtrarTerrenos(this.terrenos, this.filtroTerreno, this.buscaTerreno, this.parametros)
      .filter((t) => !this.situacoes || !this.filtroSituacao || this._situacao(t)?.situacao === this.filtroSituacao);
    const selecionado = this.terrenos.find((t) => this._ehSelecionado(t));
    const podeEditar = ['escrita', 'admin'].includes(urbiVerso.contexto()?.nivel ?? '');
    const orfaos = registrosOrfaos([...this.parametros.values()], [...this.lotesTodos, ...this.terrenos.filter((t) => t._tipo === 'gleba')]);
    return html`
      ${this.terrenosAvisoLotes ? html`
        <urbi-banner variante="alerta">
          Lotes ocultos: sem saber quais parcelamentos são de regularização fundiária, ${this.terrenosAvisoLotes}
          ${botaoTentarDeNovo(this._tentarTerrenos)}
        </urbi-banner>` : nothing}
      <urbi-linha quebrar alinhar="fim">
        <urbi-input
          icone="fa-solid fa-magnifying-glass"
          placeholder="Buscar terreno"
          label="Buscar terreno"
          .valor=${this.buscaTerreno}
          @urbi:input-change=${(e: CustomEvent) => { this.buscaTerreno = String(e.detail.valor ?? ''); }}
        ></urbi-input>
        <urbi-select
          label="Tipo de terreno"
          .valor=${this.filtroTerreno}
          .opcoes=${[
            { valor: '', rotulo: 'Todos os terrenos' },
            { valor: 'gleba', rotulo: 'Glebas' },
            { valor: 'lote', rotulo: 'Lotes' },
          ]}
          @urbi:select-change=${(e: CustomEvent) => { this.filtroTerreno = e.detail.valor; }}
        ></urbi-select>
        ${this.situacoes ? html`
          <urbi-select
            label="Situação"
            .valor=${this.filtroSituacao}
            .opcoes=${[
              { valor: '', rotulo: 'Todas as situações' },
              ...Object.entries(ROTULO_SITUACAO).map(([valor, rotulo]) => ({ valor, rotulo })),
            ]}
            @urbi:select-change=${(e: CustomEvent) => { this.filtroSituacao = e.detail.valor; }}
          ></urbi-select>` : nothing}
        ${podeEditar && !this.parametrosAviso ? html`
          <urbi-botao variante="fantasma" @click=${() => { this.importarResumo = null; this.parametrosErro = ''; this.importarAberto = true; }}>
            Importar coeficientes (CSV)
          </urbi-botao>` : nothing}
      </urbi-linha>
      ${this.falhaSituacoes ? avisoLeitura(this.falhaSituacoes, () => this._carregarSituacoes(),
        'Sem ela, não dá para dizer se um terreno está livre.') : nothing}
      ${this.parametrosAviso ? html`
        <urbi-banner variante="alerta">Cadastro dos terrenos indisponível: ${this.parametrosAviso}${botaoTentarDeNovo(this._tentarTerrenos)}</urbi-banner>` : nothing}
      ${orfaos.length ? html`
        <urbi-banner variante="alerta">${orfaos.length} cadastro(s) apontam para lote ou gleba que não existe mais (ou foi
          removido) no módulo. Os valores ficam guardados, mas não aparecem na tabela.</urbi-banner>` : nothing}
      <urbi-2x1>
        <urbi-tabela
          slot="esquerda"
          expandir
          clicavel
          responsivo="multiline"
          .colunas=${colunas}
          .linhas=${linhas}
          @urbi:tabela-click=${(e: CustomEvent) => this._selecionarTerreno(e.detail?.linha)}
          mensagem-vazio=${(this.buscaTerreno || (this.situacoes && this.filtroSituacao)) && this.terrenos.length > 0
            ? 'Nenhum terreno bate com a busca e o filtro.'
            : this.terrenosAvisoLotes
              ? 'Nenhuma gleba cadastrada no Núcleo (os lotes estão ocultos, veja o aviso acima).'
              : 'Nenhuma gleba ou lote (fora de regularização) cadastrado no Núcleo.'}
        ></urbi-tabela>
        <urbi-hospedeiro slot="direita" id="detalhe-terreno">
          ${selecionado ? this._renderDetalheTerreno(selecionado, podeEditar) : html`
            <urbi-estado-vazio icone="fa-solid fa-map-location-dot"
              mensagem="Selecione um terreno"
              submensagem="Os dados, os parâmetros e os estudos dele aparecem aqui."></urbi-estado-vazio>`}
        </urbi-hospedeiro>
      </urbi-2x1>
      ${this.loteAberto ? html`
        <viab-lote-parametros
          .lote=${this.loteAberto}
          .tipo=${this.loteAberto._tipo}
          .registro=${this.parametros.get(Number(this.loteAberto.id)) ?? null}
          .status=${statusVinculo(this.parametros.get(Number(this.loteAberto.id)), this.loteAberto)}
          .editavel=${!this.parametrosAviso && podeEditar}
          .salvando=${this.parametrosSalvando}
          .erro=${this.parametrosErro}
          @viab-parametros-fechar=${() => { if (!this.parametrosSalvando) { this.loteAberto = null; this.parametrosErro = ''; } }}
          @viab-parametros-salvar=${(e: CustomEvent) => this._salvarParametros(e.detail)}
        ></viab-lote-parametros>` : nothing}
      ${this.marcando ? html`
        <viab-situacao-terreno
          .nome=${nomeTerreno(this.marcando)}
          .atual=${this._situacao(this.marcando)}
          .salvando=${this.situacaoSalvando}
          .erro=${this.situacaoErro}
          @viab-situacao-fechar=${() => { this.marcando = null; }}
          @viab-situacao-salvar=${(e: CustomEvent) => this._marcarSituacao(e.detail)}
        ></viab-situacao-terreno>` : nothing}
      ${this.desmarcando ? this._renderConfirmVoltar(this.desmarcando) : nothing}
      ${this.importarAberto ? html`
        <viab-lote-parametros-importar
          .lotes=${this.lotesTodos}
          .registros=${this.parametros}
          .importando=${this.parametrosSalvando}
          .erro=${this.parametrosErro}
          .resumoFinal=${this.importarResumo}
          @viab-parametros-fechar=${() => { if (!this.parametrosSalvando) { this.importarAberto = false; this.importarResumo = null; this.parametrosErro = ''; } }}
          @viab-parametros-importar=${(e: CustomEvent) => this._importarParametros(e.detail)}
        ></viab-lote-parametros-importar>` : nothing}
    `;
  }

  private _ehSelecionado(t: any): boolean {
    return this.terrenoSel != null && Number(t.id) === this.terrenoSel.id && t._tipo === this.terrenoSel._tipo;
  }

  /** O selo, a observação de quem marcou e os estudos que citam o terreno, cada um com o seu link. */
  private _celulaSituacao(t: any): TemplateResult {
    const s = this._situacao(t);
    if (!s) return seloSituacao(s);
    // O clique no link abre o estudo; sem parar aqui, também selecionaria a linha.
    // O link tem 4px de respiro lateral por dentro, que o `compacto` não tira nesta variante: a margem o alinha ao selo.
    return html`
      <div title=${s.observacao || nothing}>${seloSituacao(s)}</div>
      ${s.estudos.map((e) => html`<div style="margin-inline-start:-4px" @click=${(ev: Event) => ev.stopPropagation()}>
        <urbi-botao variante="texto" pequeno href=${urbiVerso.href(`/detalhe/${e.id}`)}>${e.nome}</urbi-botao></div>`)}
      ${s.semAcesso ? html`<urbi-prosa papel="dica">${textoSemAcesso(s.semAcesso)}</urbi-prosa>` : nothing}`;
  }

  /** A situação no painel de detalhe. Os botões são só de quem pode gravar, e só com a situação lida. */
  private _renderSituacao(t: any, podeEditar: boolean): TemplateResult | typeof nothing {
    const s = this._situacao(t);
    if (!s) return nothing;
    return html`
      ${s.observacao ? html`<urbi-prosa papel="secundario" class="observacao" pre>${s.observacao}</urbi-prosa>` : nothing}
      ${s.semAcesso ? html`<urbi-prosa papel="dica">${textoSemAcesso(s.semAcesso)}</urbi-prosa>` : nothing}
      ${podeEditar ? html`
        <urbi-botao variante="secundario" bloco ?desabilitado=${this.situacaoSalvando}
          @click=${() => { this.situacaoErro = ''; this.marcando = t; }}>${s.manual ? 'Editar marcação' : 'Marcar situação'}</urbi-botao>
        ${s.manual ? html`
          <urbi-botao variante="fantasma" bloco ?desabilitado=${this.situacaoSalvando}
            @click=${() => { this.situacaoErro = ''; this.desmarcando = t; }}>Voltar ao automático</urbi-botao>` : nothing}` : nothing}`;
  }

  /** Coeficiente ou gabarito do registro do lote; gleba e lote sem registro mostram "—". */
  private _parametro(l: any, campo: string): string {
    const v = l._tipo === 'lote' ? paraNumero(this.parametros.get(Number(l.id))?.[campo]) : null;
    return v == null ? '—' : fmtNum(v, 2);
  }

  /** Área do lote no módulo × coeficiente máximo do registro. */
  private _areaMaxConstruida(l: any): string {
    if (l._tipo !== 'lote') return '—';
    const reg = this.parametros.get(Number(l.id));
    // Lote que mudou no módulo: o coeficiente é da identidade anterior e não se mistura à área de hoje.
    if (statusVinculo(reg, l) === 'identificacao') return '—';
    return fmtM2(areaMaxConstruida(l.area, reg?.coef_maximo));
  }

  private _vinculoLote(l: any): TemplateResult {
    if (l._tipo !== 'lote') return html`<span>—</span>`;
    const st: StatusVinculo = statusVinculo(this.parametros.get(Number(l.id)), l);
    const cor = st === 'ok' ? 'sucesso' : st === 'sem-dados' ? 'padrao' : st === 'area' ? 'info' : 'alerta';
    return html`<urbi-badge cor=${cor}>${ROTULO_STATUS[st]}</urbi-badge>`;
  }

  /** Painel de detalhe do terreno: dados do módulo, localização e parâmetros do app (editar segue na janela) e os estudos que o usam. */
  private _renderDetalheTerreno(t: any, podeEditar: boolean): TemplateResult {
    const lote = t._tipo === 'lote';
    const registro = this.parametros.get(Number(t.id));
    const linha = (rotulo: string, valor: unknown) => html`
      <urbi-linha justificar="entre">
        <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
        <urbi-prosa inline>${valor}</urbi-prosa>
      </urbi-linha>`;
    const [min, max] = [this._parametro(t, 'coef_minimo'), this._parametro(t, 'coef_maximo')];
    const seHouver = (rotulo: string, valor: unknown) => (valor == null || valor === '' ? nothing : linha(rotulo, valor));
    // Uma janela só para os dois cartões; o botão fica no último e diz o que ela edita.
    const verbo = podeEditar && !this.parametrosAviso ? 'Editar' : 'Ver';
    const botaoCadastro = html`
      <urbi-botao variante="secundario" bloco @click=${() => { this.parametrosErro = ''; this.loteAberto = t; }}>
        ${verbo} ${lote ? 'localização e parâmetros' : 'localização'}
      </urbi-botao>`;
    const semLocalizacao = !registro?.cidade && !registro?.uf && !registro?.localizacao;
    return html`
      <urbi-card titulo=${nomeTerreno(t)}><urbi-stack>
        ${linha('Tipo', ROTULO_TIPO_TERRENO[t._tipo])}
        ${linha('Área', areaTerreno(t))}
        ${seHouver('Rua', t.rua)}
        ${seHouver('Número', t.numero_lote)}
        ${seHouver('Quadra', t.quadra)}
        ${seHouver('Conjunto', t.conjunto)}
        ${linha('Situação', seloSituacao(this._situacao(t)))}
        ${this._renderSituacao(t, podeEditar)}
      </urbi-stack></urbi-card>
      <urbi-card titulo="Localização"><urbi-stack>
        ${this.parametrosAviso ? html`<urbi-prosa papel="secundario">Indisponível no momento.</urbi-prosa>`
          : semLocalizacao ? html`<urbi-prosa papel="secundario">Nenhuma cidade ou localização cadastrada.</urbi-prosa>` : html`
          ${linha('Cidade', registro.cidade || '—')}
          ${linha('UF', registro.uf || '—')}
          ${linha('Bairro, setor ou endereço', registro.localizacao || '—')}`}
        ${lote || verbo === 'Ver' ? nothing : botaoCadastro}
      </urbi-stack></urbi-card>
      ${lote ? html`
        <urbi-card titulo="Parâmetros do lote"><urbi-stack>
          ${linha('Coeficiente (mín. – máx.)', min === max ? min : `${min} – ${max}`)}
          ${linha('Gabarito máximo (pavimentos)', this._parametro(t, 'gabarito_maximo'))}
          ${linha('Área máx. construída', this._areaMaxConstruida(t))}
          ${seHouver('UOS', registro?.uos)}
          ${seHouver('Uso', registro?.uso)}
          ${linha('Vínculo', this._vinculoLote(t))}
          ${botaoCadastro}
        </urbi-stack></urbi-card>` : nothing}
      <urbi-card titulo="Estudos neste terreno"><urbi-stack>
        ${this._renderEstudosDoTerreno(t)}
        ${this._podeCriar ? html`
          <urbi-botao variante="primario" bloco icone="fa-solid fa-plus"
            @click=${() => this._abrirFormDoTerreno(t)}>Criar estudo</urbi-botao>` : nothing}
      </urbi-stack></urbi-card>`;
  }

  private _renderEstudosDoTerreno(t: any): TemplateResult {
    if (this.falhaEstudosTerreno) return avisoLeitura(this.falhaEstudosTerreno, () => this._carregarEstudosTerreno());
    if (this.estudosTerreno == null) return html`<urbi-loading mensagem="Carregando estudos..."></urbi-loading>`;
    const estudos = estudosDoTerreno(this.estudosTerreno, t);
    // A listagem só traz o que a pessoa acessa: "nenhum" não afirma que o terreno está livre.
    if (estudos.length === 0) {
      return html`<urbi-banner variante="info">Nenhum estudo a que você tem acesso usa este terreno.</urbi-banner>`;
    }
    return html`
      <urbi-lista separador clicavel
        .itens=${estudos}
        .render_item=${(e: any) => html`
          <urbi-linha justificar="entre" quebrar>
            <urbi-prosa inline>${nomeDoEstudo(e)}</urbi-prosa>
            <urbi-linha>
              <urbi-prosa papel="dica" inline>${NIVEL_LABEL[e.nivel_analise] || e.nivel_analise}</urbi-prosa>
              ${this._renderStatus(e)}
            </urbi-linha>
          </urbi-linha>`}
        @urbi:lista-click=${(ev: CustomEvent) => { const id = ev.detail?.item?.id; if (id) urbiVerso.navegarSub(`/detalhe/${id}`); }}
      ></urbi-lista>`;
  }

  /** `POST /estudos` exige nível `escrita` ou `admin` no app — `podeCriarEstudo`. */
  private get _podeCriar(): boolean {
    return podeCriarEstudo(urbiVerso.contexto()?.nivel);
  }

  private _abrirForm = () => {
    if (!this._podeCriar) return;
    this.form = {
      nome: '', tipo_empreendimento: 'loteamento', nivel_analise: 'preliminar',
      origem_terreno: 'manual', uf: '',
    };
    this.formErro = '';
    this.mostrarForm = true;
  };

  /**
   * A mesma janela, com o terreno já escolhido: o tipo do imóvel decide o tipo de empreendimento (o servidor
   * recusa outro), e a UF nasce da do cadastro, à vista e editável.
   */
  private _abrirFormDoTerreno(t: any) {
    this._abrirForm();
    const imovel = imovelDoTerreno({ imovel_nucleo_id: t.id, tipo_imovel: t._tipo }, t, this.parametros.get(Number(t.id)));
    this.form = {
      ...this.form, terreno: t, origem_terreno: 'nucleo', uf: ufDoTerreno([imovel]),
      tipo_empreendimento: t._tipo === 'gleba' ? 'loteamento' : 'incorporacao',
    };
  }

  private _renderForm(): TemplateResult {
    return html`
      <urbi-modal title="Novo estudo" @urbi-modal:close=${() => this.mostrarForm = false}>
        <div class="form-campos">
          <urbi-input
            label="Nome do estudo"
            obrigatorio
            placeholder="Ex: Pátio Urbitá 1"
            .valor=${this.form.nome || ''}
            @urbi:input-change=${(e: CustomEvent) => this.form = { ...this.form, nome: e.detail.valor }}
          ></urbi-input>

          ${this.form.terreno ? html`
            <urbi-input label="Terreno" desabilitado
              .valor=${`${nomeTerreno(this.form.terreno)} · ${areaTerreno(this.form.terreno)}`}></urbi-input>` : nothing}

          <urbi-select
            label="Tipo de empreendimento"
            ?desabilitado=${!!this.form.terreno}
            .valor=${this.form.tipo_empreendimento}
            .opcoes=${[
              { valor: 'loteamento', rotulo: 'Loteamento' },
              { valor: 'incorporacao', rotulo: 'Incorporação' },
            ]}
            @urbi:select-change=${(e: CustomEvent) => this.form = { ...this.form, tipo_empreendimento: e.detail.valor }}
          ></urbi-select>

          <div class="nivel-campo">
            <label>Nível de análise</label>
            <div class="nivel-badges" role="group" aria-label="Nível de análise">
              <urbi-badge cor="info" interativo ?ativo=${this.form.nivel_analise !== 'avancado'}
                @click=${() => this.form = { ...this.form, nivel_analise: 'preliminar' }}
              >Preliminar</urbi-badge>
              <urbi-badge cor="info" interativo ?ativo=${this.form.nivel_analise === 'avancado'}
                @click=${() => this.form = { ...this.form, nivel_analise: 'avancado' }}
              >Avançado</urbi-badge>
            </div>
            <div class="nivel-apoio">
              ${this.form.nivel_analise === 'avancado'
                ? 'Fluxo de caixa mês a mês com TIR, VPL e payback.'
                : 'Proforma estática, sem dimensão temporal.'}
            </div>
          </div>

          <urbi-select
            label="Origem do terreno"
            ?desabilitado=${!!this.form.terreno}
            .valor=${this.form.origem_terreno}
            .opcoes=${[
              { valor: 'manual', rotulo: 'Inserir novo (manual)' },
              { valor: 'nucleo', rotulo: 'Buscar terreno (Núcleo)' },
            ]}
            @urbi:select-change=${(e: CustomEvent) => this.form = { ...this.form, origem_terreno: e.detail.valor }}
          ></urbi-select>

          <urbi-input
            label="UF"
            placeholder="DF"
            .valor=${this.form.uf || ''}
            @urbi:input-change=${(e: CustomEvent) => this.form = { ...this.form, uf: String(e.detail.valor || '').toUpperCase().slice(0, 2) }}
          ></urbi-input>

          ${this.formErro ? html`<urbi-banner variante="erro">${this.formErro}</urbi-banner>` : nothing}

          <div class="form-acoes">
            <urbi-botao variante="fantasma" @click=${() => this.mostrarForm = false}>Cancelar</urbi-botao>
            <urbi-botao variante="primario" ?carregando=${this.salvando} @click=${this._salvar}>Criar estudo</urbi-botao>
          </div>
        </div>
      </urbi-modal>
    `;
  }

  private _renderConfirmRemover(): TemplateResult {
    const nome = nomeDoEstudo(this.removerAlvo);
    return html`
      <urbi-modal title="Remover estudo" maxWidth="420px" @urbi-modal:close=${() => this.removerAlvo = null}>
        <div class="form-campos">
          <p>Remover o estudo <strong>${nome}</strong>? Esta ação não pode ser desfeita.</p>
          <div class="form-acoes">
            <urbi-botao variante="fantasma" @click=${() => this.removerAlvo = null}>Cancelar</urbi-botao>
            <urbi-botao variante="perigo" @click=${this._confirmarRemover}>Remover</urbi-botao>
          </div>
        </div>
      </urbi-modal>
    `;
  }

  /**
   * Põe o terreno no estudo recém-criado: o vínculo, a área e, na Incorporação, os coeficientes do
   * cadastro. O estudo acabou de nascer: ninguém escreveu nada nele. Devolve por que um coeficiente ficou de fora.
   */
  private async _vincularTerreno(estudoId: number, terreno: any): Promise<string[]> {
    // `urbiVerso.api` também RESOLVE com `{ erro: true }`.
    const conferir = (r: any) => { if (r?.erro) throw new Error(r.mensagem || 'resposta de erro do servidor'); return r; };
    const id = Number(terreno.id);
    conferir(await vincularImovel(estudoId, id, terreno._tipo));
    const imoveis = await lerImoveisDoTerreno([{ imovel_nucleo_id: id, tipo_imovel: terreno._tipo }]);
    if (imoveis[0].area === null) throw new Error('não foi possível ler o terreno no módulo imobiliário');
    const { minimo, maximo, faltas } = coeficientesDoTerreno(imoveis);
    conferir(await atualizarEstudo(estudoId, {
      area_terreno_nucleo: imoveis[0].area,
      ...(minimo === null ? {} : { coef_aproveitamento_basico: minimo }),
      ...(maximo === null ? {} : { coef_aproveitamento_maximo: maximo }),
    }));
    return faltas;
  }

  private _salvar = async () => {
    if (this.salvando) return;
    if (!this.form.nome?.trim()) { this.formErro = 'Informe o nome do estudo.'; return; }
    this.salvando = true;
    this.formErro = '';
    const terreno = this.form.terreno;
    try {
      const res = await criarEstudo({
        nome: this.form.nome.trim(),
        tipo_empreendimento: this.form.tipo_empreendimento,
        nivel_analise: this.form.nivel_analise,
        origem_terreno: this.form.origem_terreno,
        uf: this.form.uf || null,
      });
      if (res?.erro) { this.formErro = res.mensagem || 'Erro ao criar estudo'; return; }
      let falhaTerreno = '';
      let faltas: string[] = [];
      if (terreno && res?.id) {
        try { faltas = await this._vincularTerreno(res.id, terreno); }
        catch (e: any) { falhaTerreno = e?.message || 'indisponível'; }
      }
      this.mostrarForm = false;
      // O estudo já existe: a falha do vínculo não volta para a janela (salvar de novo criaria um segundo estudo).
      if (falhaTerreno) {
        urbiVerso.notificar(`Estudo criado, mas o terreno não foi vinculado por completo (${falhaTerreno}). Confira o terreno dentro do estudo.`, 'alerta');
      } else {
        urbiVerso.notificar(faltas.length
          ? `Estudo criado (rascunho). Coeficiente não veio do terreno: ${textoDasFaltas(faltas)}.`
          : 'Estudo criado (rascunho).', 'sucesso');
      }
      if (res?.id) urbiVerso.navegarSub(`/detalhe/${res.id}`);
    } catch (e: any) {
      this.formErro = e?.message || 'Erro ao criar estudo';
    } finally {
      this.salvando = false;
    }
  };

  private async _duplicar(id: number) {
    try {
      const res = await duplicarEstudo(id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao duplicar', 'erro'); return; }
      urbiVerso.notificar('Estudo duplicado.', 'sucesso');
      if (res?.id) urbiVerso.navegarSub(`/detalhe/${res.id}`);
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao duplicar', 'erro');
    }
  }

  private _confirmarRemover = async () => {
    const estudo = this.removerAlvo;
    this.removerAlvo = null;
    if (!estudo) return;
    try {
      const res = await removerEstudo(estudo.id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover', 'erro'); return; }
      urbiVerso.notificar('Estudo removido.', 'sucesso');
      this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao remover', 'erro');
    }
  };
}

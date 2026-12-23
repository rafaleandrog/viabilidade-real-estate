import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { algumaFalhou, avisoLeitura } from './leitura.js';
import { customElement, state, property } from 'lit/decorators.js';
import { STATUS_LABEL, TIPO_LABEL, NIVEL_LABEL, COR_STATUS, COR_NIVEL, formatarData } from './viab-shared.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtPct, fmtPctOuIndef, fmtNum, fmtM2 } from './viab-format.js';
import { calcularProforma } from './proforma.js';
import { calcularFluxo, linhasReceitaComPermutaReservada, type FluxoConfig } from './fluxo-caixa-motor.js';
import { areaPrivativaTotalLinhas, areaVendavelTotalLinhas, impostoDoEstudoAvancado, mesRepasse } from './fluxo-shared.js';
import { fundingDoEstudo, receitaLiquidaComCorretagemMensal } from './funding-motor.js';
import { proformaAvancado } from './proforma-avancado.js';
import {
  acoesDoEstudo,
  podeCriarEstudo,
  type AcaoTransicao,
} from './estudo-status.js';
import {
  urbiVerso, listarEstudos, criarEstudo, duplicarEstudo, removerEstudo, transicaoStatus,
  listarGlebasNucleo, listarLotesNucleo, listarParcelamentosNucleo, listarLoteParametros, salvarLoteParametros, importarLoteParametros,
  listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  buscarCronogramaAvancado, buscarParametrosAvancado, listarFundingOperacoes,
  vincularImovel, buscarImovelNucleo, atualizarEstudo,
} from './viabilidade-api.js';
import {
  coletarPaginas, idsParcelamentosRegularizacao, loteForaDaRegularizacao, filtrarTerrenos, estudosDoTerreno,
} from './terrenos-nucleo.js';
import {
  indexarParametros, MAX_ITENS_IMPORTACAO, statusVinculo, registrosOrfaos, ROTULO_STATUS, paraNumero, areaMaxConstruida, type LoteNucleo, type StatusVinculo,
} from './lote-parametros.js';
import './tela-lote-parametros.js';
import './tela-lote-parametros-importar.js';
import './viabilidade-config-benchmarks.js';
import './viabilidade-config-curvas.js';
import './viabilidade-config-mercado.js';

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
 *     `areaVendavelTotalLinhas` (`fluxo-shared.ts`) — só a parte fechada das
 *     tipologias, nunca `areaPrivativaTotalLinhas` (que inclui a aberta e é
 *     base de custo, intocada por esta issue).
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

/**
 * #577: nível de análise para exibição na tabela de Estudos — sempre resolve,
 * inclusive para um estudo persistido ANTES desta coluna existir.
 * `nivel_analise` tem `padrao: "preliminar"` no schema.json (linha 14); uma
 * linha sem o campo lê "preliminar", que é o valor CORRETO (o mesmo default
 * que já rege `resumoListagem` acima ao escolher `calcularProforma` em vez de
 * `proformaAvancado`), não um fallback inventado por esta função. Pura e
 * exportada para o mesmo motivo de `resumoListagem`: testável sem montar o
 * componente Lit.
 */
export function nivelExibicao(l: any): 'preliminar' | 'avancado' {
  return l?.nivel_analise === 'avancado' ? 'avancado' : 'preliminar';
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
 * direto". `GET /estudos` (`backend/rotas/estudos.ts:263-282`) já resolve
 * QUEM enxerga cada linha por membership; o recorte por autor era uma
 * segunda peneira só do cliente, por cima disso — removê-la não expõe nada
 * que o backend não tivesse mandado, só para de esconder o que ele mandou.
 * A regra transversal da leva (Rodada 10, 2026-08-26) é que a mudança vale
 * para estudo JÁ PERSISTIDO: não há coluna nova nem migração aqui, então todo
 * estudo existente já sai visível assim que este filtro deixa de aplicar
 * `autor_id`. Pura e exportada pelo mesmo motivo de `resumoListagem`/
 * `nivelExibicao`: prova de mutação sem montar o componente Lit.
 */
export function linhasEstudosFiltradas(
  estudos: any[],
  filtros: { tipo?: string; status?: string; busca?: string },
  mostrarArquivados: boolean,
): any[] {
  const termo = semAcento(filtros.busca ?? '').trim();
  return estudos.filter((e) =>
    (!termo || semAcento(String(e.nome_exibicao || e.nome || '')).includes(termo)) &&
    (!filtros.tipo || e.tipo_empreendimento === filtros.tipo) &&
    (!filtros.status || e.status === filtros.status) &&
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
  @property({ type: String }) aba: 'estudos' | 'terrenos' | 'benchmark' | 'curvas' | 'regioes' = 'estudos';

  @state() private estudos: any[] = [];
  @state() private estudosIlegiveis = false;
  // #406: VGV/Resultado/Margem dos estudos Avançados, preenchidos sob demanda
  // (não bloqueia o primeiro render da tabela — as linhas Preliminar aparecem
  // na hora, as Avançadas mostram "…" até a própria linha resolver).
  @state() private calculosAvancado: Record<number, ResumoListagem | 'indisponivel'> = {};
  @state() private carregando = true;
  @state() private filtros: Record<string, string> = {};
  /** Arquivado sai da lista por padrão — é o estado "fora do radar". */
  @state() private mostrarArquivados = false;
  @state() private statusEmCurso: number | null = null;
  @state() private mostrarForm = false;
  @state() private form: Record<string, any> = {};
  @state() private salvando = false;
  @state() private formErro = '';
  @state() private removerAlvo: any = null;
  @state() private terrenos: any[] = [];
  @state() private filtroTerreno = '';
  @state() private buscaTerreno = '';
  /** Terreno mostrado no painel de detalhe da aba Terrenos. */
  @state() private terrenoSel: { id: number; _tipo: string } | null = null;
  /** Estudos que a pessoa acessa, com os imóveis de cada um. `null` = ainda não lidos (só se lê ao selecionar um terreno). */
  @state() private estudosTerreno: any[] | null = null;
  @state() private estudosTerrenoErro = '';
  private estudosTerrenoSeq = 0;
  @state() private terrenosCarregando = false;
  @state() private terrenosDisponivel = true;
  @state() private terrenosMotivo = '';
  /** Vazio = regularização resolvida. Preenchido = lotes escondidos (fail-closed) e este é o motivo. */
  @state() private terrenosAvisoLotes = '';
  private terrenosCarregados = false;
  /** Parâmetros urbanísticos por id do LOTE no módulo (tabela `lote_parametros`). */
  @state() private parametros = new Map<number, any>();
  /** Preenchido quando a leitura dos parâmetros falhou — a lista de terrenos segue valendo. */
  @state() private parametrosAviso = '';
  /** Lotes ATIVOS do módulo, sem o filtro de regularização: a importação casa contra todos. */
  @state() private lotesTodos: LoteNucleo[] = [];
  /** Lote cujo modal "Parâmetros do lote" está aberto. */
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
    { id: 'terrenos', label: 'Terrenos', icone: 'fa-solid fa-map-location-dot' },
    { id: 'benchmark', label: 'Benchmark', icone: 'fa-solid fa-gauge-high' },
    { id: 'curvas', label: 'Curvas', icone: 'fa-solid fa-wave-square' },
    // O mesmo ícone que a própria tela usa (`viabilidade-config-mercado.ts:96`),
    // e distinto do `fa-map-location-dot` de Terrenos: duas abas de topo com o
    // mesmo ícone é exatamente o tipo de coisa que faz não achar a página.
    { id: 'regioes', label: 'Regiões monitoradas', icone: 'fa-solid fa-location-dot' },
  ];

  connectedCallback() {
    super.connectedCallback();
    // #683 (achado do Codex, rodada 2): landing direto em /terrenos, /benchmarks,
    // /curvas ou /regioes ainda chamava _carregar() (Estudos) incondicionalmente
    // aqui — o slot da aba errada já não montava mais, mas o fetch de
    // listarEstudos() e o _calcularAvancados() que ele dispara em cascata
    // (uma chamada por estudo Avançado) continuavam saindo mesmo sem a
    // tabela de Estudos existir na tela. Landing direto em /estudos continua
    // instantâneo (a condição é true de cara); navegar PARA estudos depois
    // continua pelo guard de `updated()` logo abaixo, que já existia.
    if (this.aba === 'estudos') this._carregar();
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('aba') && this.aba === 'estudos') this._carregar();
    // Não recarrega com o PUT do modal em voo: o recarregamento zeraria `terrenoAberto` e o cache sob ele.
    // De volta à aba, os estudos do terreno selecionado são relidos: um vínculo pode ter mudado lá fora.
    if (changed.has('aba') && this.aba === 'terrenos' && this.terrenoSel) this._carregarEstudosTerreno();
    if (changed.has('aba') && this.aba === 'terrenos' && !this.terrenosCarregados && !this.terrenosCarregando
      && !this.parametrosSalvando) this._carregarTerrenos();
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
      // `urbiVerso.api` RESOLVE a resposta de erro (`{ erro: true, mensagem }`) em vez de lançar: sem
      // este `throw` ela virava "lista vazia", e o modal abria em branco sobre um registro que existe.
      const parametrosP = listarLoteParametros()
        .then((r: any) => {
          if (r?.erro || !Array.isArray(r?.dados)) throw new Error(r?.mensagem || 'resposta inesperada');
          return indexarParametros(r.dados);
        })
        .catch((e: any) => {
          this.parametrosAviso = `não foi possível carregar os parâmetros dos lotes (${e?.message || 'indisponível'}).`;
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
          + 'Um administrador pode liberar a leitura em Admin → Apps → viabilidade → Núcleo.';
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
      this.terrenosMotivo = e?.message || 'Indisponível';
    }
    this.terrenosCarregando = false;
  }

  private async _carregarEstudosTerreno() {
    const seq = ++this.estudosTerrenoSeq;
    this.estudosTerreno = null;
    this.estudosTerrenoErro = '';
    try {
      const res = await listarEstudos({});
      if (res?.erro || !Array.isArray(res?.dados)) throw new Error(res?.mensagem || 'resposta inesperada');
      if (seq === this.estudosTerrenoSeq) this.estudosTerreno = res.dados;
    } catch (e: any) {
      if (seq === this.estudosTerrenoSeq) this.estudosTerrenoErro = e?.message || 'indisponível';
    }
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
      const res = await salvarLoteParametros(d.imovelId, d.corpo);
      if (res?.erro || res?.imovel_nucleo_id == null) {
        // INVARIANTE: o servidor viu o registro diferente do que o modal viu. O cache está velho: relê, fecha o
        // modal (reabrir mostra o valor atual) e avisa, em vez de deixar a pessoa salvar contra a mesma base velha.
        if (res?.codigo === 'INVARIANTE') {
          urbiVerso.notificar(res?.mensagem || 'O lote foi alterado por outra pessoa.', 'alerta');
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
      urbiVerso.notificar('Parâmetros do lote salvos.', 'sucesso');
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
      this.parametrosAviso = `${oque} pode ter gravado, mas a lista não pôde ser atualizada (${e?.message || 'indisponível'}). Volte a esta aba para recarregar.`;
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
    this.carregando = true;
    this.calculosAvancado = {};
    this.estudosIlegiveis = false;
    try {
      const res = await listarEstudos({});
      this.estudosIlegiveis = algumaFalhou(res);
      this.estudos = res?.dados || [];
    } catch (e) {
      this.estudosIlegiveis = true;
      console.error('Erro ao listar estudos:', e);
    }
    this.carregando = false;
    this._calcularAvancados();
  }

  /**
   * #406: dispara o cálculo de VGV/Resultado/Margem de todo estudo Avançado
   * da página — em paralelo, sem bloquear `_carregar()`. `listarCurvas()` é
   * GLOBAL (não por estudo), então é buscada UMA vez aqui e compartilhada
   * entre todas as linhas, em vez de N vezes dentro de cada uma.
   */
  private async _calcularAvancados() {
    const avancados = this.estudos.filter((e) => e.nivel_analise === 'avancado');
    if (avancados.length === 0) return;
    const curvasRes = await listarCurvas().catch(() => null);
    const curvas = curvasRes?.erro ? [] : (curvasRes?.dados || []);
    await Promise.all(avancados.map((e) => this._calcularUmAvancado(e, curvas)));
  }

  /**
   * Reproduz exatamente o caminho da sub-aba Proforma (`tela-fluxo-ver.ts`
   * `_carregar`/`_recalcular`) — para que o número da listagem nunca divirja
   * do que o usuário vê ao abrir o estudo. Cada linha resolve de forma
   * independente: uma falha não derruba as demais.
   *
   * ⚠️ #426: a proforma é DESALAVANCADA, então este caminho não carrega mais
   * as operações de Funding — elas não movem nenhuma das quatro colunas (VGV,
   * Resultado, Margem, ROI). Efeito colateral: um request a menos por estudo
   * Avançado da página.
   */
  private async _calcularUmAvancado(estudo: any, curvas: any[]) {
    try {
      const [receitas, custos, crono, params, operacoes] = await Promise.all([
        listarReceitasAvancado(estudo.id),
        listarCustosAvancado(estudo.id),
        buscarCronogramaAvancado(estudo.id),
        buscarParametrosAvancado(estudo.id),
        listarFundingOperacoes(estudo.id),
      ]);
      // Falha na leitura das operações NÃO é "estudo sem funding": o Painel
      // publicaria o resultado sem funding como se fosse o real. Vira erro, e
      // o estudo cai no estado `indisponivel` do catch abaixo.
      if (operacoes?.erro) throw new Error('não foi possível ler as operações de funding');
      const ops = operacoes?.dados || [];
      const linhasReceita = receitas?.erro ? [] : (receitas.dados || []);
      const linhasCusto = custos?.erro ? [] : (custos.dados || []);
      const cronograma = crono?.erro ? [] : (crono.dados || []);
      const taxaDescontoAa = params?.erro ? 12 : Number(params.taxa_desconto_aa ?? 12);
      const config: FluxoConfig = {
        dataInicio: params?.erro ? null : (params.data_inicio_projeto ?? null),
        taxaDescontoAa,
        cronograma,
        linhasReceita,
        linhasCusto,
        curvas,
        areaTerreno: Number(estudo?.terreno_manual_area) || Number(estudo?.area_terreno_nucleo) || 0,
        ret: impostoDoEstudoAvancado(params),
        // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
        // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
        // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
        jurosTabelaAaEstudo: Number(estudo?.juros_tabela_aa_padrao) || 0,
        // #446: o horizonte cobre a quitação das operações de funding.
        operacoesFunding: ops,
      };
      const c = calcularFluxo(config);

      // #474 (Passos 23–25): este arquivo é consumidor da cadeia
      // `resultadoFinal → fundingDoEstudo` — a montagem logo abaixo é LOCAL,
      // como em cada um dos outros (fonte única foi CONSIDERADA E RECUSADA
      // pelo autor, `referencia/fluxo-investidor-formulas.md` §9). Os outros
      // seis: frontend/tela-fluxo-ver.ts · frontend/tela-funding.ts ·
      // frontend/tela-cenarios.ts · frontend/tela-resumo.ts ·
      // scripts/conferir-estudo.ts · frontend/indicadores-ao-vivo.ts. Decisão do dono: o Painel mostra o
      // resultado DEPOIS do funding. A Proforma continua desalavancada (#426);
      // o Painel soma a ela o efeito líquido do funding (entradas − saídas),
      // o mesmo que separa a última linha da tabela do Fluxo de Caixa Livre.
      const receitaLiquida = receitaLiquidaComCorretagemMensal(c.receitaMensal, c.linhasCusto, linhasCusto);
      const funding = ops.length > 0
        ? fundingDoEstudo(
          ops, c.fluxoMensal, receitaLiquida, c.fluxoAcumulado[c.fluxoAcumulado.length - 1] ?? 0,
          mesRepasse(cronograma), taxaDescontoAa,
          { custosRaw: linhasCusto, linhasCusto: c.linhasCusto, cronograma, recebimentoPorSafraMensal: c.recebimentoPorSafraMensal },
        )
        : null;
      const efeitoFunding = funding
        ? funding.noFluxo.fluxoMensal.reduce((s, v) => s + v, 0) - c.fluxoMensal.reduce((s, v) => s + v, 0)
        : 0;
      const area = areaPrivativaTotalLinhas(linhasReceita);
      const p = proformaAvancado(c, area);
      // #677: área VENDÁVEL do Avançado — só a parte fechada das tipologias
      // (`areaVendavelTotalLinhas`), NUNCA `areaPrivativaTotalLinhas` (usada
      // acima só para `proformaAvancado`/custo, inclui a aberta de propósito
      // — Decisão 1 da #462 — e não muda com esta issue).
      // Sem as unidades da permuta física (reservadas pelos Custos, como no
      // motor): a área líquida de venda é a do incorporador.
      const resultadoPainel = Math.round((p.resultado + efeitoFunding) * 100) / 100;
      // Mesmas bases da Proforma: Receita Bruta (VGV sem a permuta física) e
      // investimento total — `null` sem base, como lá.
      const margemPainel = p.vgv > 0 ? (resultadoPainel / p.vgv) * 100 : null;
      const roiPainel = p.investimentoTotal > 0 ? (resultadoPainel / p.investimentoTotal) * 100 : null;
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
          resultado: resultadoPainel,
          // #604: `margemPct` virou `number | null` (indefinido com Receita
          // Bruta ≤ 0). O `?? 0` aqui é a MESMA convenção que o Preliminar já
          // usa em `resumoListagem` acima, e pelo mesmo motivo: `resumoListagem`
          // devolve `null` — some do Painel — quando `calc.vgv <= 0`, então
          // esta linha nunca chega à tela com a base inválida. **O Painel não
          // muda de comportamento com esta issue.** Trocá-lo por "—" é decisão
          // de desenho de uma tabela compacta, e vale igualmente para o
          // Preliminar: fica fora desta issue, de propósito.
          margemPct: margemPainel ?? 0,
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
          roiPct: roiPainel,
        },
      };
    } catch (e) {
      console.error(`Erro ao calcular VGV/Resultado/Margem do estudo ${estudo.id}:`, e);
      this.calculosAvancado = { ...this.calculosAvancado, [estudo.id]: 'indisponivel' };
    }
  }

  render() {
    return html`
      <urbi-shell-page dashboard titulo="Painel de estudos">
        ${this.aba === 'estudos'
          ? html`
              <urbi-botao
                slot="actions"
                variante=${this.mostrarArquivados ? 'secundario' : 'fantasma'}
                pequeno
                icone="fa-solid fa-box-archive"
                .ariaLabel=${this.mostrarArquivados ? 'Ocultar arquivados' : 'Mostrar arquivados'}
                title=${this.mostrarArquivados ? 'Ocultar arquivados' : 'Mostrar arquivados'}
                @click=${() => { this.mostrarArquivados = !this.mostrarArquivados; }}
              ></urbi-botao>
              <!-- Sem a lista, não se convida a criar: o estudo pode já existir. -->
              ${this.estudosIlegiveis ? nothing : html`
                ${this._podeCriar ? html`
                  <urbi-botao
                    slot="actions"
                    variante="primario"
                    pequeno
                    icone="fa-solid fa-plus"
                    @click=${this._abrirForm}
                  >Criar estudo</urbi-botao>` : nothing}`}`
          : nothing}

        <urbi-abas
          expandir
          .abas=${this._abas}
          .ativa=${this.aba}
          @urbi:aba-selecionar=${(e: CustomEvent) => {
            const id = e.detail?.id;
            urbiVerso.navegarSub(
              id === 'terrenos' ? '/terrenos'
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

      ${this.mostrarForm ? this._renderForm() : nothing}
      ${this.removerAlvo ? this._renderConfirmRemover() : nothing}
    `;
  }

  /** Área do terreno: mesma escolha por origem que o motor faz (`proforma.ts`). */
  private _areaTerreno(l: any): number | null {
    const v = Number(l.terreno_manual_area) || Number(l.area_terreno_nucleo) || 0;
    return v > 0 ? v : null;
  }

  private _colunas() {
    // "…" enquanto a linha Avançada ainda está calculando (assíncrono, não
    // bloqueia o resto da tabela); "—" quando terminou e não há dado suficiente
    // — mesmo guard de sempre (`vgv > 0`), para os dois níveis.
    const numero = (fn: (p: ResumoListagem) => string): (l: unknown) => string =>
      (l) => {
        const r = resumoListagem(l, this.calculosAvancado);
        if (r === 'carregando') return '…';
        return r ? fn(r) : '—';
      };
    // #443 itens 2 e 6: "VGV" e "Margem" são colunas ÚNICAS que misturam DUAS
    // grandezas — o Preliminar lê `proforma.ts`, o Avançado lê
    // `proforma-avancado.ts`, e as fórmulas divergem (ver `resumoListagem`
    // acima). Uma coluna não pode ter dois rótulos, e colapsar as duas na
    // mesma grandeza moveria o número de um dos níveis — fora do escopo de
    // "sem unificar as definições" desta issue. Saída escolhida: rótulo
    // genérico + `title` (tooltip nativo) por LINHA, dizendo qual é qual.
    // Inventário completo em `frontend/rotulos-indicador.ts`.
    const numeroTitulo = (
      fn: (p: ResumoListagem) => string,
      titulo: (l: any) => string,
    ): ((l: any) => TemplateResult) => (l) => {
      const r = resumoListagem(l, this.calculosAvancado);
      if (r === 'carregando') return html`…`;
      if (!r) return html`—`;
      return html`<span title=${titulo(l)}>${fn(r)}</span>`;
    };
    return [
      {
        // #679: SEM `largura` de propósito, e o estilo é INLINE, não classe.
        //
        // Medido (não só hipótese): `urbi-tabela` insere o retorno de `render`
        // dentro do PRÓPRIO shadow root dele (`_renderLinha`, `<td>${conteudo}</td>`
        // em `ui/src/urbi-tabela.ts`) — então `.miniatura`/`.miniatura-vazia`
        // deste `static styles` (escopado ao shadow root de VIAB-TELA-DASHBOARD)
        // nunca alcançam esse nó. Não é o caso de token que herda (`var(--cor-*)`
        // atravessa por ser custom property) — é seletor de classe, que não.
        //
        // E `largura: '52px'` piorava, não ajudava: `urbi-tabela` só usa
        // `largura` para um `style="width:..."` no `<th>` (layout automático,
        // sem `table-layout:fixed`, sem colgroup). Reproduzindo o CSS real do
        // primitivo num Chromium isolado com as 11 colunas do Painel: SEM
        // `largura`, a `<td>` fica em 24px (vazio) ou 64px (com o conteúdo
        // inline-estilado) nas três larguras — sempre o mínimo do conteúdo.
        // COM `largura: '52px'`, a `<td>` ainda ficava 24px em 900/600px
        // (tabela já rola, a dica não pesa), mas em 1280px (com sobra
        // horizontal) o layout automático SOMAVA os 52px por cima do mínimo:
        // 76px — a "faixa larga e vazia" que a issue descreve. `largura: '64px'`
        // media pior ainda (88px). Removida a dica, a coluna nunca cresce além
        // do próprio conteúdo, e a sobra vai para colunas que precisam dela
        // (ex.: Nome do estudo). Script da medição no corpo do PR.
        //
        // #475: o token abaixo é consumido SEM fallback, como o SDK manda. O
        // defeito original era um nome inventado (`--cor-superficie-2`) cujo
        // fallback virava a cor efetiva — branco a 6%, invisível nos temas
        // claros. `scripts/guard-tokens-css.mjs` reprova as duas formas de
        // voltar: token que não existe, e fallback em token de cor que existe.
        id: 'imagem', label: '',
        render: (l: any) => l.imagem_principal_url
          ? html`<img class="miniatura" style="width:40px;height:28px;border-radius:6px;object-fit:cover;display:block;background:var(--cor-superficie-sutil)" src=${l.imagem_principal_url} alt="" loading="lazy">`
          : html`<span class="miniatura-vazia" style="width:40px;height:28px;border-radius:6px;display:block;background:var(--cor-superficie-sutil)" aria-hidden="true"></span>`,
      },
      {
        id: 'nome', label: 'Nome do estudo',
        // #1032: no celular (≤600px, `responsivo="multiline"`) o nome ocupa a
        // linha inteira; as demais colunas dividem as linhas de baixo.
        colapsarMobile: true,
        // O tipo do empreendimento mora sob o nome (como no desenho aprovado), não numa coluna à parte.
        render: (l: any) => html`<span class="cel-nome">${l.nome_exibicao || l.nome}</span>
          <urbi-prosa papel="dica">${TIPO_LABEL[l.tipo_empreendimento] || '—'}</urbi-prosa>`,
      },
      {
        id: 'status', label: 'Status', alinhamento: 'centro',
        render: (l: any) => this._renderStatus(l),
      },
      {
        // #577: a tabela sabia o nível (usava para escolher a fórmula de VGV/
        // Margem, ver `numeroTitulo` abaixo) mas só mostrava via `title`
        // (tooltip), invisível sem passar o mouse. Coluna própria, legível
        // direto — badge igual ao padrão de `status` acima.
        id: 'nivel_analise', label: 'Nível', alinhamento: 'centro',
        render: (l: any) => {
          const n = nivelExibicao(l);
          return html`<urbi-badge cor=${COR_NIVEL[n] ?? COR_NIVEL.preliminar}>${NIVEL_LABEL[n]}</urbi-badge>`;
        },
      },
      {
        id: 'area_terreno', label: 'Área do terreno', alinhamento: 'direita',
        valor: (l: any) => { const a = this._areaTerreno(l); return a == null ? '—' : fmtM2(a); },
      },
      { id: 'area_liquida_venda', label: 'Área líquida de venda', alinhamento: 'direita',
        valor: numero((p) => (p.areaLiquidaVenda > 0 ? fmtM2(p.areaLiquidaVenda) : '—')) },
      {
        id: 'vgv', label: 'VGV', alinhamento: 'direita',
        render: numeroTitulo(
          (p) => fmtR$(p.vgv),
          (l) => l.nivel_analise === 'avancado'
            ? 'Receita Bruta — recebimento realizado no fluxo de caixa (Avançado)'
            : 'VGV nominal — soma dos preços das unidades (Preliminar)',
        ),
      },
      {
        id: 'margem', label: 'Margem', alinhamento: 'direita',
        render: numeroTitulo(
          (p) => fmtPct(p.margemPct),
          (l) => l.nivel_analise === 'avancado'
            ? 'Margem sobre Receita Bruta — "= Resultado", sem permutas (Avançado)'
            : 'Margem sobre VGV — resultado / VGV nominal (Preliminar)',
        ),
      },
      // ROI já é uma fórmula só nos dois níveis (resultado / investimentoTotal
      // — ver comentário de `ResumoListagem` acima), então não precisa de title.
      { id: 'roi', label: 'ROI', alinhamento: 'direita', valor: numero((p) => fmtPctOuIndef(p.roiPct)) },
      {
        id: 'atualizado_em', label: 'Atualização', alinhamento: 'direita',
        valor: (l: any) => formatarData(l.atualizado_em || l.criado_em),
      },
      {
        id: 'criador', label: 'Criador', alinhamento: 'centro',
        // `autor_nome`/`autor_avatar_url` já vinham na listagem (junção declarada
        // no schema) e nunca eram exibidos. Zero custo de backend.
        render: (l: any) => html`
          <span class="cel-criador" title=${l.autor_nome || ''}>
            <urbi-avatar tamanho="28" nome=${l.autor_nome || '?'} foto=${l.autor_avatar_url || ''}></urbi-avatar>
          </span>`,
      },
      {
        // #659: a linha de ações carrega DOIS grupos, nesta ordem — as
        // transições de status (que saíram do `urbi-select` da coluna Status)
        // e os dois que já existiam. #678: o lápis de renomear saiu daqui —
        // renomear é ação do cabeçalho do estudo agora (`tela-estudo.ts`).
        //
        // #680: `alinhamento: 'direita'` para a coluna receber a classe do
        // primitivo (sem isso a `<td>` não tem `text-align`/`justify-content`
        // à direita — `justify-content:flex-end` sozinho num `inline-flex`
        // só afeta a ÚLTIMA linha de uma fila QUEBRADA, nunca uma única linha
        // já do tamanho do conteúdo).
        //
        // O estilo do container é INLINE, não classe — mesma razão medida na
        // #679: `col.render(linha)` é inserido pelo PRÓPRIO `urbi-tabela`
        // dentro do shadow root DELE (`_renderLinha`, `ui/src/urbi-tabela.ts`),
        // então uma classe do `static styles` de VIAB-TELA-DASHBOARD nunca
        // alcançaria este `<div>`. A defesa real contra o documento rolar na
        // horizontal não é o `flex-wrap` (que dependia da classe morta) — é o
        // `.wrap { overflow: auto }` do próprio `urbi-tabela`, que faz a
        // TABELA rolar dentro do primitivo antes de a fila conseguir esticar
        // o documento. Nenhum caso de render mede esta célula (colunas/linhas
        // chegam por propriedade; o stub do espelho não desenha o conteúdo da
        // tabela — mesma limitação de `frontend/render/casos/funding-pagina.ts`
        // para a lista de operações do Funding); quem confirma a geometria é o autor, na
        // instância intermediária.
        //
        // Todo botão só-ícone da fila declara `.ariaLabel` — é property
        // binding (`.ariaLabel=`), não atributo: `@property() ariaLabel = ''`
        // em `ui/src/urbi-botao.ts` não tem `attribute:` customizado, então o
        // atributo gerado por Lit é `arialabel` (tudo minúsculo), NUNCA
        // `aria-label` — escrever `aria-label="..."` no template marcaria o
        // HOST (inofensivo, ignorado) e deixaria `this.ariaLabel` vazio por
        // dentro, reproduzindo em silêncio o bug de acessibilidade que esta
        // issue existe para consertar. Confirmado em
        // `node_modules/@urbiverso/sdk/dist/index.d.ts` (SDK 57.0.0 instalado),
        // no monorepo (leitura) e em `referencia/ui-urbiverso/primitivos.json`
        // (`"atributo": "arialabel"` para `ariaLabel` em `urbi-botao`) — este
        // PR resincronizou esse espelho junto, porque a versão anterior dele
        // (2026-08-22) ainda não conhecia a prop e o guard de props recusava
        // `.ariaLabel=` como atributo inexistente.
        id: 'acoes', label: '', alinhamento: 'direita',
        // As ações da linha seguem a régua do servidor por `acoesDoEstudo`
        // (transição, duplicar e remover), com a função efetiva que a
        // listagem devolve em `_funcao`: o leitor não vê Duplicar nem
        // Remover, e o editor fora de Rascunho vê Remover desabilitado, com o
        // motivo no `title` — o servidor recusaria com 403.
        render: (l: any) => {
          const acoes = acoesDoEstudo(String(l.status), l._funcao);
          const rotuloRemover = acoes.motivoRemover ?? 'Remover';
          return html`
          <div class="acoes-linha" style="display:inline-flex;flex-wrap:nowrap;justify-content:flex-end;gap:6px;">
            ${acoes.transicoes.map((a: AcaoTransicao) => html`
              <urbi-botao variante=${a.variante} pequeno icone=${a.icone}
                ?desabilitado=${this.statusEmCurso === l.id}
                @click=${(ev: Event) => { ev.stopPropagation(); this._mudarStatus(l, a.para); }}
                title=${a.rotulo} .ariaLabel=${a.rotulo}></urbi-botao>`)}
            ${acoes.duplicar ? html`
              <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-copy"
                @click=${(ev: Event) => { ev.stopPropagation(); this._duplicar(l.id); }}
                title="Duplicar" .ariaLabel=${'Duplicar'}></urbi-botao>` : nothing}
            ${acoes.remover !== 'nao' ? html`
              <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash"
                ?desabilitado=${acoes.remover === 'desabilitado'}
                @click=${(ev: Event) => { ev.stopPropagation(); if (acoes.remover === 'sim') this.removerAlvo = l; }}
                title=${rotuloRemover} .ariaLabel=${rotuloRemover}></urbi-botao>` : nothing}
          </div>`;
        },
      },
    ];
  }

  /**
   * Status na linha — SOMENTE INFORMATIVO, badge colorida, para toda função.
   *
   * ⚠️ **Era um `urbi-select` com os cinco status** para quem não fosse leitor
   * (#659). O status não é uma escolha livre: ele é o estado do estudo, e só
   * muda pelas transições que a alçada permite. O seletor genérico oferecia as
   * cinco opções a qualquer editor e deixava o `422 TRANSICAO_INVALIDA`
   * responder — o usuário descobria o que era proibido errando.
   *
   * As transições agora são botões dedicados na coluna de ações, um por
   * transição VÁLIDA, montados por `acoesTransicao` — a mesma tabela que o
   * backend consulta. O comentário antigo daqui avisava, com razão, que
   * replicar a tabela na tela criaria uma segunda fonte de verdade; a saída não
   * foi copiá-la, foi compartilhá-la (`frontend/estudo-status.ts`).
   *
   * O backend continua sendo o portão: `_mudarStatus` chama a rota, que reavalia
   * gate e alçada, e a recusa continua virando notificação.
   */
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
      urbiVerso.notificar(`Status de "${l.nome_exibicao || l.nome}" agora é ${STATUS_LABEL[novo] || novo}.`, 'sucesso');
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
    if (this.estudosIlegiveis && !this.carregando) return avisoLeitura('os estudos');
    const linhas = this._linhasFiltradas();
    const vazio = !this.carregando && linhas.length === 0;
    const buscando = !!(this.filtros.busca || this.filtros.tipo || this.filtros.status);
    return html`
      <urbi-input
          icone="fa-solid fa-magnifying-glass"
          placeholder="Buscar estudo"
          label="Buscar estudo"
          .valor=${this.filtros.busca ?? ''}
          @urbi:input-change=${(e: CustomEvent) => { this.filtros = { ...this.filtros, busca: String(e.detail.valor ?? '') }; }}
        ></urbi-input>
      <urbi-linha quebrar justificar="entre">
        <urbi-select
          label="Tipo de empreendimento"
          .valor=${this.filtros.tipo ?? ''}
          .opcoes=${[
            { valor: '', rotulo: 'Todos os tipos' },
            { valor: 'loteamento', rotulo: 'Loteamento' },
            { valor: 'incorporacao', rotulo: 'Incorporação' },
          ]}
          @urbi:select-change=${(e: CustomEvent) => { this.filtros = { ...this.filtros, tipo: e.detail.valor }; }}
        ></urbi-select>
        <urbi-select
          label="Status"
          .valor=${this.filtros.status ?? ''}
          .opcoes=${[
            { valor: '', rotulo: 'Todos os status' },
            ...Object.entries(STATUS_LABEL).map(([valor, rotulo]) => ({ valor, rotulo })),
          ]}
          @urbi:select-change=${(e: CustomEvent) => { this.filtros = { ...this.filtros, status: e.detail.valor }; }}
        ></urbi-select>
        ${this.carregando ? nothing : html`
          <urbi-prosa papel="dica" inline>${linhas.length === 1 ? '1 estudo' : `${linhas.length} estudos`}</urbi-prosa>`}
      </urbi-linha>
      ${vazio
        ? (buscando
          ? html`<urbi-estado-vazio icone="fa-solid fa-magnifying-glass"
              mensagem="Nenhum estudo encontrado"
              submensagem="Nenhum estudo bate com a busca e os filtros. Limpe-os para ver a lista inteira."></urbi-estado-vazio>`
          : html`<urbi-estado-vazio icone="fa-solid fa-chart-line"
              mensagem=${this._podeCriar ? 'Nenhum estudo ainda' : 'Nenhum estudo disponível para você'}
              submensagem=${this._podeCriar ? 'Clique em “Criar estudo” para criar o primeiro.' : ''}></urbi-estado-vazio>`)
        : html`
      <urbi-tabela
        expandir
        clicavel
        responsivo="multiline"
        .colunas=${this._colunas()}
        .linhas=${linhas}
        ?carregando=${this.carregando}
        @urbi:tabela-click=${(e: CustomEvent) => {
          const l = e.detail?.linha; if (l?.id) urbiVerso.navegarSub(`/detalhe/${l.id}`);
        }}
      ></urbi-tabela>`}
    `;
  }

  private _renderTerrenos(): TemplateResult {
    if (this.terrenosCarregando) {
      return html`<urbi-loading mensagem="Carregando imóveis do Núcleo..."></urbi-loading>`;
    }
    if (!this.terrenosDisponivel) {
      return html`
        <urbi-card titulo="Terrenos (via Núcleo)">
          <urbi-banner variante="alerta">
            Integração com o Núcleo indisponível ou sem permissão de leitura (${this.terrenosMotivo}).
            Um administrador pode liberar em <strong>Admin → Apps → viabilidade → Núcleo</strong>.
            Enquanto isso, cadastre o terreno no estudo pelo modo <strong>“Inserir novo”</strong>.
          </urbi-banner>
        </urbi-card>
      `;
    }
    const colunas = [
      {
        id: 'nome', label: 'Imóvel',
        // A tabela não tem estado de linha selecionada: o selo é o que marca o terreno do painel ao lado.
        render: (l: any) => (this._ehSelecionado(l)
          ? html`<urbi-linha quebrar><span>${nomeTerreno(l)}</span><urbi-badge cor="sucesso">Selecionado</urbi-badge></urbi-linha>`
          : html`${nomeTerreno(l)}`),
      },
      {
        id: 'tipo', label: 'Tipo',
        render: (l: any) => html`<urbi-badge cor=${l._tipo === 'gleba' ? 'info' : 'padrao'}>${ROTULO_TIPO_TERRENO[l._tipo]}</urbi-badge>`,
      },
      { id: 'area', label: 'Área', alinhamento: 'direita', valor: (l: any) => areaTerreno(l) },
      // Meia tela não comporta os demais parâmetros sem rolar de lado: eles ficam no painel de detalhe.
      { id: 'coef_maximo', label: 'Coef. máx.', alinhamento: 'direita', valor: (l: any) => this._parametro(l, 'coef_maximo') },
      { id: 'vinculo', label: 'Vínculo', alinhamento: 'centro', render: (l: any) => this._vinculoLote(l) },
    ];
    const linhas = filtrarTerrenos(this.terrenos, this.filtroTerreno, this.buscaTerreno);
    const selecionado = this.terrenos.find((t) => this._ehSelecionado(t));
    const podeEditar = ['escrita', 'admin'].includes(urbiVerso.contexto()?.nivel ?? '');
    const orfaos = registrosOrfaos([...this.parametros.values()], this.lotesTodos);
    return html`
      ${this.terrenosAvisoLotes ? html`
        <urbi-banner variante="alerta">
          Lotes ocultos: sem saber quais parcelamentos são de regularização fundiária, ${this.terrenosAvisoLotes}
        </urbi-banner>` : nothing}
      <urbi-linha quebrar>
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
        ${podeEditar && !this.parametrosAviso ? html`
          <urbi-botao variante="fantasma" @click=${() => { this.importarResumo = null; this.parametrosErro = ''; this.importarAberto = true; }}>
            Importar coeficientes (CSV)
          </urbi-botao>` : nothing}
      </urbi-linha>
      ${this.parametrosAviso ? html`
        <urbi-banner variante="alerta">Parâmetros dos lotes indisponíveis: ${this.parametrosAviso}</urbi-banner>` : nothing}
      ${orfaos.length ? html`
        <urbi-banner variante="alerta">${orfaos.length} registro(s) de parâmetros apontam para lote que não existe mais (ou foi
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
          mensagem-vazio=${this.buscaTerreno && this.terrenos.length > 0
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
          .registro=${this.parametros.get(Number(this.loteAberto.id)) ?? null}
          .status=${statusVinculo(this.parametros.get(Number(this.loteAberto.id)), this.loteAberto)}
          .editavel=${!this.parametrosAviso && podeEditar}
          .salvando=${this.parametrosSalvando}
          .erro=${this.parametrosErro}
          @viab-parametros-fechar=${() => { if (!this.parametrosSalvando) { this.loteAberto = null; this.parametrosErro = ''; } }}
          @viab-parametros-salvar=${(e: CustomEvent) => this._salvarParametros(e.detail)}
        ></viab-lote-parametros>` : nothing}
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

  /** Painel de detalhe do terreno: dados do módulo, parâmetros do app (editar segue na janela) e os estudos que o usam. */
  private _renderDetalheTerreno(t: any, podeEditar: boolean): TemplateResult {
    const lote = t._tipo === 'lote';
    const registro = lote ? this.parametros.get(Number(t.id)) : null;
    const linha = (rotulo: string, valor: unknown) => html`
      <urbi-linha justificar="entre">
        <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
        <urbi-prosa inline>${valor}</urbi-prosa>
      </urbi-linha>`;
    const [min, max] = [this._parametro(t, 'coef_minimo'), this._parametro(t, 'coef_maximo')];
    const seHouver = (rotulo: string, valor: unknown) => (valor == null || valor === '' ? nothing : linha(rotulo, valor));
    return html`
      <urbi-card titulo=${nomeTerreno(t)}><urbi-stack>
        ${linha('Tipo', ROTULO_TIPO_TERRENO[t._tipo])}
        ${linha('Área', areaTerreno(t))}
        ${seHouver('Rua', t.rua)}
        ${seHouver('Número', t.numero_lote)}
        ${seHouver('Quadra', t.quadra)}
        ${seHouver('Conjunto', t.conjunto)}
      </urbi-stack></urbi-card>
      ${lote ? html`
        <urbi-card titulo="Parâmetros do lote"><urbi-stack>
          ${linha('Coeficiente (mín. – máx.)', min === max ? min : `${min} – ${max}`)}
          ${linha('Gabarito máximo (pavimentos)', this._parametro(t, 'gabarito_maximo'))}
          ${linha('Área máx. construída', this._areaMaxConstruida(t))}
          ${seHouver('UOS', registro?.uos)}
          ${seHouver('Uso', registro?.uso)}
          ${linha('Vínculo', this._vinculoLote(t))}
          <urbi-botao variante="secundario" bloco @click=${() => { this.loteAberto = t; }}>
            ${podeEditar && !this.parametrosAviso ? 'Editar parâmetros' : 'Ver parâmetros'}
          </urbi-botao>
        </urbi-stack></urbi-card>` : nothing}
      <urbi-card titulo="Estudos neste terreno"><urbi-stack>
        ${this._renderEstudosDoTerreno(t)}
        ${this._podeCriar ? html`
          <urbi-botao variante="primario" bloco icone="fa-solid fa-plus"
            @click=${() => this._abrirFormDoTerreno(t)}>Criar estudo</urbi-botao>` : nothing}
      </urbi-stack></urbi-card>`;
  }

  private _renderEstudosDoTerreno(t: any): TemplateResult {
    if (this.estudosTerrenoErro) {
      return html`<urbi-banner variante="alerta">Não foi possível ler os estudos deste terreno (${this.estudosTerrenoErro}).</urbi-banner>`;
    }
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
            <urbi-prosa inline>${e.nome_exibicao || e.nome}</urbi-prosa>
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

  /** A mesma janela, com o terreno já escolhido: o tipo do imóvel decide o tipo de empreendimento (o servidor recusa outro). */
  private _abrirFormDoTerreno(t: any) {
    this._abrirForm();
    this.form = {
      ...this.form, terreno: t, origem_terreno: 'nucleo',
      tipo_empreendimento: t._tipo === 'gleba' ? 'loteamento' : 'incorporacao',
    };
  }

  private _renderForm(): TemplateResult {
    return html`
      <urbi-modal title="Criar estudo" @urbi-modal:close=${() => this.mostrarForm = false}>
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
    const nome = this.removerAlvo.nome_exibicao || this.removerAlvo.nome;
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

  /** Põe o terreno no estudo recém-criado: o vínculo e a área do cadastro do imóvel, como a tela do estudo grava. */
  private async _vincularTerreno(estudoId: number, terreno: any): Promise<void> {
    // `urbiVerso.api` também RESOLVE com `{ erro: true }`.
    const conferir = (r: any) => { if (r?.erro) throw new Error(r.mensagem || 'resposta de erro do servidor'); return r; };
    const id = Number(terreno.id);
    conferir(await vincularImovel(estudoId, id, terreno._tipo));
    const area = Number(conferir(await buscarImovelNucleo(id))?.area) || 0;
    conferir(await atualizarEstudo(estudoId, { area_terreno_nucleo: area }));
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
      if (terreno && res?.id) {
        try { await this._vincularTerreno(res.id, terreno); }
        catch (e: any) { falhaTerreno = e?.message || 'indisponível'; }
      }
      this.mostrarForm = false;
      // O estudo já existe: a falha do vínculo não volta para a janela (salvar de novo criaria um segundo estudo).
      if (falhaTerreno) {
        urbiVerso.notificar(`Estudo criado, mas o terreno não foi vinculado por completo (${falhaTerreno}). Confira o terreno dentro do estudo.`, 'alerta');
      } else {
        urbiVerso.notificar('Estudo criado (rascunho).', 'sucesso');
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

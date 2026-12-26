import { LitElement, html, css, nothing, svg, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import {
  EVENTO_LABEL, EVENTO_COR, corFaseExtra,
  rotuloPeriodo, rotuloMesRelativo, parseMesAno, problemaJanelaDuranteObra,
  mesAnoParaISO, isoParaMesAno,
} from './fluxo-shared.js';
import {
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarFasesAvancado, criarFaseAvancado, removerFaseAvancado,
} from './viabilidade-api.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { avisoLeitura, falhaDasLeituras, falhaDe, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import { RESPIRO_NOME, rotulosGantt } from './gantt-rotulos.js';
import { RascunhoEstudo, REGISTRO_UNICO, type EventoRascunho } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import './viab-num.js';
import { colgroup, estiloColunas, larguraMinima, type TipoColuna } from './larguras-coluna.js';

const COLUNAS: TipoColuna[] = ['nome', 'mesCalendario', 'mesCalendario', 'periodo', 'acaoTexto'];

// Cronograma do empreendimento — EXCLUSIVO do nível Avançado.
//
// Mostra dois blocos:
//  1. 5 eventos fixos (planejamento … pos_obra) — editáveis pelo usuário (início
//     e duração; travados são calculados automaticamente).
//  2. Fases comerciais (avancado_fases, tipo='cronograma', #168) — criadas
//     SÓ aqui, com nome/início/duração livres, como marcadores do gantt. São
//     uma lista separada das fases de Receitas (tipo='receita', donas de
//     Absorção/Fluxo de Pagamento/Alocações) — antes as duas telas faziam
//     CRUD na mesma lista sem discriminador.
//
// #41 — cada evento padrão exibe sua cor de token distinta na lista e no gantt.
// #42 — CRUD de fases extras posicionadas no gantt.
// #43 — estrela sobre o evento Lançamento (sempre 1 mês); chave ao fim da barra de Obra.

interface LinhaCrono {
  l: any;
  campoInicio: number | null;
  campoDuracao: number | null;
  inicio: number;
  duracao: number;
}

@customElement('viab-fluxo-cronograma')
export class ViabFluxoCronograma extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;

  // Editar um campo não grava: a mudança vai para o rascunho do estudo, e quem
  // grava é o "Salvar alterações" do cabeçalho. Aqui ficam só as linhas SALVAS.
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho, (e) => this._aoEventoDoRascunho(e));

  @state() private params: Record<string, any> = {};
  @state() private crono: any[] = [];
  @state() private fases: any[] = [];
  @state() private cronoCarregando = false;
  /** O estudo que está na tela: outro estudo relê do zero. */
  private _idCarregado: number | null = null;
  @state() private falha: FalhaLeitura | null = null;
  /** O cronograma não foi relido depois de gravar: as linhas da tela são as de antes. */
  @state() private falhaReleitura: FalhaLeitura | null = null;
  /** As leituras deste estudo já deram certo uma vez. */
  private _lido = false;
  /** Ordena as cargas da tela: a mais velha não apaga o aviso nem o carregando da mais nova. */
  private _seqCarga = 0;
  /** Ordena as leituras do cronograma: a resposta mais velha não vence a mais nova. */
  private _seqCrono = 0;

  static styles = [estiloPrimitivo, estiloConteudo, estiloColunas, css`
    .params { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-end; margin-bottom: 8px; }
    /* #430: nota de escopo da duração do Pós-obras — fica sob o nome da fase,
       não ao lado, para não competir com o rótulo. */
    .nota-pos-obras { display: block; font-size: var(--texto-rotulo, 0.75rem); }
    .params urbi-input-data { width: 220px; }
    /* #493 etapa 1: urbi-input-data não tem granularidade de mês (pedido à
       plataforma, sem prop hoje) — o seletor nativo exige escolher um dia,
       que é descartado no handler. Este texto substitui a interação que
       falta até a prop existir. */
    .campo-data-inicio { display: flex; flex-direction: column; gap: 2px; }
    .nota-dia-ignorado { display: block; font-size: var(--texto-rotulo, 0.75rem); }

    table.crono { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; table-layout: fixed; }
    ${larguraMinima('table.crono', COLUNAS)}
    .evento-label { width: 100%; }
    table.crono td.evento urbi-input { flex: 1; min-width: 0; }
    table.crono th {
      text-align: left; font-weight: 600; padding: 8px 10px;
      color: var(--cor-texto-sec);
      font-size: var(--texto-rotulo, 0.75rem);
      border-bottom: 1px solid var(--cor-borda);
    }
    table.crono td {
      padding: 6px 10px;
      border-bottom: 1px solid var(--cor-borda-sutil);
      font-size: var(--texto-corpo, 0.8125rem);
    }
    table.crono td.evento { white-space: nowrap; }
    /* Em leitura o nome é texto, e não campo: longo, ele quebra dentro da coluna. */
    .nome-fase { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
    /* No celular a coluna é mais estreita: menos respiro, e "Pré-lançamento" quebra no hífen. */
    @media (max-width: 600px) { table.crono td.evento { white-space: normal; padding-inline: 4px; } }
    table.crono tbody tr { border-left: 3px solid transparent; }
    .ponto-cor {
      display: inline-block; width: 10px; height: 10px; border-radius: 50%;
      margin-right: 8px; vertical-align: 1px; flex-shrink: 0;
    }
    .evento-label { display: inline-flex; align-items: center; }
    .campo-mes { display: inline-flex; align-items: center; gap: 6px; }
    /* #245, #1165: Início e Duração têm a mesma largura, a da coluna menos o
       lugar do cadeado, que é reservado também nas linhas sem ele. */
    .campo-mes { width: 100%; }
    .campo-mes viab-num { width: calc(100% - 18px); }
    .cadeado { color: var(--cor-texto-sec); font-size: 0.75rem; }
    /* Marcadores do Gantt (estrela no Lançamento, chave no fim da Obra): ícone
       da plataforma dentro de foreignObject, no lugar de emoji em <text>. */
    .marcador-gantt { display: flex; align-items: center; justify-content: center;
      width: 100%; height: 100%; font-size: 11px; line-height: 1; }
    .marcador-gantt.estrela { color: var(--cor-alerta); }
    .marcador-gantt.chave { color: var(--cor-texto-sec); }
    td.periodo { color: var(--cor-texto-sec); white-space: nowrap; }

    .secao-titulo {
      font-size: var(--texto-rotulo, 0.75rem); font-weight: 700; letter-spacing: 0.06em;
      text-transform: uppercase; color: var(--cor-texto-sec);
      padding: 14px 10px 6px; border-bottom: 1px solid var(--cor-borda);
    }
    .acoes-fase { margin-top: 12px; }

    /* #245: a tabela rola de lado, dentro do contêiner, e não a página. */
    .tabela-wrap { overflow-x: auto; }

    .gantt-wrap { margin: 16px 0; overflow-x: auto; }
    .gantt-wrap svg { display: block; min-width: 560px; width: 100%; height: auto; }
  `];

  updated() {
    const id = this.estudo?.id ?? null;
    if (this.estudo?.nivel_analise !== 'avancado' || id === null || id === this._idCarregado) return;
    this._idCarregado = id;
    this.params = {};
    this.crono = [];
    this.fases = [];
    this.falha = null;
    this.falhaReleitura = null;
    this._lido = false;
    this._carregarCronograma();
  }

  private async _carregarCronograma() {
    const id = this.estudo.id;
    const seq = ++this._seqCrono;
    const carga = ++this._seqCarga;
    const rascunho = this.rascunho;
    const desde = rascunho.versao;
    this.cronoCarregando = true;
    try {
      const [params, crono, fasesRes] = await Promise.all([
        semLancar(buscarParametrosAvancado(id)),
        semLancar(buscarCronogramaAvancado(id)),
        semLancar(listarFasesAvancado(id, 'cronograma')),
      ]);
      if (this._idCarregado !== id || carga !== this._seqCarga) return;
      // Leitura que falhou não é cronograma vazio: nada entra na tela nem é conciliado com o digitado.
      this.falha = falhaDasLeituras('o cronograma do estudo', [
        ['os parâmetros do estudo', params], ['o cronograma do estudo', crono], ['as fases do cronograma', fasesRes],
      ]);
      if (this.falha) return;
      this.params = { ...params };
      if (seq === this._seqCrono) this._receberCrono(crono.dados || []);
      this.fases = fasesRes.dados || [];
      this._lido = true;
      this.falhaReleitura = null;
      // O que foi gravado enquanto a leitura viajava pode não estar nela.
      rascunho.gravadosDesde(desde).forEach((e) => this._aoEventoDoRascunho(e));
      rascunho.conciliar('parametros', this.params);
      const perdidas = rascunho.conciliarLista('fase', this.fases);
      if (perdidas.length > 0) {
        urbiVerso.notificar(`${perdidas.join(', ')}: a fase foi removida, e a mudança nela foi descartada.`, 'alerta');
      }
    } finally {
      if (this._idCarregado === id && carga === this._seqCarga) this.cronoCarregando = false;
    }
  }

  /** O cronograma como está gravado. Campo que passou a ser calculado sai do rascunho. */
  private _receberCrono(linhas: any[]) {
    this.crono = linhas;
    const salvo: Record<string, any> = {};
    const calculados: string[] = [];
    for (const ev of linhas) {
      salvo[`${ev.evento}.inicio_mes`] = Number(ev.inicio_mes);
      salvo[`${ev.evento}.duracao_meses`] = Number(ev.duracao_meses);
      if (ev.travado_inicio) calculados.push(`${ev.evento}.inicio_mes`);
      if (ev.travado_duracao) calculados.push(`${ev.evento}.duracao_meses`);
    }
    this.rascunho.descartar('cronograma', REGISTRO_UNICO, calculados);
    this.rascunho.conciliar('cronograma', salvo);
  }

  private _aoEventoDoRascunho(e: EventoRascunho) {
    if (e.tipo !== 'gravado') return;
    if (e.registro.tipo === 'parametros') {
      this.params = { ...this.params, ...e.dados, ...e.resposta };
      // #330: ligar ou desligar o Pré-lançamento muda quais eventos existem.
      if ('tem_pre_lancamento' in e.dados) void this._relerCrono();
    } else if (e.registro.tipo === 'cronograma') {
      this._seqCrono += 1;
      this._receberCrono(e.resposta?.dados || this.crono);
      if (e.resposta?.dados) this.falhaReleitura = null;
    } else if (e.registro.tipo === 'fase') {
      this.fases = this.fases.map((f) => (Number(f.id) === e.registro.id ? { ...f, ...e.dados } : f));
    }
  }

  private async _relerCrono() {
    const id = this._idCarregado;
    const seq = ++this._seqCrono;
    const crono = await semLancar(buscarCronogramaAvancado(id!));
    if (this._idCarregado !== id || seq !== this._seqCrono) return;
    this.falhaReleitura = crono?.erro ? falhaDe('o cronograma recalculado', crono) : null;
    if (!crono?.erro) this._receberCrono(crono.dados || []);
  }

  private _mudarParametro(campo: string, rotulo: string, valor: any, salvo: any) {
    this.rascunho.mudar({ tipo: 'parametros', id: REGISTRO_UNICO, rotulo }, campo, valor, salvo);
  }

  private _mudarEvento(ev: any, campo: 'inicio_mes' | 'duracao_meses', valor: number | null) {
    this.rascunho.mudar(
      { tipo: 'cronograma', id: REGISTRO_UNICO, rotulo: EVENTO_LABEL[ev.evento] || ev.evento },
      `${ev.evento}.${campo}`, valor, Number(ev[campo]));
  }

  private _mudarFase(f: any, campo: 'nome' | 'inicio_mes' | 'duracao_meses', valor: any) {
    this.rascunho.mudar({ tipo: 'fase', id: Number(f.id), rotulo: f.nome || 'Fase' }, campo, valor, f[campo]);
  }

  /**
   * As linhas como estão na tela. `inicio`/`duracao` alimentam o Gantt e o Período
   * e só aceitam mês válido: com o campo apagado ou incompleto, vale o salvo.
   * `campoInicio`/`campoDuracao` são o que está escrito no campo.
   */
  private _linhasNaTela(): { eventos: LinhaCrono[]; fases: LinhaCrono[] } {
    const digitado = this.rascunho.dados('cronograma');
    const linha = (l: any, inicio: any, duracao: any, inicioSalvo: number, duracaoSalva: number): LinhaCrono => ({
      l,
      campoInicio: inicio === undefined ? inicioSalvo : inicio,
      campoDuracao: duracao === undefined ? duracaoSalva : duracao,
      inicio: typeof inicio === 'number' && inicio >= 0 ? inicio : inicioSalvo,
      duracao: typeof duracao === 'number' && duracao >= 0 ? duracao : duracaoSalva,
    });
    return {
      eventos: this.crono.map((ev) => linha(ev, digitado[`${ev.evento}.inicio_mes`], digitado[`${ev.evento}.duracao_meses`],
        Number(ev.inicio_mes), Number(ev.duracao_meses))),
      fases: this.fases.map((f) => {
        const d = this.rascunho.dados('fase', Number(f.id));
        return linha({ ...f, nome: 'nome' in d ? d.nome : f.nome }, d.inicio_mes, d.duracao_meses,
          Number(f.inicio_mes ?? 0), Number(f.duracao_meses ?? 12));
      }),
    };
  }

  render(): TemplateResult {
    if (this.estudo?.nivel_analise !== 'avancado') return html`${nothing}`;
    if (this.cronoCarregando && this.crono.length === 0) {
      return html`<urbi-loading mensagem="Carregando cronograma..."></urbi-loading>`;
    }
    if (this.falha && !this._lido) return avisoLeitura(this.falha, () => this._carregarCronograma());
    const params = this.rascunho.aplicar('parametros', this.params);
    const linhas = this._linhasNaTela();
    const dataInicio = params.data_inicio_projeto ?? null;
    const dis = !this.editavel;
    // #225: Lançamento que alcança o fim da Obra deixa "Durante a obra" vazia.
    const probObra = this.crono.length > 0 ? problemaJanelaDuranteObra(
      linhas.eventos.map(({ l, inicio, duracao }) => ({ ...l, inicio_mes: inicio, duracao_meses: duracao }))) : null;
    return html`
      ${this.falha ? avisoLeitura(this.falha, () => this._carregarCronograma(), LEITURA_ANTERIOR)
        : this.falhaReleitura ? avisoLeitura(this.falhaReleitura, () => this._relerCrono(), LEITURA_ANTERIOR) : nothing}
      <urbi-card titulo="Cronograma do empreendimento">
        <div class="params">
          <span class="campo-data-inicio">
            <urbi-input-data
              label="Data de início do projeto"
              obrigatorio
              ?desabilitado=${dis}
              .valor=${mesAnoParaISO(params.data_inicio_projeto)}
              @urbi:input-data-change=${(e: CustomEvent) => {
                // BUG7-19: urbi-input-data não tem modo mês/ano — o seletor nativo
                // sempre mostra um dia, mas ele é descartado aqui: o formato
                // persistido continua "mmm/AAAA" (contrato do motor, mês 0
                // relativo), como se o dia fosse sempre 1º.
                this._mudarParametro('data_inicio_projeto', 'Data de início do projeto',
                  isoParaMesAno(e.detail.valor) || null, this.params.data_inicio_projeto);
              }}
            ></urbi-input-data>
            <!-- #493 etapa 1: sem granularidade de mês no primitivo (pedido à
                 plataforma), este texto é a compensação até ela existir. -->
            <span class="sec nota-dia-ignorado">O dia é ignorado — sempre tratado como o 1º do mês.</span>
          </span>
          <urbi-checkbox
            label="Este empreendimento tem Pré-lançamento"
            ?desabilitado=${dis}
            ?marcado=${params.tem_pre_lancamento !== false}
            @urbi:checkbox-change=${(e: CustomEvent) => {
              // #330: quando o autor desmarca, o Lançamento passa a ancorar
              // direto no fim do Planejamento (recalcularTravados, backend).
              this._mudarParametro('tem_pre_lancamento', 'Pré-lançamento',
                e.detail.marcado, this.params.tem_pre_lancamento !== false);
            }}
          ></urbi-checkbox>
        </div>
        ${dataInicio && !parseMesAno(dataInicio) ? html`
          <urbi-banner variante="erro">Data de início inválida — use o formato mmm/AAAA (ex.: jan/2027).</urbi-banner>` : nothing}
        ${!dataInicio ? html`
          <urbi-banner variante="alerta">Defina a data de início do projeto — ela ancora o mês 0 de todo o fluxo.</urbi-banner>` : nothing}
        ${probObra ? html`
          <urbi-banner variante="alerta">${probObra}</urbi-banner>` : nothing}
        <!-- Rodada 18, fase 7: o Gantt vem logo depois da data de início, do
             Pré-lançamento e dos avisos, e antes das fases; ele acompanha o
             rascunho (a mesma conta da coluna Período). -->
        ${this._renderGantt(dataInicio, linhas)}

        <div class="tabela-wrap">
        <table class="crono">
          ${colgroup(COLUNAS, dis)}
          <thead>
            <tr>
              <th>Fase</th>
              <th>Início</th>
              <th>Duração</th>
              <th>Período</th>
              ${!dis ? html`<th></th>` : nothing}
            </tr>
          </thead>
          <tbody>
            <tr><td colspan=${dis ? 4 : 5} class="secao-titulo">Fases fixas</td></tr>
            ${linhas.eventos.map((l) => this._linhaEvento(l, dataInicio, dis))}
            ${this.fases.length > 0 ? html`
              <tr><td colspan=${dis ? 4 : 5} class="secao-titulo">Fases customizadas</td></tr>
              ${linhas.fases.map((l, i) => this._linhaFase(l, i, dataInicio, dis))}
            ` : nothing}
          </tbody>
        </table>
        </div>

        ${!dis ? html`
          <div class="acoes-fase">
            <urbi-botao variante="secundario" icone="fa-solid fa-plus" @click=${this._adicionarFase}>
              Adicionar fase
            </urbi-botao>
          </div>` : nothing}
      </urbi-card>
    `;
  }

  private _linhaEvento(linha: LinhaCrono, dataInicio: string | null, dis: boolean): TemplateResult {
    const { l: ev, inicio, duracao } = linha;
    // #165/#166: os overrides por nome de evento que existiam aqui (pre_lancamento
    // sempre travado, lancamento sempre destravado) tratavam só o SINTOMA — o
    // backend (recalcularTravados, avancado.ts) é quem decide travado_inicio/
    // travado_duracao de verdade, e agora já deriva pre_lancamento.inicio_mes do
    // fim do Planejamento (#165) e não força mais lancamento.duracao_meses = 1
    // (#166). Confiar direto nas flags evita o desalinho que gerava 422 ao editar.
    const travadoIni = Boolean(ev.travado_inicio);
    const travadoDur = Boolean(ev.travado_duracao);
    const cor = EVENTO_COR[ev.evento] || 'var(--cor-texto-sec)';
    return html`
      <tr style="border-left: 3px solid ${cor}">
        <td class="evento">
          <span class="evento-label">
            <span class="ponto-cor" style="background:${cor}"></span>
            ${EVENTO_LABEL[ev.evento] || ev.evento}
          </span>
          <!-- #430: "Pós-obras" é a fase de CUSTO. A janela COMERCIAL depois da
               entrega chama-se "Pós-chaves", tem 12 meses fixos e não sai daqui: esticar esta duração NÃO amplia a janela de venda. -->
          ${ev.evento === 'pos_obra' ? html`
            <span class="sec nota-pos-obras" title="A janela de vendas e de pagamento depois da entrega é o Pós-chaves, de 12 meses fixos — ela não muda com esta duração.">duração de custos</span>` : nothing}
        </td>
        <td>
          <span class="campo-mes">
            <viab-num casas-decimais="0" sufixo="º mês" passo="1"
              rotulo-acessivel="Início de ${EVENTO_LABEL[ev.evento] || ev.evento}"
              sufixo-mes=${dataInicio ? rotuloMesRelativo(dataInicio, inicio) : ''}
              ?desabilitado=${dis || travadoIni}
              .valor=${linha.campoInicio}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudarEvento(ev, 'inicio_mes', e.detail.valor)}
            ></viab-num>
            ${travadoIni ? html`<urbi-icone class="cadeado" classe="fa-solid fa-lock" title="Calculado automaticamente"></urbi-icone>` : nothing}
          </span>
        </td>
        <td>
          <span class="campo-mes">
            <viab-num casas-decimais="0" sufixo="meses" passo="1"
              rotulo-acessivel="Duração de ${EVENTO_LABEL[ev.evento] || ev.evento}"
              sufixo-mes=${dataInicio ? rotuloMesRelativo(dataInicio, inicio + duracao - 1) : ''}
              ?desabilitado=${dis || travadoDur}
              .valor=${linha.campoDuracao}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudarEvento(ev, 'duracao_meses', e.detail.valor)}
            ></viab-num>
            ${travadoDur ? html`<urbi-icone class="cadeado" classe="fa-solid fa-lock" title="Duração fixa"></urbi-icone>` : nothing}
          </span>
        </td>
        <td class="periodo">${rotuloPeriodo(dataInicio, inicio, duracao)}</td>
        ${!dis ? html`<td></td>` : nothing}
      </tr>
    `;
  }

  private _linhaFase(linha: LinhaCrono, idx: number, dataInicio: string | null, dis: boolean): TemplateResult {
    const cor = corFaseExtra(idx);
    const { l: f, inicio, duracao } = linha;
    // A linha SALVA é a referência de cada edição; `f` já traz o nome digitado.
    const salva = this.fases[idx];
    const nomeExibido = f.nome || '';
    // #908: nome acessível dos steppers — aparado, com ordem da fase quando vazio (nomes iguais não se repetem).
    const nomeAcessivel = String(nomeExibido).trim() || `Fase ${idx + 1}`;
    return html`
      <tr style="border-left: 3px solid ${cor}">
        <td class="evento" title=${nomeExibido || nothing}>
          <span class="evento-label">
            <span class="ponto-cor" style="background:${cor}"></span>
            ${dis ? html`<span class="nome-fase">${nomeExibido || 'Fase'}</span>` : html`
              <urbi-input .valor=${nomeExibido} placeholder="Nome da fase"
                @urbi:input-change=${(e: CustomEvent) => this._mudarFase(salva, 'nome', e.detail.valor)}
              ></urbi-input>`}
          </span>
        </td>
        <td>
          <span class="campo-mes">
            <viab-num casas-decimais="0" sufixo="º mês" passo="1"
              rotulo-acessivel="Início de ${nomeAcessivel}"
              sufixo-mes=${dataInicio ? rotuloMesRelativo(dataInicio, inicio) : ''}
              ?desabilitado=${dis}
              .valor=${linha.campoInicio}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudarFase(salva, 'inicio_mes', e.detail.valor)}
            ></viab-num>
          </span>
        </td>
        <td>
          <span class="campo-mes">
            <viab-num casas-decimais="0" sufixo="meses" passo="1"
              rotulo-acessivel="Duração de ${nomeAcessivel}"
              sufixo-mes=${dataInicio ? rotuloMesRelativo(dataInicio, inicio + duracao - 1) : ''}
              ?desabilitado=${dis}
              .valor=${linha.campoDuracao}
              @urbi:input-numero-change=${(e: CustomEvent) => this._mudarFase(salva, 'duracao_meses', e.detail.valor)}
            ></viab-num>
          </span>
        </td>
        <td class="periodo">${rotuloPeriodo(dataInicio, inicio, duracao)}</td>
        ${!dis ? html`
          <td>
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" title="Remover fase"
              .ariaLabel=${'Remover fase'}
              @click=${() => this._removerFase(f)}></urbi-botao>
          </td>` : nothing}
      </tr>
    `;
  }

  private _adicionarFase = async () => {
    try {
      const res = avisarSeGravou(this, ['cronograma'], await criarFaseAvancado(this.estudo.id, {
        tipo: 'cronograma',
        nome: `Fase ${this.fases.length + 1}`,
        ordem: this.fases.length,
        inicio_mes: 0,
        duracao_meses: 12,
      }));
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao criar fase', 'erro'); return; }
      this.fases = [...this.fases, res];
      urbiVerso.notificar('Fase adicionada.', 'sucesso');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao criar fase', 'erro');
    }
  };

  private async _removerFase(f: any) {
    try {
      const res = avisarSeGravou(this, ['cronograma'], await removerFaseAvancado(this.estudo.id, f.id));
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover fase', 'erro'); return; }
      this.fases = this.fases.filter((x) => x.id !== f.id);
      this.rascunho.esquecer('fase', Number(f.id));
      urbiVerso.notificar('Fase removida.', 'sucesso');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao remover fase', 'erro');
    }
  }

  // Gantt em SVG puro: eventos fixos (barras) + fases extras (tracejadas).
  // #43 — estrela sobre o evento Lançamento (1 mês); chave ao fim da barra de Obra.
  // Os dois são `urbi-icone` num foreignObject: a tela não desenha emoji.
  private _renderGantt(dataInicio: string | null, linhas: { eventos: LinhaCrono[]; fases: LinhaCrono[] }): TemplateResult {
    const todasLinhas: Array<{ label: string; inicio: number; duracao: number; cor: string; tracejado: boolean; marcador?: 'estrela' | 'chave' }> = [
      ...linhas.eventos.map(({ l: ev, inicio, duracao }) => ({
        label: EVENTO_LABEL[ev.evento] || ev.evento,
        inicio,
        duracao,
        cor: EVENTO_COR[ev.evento] || 'var(--cor-texto-sec)',
        tracejado: false,
        marcador: ev.evento === 'lancamento' ? 'estrela' as const : ev.evento === 'obra' ? 'chave' as const : undefined,
      })),
      ...linhas.fases.map(({ l: f, inicio, duracao }, i) => ({
        label: f.nome || `Fase ${i + 1}`,
        inicio,
        duracao,
        cor: corFaseExtra(i),
        tracejado: true,
        marcador: undefined,
      })),
    ];

    if (todasLinhas.length === 0) return html``;

    const fim = Math.max(...todasLinhas.map((l) => l.inicio + l.duracao - 1), 1);
    const W = 800;
    const { margem: padL, rotulos } = rotulosGantt(todasLinhas.map((l) => l.label));
    const padR = 20;
    const rowH = 26;
    const topo = 8;
    const eixoH = 22;
    const H = topo + todasLinhas.length * rowH + eixoH;

    const escala = (mes: number) => padL + (fim > 0 ? (mes / fim) : 0) * (W - padL - padR);
    const largura = (dur: number) => Math.max((dur / Math.max(fim, 1)) * (W - padL - padR), 4);

    const passo = Math.max(3, Math.ceil(fim / 8 / 3) * 3);
    const ticks: number[] = [];
    for (let m = 0; m <= fim; m += passo) ticks.push(m);

    const corTexto = 'var(--cor-texto-sec)';
    const LADO_MARCADOR = 14;
    const marcadorGantt = (xIni: number, y: number, tipo: 'estrela' | 'chave', classe: string, rotulo: string) => svg`
      <foreignObject x=${xIni} y=${y + (rowH - LADO_MARCADOR) / 2} width=${LADO_MARCADOR} height=${LADO_MARCADOR}>
        ${html`<div class="marcador-gantt ${tipo}" title=${rotulo}><urbi-icone classe=${classe}></urbi-icone></div>`}
      </foreignObject>`;
    // Estrela à esquerda do início do Lançamento; chave logo depois do fim da Obra.
    const estrela = (x: number, y: number) => marcadorGantt(x - 4 - LADO_MARCADOR, y, 'estrela', 'fa-solid fa-star', 'Lançamento');
    const chave = (xFim: number, y: number) => marcadorGantt(xFim + 4, y, 'chave', 'fa-solid fa-key', 'Entrega das chaves');
    const corGrade = 'var(--cor-borda-sutil)';

    return html`
      <div class="gantt-wrap" role="img" aria-label="Gantt do cronograma">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
          ${ticks.map((m) => svg`
            <line x1=${escala(m)} y1=${topo} x2=${escala(m)} y2=${H - eixoH} stroke=${corGrade} stroke-width="1" />
            <text x=${escala(m)} y=${H - 6} font-size="10" fill=${corTexto} text-anchor="middle">
              ${rotuloMesRelativo(dataInicio, m)}
            </text>`)}
          ${todasLinhas.map((linha, i) => {
            const y = topo + i * rowH;
            const x = escala(linha.inicio);
            const w = largura(linha.duracao);
            const { cor, tracejado, marcador } = linha;
            const umMes = linha.duracao <= 1;
            const xFim = x + w;

            return svg`
              <text x=${padL - RESPIRO_NOME} y=${y + rowH / 2 + 4} font-size="11" fill=${corTexto} text-anchor="end">
                ${rotulos[i].texto}${rotulos[i].completo ? svg`<title>${rotulos[i].completo}</title>` : nothing}
              </text>
              ${umMes && !tracejado
                ? svg`
                  <circle cx=${x + 4} cy=${y + rowH / 2} r="6" fill=${cor} />
                  ${marcador === 'estrela' ? estrela(x, y) : nothing}`
                : svg`
                  <rect x=${x} y=${y + 6} width=${w} height=${rowH - 12} rx="3" fill=${cor}
                    opacity=${tracejado ? '0.55' : '0.9'}
                    stroke=${tracejado ? cor : 'none'} stroke-width=${tracejado ? '1.5' : '0'}
                    stroke-dasharray=${tracejado ? '4 3' : 'none'} />
                  ${marcador === 'chave' ? chave(xFim, y) : nothing}
                  ${marcador === 'estrela' ? estrela(x, y) : nothing}`}
            `;
          })}
        </svg>
      </div>
    `;
  }
}

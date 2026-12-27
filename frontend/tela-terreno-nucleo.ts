import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloConteudo } from './estilos.js';
import { fmtM2, fmtNum } from './viab-format.js';
import {
  urbiVerso, listarGlebasNucleo, listarLotesNucleo, listarParcelamentosNucleo,
  buscarEstudo, listarImoveis, vincularImovel, desvincularImovel, atualizarEstudo,
} from './viabilidade-api.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { avisoLeitura, botaoTentarDeNovo, falhaDe, type FalhaLeitura } from './leitura.js';
import { paraNumero } from './lote-parametros.js';
import { mesmoValor, REGISTRO_UNICO, type RascunhoEstudo } from './premissas-rascunho.js';
import { gravacaoEmCurso } from './rascunho-gravacao.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import {
  areaDoTerreno, cidadesDoTerreno, cidadeUf, coeficientesDoTerreno, diferencasDoTerreno,
  textoDasFaltas, type DiferencaDoTerreno, type ImovelDoTerreno,
} from './terreno-estudo.js';
import { lerImoveisDoTerreno } from './terreno-leitura.js';
import { somarAreas, type SomaAreas } from './terreno-soma.js';
import {
  lerSituacoesDosTerrenos, ROTULO_SITUACAO, seloSituacao, situacaoDe, textoDosOutros, type SituacaoDoTerreno, type Situacoes,
} from './terrenos-situacao.js';

// Seleção do terreno vindo do Núcleo (§4.1/§6.6).
//   Loteamento   → 1 gleba (single-select)
//   Incorporação → 1+ lotes (multi-select)
// A área somada dos imóveis é persistida em `estudos.area_terreno_nucleo` e, na
// Incorporação, a média dos coeficientes do cadastro dos lotes nos dois campos de
// coeficiente do estudo: são os valores que o cálculo usa. A UF também vai. Nome, endereço,
// cidade e os outros parâmetros não são gravados no estudo: lidos pelo vínculo. Só editável em
// Rascunho por editor+ (o backend de vínculo reforça). Degrada com banner quando
// a flag de leitura do Núcleo não está concedida (403) — a app não quebra.
//
// A área autoritativa vem sempre de GET /imoveis/:id (a área é atributo do
// supertipo `imoveis`; a listagem de subtipo pode não trazê-la). A listagem de
// glebas/lotes serve só para o seletor de candidatos (rótulo = id_legivel).
//
// Filtro de lotes (Incorporação só): ficam de fora os lotes de parcelamento em
// "regularização fundiária" (o booleano `parcelamentos.regularizacao` no
// Núcleo) E os de parcelamento vinculado a um setor habitacional
// (`parcelamentos.setor_habitacional_id` preenchido) — os dois critérios que o
// autor pediu (#746). Nenhum dos dois é coluna de lote/imóvel: o lote herda
// isso via `parcelamento_id`. O Núcleo não tem filtro server-side por essas
// colunas (camposFiltro de /lotes não faz join até parcelamentos), então
// resolvemos o conjunto de ids excluídos à parte e filtramos no cliente. Como a exclusão acontece depois da paginação do servidor, a
// navegação por número de página deixa de fazer sentido (uma "página" pode vir
// com menos itens do que pedimos) — o seletor de lote acumula em lotes de 200
// (teto do Núcleo) com um botão "Carregar mais", em vez de Anterior/Próxima.
// Loteamento (glebas) não usa nada disso e mantém a paginação numérica antiga.
//
// Terreno que mudou depois: o estudo não muda sozinho. Com as leituras boas, a
// diferença entre o terreno de hoje e o estudo vira aviso, com "Atualizar do terreno".
// Só a CRIAÇÃO pelo terreno leva coeficientes e UF sozinha (`tela-dashboard.ts`); vincular ou
// desvincular aqui grava a área, e o resto vai para o aviso: o máximo 3 com que todo estudo
// nasce não se distingue de um 3 que a pessoa escolheu.
//
// Situação (livre, em estudo, comprometido, usado) e os outros estudos que citam o terreno: aviso, não
// trava. Sem a leitura, a tela avisa e não diz nada do terreno — nunca "Livre".
//
// Soma das áreas: se a leitura de QUALQUER imóvel vinculado falhar, nada é
// gravado (o total anterior fica) e a tela avisa. A pendência não é um campo:
// é a diferença entre a soma lida agora e a área gravada, por isso sobrevive à
// recarga da página. O botão "Refazer soma" grava sem desvincular.
//
// A soma que se grava parte da lista de vínculos relida do servidor, nunca de
// `estudo.imoveis`: esse retrato fica velho quando a recarga do pai falha ou
// quando a pessoa troca de aba no meio da gravação. As somas correm uma de cada
// vez, para que uma leitura antiga não grave depois de uma nova.

interface OpcaoCandidato { valor: string; rotulo: string; }

/** As linhas de uma página do módulo. Resposta sem a lista é leitura que falhou, e não página vazia. */
function linhasDa(lista: any): any[] {
  if (!Array.isArray(lista?.dados)) throw new Error(lista?.mensagem || 'O módulo imobiliário respondeu sem a lista');
  return lista.dados;
}

const POR_PAGINA_GLEBA = 50;
const POR_PAGINA_LOTE = 200; // teto de paginação do Núcleo (docs/shell/nucleo.md § Paginação)
const DEBOUNCE_BUSCA_MS = 400;

// Fila das somas, por estudo. É do módulo, e não do componente: `tela-estudo`
// remonta a seção a cada recarga, e a soma da instância anterior pode ainda
// estar lendo.
const filasDeSoma = new Map<number, Promise<unknown>>();

@customElement('viab-terreno-nucleo')
export class ViabTerrenoNucleo extends LitElement {
  @property({ attribute: false }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  /** Sem abrir a escolha dos terrenos: quem pode editar vê a soma divergente e a refaz. */
  @property({ type: Boolean }) podeRefazer = false;

  /** O que está por salvar no estudo: o aviso compara com ele, e "Atualizar do terreno" troca o que a pessoa viu. */
  @property({ attribute: false }) rascunho: RascunhoEstudo | null = null;
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho);

  @state() private carregando = true;
  @state() private disponivel = true;
  @state() private motivo = '';
  @state() private opcoes: OpcaoCandidato[] = [];
  @state() private vinculados: ImovelDoTerreno[] = [];
  @state() private salvando = false;
  /** `null` = situação não lida. */
  @state() private situacoes: Situacoes | null = null;
  @state() private falhaSituacoes: FalhaLeitura | null = null;
  private _situacoesSeq = 0;

  // Paginação numérica — só usada pelo ramo Loteamento (gleba).
  @state() private _pagina = 1;
  @state() private _totalItens = 0;

  // Acumulação — só usada pelo ramo Incorporação (lote).
  @state() private _loteCursor = 1;
  @state() private _loteTemMais = false;
  @state() private _loteTotalBruto = 0;
  @state() private _carregandoMais = false;
  @state() private _busca = '';
  // Só cobre a busca disparada por digitação (debounce) — o carregamento
  // inicial já fica atrás do spinner de página inteira (`carregando`).
  @state() private _buscando = false;
  private _buscaDebounce: ReturnType<typeof setTimeout> | null = null;

  // Conjunto de ids de parcelamento excluídos — regularizacao=true OU
  // setor_habitacional_id preenchido (Incorporação só).
  // null = ainda não resolvido; undefined de fetch (indisponível) não bloqueia
  // o seletor, só desliga o filtro com um aviso.
  @state() private _idsRegularizacao: Set<number> | null = null;
  @state() private _regularizacaoIndisponivel = false;
  private _motivoRegularizacao = '';
  /** A busca ou o "Carregar mais" falhou: `mais` diz qual, para "Tentar de novo" repetir o mesmo. */
  @state() private _falhaLotes: (FalhaLeitura & { mais: boolean }) | null = null;
  // Promise em voo de `_carregarIdsRegularizacao()`, para as duas corridas do
  // primeiro mount (connectedCallback + updated()) ESPERAREM A MESMA busca em
  // vez de disparar duas e escrever `_idsRegularizacao`/`_regularizacaoIndisponivel`
  // sem guarda de sequência — a mais lenta das duas sobrescrevia o resultado
  // da mais rápida, mesmo já descartada pelo `_cargaSeq`. Achado do Codex no
  // PR #697.
  private _idsRegularizacaoPromise: Promise<void> | null = null;

  static styles = [estiloConteudo, css`
    .lista { display: flex; flex-direction: column; gap: 16px; margin-bottom: 12px; }
    .imovel, .situacao { display: flex; flex-direction: column; gap: 8px; }
    .item { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .item .nome { flex: 1; font-size: var(--texto-corpo, 0.8125rem); }
    .item .area { color: var(--cor-texto-sec); font-variant-numeric: tabular-nums; text-align: right; }
    .total { display: flex; justify-content: space-between; margin-top: 8px; font-weight: 600; }
    .add { display: flex; gap: 8px; align-items: flex-end; margin-top: 12px; }
    .add urbi-select { flex: 1; min-width: 180px; }
    .busca { display: block; width: 100%; min-height: 32px; box-sizing: border-box; margin-top: 12px; }
    urbi-banner { margin-bottom: 12px; }
    .pag-info { display: block; margin-top: 8px; font-size: 0.75rem; color: var(--cor-texto-sec); }
    .pag-btns { display: flex; gap: 8px; margin-top: 8px; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this._carregar();
    if (this.hasUpdated) this._carregarSituacoes();
  }
  updated(ch: Map<string, unknown>) {
    // `1`, sempre — o ramo lote ignora este argumento (reseta o próprio
    // cursor em `_carregar`), mas o ramo gleba usa `paginaGleba` como
    // default de `_carregar()`. Sem o `1` explícito, trocar de estudo
    // enquanto o seletor de gleba está na página 3 pedia a página 3 do
    // estudo NOVO em vez de voltar para a 1.
    if (ch.has('estudo')) { this._carregar(1); this._carregarSituacoes(); }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._buscaDebounce) { clearTimeout(this._buscaDebounce); this._buscaDebounce = null; }
  }

  private async _carregarSituacoes() {
    if (!this.estudo) return;
    const seq = ++this._situacoesSeq;
    try {
      const lidas = await lerSituacoesDosTerrenos();
      if (seq !== this._situacoesSeq) return;
      this.situacoes = lidas;
      this.falhaSituacoes = null;
    } catch (e: any) {
      if (seq !== this._situacoesSeq) return;
      this.situacoes = null;
      this.falhaSituacoes = falhaDe('a situação dos terrenos', e);
    }
  }

  /** O tipo é o do vínculo e, no vínculo antigo sem tipo, o que o estudo exige — a mesma regra do servidor. */
  private _situacaoDoVinculado(v: ImovelDoTerreno): SituacaoDoTerreno | null {
    const vinculo = this._vinculos.find((x) => Number(x.id) === v.vinculoId);
    return situacaoDe(this.situacoes, vinculo?.tipo_imovel ?? this._subtipo, v.imovelId);
  }

  private _outros(s: SituacaoDoTerreno | null): string { return textoDosOutros(s, this.estudo.id); }

  private _renderFalhaSituacoes() {
    return this.falhaSituacoes && (this.editavel || this.vinculados.length > 0)
      ? avisoLeitura(this.falhaSituacoes, () => this._carregarSituacoes(), 'Sem ela, não dá para dizer se outro estudo usa o terreno.')
      : nothing;
  }

  private get _ehLoteamento(): boolean {
    return this.estudo?.tipo_empreendimento === 'loteamento';
  }
  private get _subtipo(): string { return this._ehLoteamento ? 'gleba' : 'lote'; }
  private get _vinculos(): any[] { return this.estudo?.imoveis ?? []; }

  // `connectedCallback()` chama `_carregar()` e a primeira atribuição de
  // `estudo` (o Lit conta null→objeto como mudança) dispara `updated()`, que
  // chama de novo — as DUAS corridas acontecem sempre no primeiro mount. Para
  // o ramo gleba isso é inofensivo (cada chamada SUBSTITUI `this.opcoes`),
  // mas o ramo lote ACUMULA (`[...this.opcoes, ...novas]`) — sem guarda, as
  // duas corridas resolvem uma depois da outra e duplicam cada lote na lista.
  // Medido: sem este contador, o seletor mostrava "L2-OK" duas vezes.
  private _cargaSeq = 0;

  private async _carregar(paginaGleba = this._pagina) {
    if (!this.estudo) return;
    const seq = ++this._cargaSeq;
    const estudoId = this.estudo.id;
    this.carregando = true;
    // Uma busca em voo ficou para trás com o `seq` acima, e não desliga mais o próprio carregando.
    this._buscando = false;
    this.disponivel = true;
    this.motivo = '';
    try {
      if (this._ehLoteamento) {
        const lista = await listarGlebasNucleo('', paginaGleba, POR_PAGINA_GLEBA);
        if (seq !== this._cargaSeq) return;
        const glebas = linhasDa(lista);
        this._totalItens = lista?.total ?? 0;
        this._pagina = paginaGleba;
        const usados = new Set(this._vinculos.map((v) => Number(v.imovel_nucleo_id)));
        this.opcoes = glebas
          .filter((o: any) => !usados.has(Number(o.id)))
          .map((o: any) => ({ valor: String(o.id), rotulo: o.id_legivel || `#${o.id}` }));
      } else {
        if (this._idsRegularizacao === null) {
          this._idsRegularizacaoPromise ??= this._carregarIdsRegularizacao();
          await this._idsRegularizacaoPromise;
        }
        if (seq !== this._cargaSeq) return;
        this._loteCursor = 1;
        this.opcoes = [];
        await this._carregarLotes({ reiniciar: true, seq });
        if (seq !== this._cargaSeq) return;
      }
    } catch (e: any) {
      if (seq !== this._cargaSeq) return;
      this.disponivel = false;
      this.motivo = e?.message || 'Indisponível';
    }
    // Também com o módulo fora do ar: o cadastro é do app e continua respondendo.
    const vinculados = await lerImoveisDoTerreno(this._vinculos);
    if (seq !== this._cargaSeq) return;
    this.vinculados = vinculados;
    this.carregando = false;
    // Quem mostra os nomes fora daqui não lê de novo. O imóvel que não deu para ler vai pelo número; `null`: nenhum deu.
    const lidos = this.disponivel && this.vinculados.some((v) => v.area !== null);
    this.dispatchEvent(new CustomEvent('viab:imoveis-lidos', {
      detail: { estudoId, nomes: lidos ? vinculados.map((v) => v.rotulo) : null, cidades: cidadesDoTerreno(vinculados) },
    }));
  }

  // Resolve o conjunto de parcelamentos excluídos (regularização fundiária ou
  // setor habitacional) uma vez (não repete por lote/página). Pagina em laço até a página vir incompleta —
  // o Núcleo não tem "trazer tudo" (docs/shell/nucleo.md § Paginação).
  private async _carregarIdsRegularizacao(): Promise<void> {
    const ids = new Set<number>();
    try {
      let pagina = 1;
      for (;;) {
        const lista = await listarParcelamentosNucleo(pagina, POR_PAGINA_LOTE);
        const dados = linhasDa(lista);
        for (const p of dados) {
          // #746: os dois critérios. `!= null` de propósito — `0` seria um id.
          if (p?.regularizacao || p?.setor_habitacional_id != null) ids.add(Number(p.id));
        }
        const totalPaginas = Number(lista?.paginas) || 1;
        if (dados.length < POR_PAGINA_LOTE || pagina >= totalPaginas) break;
        pagina += 1;
      }
      this._idsRegularizacao = ids;
      this._regularizacaoIndisponivel = false;
    } catch (e: any) {
      this._motivoRegularizacao = e?.message || '';
      // Não bloqueia o seletor de lote por causa disto — só desliga o filtro
      // NESTA passada. Não grava um Set aqui: `_idsRegularizacao` fica
      // `null`, que é o mesmo gatilho de "ainda não carregado" usado em
      // `_carregar()` — uma falha transitória (rede, 5xx) não trava o filtro
      // desligado para sempre; a próxima `_carregar()` (troca de estudo,
      // por exemplo) tenta de novo, em vez de ficar presa ao resultado da
      // primeira tentativa pela vida inteira do componente.
      this._regularizacaoIndisponivel = true;
    } finally {
      this._idsRegularizacaoPromise = null;
    }
  }

  // Busca e acumula o próximo lote de candidatos (Incorporação). `reiniciar`
  // zera a acumulação antes de buscar (troca de busca por texto ou de estudo).
  // `seq` é o mesmo contador de `_carregar()` — sem checá-lo de novo aqui
  // (não só no chamador), uma corrida que passou pelo `if (seq !== ...)` de
  // `_carregar()` mas ainda está com este `await` em voo escreveria por cima
  // do resultado de uma corrida mais nova de qualquer forma.
  //
  // A página 1 é ordenada por `id DESC` (recência), não por elegibilidade —
  // se os candidatos mais recentes calharem de ser TODOS excluídos (já
  // vinculados ou de regularização fundiária), essa página sozinha fica
  // vazia mesmo havendo milhares de lotes elegíveis adiante. Por isso o laço
  // abaixo continua pedindo a próxima página sozinho enquanto não achar
  // nenhum candidato elegível e ainda houver mais — sem isto, a tela mostrava
  // "0 lotes elegíveis" na busca vazia e só populava depois que o usuário
  // digitava um termo (que muda para busca por texto no servidor, um
  // conjunto diferente e normalmente menor). Achado do usuário, 2026-09-16.
  private async _carregarLotes(opts: { reiniciar?: boolean; seq?: number } = {}): Promise<void> {
    const seq = opts.seq ?? this._cargaSeq;
    this._falhaLotes = null;
    if (opts.reiniciar) {
      this._loteCursor = 1;
      this.opcoes = [];
      // Some com "Carregar mais" enquanto a página 1 da busca nova está em
      // voo — sem isto, o botão da busca ANTERIOR fica visível e clicável
      // nessa janela; um clique nele dispara `_carregarMaisLotes()` lendo o
      // MESMO `_loteCursor` (1) e o MESMO `seq` da busca em andamento, e as
      // duas chamadas pedem a página 1 duas vezes, duplicam candidatos e
      // avançam o cursor duas vezes — a "próxima" página pula a 2. Achado do
      // Codex no PR #697.
      this._loteTemMais = false;
    }
    for (;;) {
      const lista = await listarLotesNucleo(this._busca, this._loteCursor, POR_PAGINA_LOTE);
      if (seq !== this._cargaSeq) return;
      const dados = linhasDa(lista);
      this._loteTotalBruto = Number(lista?.total) || 0;
      const totalPaginas = Number(lista?.paginas) || 1;
      // `<`, não `===` contra `POR_PAGINA_LOTE` — o Núcleo clampeia
      // `por_pagina` acima do teto silenciosamente (docs/shell/nucleo.md §
      // Paginação); se o teto real cair abaixo do que este arquivo pede, uma
      // igualdade estrita nunca mais bateria e "tem mais" ficaria preso em
      // falso para sempre, mesmo havendo mais páginas. Mesmo critério de
      // `_carregarIdsRegularizacao` (linha acima no arquivo).
      this._loteTemMais = this._loteCursor < totalPaginas;
      const usados = new Set(this._vinculos.map((v) => Number(v.imovel_nucleo_id)));
      const idsReg = this._idsRegularizacao ?? new Set<number>();
      const novas = dados
        .filter((o: any) => !usados.has(Number(o.id)))
        .filter((o: any) => !idsReg.has(Number(o.parcelamento_id)))
        .map((o: any) => ({ valor: String(o.id), rotulo: o.id_legivel || `#${o.id}` }));
      this.opcoes = [...this.opcoes, ...novas];
      this._loteCursor += 1;
      if (this.opcoes.length > 0 || !this._loteTemMais) return;
    }
  }

  private async _carregarMaisLotes() {
    if (this._carregandoMais || !this._loteTemMais) return;
    this._carregandoMais = true;
    const seq = this._cargaSeq;
    try {
      await this._carregarLotes({ seq });
    } catch (e: any) {
      if (seq === this._cargaSeq) this._falhaLotes = { ...falhaDe('mais lotes', e), mais: true };
    } finally {
      this._carregandoMais = false;
    }
  }

  private _onBuscaInput(texto: string) {
    this._busca = texto;
    if (this._buscaDebounce) clearTimeout(this._buscaDebounce);
    this._buscaDebounce = setTimeout(() => {
      this._buscaDebounce = null;
      this._buscarLotes();
    }, DEBOUNCE_BUSCA_MS);
  }

  private _buscarLotes() {
    // Bump do contador: invalida qualquer `_carregar()`/`_carregarLotes()`
    // ainda em voo de ANTES da busca — sem isto, uma resposta lenta do
    // carregamento inicial poderia chegar depois e sobrescrever o
    // resultado da busca do usuário.
    const seq = ++this._cargaSeq;
    // `_carregarLotes` agora pode encadear várias páginas sozinho (ver
    // comentário lá) antes de assentar — `_buscando` cobre essa janela
    // para a lista não piscar "nenhum lote" entre uma página vazia e a
    // próxima.
    this._buscando = true;
    // Sem `.catch`, uma rejeição de `/lotes` aqui virava rejeição não
    // tratada: `reiniciar:true` já zerou `this.opcoes`, e sem aviso nem
    // novo estado o seletor ficava vazio, em silêncio. Achado do Codex no
    // PR #697 — mesmo tratamento que `_carregarMaisLotes` já tinha.
    this._carregarLotes({ reiniciar: true, seq })
      .catch((e: any) => {
        if (seq === this._cargaSeq) this._falhaLotes = { ...falhaDe('os lotes', e), mais: false };
      })
      .finally(() => {
        if (seq === this._cargaSeq) this._buscando = false;
      });
  }

  private _totalPaginas(): number {
    return Math.max(1, Math.ceil(this._totalItens / POR_PAGINA_GLEBA));
  }

  private _soma(): SomaAreas {
    return somarAreas(this.vinculados.map((v) => v.area));
  }

  /**
   * Relê o terreno e grava a área somada no estudo. `visto` é o estudo como a pessoa o via ao clicar em
   * "Atualizar do terreno": com ele, vão também a UF e os coeficientes. `estudoId`, `visto` e o rascunho
   * são de antes de qualquer `await`: a tela pode já ser de outro estudo quando as leituras terminam.
   * Devolve o que ficou de fora por ter mudado depois do clique, ou `null` se não gravou.
   */
  private _sincronizar(estudoId: number, visto: any = null): Promise<DiferencaDoTerreno[] | null> {
    const rascunho = this.rascunho;
    const anterior = filasDeSoma.get(estudoId) ?? Promise.resolve();
    const soma = anterior.then(() => this._somarEGravar(estudoId, rascunho, visto));
    filasDeSoma.set(estudoId, soma);
    return soma;
  }

  // Não lança: uma rejeição aqui travaria a fila.
  private async _somarEGravar(estudoId: number, rascunho: RascunhoEstudo | null, visto: any): Promise<DiferencaDoTerreno[] | null> {
    try {
      const lista = await listarImoveis(estudoId);
      // Resposta de erro ou lista cortada não é a lista inteira.
      if (!Array.isArray(lista?.dados) || Number(lista.total ?? 0) > lista.dados.length) return null;
      const imoveis = await lerImoveisDoTerreno(lista.dados);
      // Com uma leitura falha não grava nada.
      const { total, falhas } = somarAreas(imoveis.map((i) => i.area));
      if (falhas > 0) return null;
      const agora = visto && await this._estudoDeAgora(estudoId, rascunho);
      // O que a pessoa digitou ou salvou depois do clique não é trocado: segue no aviso.
      const mudouDepois = (d: DiferencaDoTerreno) => !mesmoValor(agora[d.campo], visto[d.campo]);
      const outras = agora ? diferencasDoTerreno(agora, imoveis).filter((d) => d.campo !== 'area_terreno_nucleo') : [];
      const troca = Object.fromEntries(outras.filter((d) => !mudouDepois(d)).map((d) => [d.campo, d.noTerreno]));
      const res = avisarSeGravou(this, ['estudo'], await atualizarEstudo(estudoId, { area_terreno_nucleo: total, ...troca }));
      if (res?.erro) return null;
      // O gravado vale: o que estava por salvar no mesmo campo sai, menos o que mudou durante o pedido.
      const pendente = rascunho?.dados('estudo') ?? {};
      const substituidos = Object.keys(troca).filter((c) => c in pendente && mesmoValor(pendente[c], agora[c]));
      if (substituidos.length > 0) rascunho!.descartar('estudo', REGISTRO_UNICO, substituidos);
      return outras.filter(mudouDepois);
    } catch {
      return null;
    }
  }

  /** O estudo gravado com o digitado por cima. Relê se a pessoa editou ou salvou durante a leitura. */
  private async _estudoDeAgora(estudoId: number, rascunho: RascunhoEstudo | null): Promise<any> {
    for (;;) {
      if (rascunho) await gravacaoEmCurso(rascunho);
      const versao = rascunho?.versao;
      const salvo = await buscarEstudo(estudoId);
      if (!salvo?.id) throw new Error('estudo não lido');
      if (!rascunho) return salvo;
      if (rascunho.versao === versao && !gravacaoEmCurso(rascunho)) return rascunho.aplicar('estudo', salvo);
    }
  }

  private _avisarTerrenoAlterado() {
    this.dispatchEvent(new CustomEvent('viab:terreno-alterado', { bubbles: true, composed: true }));
  }

  /** "Refazer soma" refaz a área; "Atualizar do terreno" traz também a UF e os coeficientes, por cima dos do estudo. */
  private async _gravarDoTerreno(tudo: boolean) {
    if (this.salvando) return;
    this.salvando = true;
    try {
      const sobrou = await this._sincronizar(this.estudo.id, tudo ? this._naTela : null);
      if (sobrou) {
        if (sobrou.length > 0) {
          urbiVerso.notificar(`Estudo atualizado, menos o que você mudou depois do clique: ${sobrou.map((d) => d.rotulo).join(', ')}.`, 'alerta');
        } else urbiVerso.notificar(tudo ? 'Estudo atualizado com os dados do terreno.' : 'Área do terreno atualizada.', 'sucesso');
        this._avisarTerrenoAlterado();
      } else {
        urbiVerso.notificar('A área do terreno não foi atualizada.', 'alerta');
        await this._carregar();
      }
    } finally {
      this.salvando = false;
    }
  }

  /** O estudo como a tela o mostra: o gravado com o que está por salvar. */
  private get _naTela(): any { return this.rascunho?.aplicar('estudo', this.estudo) ?? this.estudo; }

  private async _adicionar(imovelId: number) {
    if (!imovelId || this.salvando) return;
    this.salvando = true;
    const estudoId = this.estudo.id;
    try {
      const res = await vincularImovel(estudoId, imovelId, this._subtipo);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao vincular', 'erro'); return; }
      const gravou = await this._sincronizar(estudoId);
      this._avisarTerrenoAlterado();
      const feito = this._ehLoteamento ? 'Gleba vinculada' : 'Lote vinculado';
      urbiVerso.notificar(
        gravou !== null ? `${feito}.` : `${feito}, mas a área do terreno não foi atualizada.`,
        gravou !== null ? 'sucesso' : 'alerta',
      );
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao vincular', 'erro');
    } finally {
      this.salvando = false;
    }
  }

  private async _remover(vinculado: ImovelDoTerreno) {
    if (this.salvando) return;
    this.salvando = true;
    const estudoId = this.estudo.id;
    try {
      const res = await desvincularImovel(estudoId, vinculado.vinculoId);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao desvincular', 'erro'); return; }
      const gravou = await this._sincronizar(estudoId);
      this._avisarTerrenoAlterado();
      const feito = this._ehLoteamento ? 'Gleba removida' : 'Lote removido';
      if (gravou === null) urbiVerso.notificar(`${feito}, mas a área do terreno não foi atualizada.`, 'alerta');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao desvincular', 'erro');
    } finally {
      this.salvando = false;
    }
  }

  render() {
    if (!this.estudo) return nothing;
    if (this.carregando) return html`<urbi-loading mensagem="Carregando imóveis do Núcleo..."></urbi-loading>`;

    if (!this.disponivel) {
      return html`
        <urbi-banner variante="alerta">
          Integração com o Núcleo indisponível ou sem permissão de leitura (${this.motivo}).
          Um administrador pode liberar em <strong>Admin → Instaláveis → Apps → viabilidade → Núcleo</strong>,
          ou use o modo <strong>“Inserir novo (manual)”</strong>.
          ${this._vinculos.length ? `O estudo segue com ${fmtM2(areaDoTerreno(this.estudo))}.` : nothing}
          ${botaoTentarDeNovo(() => this._carregar())}
          ${this._refaz && this._vinculos.length ? this._renderRefazer() : nothing}
        </urbi-banner>
        ${this._renderFalhaSituacoes()}
        ${this.vinculados.length ? this._renderLista(false) : nothing}
      `;
    }

    const soma = this._soma();
    // Sem a lista de vínculos no estudo não há o que comparar.
    const diferencas = this._refaz && Array.isArray(this.estudo.imoveis)
      ? diferencasDoTerreno(this._naTela, this.vinculados) : [];

    return html`
      ${this._renderAvisoCadastro(soma)}
      ${this._renderAviso(soma, diferencas)}
      ${this._renderFalhaSituacoes()}
      ${this.vinculados.length === 0
        ? html`<urbi-estado-vazio icone="fa-solid fa-map-location-dot"
            mensagem=${this._ehLoteamento
              ? 'Nenhuma gleba vinculada. Selecione a gleba do estudo abaixo.'
              : 'Nenhum lote vinculado. Adicione os lotes do estudo abaixo.'}></urbi-estado-vazio>`
        : html`
          ${this._renderLista(this.editavel)}
          <div class="total">
            <span>${soma.falhas ? 'Soma parcial (incompleta)' : 'Área total do terreno'}</span>
            <span>${soma.falhas === this.vinculados.length ? '—' : fmtM2(soma.total)}</span>
          </div>
          ${this._renderFaltas(soma)}
        `}

      ${this.editavel ? this._renderAdd() : nothing}
    `;
  }

  private _renderLista(editavel: boolean): TemplateResult {
    return html`
      <div class="lista">
        ${this.vinculados.map((v) => html`
          <div class="imovel"><div class="item">
            <div class="nome">${v.rotulo} ${v.aConferir ? html`<urbi-badge cor="alerta">A conferir</urbi-badge>` : nothing}</div>
            <span class="area">${v.area === null ? (v.situacao === 'removido' ? 'removido' : 'indisponível') : fmtM2(v.area).replaceAll(' ', '\u00a0')}</span>
          </div>
            ${this._renderSituacao(this._situacaoDoVinculado(v))}
            <div class="detalhes">${this._detalhes(v).map((d) => html`<urbi-prosa papel="secundario">${d}</urbi-prosa>`)}</div>
            <urbi-linha quebrar>
            <urbi-botao class="ver-terreno" variante="texto" pequeno icone="fa-solid fa-map-location-dot"
              .ariaLabel=${`Ver ${v.rotulo} em Terrenos`}
              @click=${() => urbiVerso.navegarSub(`/terrenos/${v.imovelId}`)}>Ver em Terrenos</urbi-botao>
            ${editavel
              ? html`<urbi-botao variante="perigo" pequeno icone="fa-solid fa-xmark"
                  ?carregando=${this.salvando} @click=${() => this._remover(v)}>Remover</urbi-botao>`
              : nothing}
            </urbi-linha>
          </div>`)}
      </div>`;
  }

  /** Situação e outros estudos do terreno vinculado. Sem a leitura, o aviso do topo já diz. */
  private _renderSituacao(s: SituacaoDoTerreno | null) {
    if (!s) return nothing;
    const outros = this._outros(s);
    return html`<div class="situacao"><div>${seloSituacao(s)}</div>
      ${s.observacao ? html`<urbi-prosa papel="secundario" pre>${s.observacao}</urbi-prosa>` : nothing}
      ${outros ? html`<urbi-prosa papel="secundario">Outros estudos: ${outros}</urbi-prosa>` : nothing}</div>`;
  }

  /** Endereço, localização e parâmetros do imóvel: só o que existe, uma linha para cada. */
  private _detalhes(v: ImovelDoTerreno): string[] {
    if (v.cadastro === undefined) return [v.endereco, 'Não foi possível ler o cadastro deste terreno.'].filter(Boolean);
    const c = v.cadastro ?? {};
    const numero = (campo: string) => { const n = paraNumero(c[campo]); return n === null ? '—' : fmtNum(n, 2); };
    const local = [c.localizacao, cidadeUf(c)].filter(Boolean).join(', ');
    const parametros = v.tipo === 'lote' && !v.aConferir ? [
      c.coef_minimo != null || c.coef_maximo != null ? `Coeficiente ${numero('coef_minimo')} a ${numero('coef_maximo')}` : '',
      c.gabarito_maximo != null ? `Gabarito ${numero('gabarito_maximo')}` : '',
      c.uos ? `UOS ${c.uos}` : '', c.uso ? `Uso ${c.uso}` : '',
    ].filter(Boolean).join(' · ') : '';
    return [v.endereco, local || 'Sem cidade no cadastro', parametros].filter(Boolean);
  }

  /** Por que o coeficiente não vem do terreno. Com leitura falha, o aviso da soma já diz. */
  private _renderFaltas(soma: SomaAreas): TemplateResult | typeof nothing {
    if (this._ehLoteamento || soma.falhas > 0) return nothing;
    const { faltas } = coeficientesDoTerreno(this.vinculados);
    if (faltas.length === 0) return nothing;
    return html`<urbi-prosa class="faltas" papel=${this.vinculados.some((v) => v.aConferir) ? 'alerta' : 'dica'}>
      Coeficiente não vem do terreno: ${textoDasFaltas(faltas)}. O cadastro fica na aba Terrenos.</urbi-prosa>`;
  }

  /** O cadastro do app não veio. Com imóvel também ilegível, o aviso da soma já oferece reler tudo. */
  private _renderAvisoCadastro(soma: SomaAreas) {
    if (soma.falhas || !this.vinculados.some((v) => v.cadastro === undefined)) return nothing;
    return avisoLeitura(falhaDe('o cadastro dos terrenos no app'), () => this._carregar(),
      'Cidade, localização e coeficientes não aparecem até a leitura dar certo.');
  }

  private _renderAviso(soma: SomaAreas, diferencas: DiferencaDoTerreno[]) {
    if (!soma.falhas && diferencas.length === 0) return nothing;
    if (soma.falhas) {
      const removidos = this.vinculados.filter((v) => v.situacao === 'removido').length;
      return html`<urbi-banner variante="alerta">
        ${removidos ? `Terrenos removidos do módulo imobiliário: ${removidos} de ${this.vinculados.length}. ` : ''}${
          soma.falhas > removidos ? `Não foi possível ler ${soma.falhas - removidos} de ${this.vinculados.length} terreno(s). ` : ''}A
        área do terreno não é atualizada com soma incompleta: o estudo segue com ${fmtM2(areaDoTerreno(this.estudo))}.
        ${soma.falhas > removidos ? botaoTentarDeNovo(() => this._carregar()) : nothing}
        ${this._refaz && soma.falhas > removidos ? this._renderRefazer() : nothing}
      </urbi-banner>`;
    }
    const valor = (d: DiferencaDoTerreno, v: number | string) => (d.campo === 'area_terreno_nucleo' ? fmtM2(Number(v))
      : typeof v === 'string' ? v || 'vazio' : v > 0 ? fmtNum(v, 2) : 'vazio');
    return html`<urbi-banner variante="alerta">
      O terreno tem dados diferentes dos do estudo.
      ${diferencas.map((d) => html`<div>${d.rotulo}: ${valor(d, d.noEstudo)} no estudo, ${valor(d, d.noTerreno)} no terreno.</div>`)}
      <urbi-botao slot="acao" variante="secundario" pequeno icone="fa-solid fa-rotate"
        ?carregando=${this.salvando} @click=${() => this._gravarDoTerreno(true)}>Atualizar do terreno</urbi-botao>
    </urbi-banner>`;
  }

  private get _refaz(): boolean { return this.editavel || this.podeRefazer; }

  private _renderRefazer(): TemplateResult {
    return html`<urbi-botao slot="acao" variante="secundario" pequeno icone="fa-solid fa-rotate"
      ?carregando=${this.salvando} @click=${() => this._gravarDoTerreno(false)}>Refazer soma</urbi-botao>`;
  }

  private _renderAdd(): TemplateResult {
    return this._ehLoteamento ? this._renderAddGleba() : this._renderAddLote();
  }

  private _renderAddGleba(): TemplateResult {
    // Loteamento: 1 gleba só — some o seletor quando já há uma.
    if (this.vinculados.length >= 1) {
      return html`<p class="sec">Loteamento admite exatamente 1 gleba. Remova a atual para trocar.</p>`;
    }
    const totalPag = this._totalPaginas();
    const paginacaoInfo = this._totalItens > 0
      ? html`<span class="pag-info">Página ${this._pagina} de ${totalPag} (${this._totalItens} glebas)</span>`
      : nothing;
    const paginacaoBotoes = totalPag > 1 ? html`
      <div class="pag-btns">
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-chevron-left"
          ?desabilitado=${this._pagina <= 1 || this.salvando || this.carregando}
          @click=${() => this._carregar(this._pagina - 1)}>Anterior</urbi-botao>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-chevron-right"
          ?desabilitado=${this._pagina >= totalPag || this.salvando || this.carregando}
          @click=${() => this._carregar(this._pagina + 1)}>Próxima</urbi-botao>
      </div>` : nothing;
    if (this.opcoes.length === 0) {
      return html`
        <p class="sec">Nenhuma gleba disponível nesta página para vincular.</p>
        ${paginacaoInfo}${paginacaoBotoes}
      `;
    }
    return html`
      <div class="add">
        <urbi-select
          label="Gleba"
          placeholder="Selecionar gleba…"
          pesquisavel
          .valor=${''}
          .opcoes=${this.opcoes.map((o) => ({ valor: o.valor, rotulo: this._rotuloDaGleba(o) }))}
          ?desabilitado=${this.salvando}
          @urbi:select-change=${(e: CustomEvent) => this._adicionar(parseInt(e.detail?.valor))}
        ></urbi-select>
      </div>
      ${paginacaoInfo}${paginacaoBotoes}
    `;
  }

  /** A opção do seletor é só texto: situação e outros estudos vão no rótulo. */
  private _rotuloDaGleba(o: OpcaoCandidato): string {
    const s = situacaoDe(this.situacoes, 'gleba', o.valor);
    return [o.rotulo, s && `${ROTULO_SITUACAO[s.situacao]}${s.manual ? ' (manual)' : ''}`, this._outros(s)].filter(Boolean).join(' · ');
  }

  private _renderCandidato(o: OpcaoCandidato): TemplateResult {
    const s = situacaoDe(this.situacoes, 'lote', o.valor);
    return html`<urbi-hospedeiro><urbi-linha quebrar><span>${o.rotulo}</span> ${s ? seloSituacao(s) : nothing}</urbi-linha>
      ${this._outros(s) ? html`<urbi-prosa papel="secundario">Outros estudos: ${this._outros(s)}</urbi-prosa>` : nothing}</urbi-hospedeiro>`;
  }

  // Campo único: o <urbi-input> abaixo é a ÚNICA entrada visível — a lista
  // de resultados é anexada a ele mesmo (não um <urbi-select> separado que
  // o usuário precisaria abrir à parte). Ver comentário de `_carregarLotes`
  // para a causa raiz que fazia a busca vazia não mostrar nada.
  private _renderAddLote(): TemplateResult {
    const busca = html`
      <urbi-input class="busca" label="Buscar lote" placeholder="Número, quadra, conjunto ou rua…"
        .valor=${this._busca}
        @urbi:input-change=${(e: CustomEvent) => this._onBuscaInput(e.detail?.valor ?? '')}
      ></urbi-input>
      ${this._regularizacaoIndisponivel
        ? avisoLeitura(falhaDe('os parcelamentos do Núcleo', { mensagem: this._motivoRegularizacao }), () => this._carregar(),
            'Sem eles a lista abaixo não está filtrada: pode trazer lote de regularização fundiária ou de setor habitacional.')
        : nothing}
    `;
    const carregarMaisBtn = this._loteTemMais ? html`
      <div class="pag-btns">
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-arrow-down"
          ?carregando=${this._carregandoMais}
          ?desabilitado=${this.salvando}
          @click=${() => this._carregarMaisLotes()}>Carregar mais</urbi-botao>
      </div>` : nothing;
    const info = html`<span class="pag-info">
      ${this.opcoes.length} lote${this.opcoes.length === 1 ? '' : 's'} elegível(is) carregado(s)
      (de ${this._loteTotalBruto} no Núcleo, sem excluir regularização fundiária e setores habitacionais)
    </span>`;

    return html`
      ${busca}
      ${this._falhaLotes ? avisoLeitura(this._falhaLotes,
        () => (this._falhaLotes?.mais ? this._carregarMaisLotes() : this._buscarLotes())) : nothing}
      ${this._falhaLotes && this.opcoes.length === 0 ? nothing : html`<urbi-lista
        .itens=${this.opcoes}
        .render_item=${(item: unknown) => this._renderCandidato(item as OpcaoCandidato)}
        separador
        ?clicavel=${!this.salvando}
        ?carregando=${this._buscando}
        .mensagemVazio=${`Nenhum lote disponível para vincular${this._busca ? ' com esse filtro' : ''}.`}
        @urbi:lista-click=${(e: CustomEvent) => this._adicionar(parseInt((e.detail?.item as OpcaoCandidato)?.valor))}
      ></urbi-lista>
      ${info}${carregarMaisBtn}`}
    `;
  }
}

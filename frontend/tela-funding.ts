import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { RascunhoEstudo, type EventoRascunho } from './premissas-rascunho.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import { digitadoValido } from './funding-validacao.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { fmtR$, fmtR$Kpi, fmtNum, fmtPct } from './viab-format.js';
import {
  urbiVerso,
  buscarParametrosAvancado, buscarCronogramaAvancado,
  listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  listarFundingOperacoes, criarFundingOperacao, atualizarFundingOperacao, removerFundingOperacao,
} from './viabilidade-api.js';
import { avisarSeGravou } from './estudo-alterado.js';
import { calcularFluxo, taxaDescontoOuPadrao, type FluxoCalc, type FluxoConfig } from './fluxo-caixa-motor.js';
import { dinheiroParaRotulo, impostoDoEstudoAvancado, mesRepasse, operacaoComRascunho, rotuloMesRelativo, textoPaybackDoMes, type ContextoCusto, type EventoCrono } from './fluxo-shared.js';
import { valoresEmMilhoes } from './fluxo-graficos.js';
import {
  fundingDoEstudo, indicadoresOperacao, indicadoresFinanciamentoProducao, indicadoresAntecipacao,
  receitaLiquidaComCorretagemMensal, linhasFinanciaveisPadrao,
  reordenarDentroDoTipo, camadasComOrdemAlterada, eDivida, riscoTarifaDuplicada,
  PADRAO_EXPOSICAO_MINIMA, PADRAO_PERCENTUAL_FINANCIAVEL, PADRAO_AMORTIZAR_COM_CAIXA,
  type FundingCalc, type OperacaoFunding, type TipoOperacao, type SerieOperacao,
} from './funding-motor.js';
import './viab-num.js';
import './funding-janela.js';
import './funding-grafico-operacao.js';
import type { ConfirmacaoJanela, SimulacaoJanela } from './funding-janela.js';
import { nomePadrao, serieDoGrafico, termosDaOperacao, type TipoDaJanela } from './funding-janela-dados.js';
import {
  indicadoresEstrutura, sequenciaDeEstrutura, type SequenciaEstrutura,
  ordenarPorSenioridade,
} from './funding-estrutura.js';
import {
  AVISO_SEM_LASTRO, TIPOS_DE_CARTAO, antesEDepois, dadosDoCartao, linhaDaOperacao, operacoesDeCartao, resumoFinanciamento, valorEmReais,
  type KpiCartao, type LinhaOperacao, type ValorCartao,
} from './funding-cartao-dados.js';
import { dadosDaEstrutura, type DadosEstrutura } from './funding-estrutura-dados.js';
import { ABAS_FUNDING, abaFundingValida, type AbaFunding } from './funding-abas.js';
import { retornoPorParte, type LinhaParte } from './retorno-por-parte-dados.js';
import { visaoInvestidor } from './visao-investidor.js';
import { varianteDoBadge } from './funding-cores.js';
import './grafico-stack-capital.js';
import {
  NOME_ACESSIVEL_LIGA_DESLIGA, controleLigaDesliga, rotuloDoEstado,
  type ControleLigaDesliga, type RegistroDeElementos,
} from './funding-liga-desliga.js';
import { minDaFileira } from './grade-fileira.js';
import { DEPOIS_DO_FUNDING, saldoDevedorEmAberto } from './fluxo-real.js';
import { avisoLeitura, falhaDasLeituras, falhaDe, falhaNaConta, semLancar, type FalhaLeitura } from './leitura.js';
import { areaDoTerreno } from './terreno-estudo.js';

// ─────────────────────────────────────────────────────────────────────────
// Página "Funding" do Avançado (#355, item 48 da Rodada 7).
//
// Reescrita completa da antiga tela de Capital Stack (4 instrumentos com
// waterfall). O modelo novo tem 3 tipos de operação INDEPENDENTES (sem
// waterfall, sem prioridades, sem status):
//
//  · `financiamento_producao` — ÚNICO por estudo. Decisão do autor
//    (2026-08-12): preserva o modelo de exposição mínima/catch-up
//    retroativo/cash sweep aprovado na #405 (planilha `Incorp Individual`) —
//    NÃO a matemática de calendário/Price da planilha
//    `fluxo_investidor_FORMULAS`. Por isso tem seu PRÓPRIO editor de campos
//    (`_renderCamposFinanciamentoProducao`) e seu próprio painel de
//    indicadores (§37) + gráfico (§39), em vez de reusar
//    `_renderCamposDivida`/o painel genérico de investidor;
//  · `divida`                 — calendário + Price com carência, campos da
//    planilha `fluxo_investidor_FORMULAS`;
//  · `equity`                 — aporte + retorno, em dois modos;
//  · `antecipacao_recebiveis` — cessão de parte da carteira (#851), cega ao
//    caixa; o valor sai do lastro e da taxa de desconto.
//
// Para `divida`/`equity`, a tela mostra os campos de ENTRADA e o painel
// "visão do investidor" (investimento, retorno, TIR, VPL, payback) —
// `indicadoresOperacao`, da própria planilha `fluxo_investidor_FORMULAS`.
//
// D8: as premissas do projeto (receita líquida, resultado final, mês do
// repasse) NÃO são redigitadas aqui — vêm do próprio estudo, via
// `calcularFluxo`. É o que impede esta aba de contar uma história diferente
// da aba Resultados.
//
// Dívida, equity e antecipação são criadas e editadas na janela de operação
// (`viab-funding-janela`), com prévia por tecla sobre o rascunho dela, sem
// tocar a API; só "Criar operação" ou "Salvar alterações" gravam. O cartão da
// operação escolhida é leitura. O Financiamento à produção é um formulário fixo
// na aba dele: o digitado mora no rascunho do estudo, e quem grava é o "Salvar
// alterações" do cabeçalho.
//
// Três abas (`funding-abas.ts`), num componente só, para as três lerem a mesma
// carga e a mesma simulação: Operações (KPIs, a tabela e o cartão da linha
// escolhida), Financiamento à produção e Estrutura de capital. A aba ativa vem
// da URL pela prop `aba`; a troca sai em `viab:funding-aba`, e quem navega é
// `tela-avancado.ts`.
// ─────────────────────────────────────────────────────────────────────────

// #466: `divida` já É o produto de capital de giro por calendário — a própria
// planilha do autor rotula a aba `divida` de `fluxo_investidor_FORMULAS.xlsx`
// como a folha de Capital de Giro (A8 = "Valor CG (R$):", B18 = "Libera CG",
// C18 = "Carencia CG"). O rótulo abaixo deixa isso visível na UI; o
// identificador persistido (`tipo='divida'`) não muda.
//
// 🛑 DECISÃO DO AUTOR, 2026-08-22 — linha de crédito rotativa RECUSADA. Não
// ressuscitar. O desenho (saque dirigido por falta de caixa, devolução
// automática quando sobra, limite reutilizável) foi proposto e recusado: ele
// reintroduziria a competição por caixa entre operações que a reescrita do
// funding (#355) apagou de propósito. Não há migração para isso, não há
// bump de `versao`.
const TIPOS: { valor: TipoOperacao; rotulo: string; icone: string }[] = [
  { valor: 'financiamento_producao', rotulo: 'Financiamento à produção', icone: 'fa-solid fa-building-columns' },
  { valor: 'divida', rotulo: 'Dívida / Capital de giro', icone: 'fa-solid fa-file-invoice-dollar' },
  { valor: 'equity', rotulo: 'Equity', icone: 'fa-solid fa-handshake' },
  // #851: cessão de parte da carteira de recebíveis (CRI, FIDC, banco), que
  // paga à vista o valor presente das parcelas cedidas.
  { valor: 'antecipacao_recebiveis', rotulo: 'Antecipação de recebíveis', icone: 'fa-solid fa-forward' },
];

/** Gravação que falhou sem resposta (sem rede, ou recusa que a API lança) vira a recusa que a tela já trata. */
const comoErro = (e: any) => ({ erro: true, mensagem: e?.message as string | undefined });

const rotuloTipo = (t: string) => TIPOS.find((x) => x.valor === t)?.rotulo ?? t;

/** O `urbi-botao` não repassa o foco ao `<button>` de dentro: focar só o primitivo não faz nada. */
const focarBotao = (b: Element | null | undefined): void =>
  ((b?.shadowRoot?.querySelector('button') ?? b) as HTMLElement | null | undefined)?.focus();

@customElement('viab-funding')
export class ViabFunding extends LitElement {
  @property({ type: Object }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  /** A aba ativa, vinda da URL. Valor desconhecido abre Operações. */
  @property({ type: String }) aba: string = 'operacoes';

  /** O digitado e não salvo do estudo, dado por `viab-tela-estudo`. Aqui só o Financiamento à produção usa. */
  @property({ attribute: false }) rascunho: RascunhoEstudo = new RascunhoEstudo(0);
  private readonly _ligacao = new LigacaoRascunho(this, () => this.rascunho, (e) => this._aoEventoDoRascunho(e));

  /** As operações como estão GRAVADAS. */
  @state() private operacoes: any[] = [];
  @state() private carregando = true;
  @state() private movendoId: number | null = null;
  @state() private removerId: number | null = null;
  @state() private criando = false;
  // A operação escolhida na tabela (o `id` dela), ou null. O cartão dela aparece
  // embaixo da tabela. Operação que deixou de existir (ou o Financiamento à
  // produção desligado) simplesmente não tem cartão.
  @state() private linhaAbertaId: string | null = null;
  // Uma leitura falhou (as operações, ou o fluxo do projeto de que a simulação
  // sai): a tela diz isso e oferece tentar de novo, em vez de mostrar um estudo
  // sem funding ou um número calculado sem os custos.
  @state() private falha: FalhaLeitura | null = null;
  // A janela de criar ou editar operação (`viab-funding-janela`): null fechada.
  // Nada é gravado enquanto ela está aberta; quem grava é `_confirmarJanela`.
  @state() private janela: { modo: 'criar' } | { modo: 'editar'; gravada: any } | null = null;
  @state() private janelaGravando = false;
  @state() private janelaErro = '';
  // Para onde o foco vai quando a tela for desenhada de novo: o botão que abriu
  // a janela, ou "Nova operação" depois de remover. Semântico, e não a
  // referência do elemento, que pode não ser o mesmo depois da recarga.
  private focarAlvo: 'nova' | 'editar' | 'subir' | 'descer' | null = null;
  // A sequência "antes → depois" por senioridade. Calculada em `_recalcular`,
  // NUNCA em `render()`: são N+1 simulações a cada tecla.
  @state() private sequencia: SequenciaEstrutura | null = null;
  // O fluxo do projeto com que a sequência foi calculada (com o rascunho,
  // quando houver): os totais e a Estrutura de capital leem os usos dele, e
  // não de `calc`, para não misturarem duas versões do projeto.
  private calcDaSequencia: FluxoCalc | null = null;
  // #587: guarda contra criar duas vezes o Financiamento à produção — a
  // criação é assíncrona, e `_carregar` pode ser chamado de novo antes da
  // primeira resposta voltar. Por estudo: a criação em curso num estudo não
  // impede a do outro.
  private criandoFinanciamento = new Set<number>();
  // O PATCH do liga/desliga em curso: o controle fica desabilitado e um
  // segundo evento não dispara outro PATCH.
  @state() private ligandoFinanciamento = false;
  // Interruptor (`urbi-toggle`) ou caixa de seleção (`urbi-checkbox`): decidido
  // UMA vez, no primeiro desenho do controle, e mantido enquanto a tela viver
  // — o controle não troca de forma depois de desenhado, nem que a tag seja
  // registrada mais tarde. `registroDeElementos` é parâmetro só para o caso de
  // render exercer a queda (ver `frontend/funding-liga-desliga.ts`).
  private controleFinanciamento: ControleLigaDesliga | null = null;
  private registroDeElementos: RegistroDeElementos | null =
    typeof customElements === 'undefined' ? null : customElements;
  @state() private calc: FluxoCalc | null = null;
  @state() private funding: FundingCalc | null = null;

  // O estudo dono do que está na tela, e a carga mais nova: resposta de outro
  // estudo, ou de uma carga que já foi refeita, é descartada.
  private estudoDaTela: number | null = null;
  private carga = 0;
  private crono: EventoCrono[] = [];
  private dataInicio: string | null = null;
  private custos: any[] = [];
  private taxaDescontoAa = 12;
  // Cache do que `_carregar` já buscou, para a prévia por tecla recalcular sem
  // refazer chamadas de API a cada dígito.
  private receitaLiquida: number[] = [];

  static styles = [estiloPrimitivo, estiloConteudo];

  /**
   * Trocou de estudo na mesma tela: nada do anterior passa para o novo — nem a
   * operação escolhida, nem janela aberta. O digitado é do rascunho de cada estudo.
   */
  private _limparEstudo() {
    this.operacoes = []; this.linhaAbertaId = null;
    this.janela = null; this.janelaErro = ''; this.janelaGravando = false; this.criando = false;
    this.removerId = null; this.movendoId = null; this.ligandoFinanciamento = false;
    this.focarAlvo = null; this.falha = null;
    this.config = null; this.calc = null; this.funding = null; this.sequencia = null; this.calcDaSequencia = null;
  }

  private async _carregar() {
    const estudoId = this.estudo?.id;
    const carga = ++this.carga;
    const vale = () => carga === this.carga && this.estudo?.id === estudoId;
    const rascunho = this.rascunho;
    const desde = rascunho.versao;
    // Só a primeira carga troca a página pelo aviso de carregando: numa recarga
    // (depois de gravar) o conteúdo e o foco do teclado ficam onde estão.
    this.carregando = !this.calc;
    try {
      const [receitas, custos, curvas, crono, params, ops] = await Promise.all([
        semLancar(listarReceitasAvancado(this.estudo.id)),
        semLancar(listarCustosAvancado(this.estudo.id)),
        semLancar(listarCurvas()),
        semLancar(buscarCronogramaAvancado(this.estudo.id)),
        semLancar(buscarParametrosAvancado(this.estudo.id)),
        semLancar(listarFundingOperacoes(this.estudo.id)),
      ]);
      if (!vale()) return;
      this.falha = falhaDasLeituras('os dados do Funding deste estudo', [
        ['as operações de Funding', ops], ['as receitas', receitas], ['os custos', custos],
        ['as curvas de distribuição', curvas], ['o cronograma', crono], ['os parâmetros do estudo', params],
      ]);
      if (this.falha) return;
      this.operacoes = ops.dados || [];
      // O que foi gravado enquanto a leitura viajava pode não estar nela.
      rascunho.gravadosDesde(desde).forEach((e) => this._juntarGravado(e));
      this.custos = custos.dados || [];
      this.crono = crono.dados || [];
      this.dataInicio = params.data_inicio_projeto ?? null;
      this.taxaDescontoAa = taxaDescontoOuPadrao(params.taxa_desconto_aa);

      const config: FluxoConfig = {
        dataInicio: this.dataInicio,
        taxaDescontoAa: this.taxaDescontoAa,
        cronograma: this.crono,
        linhasReceita: receitas.dados || [],
        linhasCusto: this.custos,
        curvas: curvas.dados || [],
        areaTerreno: areaDoTerreno(this.estudo),
        ret: impostoDoEstudoAvancado(params),
        // #585: a taxa de tabela e GLOBAL do estudo — a unica entrada e a aba
        // Viabilidade → Financeiro (`estudos.juros_tabela_aa_padrao`). Campo
        // OBRIGATORIO de `FluxoConfig`: parar de passa-lo vira TS2741, nao silencio.
        jurosTabelaAaEstudo: Number(this.estudo?.juros_tabela_aa_padrao) || 0,
        // #446: o horizonte precisa cobrir a quitação das operações, senão a
        // série é cortada e `saldoFinal` exibe um saldo truncado.
        operacoesFunding: this.operacoes,
      };
      this.config = config; this.calc = calcularFluxo(config);
      this.receitaLiquida = receitaLiquidaComCorretagemMensal(
        this.calc.receitaMensal, this.calc.linhasCusto, this.custos,
      );
      const perdidas = rascunho.conciliarLista('funding', this.operacoes);
      if (perdidas.length > 0) urbiVerso.notificar(`${perdidas.join(', ')}: a operação foi removida, e a mudança nela foi descartada.`, 'alerta');
      this._recalcular();

      // #587: cria a operação de FàP (desligada) se o estudo ainda não tiver
      // uma — DEPOIS do cálculo acima, porque ela muda `this.operacoes`.
      // Inativa, ela não move nenhum número (`funding-motor.ts` zera a série
      // e `fluxo-caixa-motor.ts` não a soma no horizonte), então não recalcula
      // `this.calc` — só `this.funding`, para o card achar sua própria série.
      await this._garantirFinanciamento();
    } catch (e) {
      console.error('Erro ao montar o Funding:', e);
      if (vale()) this.falha = falhaNaConta('o Funding com os dados do estudo');
    } finally {
      if (vale()) this.carregando = false;
    }
  }

  // #474 (Passos 23–25, D-Q03 2026-08-22): esta montagem
  // (resultadoFinal → fundingDoEstudo) é LOCAL. O app não tem uma função
  // única para essa sequência (`referencia/inteligencia-evi-incorporacao.md:1584-1594`)
  // — cada consumidor remonta à mão, e pode divergir (R-A36). Fonte única
  // foi CONSIDERADA E RECUSADA pelo autor; ver
  // `referencia/fluxo-investidor-formulas.md` §9. Os outros cinco
  // consumidores: frontend/tela-fluxo-ver.ts · frontend/tela-cenarios.ts
  // · frontend/tela-resumo.ts · scripts/conferir-estudo.ts
  // · frontend/indicadores-ao-vivo.ts.
  /** Prévia sobre o RASCUNHO: o que está sendo digitado já aparece nos indicadores.
   * Operação ancorada com rascunho entra com o mês derivado do Cronograma, o
   * mesmo que o servidor vai gravar no PATCH (`operacaoComRascunho`); operação
   * sem rascunho simula com o `inicio_mes` gravado, como as outras telas. */
  private _recalcular() {
    if (!this.calc) { this.funding = null; this.sequencia = null; this.calcDaSequencia = null; return; }
    const efetivas = this.operacoes.map((o) => this._efetiva(o)) as OperacaoFunding[];
    // O horizonte de `this.calc` vem das operações GRAVADAS (`_carregar`). Com
    // rascunho, o fluxo-base é refeito com as efetivas (a mesma montagem de
    // `_simularJanela`), senão uma operação movida para mais tarde é
    // truncada pelo horizonte antigo e o Salvar muda o número.
    const comRascunho = !!this.config && this.rascunho.tem('funding');
    const calc = comRascunho ? calcularFluxo({ ...this.config!, operacoesFunding: efetivas }) : this.calc;
    const receitaLiquida = comRascunho
      ? receitaLiquidaComCorretagemMensal(calc.receitaMensal, calc.linhasCusto, this.custos)
      : this.receitaLiquida;
    const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
    const simularFunding = (ops: OperacaoFunding[]) => fundingDoEstudo(
      ops, calc.fluxoMensal, receitaLiquida,
      resultadoFinal, mesRepasse(this.crono), this.taxaDescontoAa,
      {
        custosRaw: this.custos, linhasCusto: calc.linhasCusto, cronograma: this.crono,
        recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal,
      },
    );
    this.funding = simularFunding(efetivas);
    this.calcDaSequencia = calc;
    // A sequência "antes → depois" das linhas: cada passo roda o funding do
    // estudo sobre o MESMO fluxo do projeto (`calc`), com as operações mais
    // seniores até aquela — sem refazer o fluxo por passo. Lista vazia é o
    // projeto sem funding.
    this.sequencia = sequenciaDeEstrutura(
      efetivas,
      (ops) => indicadoresEstrutura(calc, ops.length ? simularFunding(ops) : null),
    );
  }

  // #442: este rótulo lia `orcamento_valor` cru — a mesma coluna que a issue
  // mostrou congelada. A decisão mora em `dinheiroParaRotulo`, pura e testada.
  private _rotuloValor(custo: any): string {
    // Contexto tipado e completo nos campos obrigatórios. Só `pct_vgv` chega à
    // conta aqui (ver `dinheiroParaRotulo`), e ela lê a base vendável; as áreas
    // não entram nessa unidade e ficam em zero. É o valor NOMINAL (% × base de
    // `pct_vgv`) que o rótulo mostra — para a permuta financeira o motor aplica
    // o % sobre o recebimento com deduções, e este rótulo não afirma essa conta.
    const ctx: ContextoCusto | undefined = this.calc
      ? {
        areaPrivativaTotal: 0, areaTerreno: 0,
        vgvTotal: this.calc.vgvTotal, vgvVendavel: this.calc.vgvVendavel,
      }
      : undefined;
    const v = dinheiroParaRotulo(custo, this.calc?.linhasCusto ?? [], ctx);
    return v === null ? '—' : fmtR$(v);
  }

  private _aoEventoDoRascunho(e: EventoRascunho) {
    if (e.tipo === 'falhou') return;
    this._juntarGravado(e);
    this._recalcular();
  }

  /** O que o servidor confirmou de uma operação entra na cópia gravada dela. */
  private _juntarGravado(e: EventoRascunho) {
    if (e.tipo !== 'gravado' || e.registro.tipo !== 'funding') return;
    this.operacoes = this.operacoes.map((o) => (Number(o.id) === e.registro.id ? { ...o, ...e.dados, ...e.resposta } : o));
  }

  private _mudar(o: any, campo: string, rotulo: string, valor: any, salvo: any = o[campo]) {
    this.rascunho.mudar({ tipo: 'funding', id: Number(o.id), rotulo: `Financiamento à produção, ${rotulo}` }, campo, valor, salvo);
  }

  /** O campo como está na tela: o digitado, ou o gravado. */
  private _valor(o: any, campo: string): any {
    return this.rascunho.aplicar('funding', o, Number(o.id))[campo];
  }

  /** A operação como a prévia a simula: a gravada com o digitado válido por cima. */
  private _efetiva(o: any): any {
    return operacaoComRascunho(o, digitadoValido(this.rascunho.dados('funding', Number(o.id))), this.crono);
  }

  /** Nome padrão por tipo, no formato do #341 (maior sufixo + 1, não contagem). */
  private _nomePadrao(tipo: TipoOperacao): string {
    return nomePadrao(tipo, this.operacoes);
  }

  /** Próxima `ordem` livre: MAX + 1, nunca `length` — ver o comentário em
   * `_adicionar`. Lista vazia começa em 0. */
  private _proximaOrdem(): number {
    return this.operacoes.reduce((m, o) => Math.max(m, Number(o?.ordem) || 0), -1) + 1;
  }

  private _temFinanciamento(): boolean {
    return this.operacoes.some((o) => o.tipo === 'financiamento_producao');
  }

  /** #587: a operação de FàP existente, se houver — a aba dedicada é dela. */
  private _operacaoFinanciamento(): any | undefined {
    return this.operacoes.find((o) => o.tipo === 'financiamento_producao');
  }

  /** §4.3 — os defaults da planilha `Incorp Individual`, para a camada não
   * nascer inerte (sem gatilho de exposição mínima ela nunca libera).
   * Extraído para não divergir entre `_adicionar` e `_garantirFinanciamento`
   * (#587) — as duas criam a mesma operação, por caminhos diferentes. */
  private _defaultsFinanciamentoProducao() {
    return {
      taxa_anual: 12.5, exposicao_minima: PADRAO_EXPOSICAO_MINIMA,
      percentual_financiavel: PADRAO_PERCENTUAL_FINANCIAVEL,
      amortizar_com_caixa_disponivel: PADRAO_AMORTIZAR_COM_CAIXA,
    };
  }

  /**
   * #587 — o Financiamento à produção é ÚNICO E FIXO: a tela cria a operação
   * sozinha, DESLIGADA, na primeira vez que um estudo sem ela é aberto em
   * modo edição, para a aba dedicada ter sempre um formulário sobre o qual
   * desenhar o liga/desliga. Nasce `ativo: false` — é o estado "estudo sem FàP
   * hoje" da regra de transição da #587: nenhum número entra no motor até o
   * usuário ligar. Estudo que JÁ tinha a operação nunca passa por aqui
   * (`_temFinanciamento()` corta antes) — o `ativo: true` default do
   * `schema.json` é quem preserva esses como ligados.
   *
   * Só roda em modo edição: leitor sem permissão de escrita não pode criar
   * nada, e `criarFundingOperacao` devolveria 403 — a aba trata a ausência
   * como estado de leitura em vez de tentar escrever (ver
   * `_renderFinanciamento`).
   */
  private async _garantirFinanciamento(): Promise<void> {
    const estudoId = this.estudo?.id;
    if (!this.editavel || this._temFinanciamento() || this.criandoFinanciamento.has(estudoId)) return;
    this.criandoFinanciamento.add(estudoId);
    try {
      const r = avisarSeGravou(this, ['funding'], await criarFundingOperacao(estudoId, {
        tipo: 'financiamento_producao', nome: this._nomePadrao('financiamento_producao'),
        ordem: this._proximaOrdem(), ativo: false,
        ...this._defaultsFinanciamentoProducao(),
      }).catch(comoErro));
      if (this.estudo?.id !== estudoId) return;
      if (r?.erro) {
        urbiVerso.notificar(r.mensagem || 'Não foi possível preparar o Financiamento à produção.', 'erro');
        return;
      }
      const ops = await listarFundingOperacoes(estudoId).catch(comoErro);
      if (this.estudo?.id !== estudoId) return;
      // A operação foi criada e não voltou na lista: sem relê-la, a tela diria que ela não existe.
      if (ops?.erro) { this.falha = falhaDe('as operações de Funding', ops); return; }
      this.operacoes = ops.dados || [];
      this._recalcular();
    } finally {
      this.criandoFinanciamento.delete(estudoId);
      this.requestUpdate();
    }
  }

  /**
   * Grava `ativo` na hora e recarrega. O controle muda de posição sozinho ao
   * clicar; se o servidor recusar, o `ativo` do modelo não mudou e o controle
   * precisa voltar ao gravado: o template liga `checked`/`marcado` com `live()`,
   * que compara com o valor VIVO do elemento, e o redesenho do fim (a troca de
   * `ligandoFinanciamento`) o reescreve.
   */
  private async _ligarDesligarFinanciamento(o: any, ativo: boolean): Promise<void> {
    if (!this.editavel || this.ligandoFinanciamento) { this.requestUpdate(); return; }
    const estudoId = this.estudo?.id;
    this.ligandoFinanciamento = true;
    try {
      const r = avisarSeGravou(this, ['funding'], await atualizarFundingOperacao(estudoId, o.id, { ativo }).catch(comoErro));
      if (this.estudo?.id !== estudoId) return;
      if (r?.erro) { urbiVerso.notificar(r.mensagem || 'Não foi possível salvar.', 'erro'); return; }
      urbiVerso.notificar(ativo
        ? 'Financiamento à produção ligado: entra no cálculo.'
        : 'Financiamento à produção desligado: não entra no cálculo. Os valores ficam guardados.', 'sucesso');
      if (!ativo && this.linhaAbertaId === String(o.id)) this.linhaAbertaId = null;
      await this._carregar();
    } finally {
      if (this.estudo?.id === estudoId) this.ligandoFinanciamento = false;
    }
  }

  /**
   * O confirmar da janela: o POST da operação nova (com a `ordem` que a janela
   * recebeu, `_proximaOrdem()`, a última do tipo na senioridade) ou o PATCH só
   * com o que mudou. Recusa do servidor fica DENTRO da janela, que continua
   * aberta com o rascunho; sucesso fecha a janela, recarrega e, na criação,
   * escolhe a operação criada na tabela.
   */
  private async _confirmarJanela(c: ConfirmacaoJanela) {
    if (this.janelaGravando || !this.editavel) return;
    const estudoId = this.estudo?.id;
    this.janelaGravando = true;
    this.criando = c.modo === 'criar';
    this.janelaErro = '';
    try {
      const r = c.modo === 'criar'
        ? avisarSeGravou(this, ['funding'], await criarFundingOperacao(estudoId, c.corpo).catch(comoErro))
        : avisarSeGravou(this, ['funding'], await atualizarFundingOperacao(estudoId, c.id as number, c.patch).catch(comoErro));
      if (this.estudo?.id !== estudoId) return;
      if (r?.erro) {
        this.janelaErro = r.mensagem || (c.modo === 'criar' ? 'Não foi possível criar a operação.' : 'Não foi possível salvar.');
        return;
      }
      this.janela = null;
      urbiVerso.notificar(c.modo === 'criar' ? 'Operação criada.' : 'Operação salva.', 'sucesso');
      if (c.modo === 'criar') {
        // A operação recém-criada fica escolhida na tabela; o foco volta ao botão que abriu a janela.
        this.focarAlvo = 'nova';
        if (r?.id != null) this.linhaAbertaId = String(r.id);
        await this._carregar();
      } else {
        this.focarAlvo = 'editar';
        await this._carregar();
      }
    } finally {
      if (this.estudo?.id === estudoId) { this.janelaGravando = false; this.criando = false; }
    }
  }

  private _abrirJanela(modo: 'criar' | 'editar', gravada?: any) {
    if (!this.editavel) return;
    this.janelaErro = '';
    this.janela = modo === 'editar' ? { modo, gravada } : { modo: 'criar' };
  }

  /** Cancelar não grava nada: fecha e devolve o foco ao botão que abriu. */
  private _fecharJanela() {
    this.focarAlvo = this.janela?.modo === 'editar' ? 'editar' : 'nova';
    this.janela = null;
    this.janelaErro = '';
  }

  /**
   * A simulação da janela: o funding do estudo e a sequência por senioridade
   * sobre as operações dadas (as gravadas com o rascunho no lugar dele). O
   * fluxo-base é refeito com essas operações, como em `_recalcular` com
   * rascunho: senão o horizonte das gravadas truncaria uma operação levada para
   * mais tarde. Arrow function para a janela receber o método sem perder o
   * `this`; quem a chama é a janela, em `willUpdate`.
   */
  private _simularJanela = (ops: OperacaoFunding[]): SimulacaoJanela | null => {
    if (!this.config) return null;
    const calc = calcularFluxo({ ...this.config, operacoesFunding: ops });
    const rl = receitaLiquidaComCorretagemMensal(calc.receitaMensal, calc.linhasCusto, this.custos);
    const resultadoFinal = calc.fluxoAcumulado[calc.fluxoAcumulado.length - 1] ?? 0;
    const simularFunding = (sub: OperacaoFunding[]) => fundingDoEstudo(
      sub, calc.fluxoMensal, rl, resultadoFinal, mesRepasse(this.crono), this.taxaDescontoAa,
      {
        custosRaw: this.custos, linhasCusto: calc.linhasCusto, cronograma: this.crono,
        recebimentoPorSafraMensal: calc.recebimentoPorSafraMensal,
      },
    );
    return {
      funding: simularFunding(ops),
      sequencia: sequenciaDeEstrutura(ops, (sub) => indicadoresEstrutura(calc, sub.length ? simularFunding(sub) : null)),
      vgvTotal: calc.vgvTotal,
    };
  };

  private async _remover(id: number) {
    this.removerId = null;
    const estudoId = this.estudo?.id;
    const r = avisarSeGravou(this, ['funding'], await removerFundingOperacao(estudoId, id).catch(comoErro));
    if (this.estudo?.id !== estudoId) return;
    if (r?.erro) { urbiVerso.notificar(r.mensagem || 'Não foi possível remover.', 'erro'); return; }
    // Remover a operação escolhida tira o cartão dela, com o foco em "Nova operação".
    if (this.linhaAbertaId === String(id)) this.linhaAbertaId = null;
    this.focarAlvo = 'nova';
    await this._carregar();
  }

  private async _mover(id: any, direcao: 'cima' | 'baixo') {
    if (this.movendoId) return;
    const estudoId = this.estudo?.id;
    this.movendoId = id;
    try {
      // #586: dentro do TIPO, não na lista global — a `ordem` só decide a
      // posição entre operações do mesmo tipo (a senioridade decide o resto),
      // e trocar com um vizinho de outro tipo não mudaria nada na tela.
      const nova = reordenarDentroDoTipo(this.operacoes, id, direcao);
      const mudaram = camadasComOrdemAlterada(this.operacoes, nova);
      if (mudaram.length === 0) return;
      this.operacoes = nova;
      // A ordem dentro do tipo muda a sequência "antes → depois" das linhas (e,
      // entre antecipações do mesmo mês, o lastro que sobra): recalcula já, com
      // a ordem nova, em vez de deixar as linhas com os números da antiga.
      this._recalcular();
      for (const o of mudaram) {
        const r = avisarSeGravou(this, ['funding'], await atualizarFundingOperacao(estudoId, o.id, { ordem: o.ordem }).catch(comoErro));
        if (this.estudo?.id !== estudoId) return;
        if (r?.erro) { urbiVerso.notificar(r.mensagem || 'Não foi possível reordenar.', 'erro'); await this._carregar(); return; }
      }
    } finally {
      if (this.estudo?.id === estudoId) {
        this.movendoId = null;
        this.focarAlvo = direcao === 'cima' ? 'subir' : 'descer';
      }
    }
  }

  private _num(o: any, campo: string, label: string, sufixo: string, casas = 2): TemplateResult {
    return html`<viab-num rotulo-em-uma-linha label=${label} sufixo=${sufixo} casas-decimais=${String(casas)}
      ?desabilitado=${!this.editavel}
      .valor=${this._valor(o, campo) ?? null}
      @urbi:input-numero-change=${(e: CustomEvent) => this._mudar(o, campo, label, e.detail.valor)}
    ></viab-num>`;
  }

  private _kpi(rotulo: string, v: string | ValorCartao, variante: '' | 'sucesso' | 'erro' | 'alerta' = ''): TemplateResult {
    const t: ValorCartao = typeof v === 'string' ? { texto: v } : v;
    return html`<urbi-kpi rotulo=${rotulo} .valor=${t.texto} formato="texto" variante=${variante}
      title=${t.titulo ?? nothing}></urbi-kpi>`;
  }

  private _termo(rotulo: string, valor: ValorCartao | string): TemplateResult {
    const t: ValorCartao = typeof valor === 'string' ? { texto: valor } : valor;
    return html`<urbi-linha justificar="entre">
      <urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa>
      <urbi-prosa inline title=${t.titulo ?? nothing}>${t.texto}</urbi-prosa>
    </urbi-linha>`;
  }

  private _kpiCartao(k: KpiCartao): TemplateResult {
    const valor: ValorCartao = k.antes
      ? { texto: antesEDepois(k.antes.texto, k.valor.texto), titulo: k.valor.titulo }
      : k.valor;
    return this._kpi(k.rotulo, valor);
  }

  /**
   * Financiamento à produção (§4.3) — o contrato é único: liberação por
   * medição do custo elegível com catch-up retroativo e cash sweep. Por isso
   * NÃO há aqui seletor de política de amortização, carência, prazo,
   * vencimento nem liberação programada: são parâmetros da planilha
   * `fluxo_investidor_FORMULAS`, que este produto não usa (ver o cabeçalho de
   * `funding-motor.ts`). Quem precisa deles usa Dívida.
   */
  private _renderCamposFinanciamentoProducao(o: any): TemplateResult {
    const selecao: number[] | null | undefined = this._valor(o, 'custo_linha_ids');
    const padrao = linhasFinanciaveisPadrao(this.custos);
    const usandoPadrao = !Array.isArray(selecao) || selecao.length === 0;
    const efetiva = usandoPadrao ? padrao : selecao;
    const amortizaAntes = this._valor(o, 'amortizar_com_caixa_disponivel');
    const percentualFinanciavel = this._efetiva(o).percentual_financiavel;
    // A mesma seleção em outra ordem, ou a base padrão por extenso onde nada foi escolhido, não é mudança.
    const mudarBase = (ids: number[]) => {
      const salvos: number[] = Array.isArray(o.custo_linha_ids) && o.custo_linha_ids.length ? o.custo_linha_ids : padrao;
      const igual = ids.length === salvos.length && ids.every((id) => salvos.includes(id));
      this._mudar(o, 'custo_linha_ids', 'Base financiável', igual ? o.custo_linha_ids : ids);
    };
    // Teto de crédito: a tela não o edita, mas o motor aplica o que estiver gravado (0 = sem teto).
    const teto = Number(o.valor) || 0;
    return html`
      <urbi-prosa papel="secao">Contrato</urbi-prosa>
      <urbi-grid class="contrato" sem-expandir min=${minDaFileira('240px', 4)} gap="16px">
        <urbi-input label="Nome" .valor=${this._valor(o, 'nome') ?? ''} ?desabilitado=${!this.editavel}
          @urbi:input-change=${(e: CustomEvent) => this._mudar(o, 'nome', 'Nome', e.detail.valor)}
        ></urbi-input>
        ${this._num(o, 'taxa_anual', 'Taxa', '% a.a.')}
        ${this._num(o, 'exposicao_minima', 'Exposição mín. p/ liberação', '%')}
        ${this._num(o, 'percentual_financiavel', '% do custo financiado', '%')}
      </urbi-grid>
      <urbi-prosa papel="dica">
        O banco só começa a liberar quando o custo financiável incorrido atinge a exposição
        mínima; nesse mês a liberação cobre retroativamente todo o custo já incorrido. A janela de
        liberação e o mês das chaves vêm do Cronograma do estudo, não daqui.
        O principal liberado para em
        ${fmtPct(percentualFinanciavel !== undefined && percentualFinanciavel !== null
          ? Number(percentualFinanciavel) : PADRAO_PERCENTUAL_FINANCIAVEL)}
        da base financiável${teto > 0 ? html`, ou em ${fmtR$(teto)}, o teto de crédito gravado nesta operação, o que vier primeiro` : nothing}.
      </urbi-prosa>
      <urbi-checkbox
        label="Caixa disponível amortiza antes das chaves"
        ?desabilitado=${!this.editavel}
        ?marcado=${amortizaAntes === undefined || amortizaAntes === null ? PADRAO_AMORTIZAR_COM_CAIXA : Boolean(amortizaAntes)}
        @urbi:checkbox-change=${(e: CustomEvent) => this._mudar(o, 'amortizar_com_caixa_disponivel', 'Caixa disponível amortiza antes das chaves',
          e.detail.marcado, o.amortizar_com_caixa_disponivel ?? PADRAO_AMORTIZAR_COM_CAIXA)}
      ></urbi-checkbox>
      <urbi-prosa papel="dica">Depois da entrega das chaves a amortização passa a ser obrigatória, marcado ou não.</urbi-prosa>
      <urbi-linha justificar="entre" quebrar>
        <urbi-prosa papel="secao">Base financiável (linhas de custo do estudo)</urbi-prosa>
        ${this.editavel ? html`<urbi-botao variante="secundario" pequeno
          @click=${() => mudarBase(padrao)}>Usar base padrão</urbi-botao>` : nothing}
      </urbi-linha>
      ${usandoPadrao ? html`<urbi-prosa papel="dica">
        Sem seleção própria — usando a base padrão: pagamento à vista do terreno, construção,
        outorga, projetos e aprovações.
      </urbi-prosa>` : nothing}
      <urbi-stack>
        ${this.custos.map((custo) => html`
          <urbi-checkbox
            label=${`${custo.categoria || 'Custo'} — ${this._rotuloValor(custo)}`}
            ?desabilitado=${!this.editavel}
            ?marcado=${efetiva.includes(custo.id)}
            @urbi:checkbox-change=${(e: CustomEvent) => {
              const atuais: number[] = Array.isArray(selecao) ? selecao : efetiva;
              const novos = e.detail.marcado
                ? [...new Set([...atuais, custo.id])]
                : atuais.filter((id) => id !== custo.id);
              mudarBase(novos);
            }}
          ></urbi-checkbox>`)}
      </urbi-stack>
    `;
  }

  /** #851 — o que a antecipação rende e custa, lido de `indicadoresAntecipacao`. */
  private _renderIndicadoresAntecipacao(o: any): TemplateResult {
    const serie = this.funding?.operacoes.find((s) => String(s.operacao.id) === String(o.id));
    if (!serie) return html`${nothing}`;
    const ind = indicadoresAntecipacao(serie);
    return html`
      ${ind.valorFace > 0 ? html`
        <urbi-prosa papel="secao">Resultado da antecipação</urbi-prosa>
        <urbi-grid min=${minDaFileira('140px', 2)} gap="16px" class="resultado-antecipacao">
          ${this._kpi('Parcelas cedidas (face)', fmtR$Kpi(ind.valorFace))}
          ${this._kpi('Valor presente', fmtR$Kpi(ind.valorPresente), 'sucesso')}
          ${this._kpi('Recebido líquido', fmtR$Kpi(ind.valorLiquido), 'sucesso')}
          ${this._kpi('Deságio', `${fmtR$Kpi(ind.desagio)} (${fmtPct(ind.desagioPct * 100)})`, 'erro')}
          ${this._kpi('Tarifas', fmtR$Kpi(ind.tarifas), ind.tarifas > 0 ? 'erro' : '')}
          ${this._kpi('Custo efetivo', ind.custoEfetivoAnual === null ? '—' : `${fmtPct(ind.custoEfetivoAnual * 100)} a.a.`)}
        </urbi-grid>` : nothing}
      <!-- Sem lastro, o aviso mora uma vez só: no resumo da operação, abaixo dos KPIs. -->
    `;
  }

  /** Painel "visão do investidor" — o que dá nome ao documento do autor (planilha `fluxo_investidor_FORMULAS`). */
  private _renderIndicadores(o: any): TemplateResult {
    const serie = this.funding?.operacoes.find((s) => String(s.operacao.id) === String(o.id));
    if (!serie) return html`${nothing}`;
    const ind = indicadoresOperacao(serie, this.taxaDescontoAa);
    return html`
      <urbi-prosa papel="secao">Visão do investidor</urbi-prosa>
      <urbi-grid class="indicadores" min=${minDaFileira('140px', 2)} gap="16px">
        ${this._kpi('Investimento', fmtR$Kpi(ind.investimentoTotal), 'erro')}
        ${this._kpi('Retorno total', fmtR$Kpi(ind.retornoTotal), 'sucesso')}
        ${this._kpi('Lucro', fmtR$Kpi(ind.lucro), ind.lucro >= 0 ? 'sucesso' : 'erro')}
        ${this._kpi('TIR', ind.tirAnual === null ? '—' : `${fmtPct(ind.tirAnual * 100)} a.a.`)}
        ${this._kpi('VPL', fmtR$Kpi(ind.vpl), ind.vpl >= 0 ? 'sucesso' : 'erro')}
        ${this._kpi('Payback', textoPaybackDoMes(ind.paybackMes, this.dataInicio))}
        ${eDivida(o.tipo) ? this._kpi('Juros pagos', fmtR$Kpi(ind.jurosPagos)) : nothing}
        ${eDivida(o.tipo) ? this._kpi('Saldo final', fmtR$Kpi(ind.saldoFinal), Math.abs(ind.saldoFinal) < 0.01 ? '' : 'erro') : nothing}
      </urbi-grid>
      ${eDivida(o.tipo) && Math.abs(ind.saldoFinal) >= 0.01
        ? html`<urbi-banner variante="alerta" icone="fa-solid fa-triangle-exclamation">Saldo devedor em aberto: ${fmtR$(ind.saldoFinal)}. A dívida não
            zera: no mês da quitação contratual ainda resta saldo devedor.</urbi-banner>`
        : nothing}
    `;
  }

  /** Config do fluxo montada em `_carregar`; `_recalcular` (com rascunho) e `_simularJanela` trocam só as operações de funding. */
  private config: FluxoConfig | null = null;

  /**
   * §37 — indicadores de resumo do Financiamento à produção. Lidos de
   * `indicadoresFinanciamentoProducao`, que só consulta as séries que o motor
   * já produziu: nenhuma regra de negócio vive aqui.
   */
  private _renderIndicadoresFinanciamentoProducao(serie: SerieOperacao): TemplateResult {
    const ind = indicadoresFinanciamentoProducao(serie);
    if (!ind) return html`${nothing}`;
    const mes = (m: number | null) => (m == null ? '—' : rotuloMesRelativo(this.dataInicio, m));
    return html`
      <urbi-prosa papel="secao">Financiamento à produção — resumo</urbi-prosa>
      <urbi-grid class="indicadores" min="200px" gap="16px">
        ${this._kpi('Custo financiável total', fmtR$Kpi(ind.custoFinanciavelTotal))}
        ${this._kpi('% financiado', fmtPct(ind.percentualFinanciado * 100))}
        ${this._kpi('Principal máximo previsto', fmtR$Kpi(ind.principalMaximoPrevisto))}
        ${this._kpi('1º mês de liberação', mes(ind.primeiroMesLiberacao))}
        ${this._kpi('1ª liberação (catch-up)', fmtR$Kpi(ind.primeiraLiberacao))}
        ${this._kpi('Total liberado', fmtR$Kpi(ind.totalLiberado))}
        ${this._kpi('Total de juros', fmtR$Kpi(ind.totalJuros))}
        ${this._kpi('Pico do saldo devedor', `${fmtR$Kpi(ind.picoSaldoDevedor)} (${mes(ind.mesPicoSaldoDevedor)})`)}
        ${this._kpi('1º mês de amortização', mes(ind.primeiroMesAmortizacao))}
        ${this._kpi('Último mês com dívida', mes(ind.ultimoMesComDivida))}
        ${this._kpi('Total amortizado', fmtR$Kpi(ind.totalAmortizado))}
      </urbi-grid>
      ${this._renderGraficoFinanciamentoProducao(serie)}
    `;
  }

  /**
   * §39 — as quatro curvas que contam a história do financiamento: quando o
   * banco entra (custo elegível × principal liberado), até onde a alavancagem
   * vai (saldo devedor) e quando ela se desfaz (amortizações). Mesmos dados de
   * antes, agora no gráfico de linhas da plataforma.
   */
  private _renderGraficoFinanciamentoProducao(serie: SerieOperacao): TemplateResult {
    const d = serie.diagnostico;
    if (!d || serie.entradas.every((v) => v === 0)) return html`${nothing}`;
    const meses = d.custoElegivelAcumulado.length;
    return html`<urbi-grafico-linha class="grafico-fap" titulo="Alavancagem mês a mês (R$ milhões)"
      .categorias=${Array.from({ length: meses }, (_, i) => rotuloMesRelativo(this.dataInicio, i))}
      .series=${[
        { rotulo: 'Custo financiável acumulado', valores: valoresEmMilhoes(d.custoElegivelAcumulado) },
        { rotulo: 'Principal liberado acumulado', valores: valoresEmMilhoes(d.liberacaoAcumulada) },
        { rotulo: 'Saldo devedor', valores: valoresEmMilhoes(serie.saldo) },
        { rotulo: 'Amortizações', valores: valoresEmMilhoes(serie.saidas) },
      ]}
      formato="numero" legenda="sempre" altura="200px"></urbi-grafico-linha>`;
  }

  /** #586: as operações de UM tipo, na ordem global — é a lista contra a qual as setas Subir e Descer se posicionam. */
  private _operacoesDoTipo(tipo: TipoOperacao): any[] {
    return this.operacoes.filter((o) => o.tipo === tipo);
  }

  /** O cartão da operação escolhida: ações, termos, resumo, indicadores e gráfico. */
  private _renderCartaoOperacao(o: any): TemplateResult {
    const irmaos = this._operacoesDoTipo(o.tipo);
    const i = irmaos.findIndex((x) => String(x.id) === String(o.id));
    const serie = this._serieDe(o);
    const grafico = serieDoGrafico(serie);
    const cartao = dadosDoCartao({
      operacao: this._efetiva(o) as OperacaoFunding & { id: number },
      serie,
      passo: this.sequencia?.passos.find((p) => String(p.operacao.id) === String(o.id)) ?? null,
      vgvTotal: this.calc?.vgvTotal ?? 0,
      dataInicio: this.dataInicio,
      rotuloTipo: rotuloTipo(o.tipo),
    });
    return html`
      <urbi-card class="cartao-operacao" titulo=${cartao.nome}>
        <urbi-grid sem-expandir min="100%" gap="16px" class="linha-funding detalhe-linha" data-id=${String(o.id)} data-aberta="sim">
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-badge cor=${cartao.corBadge}>${cartao.rotuloTipo}</urbi-badge>
            ${this.editavel ? html`
              <urbi-linha quebrar>
                <urbi-botao class="subir" variante="secundario" pequeno icone="fa-solid fa-arrow-up"
                  ?desabilitado=${i <= 0 || !!this.movendoId} @click=${() => this._mover(o.id, 'cima')}>Subir</urbi-botao>
                <urbi-botao class="descer" variante="secundario" pequeno icone="fa-solid fa-arrow-down"
                  ?desabilitado=${i === irmaos.length - 1 || !!this.movendoId}
                  @click=${() => this._mover(o.id, 'baixo')}>Descer</urbi-botao>
                <urbi-botao class="excluir" variante="perigo" pequeno icone="fa-solid fa-trash"
                  @click=${() => { this.removerId = o.id; }}>Excluir</urbi-botao>
                <urbi-botao class="editar" variante="primario" pequeno icone="fa-solid fa-pen"
                  @click=${() => this._abrirJanela('editar', o)}>Editar</urbi-botao>
              </urbi-linha>` : nothing}
          </urbi-linha>
          <urbi-grid min=${minDaFileira('300px', 2)} gap="16px">
            <urbi-grid sem-expandir min="100%" gap="16px">
              ${termosDaOperacao(o, this.dataInicio).map((g) => html`
                <urbi-grid sem-expandir min="100%" gap="16px" class="termos-grupo" data-etapa=${g.etapa}>
                  <urbi-prosa papel="secao">${g.label}</urbi-prosa>
                  ${g.termos.map((t) => this._termo(t.rotulo, t.texto))}
                </urbi-grid>`)}
              <urbi-prosa papel="secao">Resumo da operação</urbi-prosa>
              ${cartao.termos.length > 0 ? html`<urbi-grid class="termos-resumo" sem-expandir min="100%" gap="16px">${cartao.termos.map((t) => this._termo(t.rotulo, t.valor))}</urbi-grid>` : nothing}
              <urbi-grid class="resumo-kpis" min=${minDaFileira('140px', 2)} gap="16px">${cartao.kpis.map((k) => this._kpiCartao(k))}</urbi-grid>
              ${cartao.semLastro ? html`<urbi-prosa papel="dica">${AVISO_SEM_LASTRO}</urbi-prosa>` : nothing}
            </urbi-grid>
            <urbi-grid sem-expandir min="100%" gap="16px">
              ${o.tipo === 'antecipacao_recebiveis' ? this._renderIndicadoresAntecipacao(o) : this._renderIndicadores(o)}
              ${grafico ? html`<viab-funding-grafico-operacao class="grafico-operacao" .serie=${grafico} titulo="Fluxo da operação"></viab-funding-grafico-operacao>` : nothing}
            </urbi-grid>
          </urbi-grid>
        </urbi-grid>
      </urbi-card>
    `;
  }

  /** O cartão da linha do Financiamento à produção: o resumo e o caminho para a aba dele, onde ele é editado. */
  private _renderCartaoFinanciamento(o: any): TemplateResult {
    const kpis = resumoFinanciamento({ taxaAnual: this._efetiva(o).taxa_anual, serie: this._serieDe(o), dataInicio: this.dataInicio });
    return html`
      <urbi-card class="cartao-operacao" titulo=${this._efetiva(o).nome || rotuloTipo(o.tipo)}>
        <urbi-grid sem-expandir min="100%" gap="16px" class="linha-funding detalhe-linha" data-id=${String(o.id)} data-aberta="sim">
          <urbi-linha justificar="entre" alinhar="centro" quebrar>
            <urbi-badge cor=${varianteDoBadge(o.tipo)}>${rotuloTipo(o.tipo)}</urbi-badge>
            <urbi-botao class="abrir-fap" variante="secundario" pequeno icone="fa-solid fa-arrow-right"
              @click=${() => this._irParaAba('financiamento-producao')}>Abrir Financiamento à produção</urbi-botao>
          </urbi-linha>
          <urbi-grid class="resumo-kpis" min=${minDaFileira('140px', kpis.length)} gap="16px">${kpis.map((k) => this._kpiCartao(k))}</urbi-grid>
        </urbi-grid>
      </urbi-card>
    `;
  }

  /**
   * O liga/desliga do Financiamento à produção — o único com esse controle.
   * Interruptor com o estado em texto ao lado; sem a tag `urbi-toggle`
   * registrada, a caixa de seleção "Ativo" de antes, com o mesmo
   * comportamento. Nos dois, `checked`/`marcado` vêm por `live()` para a recusa
   * do servidor devolver o controle ao estado gravado.
   */
  private _renderLigaDesliga(o: any, ativo: boolean): TemplateResult {
    this.controleFinanciamento ??= controleLigaDesliga(this.registroDeElementos);
    const desabilitado = !this.editavel || this.ligandoFinanciamento;
    if (this.controleFinanciamento === 'checkbox') {
      return html`<urbi-checkbox class="liga-desliga"
        label="Ativo"
        ?desabilitado=${desabilitado}
        .marcado=${live(ativo)}
        @urbi:checkbox-change=${(e: CustomEvent) => this._ligarDesligarFinanciamento(o, e.detail.marcado)}
      ></urbi-checkbox>`;
    }
    return html`<urbi-linha class="liga-desliga" alinhar="centro">
      <urbi-toggle
        .checked=${live(ativo)}
        .disabled=${desabilitado}
        .ariaLabel=${NOME_ACESSIVEL_LIGA_DESLIGA}
        @urbi-toggle:change=${(e: CustomEvent<boolean>) => this._ligarDesligarFinanciamento(o, e.detail === true)}
      ></urbi-toggle>
      <urbi-prosa papel="secundario" inline aria-hidden="true">${rotuloDoEstado(ativo)}</urbi-prosa>
    </urbi-linha>`;
  }

  /**
   * A aba Financiamento à produção: o formulário fixo, os indicadores e o
   * gráfico de alavancagem. Desligado, os campos continuam na tela com os
   * valores guardados; só os indicadores somem, porque não há simulação.
   */
  private _renderFinanciamento(): TemplateResult {
    const o = this._operacaoFinanciamento();
    if (!o) {
      return html`<urbi-card class="financiamento" titulo="Financiamento à produção">
        <urbi-estado-vazio icone="fa-solid fa-building-columns"
          mensagem=${this.editavel ? 'O Financiamento à produção deste estudo ainda não foi preparado.' : 'Este estudo não usa Financiamento à produção.'}></urbi-estado-vazio>
        ${this.editavel ? html`<urbi-linha justificar="centro">
          <urbi-botao class="preparar-fap" variante="secundario" pequeno ?desabilitado=${this.criandoFinanciamento.has(this.estudo?.id)}
            @click=${() => this._garantirFinanciamento()}>Tentar de novo</urbi-botao>
        </urbi-linha>` : nothing}
      </urbi-card>`;
    }
    const ativo = o.ativo !== false;
    const serie = this._serieDe(o);
    return html`
      <urbi-card class="financiamento" titulo="Financiamento à produção">
        <urbi-grid sem-expandir min="100%" gap="16px">
          ${this._renderLigaDesliga(o, ativo)}
          ${ativo ? nothing : html`
            <urbi-banner variante="info">
              Desligado — não entra no Fluxo de Caixa. Os valores abaixo ficam guardados; ligue
              para voltar a aplicá-los, sem digitar de novo.
            </urbi-banner>`}
          ${this._renderCamposFinanciamentoProducao(o)}
        </urbi-grid>
      </urbi-card>
      ${ativo && serie ? this._renderIndicadoresFinanciamentoProducao(serie) : nothing}
    `;
  }

  /** A série de uma operação na estrutura completa; null antes do cálculo ou desligada. */
  private _serieDe(o: any): SerieOperacao | null {
    return this.funding?.operacoes.find((s) => String(s.operacao.id) === String(o.id)) ?? null;
  }

  private _irParaAba(id: AbaFunding) {
    this.aba = id;
    this.dispatchEvent(new CustomEvent('viab:funding-aba', { detail: { id }, bubbles: true, composed: true }));
  }

  protected willUpdate(mudou: Map<string, unknown>) {
    super.willUpdate?.(mudou);
    if (mudou.has('estudo') && this.estudo?.id && this.estudo.id !== this.estudoDaTela) {
      if (this.estudoDaTela !== null) this._limparEstudo();
      this.estudoDaTela = this.estudo.id;
      void this._carregar();
    }
  }

  /** Ao desenhar de novo, leva o foco ao alvo marcado em `focarAlvo`. */
  protected updated(mudou: Map<string, unknown>) {
    super.updated?.(mudou);
    if (this.focarAlvo !== null && !this.carregando && this.janela === null) {
      const alvo = this.focarAlvo;
      // Limpa já: guardado, ele roubaria o foco num desenho posterior qualquer
      // em que o elemento voltasse a existir.
      this.focarAlvo = null;
      if (alvo === 'subir' || alvo === 'descer') { void this._focarDepoisDeMover(alvo); return; }
      focarBotao(this.shadowRoot?.querySelector(alvo === 'nova' ? 'urbi-botao.nova-operacao' : 'urbi-botao.editar'));
    }
  }

  /**
   * Subir e Descer ficam desabilitados enquanto a ordem é gravada, e botão
   * desabilitado perde o foco: devolve ao mesmo botão, ou ao outro quando a
   * operação chegou à ponta. Quem já levou o foco para outro lugar fica lá.
   */
  private async _focarDepoisDeMover(alvo: 'subir' | 'descer') {
    const botao = (nome: string) => this.shadowRoot?.querySelector(`.cartao-operacao urbi-botao.${nome}`);
    const b = [botao(alvo), botao(alvo === 'subir' ? 'descer' : 'subir')].find((x) => x && !x.hasAttribute('desabilitado'));
    if (!b || (document.activeElement && document.activeElement !== document.body)) return;
    // O botão de dentro do primitivo só volta a aceitar foco no desenho dele.
    await (b as { updateComplete?: Promise<unknown> }).updateComplete;
    focarBotao(b);
  }

  /**
   * As colunas da tabela. A linha da tabela da plataforma aceita clique, mas não
   * entra na ordem do Tab: quem dá o teclado é o botão do nome, cujo clique (e o
   * Enter e o Espaço) sobe até a linha. É também ele que mostra a escolha, porque
   * a tabela não tem aparência de linha escolhida.
   */
  private _colunasOperacoes() {
    const escolhida = (l: LinhaOperacao) => l.id === this.linhaAbertaId;
    return [
      { id: 'tipo', label: 'Tipo', largura: '24%', render: (l: LinhaOperacao) => html`<urbi-badge cor=${l.corBadge}>${l.rotuloTipo}</urbi-badge>` },
      { id: 'nome', label: 'Nome', largura: '26%', render: (l: LinhaOperacao) => html`<urbi-botao class="escolher" pequeno
          variante=${escolhida(l) ? 'primario' : 'texto'} icone=${escolhida(l) ? 'fa-solid fa-check' : ''}
          .ariaLabel=${escolhida(l) ? `${l.nome}, operação escolhida` : `${l.nome}, ver o resumo`}>${l.nome}</urbi-botao>` },
      { id: 'valor', label: 'Valor', largura: '17%', alinhamento: 'direita', render: (l: LinhaOperacao) => html`<span>${l.valor}</span>` },
      { id: 'inicio', label: 'Início', largura: '18%', render: (l: LinhaOperacao) => html`<span>${l.inicio}</span>` },
      { id: 'taxa', label: 'Taxa / retorno', largura: '15%', alinhamento: 'direita', render: (l: LinhaOperacao) => html`<span title=${l.taxa.titulo ?? nothing}>${l.taxa.texto}</span>` },
    ];
  }

  private _tabela(ops: any[]): TemplateResult {
    const linhas = ops.map((o) => linhaDaOperacao(
      this._efetiva(o) as OperacaoFunding, this.dataInicio, rotuloTipo(o.tipo)));
    return html`<urbi-tabela class="tabela-operacoes" clicavel responsivo="multiline"
      .colunas=${this._colunasOperacoes()} .linhas=${linhas}
      @urbi:tabela-click=${(e: CustomEvent) => { const id = e.detail?.linha?.id; if (id) this.linhaAbertaId = String(id); }}
    ></urbi-tabela>`;
  }

  /**
   * A aba Operações: uma tabela com toda operação ativa, na ordem de senioridade
   * (o Financiamento à produção, só ligado, é a mais sênior), e o cartão da escolhida.
   */
  private _renderOperacoes(): TemplateResult {
    const ops = operacoesDeCartao(this.operacoes);
    const fap = this._operacaoFinanciamento();
    const fapLigado = !!fap && fap.ativo !== false;
    const linhas = fapLigado ? ordenarPorSenioridade([fap, ...ops]) : ops;
    const escolhida = ops.find((o) => String(o.id) === this.linhaAbertaId);
    const fapEscolhido = fapLigado && String(fap.id) === this.linhaAbertaId;
    return html`
      <urbi-card class="operacoes" titulo="Operações de funding">
        <urbi-grid sem-expandir min="100%" gap="16px">
          ${this.editavel ? html`
            <urbi-linha justificar="fim">
              <urbi-botao class="nova-operacao" variante="primario" pequeno icone="fa-solid fa-plus"
                ?desabilitado=${this.criando}
                @click=${() => this._abrirJanela('criar')}>Nova operação</urbi-botao>
            </urbi-linha>` : nothing}
          ${linhas.length ? this._tabela(linhas)
            : html`<urbi-prosa papel="dica" class="sem-operacao">Nenhuma operação de funding. O Fluxo de Caixa é igual ao Livre.</urbi-prosa>`}
          ${linhas.length && !escolhida && !fapEscolhido
            ? html`<urbi-prosa papel="dica" class="escolha-uma">Clique numa operação para ver o resumo dela.</urbi-prosa>` : nothing}
        </urbi-grid>
      </urbi-card>
      ${escolhida ? this._renderCartaoOperacao(escolhida) : fapEscolhido ? this._renderCartaoFinanciamento(fap) : nothing}
    `;
  }

  /** Os dados da estrutura de capital (KPIs, totais e torre), ou null enquanto o fluxo do estudo não está calculado. */
  private _dadosDaEstrutura(): DadosEstrutura | null {
    if (!this.calcDaSequencia) return null;
    return dadosDaEstrutura({
      calc: this.calcDaSequencia,
      funding: this.funding,
      operacoes: this.operacoes.map((o) => this._efetiva(o)),
    });
  }

  /** O saldo que as operações não quitam: acompanha todo número depois do funding. */
  private _renderSaldoEmAberto(): TemplateResult | typeof nothing {
    const saldo = saldoDevedorEmAberto(this.funding);
    return saldo >= 0.01 ? html`<urbi-banner class="saldo-em-aberto" variante="alerta" icone="fa-solid fa-triangle-exclamation">Saldo devedor em aberto:
      ${fmtR$(saldo)}. As operações chegam ao fim do prazo sem quitar, e os números depois do funding
      contam esse valor como caixa.</urbi-banner>` : nothing;
  }

  /** Os quatro KPIs da aba Operações. */
  private _renderKpis(d: DadosEstrutura | null): TemplateResult {
    if (!d) return html`${nothing}`;
    const k = d.kpis;
    return html`<urbi-grid class="kpis-funding" min=${minDaFileira('140px', 4)} gap="16px">
      ${this._kpi('Dívida total', fmtR$Kpi(k.dividaTotal))}
      ${this._kpi('Equity de terceiros', fmtR$Kpi(k.equityTerceiros))}
      ${this._kpi('Dívida ÷ capital total', k.dividaSobreCapitalPct === null ? '—' : fmtPct(k.dividaSobreCapitalPct))}
      ${this._kpi(`Exposição máxima ${DEPOIS_DO_FUNDING}`, fmtR$Kpi(k.exposicaoMaxima))}
    </urbi-grid>
    ${this._renderSaldoEmAberto()}`;
  }

  /**
   * A aba Estrutura de capital: o resumo (totais, visão do investidor e retorno
   * por parte) e a torre por senioridade. Só leitura, e nada é simulado aqui.
   * O retorno por parte e a visão do investidor saem das mesmas funções do
   * Dossiê (`retornoPorParte`, `visaoInvestidor`).
   */
  private _renderEstrutura(d: DadosEstrutura | null): TemplateResult {
    const calc = this.calcDaSequencia;
    if (!d || !calc) {
      return html`<urbi-card class="estrutura" titulo="Estrutura de capital">
        <urbi-estado-vazio icone="fa-solid fa-layer-group"
          mensagem="A estrutura de capital aparece quando o Fluxo de Caixa do estudo estiver calculado."></urbi-estado-vazio>
      </urbi-card>`;
    }
    const v = visaoInvestidor({
      funding: this.funding, fluxoLivreMensal: calc.fluxoMensal, exposicaoMaxima: calc.exposicaoMaxima, vgvTotal: calc.vgvTotal,
    });
    const partes = retornoPorParte({ funding: this.funding, fluxoLivreMensal: calc.fluxoMensal, taxaDescontoAa: this.taxaDescontoAa });
    const celula = (t: ValorCartao) => html`<span title=${t.titulo ?? nothing}>${t.texto}</span>`;
    const reais = (campo: 'investimento' | 'retornoTotal' | 'lucro' | 'vpl', label: string) => ({
      id: campo, label, alinhamento: 'direita', render: (l: LinhaParte) => celula(valorEmReais(l[campo])),
    });
    const colunas = [
      { id: 'parte', label: 'Parte', render: (l: LinhaParte) => html`<span>${l.nome}${l.rotuloTipo ? ` (${l.rotuloTipo})` : ''}</span>` },
      reais('investimento', 'Investimento'), reais('retornoTotal', 'Retorno total'), reais('lucro', 'Lucro'),
      { id: 'moic', label: 'MOIC', alinhamento: 'direita', render: (l: LinhaParte) => html`<span>${l.moic === null ? '—' : `${fmtNum(l.moic, 2)}×`}</span>` },
      { id: 'tir', label: 'TIR a.a.', alinhamento: 'direita', render: (l: LinhaParte) => html`<span>${l.tirPct === null ? '—' : fmtPct(l.tirPct)}</span>` },
      reais('vpl', 'VPL'),
      { id: 'payback', label: 'Payback', alinhamento: 'direita', render: (l: LinhaParte) => html`<span>${textoPaybackDoMes(l.paybackMes, this.dataInicio)}</span>` },
    ];
    return html`
      <urbi-card class="estrutura" titulo="Resumo">
        <urbi-grid sem-expandir min="100%" gap="16px">
          <urbi-grid class="totais" min=${minDaFileira('140px', d.totais.length)} gap="16px">
            ${d.totais.map((t) => this._kpi(t.rotulo, t.valor))}
          </urbi-grid>
          ${this._renderSaldoEmAberto()}
          <urbi-prosa papel="secao">Visão do investidor</urbi-prosa>
          <urbi-grid class="visao-investidor" min=${minDaFileira('140px', 2)} gap="16px">
            ${this._kpi('Equity Multiple', v.equityMultiple === null ? '—' : `${fmtNum(v.equityMultiple, 2)}×`)}
            ${this._kpi('Yield a.a. (sobre a exposição máxima)', v.yieldPct === null ? '—' : fmtPct(v.yieldPct))}
          </urbi-grid>
          <!-- O LTV é um por operação e leva o nome dela: em linha, o nome comprido quebra; no rótulo de um KPI, cortaria. -->
          ${v.ltvs.length ? html`<urbi-grid sem-expandir min="100%" gap="16px" class="ltvs">${v.ltvs.map((l) => this._termo(`LTV — ${l.nome}`, l.ltvPct === null ? '—' : fmtPct(l.ltvPct)))}</urbi-grid>` : nothing}
          <urbi-prosa papel="secao">Retorno por parte</urbi-prosa>
          <urbi-tabela class="retorno-por-parte" responsivo="multiline" .colunas=${colunas} .linhas=${partes}></urbi-tabela>
        </urbi-grid>
      </urbi-card>
      <urbi-card class="camadas" titulo="Camadas por senioridade">
        <viab-grafico-stack-capital .camadas=${d.camadas}></viab-grafico-stack-capital>
      </urbi-card>
    `;
  }

  /** Cada aba é uma coluna só com vão de 16px, como em Cenários (o do `urbi-stack` é fixo em 8px). */
  private _renderAba(id: AbaFunding, d: DadosEstrutura | null): TemplateResult {
    if (id === 'financiamento-producao') return html`<urbi-grid class="blocos" sem-expandir min="100%" gap="16px">${this._renderFinanciamento()}</urbi-grid>`;
    if (id === 'estrutura') return html`<urbi-grid class="blocos" sem-expandir min="100%" gap="16px">${this._renderEstrutura(d)}</urbi-grid>`;
    return html`
      <urbi-grid class="blocos" sem-expandir min="100%" gap="16px">
        ${this._renderKpis(d)}
        ${riscoTarifaDuplicada(this.operacoes, this.custos) ? html`
          <!-- #478: mesma classe de defeito do EVI-008 — dedução contada duas
               vezes. Aviso, não trava: as duas representações (linha de custo
               do projeto × tarifa da operação) são legítimas isoladamente. -->
          <urbi-banner class="aviso-tarifa" variante="alerta" icone="fa-solid fa-triangle-exclamation">
            Há tarifa configurada numa operação de <strong>Dívida</strong> ou de
            <strong>Antecipação de recebíveis</strong> e, ao mesmo tempo, uma
            linha de custo em "Taxas bancárias" ou "Estruturação de dívida" no grupo Financeiro.
            Confira se não é a <strong>mesma</strong> tarifa lançada duas vezes — uma vez como custo
            do projeto, outra como encargo da operação.
          </urbi-banner>
        ` : nothing}
        ${this._renderOperacoes()}
        <!-- §17 / #277: o app simula CONTRATOS PRIVADOS e não valida a legalidade
             da captação. Aviso permanente e não fechável, também sem operação
             nenhuma: ele é sobre a ferramenta, não sobre o dado. -->
        <urbi-prosa papel="dica" class="aviso-regulatorio">Simulação de contratos privados: não valida a legalidade da captação nem substitui assessoria jurídica, tributária ou regulatória.</urbi-prosa>
      </urbi-grid>
    `;
  }

  render() {
    if (this.estudo?.nivel_analise !== 'avancado') return html`${nothing}`;
    if (this.carregando) return html`<urbi-loading mensagem="Carregando funding..."></urbi-loading>`;
    // Falha de leitura não é estudo sem funding: nada de tabela vazia nem de número.
    const estrutura = this.falha ? null : this._dadosDaEstrutura();

    return html`
      <urbi-abas class="abas-funding" .abas=${ABAS_FUNDING} .ativa=${abaFundingValida(this.aba)}
        @urbi:aba-selecionar=${(e: CustomEvent) => this._irParaAba(abaFundingValida(e.detail?.id))}>
        ${ABAS_FUNDING.map((a) => html`<urbi-hospedeiro slot=${a.id}>${this.falha ? avisoLeitura(this.falha, () => this._carregar()) : this._renderAba(a.id, estrutura)}</urbi-hospedeiro>`)}
      </urbi-abas>

      ${this.janela && this.editavel ? html`<viab-funding-janela
        .modo=${this.janela.modo}
        .gravada=${this.janela.modo === 'editar' ? this.janela.gravada : null}
        .salvas=${this.operacoes} .ordemNova=${this._proximaOrdem()}
        .crono=${this.crono} .dataInicio=${this.dataInicio}
        .tipos=${TIPOS_DE_CARTAO.map((t) => ({ valor: t as TipoDaJanela, rotulo: rotuloTipo(t) }))}
        .simular=${this._simularJanela}
        .gravando=${this.janelaGravando} .erroServidor=${this.janelaErro}
        @viab:janela-confirmar=${(e: CustomEvent) => this._confirmarJanela(e.detail)}
        @viab:janela-cancelar=${() => this._fecharJanela()}
      ></viab-funding-janela>` : nothing}

      ${this.removerId !== null ? html`
        <urbi-modal title="Remover operação" maxWidth="420px"
          @urbi-modal:close=${() => { this.removerId = null; }}>
          <p>Remover <strong>${this.operacoes.find((o) => o.id === this.removerId)?.nome ?? 'a operação'}</strong>?
            Ela sai do estudo e do Fluxo de Caixa.</p>
          <urbi-linha justificar="fim">
            <urbi-botao variante="fantasma" @click=${() => { this.removerId = null; }}>Cancelar</urbi-botao>
            <urbi-botao variante="perigo" @click=${() => this._remover(this.removerId as number)}>Remover</urbi-botao>
          </urbi-linha>
        </urbi-modal>` : nothing}
    `;
  }
}

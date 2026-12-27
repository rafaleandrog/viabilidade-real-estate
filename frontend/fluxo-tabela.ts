import { html, css, noChange, nothing, type TemplateResult } from 'lit';
import { AsyncDirective } from 'lit/async-directive.js';
import { directive, type ElementPart } from 'lit/directive.js';
import { fmtR$Kpi, fmtPct, fmtNum, celulaFluxo, inteiroExibido, semZeroNegativo } from './viab-format.js';
import { rotuloMesRelativo, textoPayback, DEDUCOES_RECEITA_EH_CUSTO } from './fluxo-shared.js';
import { fileiraKpis, type KpiFileira } from './fileira-kpis.js';
import { type FluxoCalc, type LinhaCalc, pctDeReceitaBruta } from './fluxo-caixa-motor.js';
import { type FundingNoFluxo } from './funding-motor.js';
import type { Divergencia, PermutaFisicaTipologia } from './fluxo-invariantes.js';

// ─────────────────────────────────────────────────────────────────────────
// Tabela + KPIs do Fluxo de Caixa (funções puras).
//
// Extraídos de tela-fluxo-ver.ts (Etapa 8 · #56) para serem reusados pela aba
// Cenários sem duplicar as ~150 linhas da tabela mensal (colunas fixas sticky
// + scroll horizontal) e os KPIs. São funções PURAS: recebem o cálculo do
// motor + o mapa de colapso + um callback de toggle e devolvem o TemplateResult.
// O estado de colapso vive no componente hospedeiro (tela-fluxo-ver / cenários).
// ─────────────────────────────────────────────────────────────────────────

// Rótulos e ordem espelham as 5 abas de Custos (#125): Terreno · Obra ·
// Diretos · Indiretos · Financeiro.
// Exportados (#184) para que a pizza de composição de custos do Resumo use
// exatamente os mesmos rótulos e a mesma ordem da tabela do Fluxo de Caixa.
export const GRUPOS_CUSTO = ['terreno', 'obra', 'diretos', 'indireto', 'financeiro'] as const;

export const GRUPO_CUSTO_LABEL: Record<string, string> = {
  terreno: 'Custos do Terreno',
  obra: 'Custos de Obra',
  diretos: 'Custos Diretos',
  indireto: 'Custos Indiretos',
  financeiro: 'Custos Financeiros',
};

/**
 * Notação contábil da célula: vazio para zero; custos entre parênteses.
 * #449: delega para `celulaFluxo` de `viab-format.ts` — fonte única com a
 * exportação (`celulaFx`, `frontend/exportar.ts`). `negativoEntreParenteses`
 * aqui é na verdade "linha de custo" (`ehCusto`, no call site) — o nome do
 * parâmetro é preservado para não tocar os ~9 call sites deste arquivo.
 */
export function celula(v: number, negativoEntreParenteses: boolean): string {
  return celulaFluxo(v, { comParenteses: true, custo: negativoEntreParenteses });
}

/** A barra de etapas (27px), as bordas da tabela (2px) e uma folga. */
const FORA_DA_TABELA = 43;

/**
 * Dá à tabela a altura que existe na área que rola do Avançado, com o topo do estudo em uma,
 * duas ou três linhas. Mede a barra de etapas, dona da área: no computador a altura dela vem da
 * janela e do que está acima, nunca da página, então a medida não se realimenta. Até 900px
 * (a página inteira rola) e fora do estudo, vale o limite do CSS.
 */
class CaberNaArea extends AsyncDirective {
  private _tabela?: HTMLElement;
  private _observador?: ResizeObserver;

  render() { return noChange; }

  update(parte: ElementPart) {
    if (!this._tabela) { this._tabela = parte.element as HTMLElement; this._ligar(); }
    return noChange;
  }

  protected disconnected() { this._observador?.disconnect(); this._observador = undefined; }
  protected reconnected() { this._ligar(); }

  private _ligar() {
    if (typeof ResizeObserver === 'undefined') return;
    // No primeiro desenho a tabela ainda não entrou na página.
    queueMicrotask(() => {
      const tabela = this._tabela!;
      const area = (tabela.getRootNode() as ShadowRoot).host?.closest('urbi-abas.etapas');
      if (!area || !this.isConnected || this._observador) return;
      this._observador = new ResizeObserver(([e]) => {
        tabela.style.maxHeight = matchMedia('(min-width: 901px)').matches
          ? `clamp(240px, ${Math.floor(e.contentRect.height) - FORA_DA_TABELA}px, 72vh)` : '';
      });
      this._observador.observe(area);
    });
  }
}
const caberNaArea = directive(CaberNaArea);

/** Estilos da tabela + KPIs — o componente hospedeiro os adiciona a `static styles`. */
export const estiloFluxoTabela = css`
  /* #186: controles (Recolher tudo, Mensal/Anual, filtro de fase) — compartilhados
     entre Fluxo de Caixa e Cenários via controlesFluxo, um só lugar para o CSS. */
  .controles { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
  .controles .espaco { flex: 1; }
  .controles urbi-select { min-width: 160px; }
  .reconciliacao { margin-top: 16px; }
  .reconciliacao-resumo { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
  /* #1031: corpo único para erro e alerta (o li.erro herdava o font-size do
     .erro de estiloConteudo e o li.alerta não, e os dois saíam em tamanhos
     diferentes) e quebra dentro dos códigos longos (DIVIDA_FINAL_NAO_ZERA),
     que sem ela saíam da borda do card no celular. */
  .reconciliacao-lista { margin: 0; padding-left: 20px; display: grid; gap: 8px; font-size: var(--texto-corpo, 0.8125rem); }
  .reconciliacao-lista li { color: var(--cor-texto-sec); overflow-wrap: anywhere; min-width: 0; }
  .reconciliacao-lista li.erro { color: var(--cor-erro); }
  .reconciliacao-lista strong { color: inherit; }

  .fx-wrap { overflow: auto; max-height: 72vh; border: 1px solid var(--cor-borda); border-radius: 8px; }
  /* No computador o topo do estudo, a faixa de indicadores e a barra ficam parados acima
     da página: a tabela tem de caber no que sobra, senão o cabeçalho preso não fica na tela
     junto com a barra horizontal dos meses. Este é o limite com o topo em uma linha; dentro
     do estudo, caberNaArea o troca pelo da altura que existe. */
  @media (min-width: 901px) { .fx-wrap { max-height: clamp(240px, 100vh - 340px, 72vh); } }
  table.fx { border-collapse: separate; border-spacing: 0; font-variant-numeric: tabular-nums; width: max-content; min-width: 100%; }
  table.fx th, table.fx td {
    padding: 5px 8px; font-size: 0.75rem; white-space: nowrap;
    border-bottom: 1px solid var(--cor-borda-sutil);
    /* #122: fundo OPACO em todas as celulas — --cor-superficie e translucida (~4% alpha)
       e deixava o conteudo dos meses vazar por cima das colunas fixas ao rolar. */
    background: var(--cor-superficie-elevada);
  }
  table.fx thead th {
    position: sticky; top: 0; z-index: 3; font-weight: 600; text-align: right;
    color: var(--cor-texto-sec);
    border-bottom: 1px solid var(--cor-borda);
    background: var(--cor-superficie-elevada);
  }
  table.fx td.num { text-align: right; }
  /* Colunas fixas a esquerda — largura TRAVADA (width = min = max, border-box) para
     que o "left" de cada sticky bata exatamente com a largura real da coluna anterior.
     #124: c2 (Inicio) e c3 (Duracao) ocultadas — apenas exibicao, nao afetam calculo.
     Cumulativo com c2/c3 ocultos: 0 · 220 · 340 (fim em 460). */
  .c1, .c4, .c5, .c6 { box-sizing: border-box; overflow: hidden; background: var(--cor-superficie-elevada); }
  .c1 { position: sticky; left: 0;    z-index: 2; width: 220px; min-width: 220px; max-width: 220px; text-overflow: ellipsis; text-align: left; }
  .c2 { display: none; }
  .c3 { display: none; }
  .c4 { position: sticky; left: 220px; z-index: 2; width: 120px; min-width: 120px; max-width: 120px; text-align: right; }
  .c5 { position: sticky; left: 340px; z-index: 2; width: 120px; min-width: 120px; max-width: 120px; text-align: right; }
  /* #189: coluna % sobre VGV — última coluna fixa (sticky), a borda que fechava
     o bloco congelado passa dela para o c5. */
  .c6 { position: sticky; left: 460px; z-index: 2; width: 76px; min-width: 76px; max-width: 76px; text-align: right;
    border-right: 2px solid var(--cor-borda); }
  table.fx thead .c1, table.fx thead .c4, table.fx thead .c5, table.fx thead .c6 { z-index: 4; }
  table.fx thead .c1 { text-align: left; }
  /* #1029: no celular as quatro colunas fixas somavam 536px, mais que a área
     visível da tabela (~340px em 390px). Ao rolar, os meses passavam POR BAIXO
     delas e nunca apareciam. Em tela estreita só o nome da linha fica preso, mais
     estreito; Total, VPL e % VGV rolam junto com os meses. O left:auto vale
     também para o cabeçalho, que continua preso no topo pela regra do thead —
     sem ele, o th de Total seguiria preso na horizontal e desalinharia da coluna. */
  @media (max-width: 900px) {
    .c1 { width: 140px; min-width: 140px; max-width: 140px; border-right: 2px solid var(--cor-borda); }
    .c4, .c5, .c6 { position: static; left: auto; }
    table.fx thead .c4, table.fx thead .c5, table.fx thead .c6 { position: sticky; top: 0; left: auto; }
    .c6 { border-right: 0; }
  }

  /* #269: tabela pequena e simples (sem coluna presa) — poucas linhas, uma
     por tipologia com permuta física declarada. No celular ela ROLA de lado:
     a 360px as quatro colunas medem 381px, e sem o contêiner abaixo saíam
     cortadas. Não tire o contêiner .permuta-rolagem. */
  .permuta-rolagem { overflow-x: auto; }
  table.tabela-permuta { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  table.tabela-permuta th, table.tabela-permuta td {
    padding: 6px 10px; font-size: 0.8rem; text-align: left;
    border-bottom: 1px solid var(--cor-borda-sutil);
  }
  table.tabela-permuta th.num, table.tabela-permuta td.num { text-align: right; }

  tr.grupo td { font-weight: 700; }
  tr.subgrupo td { font-weight: 600; }
  tr.item td.c1 { padding-left: 28px; color: var(--cor-texto-sec); }
  tr.subitem td.c1 { padding-left: 44px; color: var(--cor-texto-sec); }
  tr.divisoria td { border-bottom: 2px solid var(--cor-borda); padding: 0; height: 2px; }
  tr.resultado td { font-weight: 700; }
  td.pos { color: var(--cor-sucesso); }
  td.neg { color: var(--cor-erro); }
  .toggle { cursor: pointer; user-select: none; background: none; border: none; color: inherit; font: inherit; padding: 0; }
  .toggle .seta { display: inline-block; width: 14px; }

  /* #123: cores de fundo por tipo de linha — color-mix produz cor opaca (base opaca),
     especificidade [0,2,1] supera a regra de sticky .c1/.c4/.c5 [0,1,0], entao
     o fundo colorido tambem aparece nas colunas fixas da linha. */
  tr.grupo.receita td   { background: color-mix(in srgb, var(--cor-sucesso) 15%, var(--cor-superficie-elevada)); }
  tr.subgrupo.receita td { background: color-mix(in srgb, var(--cor-sucesso)  8%, var(--cor-superficie-elevada)); }
  tr.subitem.receita td  { background: color-mix(in srgb, var(--cor-sucesso)  4%, var(--cor-superficie-elevada)); }
  tr.grupo.custo td     { background: color-mix(in srgb, var(--cor-erro) 15%, var(--cor-superficie-elevada)); }
  tr.subgrupo.custo td  { background: color-mix(in srgb, var(--cor-erro)  8%, var(--cor-superficie-elevada)); }
  tr.item.custo td      { background: color-mix(in srgb, var(--cor-erro)  4%, var(--cor-superficie-elevada)); }
`;

/** Relatório visível da #240. Divergência vazia também é informação: mostra
 * que o estudo passou pelas invariantes, em vez de deixar a validação oculta. */
export function relatorioReconciliacao(divergencias: Divergencia[]): TemplateResult {
  const erros = divergencias.filter((d) => d.severidade === 'erro');
  const alertas = divergencias.filter((d) => d.severidade === 'alerta');
  return html`
    <urbi-card titulo="Reconciliação do estudo" class="reconciliacao"
      data-nasce-aberto=${erros.length ? 'sim' : 'nao'}>
      <div class="reconciliacao-resumo">
        <urbi-badge cor=${erros.length ? 'erro' : alertas.length ? 'alerta' : 'sucesso'}>
          ${erros.length ? `${erros.length} erro(s)` : alertas.length ? `${alertas.length} alerta(s)` : 'Tudo reconciliado'}
        </urbi-badge>
        <span>Erros indicam quebra de cálculo; alertas indicam premissas de risco.</span>
      </div>
      <urbi-hospedeiro slot="detalhe" @click=${(e: Event) => e.stopPropagation()}>
      ${divergencias.length ? html`
        <ol class="reconciliacao-lista">
          ${divergencias.map((d) => html`
            <li class=${d.severidade}>
              <strong>${d.codigo}</strong> — ${d.mensagem}
              ${d.linha ? html` Linha: ${d.linha}.` : nothing}
              ${d.mes !== undefined ? html` Mês: ${d.mes + 1}.` : nothing}
              Esperado: ${d.esperado}; encontrado: ${d.encontrado}; diferença: ${d.diferenca}.
            </li>`)}
        </ol>` : html`<span>Nenhuma divergência encontrada nas invariantes de produto, contratação, recebíveis e funding.</span>`}
      </urbi-hospedeiro>
    </urbi-card>`;
}

/**
 * #269: área e quantidade permutada por tipologia — mesma fonte
 * (`permutaFisicaPorTipologia`) usada pela exportação CSV/PDF, para tela e
 * arquivo nunca divergirem. Some da tela quando o estudo não tem permuta
 * física declarada.
 */
export function tabelaPermutaFisica(linhas: PermutaFisicaTipologia[]): TemplateResult | typeof nothing {
  if (linhas.length === 0) return nothing;
  return html`
    <urbi-card titulo="Permuta física — área e quantidade por tipologia" class="reconciliacao">
      <!-- Rola de lado no celular: a 360px as quatro colunas mediam 381px e a
           tabela saía cortada, sem rolagem (achado do smoke de celular com um
           estudo com permuta física, que o smoke padrão não semeia). -->
      <div class="permuta-rolagem">
      <table class="tabela-permuta">
        <thead>
          <tr><th>Tipologia</th><th class="num">Permutada</th><th class="num">Catálogo</th><th class="num">Área permutada</th></tr>
        </thead>
        <tbody>
          ${linhas.map((l) => html`
            <tr>
              <td>${l.nome}</td>
              <td class="num">${fmtNum(l.quantidadePermutada)}</td>
              <td class="num">${fmtNum(l.quantidadeTotal)}</td>
              <td class="num">${fmtNum(l.areaPermutada)} m²</td>
            </tr>`)}
        </tbody>
      </table>
      </div>
    </urbi-card>`;
}

import { DEPOIS_DO_FUNDING } from './fluxo-real.js';
export { fluxoCalcAposFunding, paybackPorPeriodo } from './fluxo-real.js';

/** Resultado do fluxo = último ponto do acumulado. */
function resultadoDe(c: FluxoCalc): number {
  return c.fluxoAcumulado[c.fluxoAcumulado.length - 1] || 0;
}

/**
 * Os KPIs do topo da página, na ordem de leitura: três do caixa, e depois o
 * retorno do dinheiro e os dois da carteira de clientes. Não repetem a faixa do
 * estudo, que é do projeto inteiro e antes do funding: sem funding e sem filtro de
 * fase (`soUmaFase`), Resultado e Exposição seriam os mesmos de lá e não entram. Com funding, os quatro que ele muda dizem
 * "depois do funding" no rótulo; Juros de clientes e Carteira máxima não dependem
 * dele. `c` já é o caixa que o rótulo descreve (`fluxoCalcAposFunding`).
 *
 * A exposição vai em módulo (é o caixa que falta no pior mês) e sem cor, como na faixa.
 */
export function kpisFluxo(c: FluxoCalc, aposFunding = false, soUmaFase = false): TemplateResult {
  const depois = aposFunding ? ' depois do funding' : '';
  const resultado = resultadoDe(c);
  const cor = (v: number): KpiFileira['variante'] => (inteiroExibido(v) === 0 ? '' : v > 0 ? 'sucesso' : 'erro');
  /** O peso do número sobre a Receita Bruta e, quando há, o mês dele: vai na dica do cartão. */
  const peso = (v: number, mes: number | null = null) => (c.receitaBruta > 0
    ? `${fmtPct(pctDeReceitaBruta(Math.abs(v), c.receitaBruta))} da Receita Bruta (VGV)${mes === null ? '' : `, em ${c.meses[mes] ?? `M${mes + 1}`}`}`
    : undefined);
  const foraDaFaixa: KpiFileira[] = aposFunding || soUmaFase ? [
    { chave: 'resultado', rotulo: `Resultado${depois}`, valor: fmtR$Kpi(resultado), variante: cor(resultado) },
    { chave: 'exposicao', rotulo: `Exposição${depois}`, valor: fmtR$Kpi(Math.abs(c.exposicaoMaxima)),
      title: peso(c.exposicaoMaxima, c.mesExposicaoMaxima) },
  ] : [];
  return fileiraKpis([
    ...foraDaFaixa,
    { chave: 'vpl', rotulo: `VPL${depois}`, valor: fmtR$Kpi(c.vpl), variante: cor(c.vpl) },
    { chave: 'payback', rotulo: `Payback${depois}`, valor: textoPayback(c) },
    { chave: 'juros', rotulo: 'Juros de clientes', valor: fmtR$Kpi(c.jurosClientes), title: peso(c.jurosClientes) },
    { chave: 'carteira', rotulo: 'Carteira máxima', valor: fmtR$Kpi(c.carteiraClientesMaxima),
      title: peso(c.carteiraClientesMaxima, c.mesCarteiraClientesMaxima) },
  ]);
}

/**
 * A tabela fecha o caixa depois do funding sem descontar o que as operações
 * deixam devendo: sem o aviso, um estudo que não quita parece empatar. `lidos`
 * nomeia os números da tela que leem esse caixa.
 */
export function avisoSaldoEmAberto(saldo: number, sujeito: string, lidos: string): TemplateResult | typeof nothing {
  if (inteiroExibido(saldo) <= 0) return nothing;
  return html`<urbi-banner class="aviso-saldo" variante="alerta">Depois do funding, ${sujeito} termina devendo ${celulaFluxo(saldo, { comParenteses: false, comSimbolo: true })} às operações (saldo devedor em aberto). ${lidos} não descontam essa dívida.</urbi-banner>`;
}

/** #189/#229: peso da linha sobre o VGV Vendável — vazio sem base ou linha sem sentido. */
function pctVgv(total: number, vgv: number, ocultar: boolean): string {
  if (ocultar || vgv <= 0) return '';
  return fmtPct((semZeroNegativo(total) / vgv) * 100);
}

/**
 * #186: controles da tabela do Fluxo de Caixa — Recolher/Expandir tudo,
 * Mensal/Anual e o filtro Global/por fase — extraídos de `tela-fluxo-ver.ts`
 * para serem reusados pela aba Cenários sem duplicar o markup. `extra` é um
 * slot livre no fim da barra (ex.: os botões CSV/PDF, que só a aba Fluxo de
 * Caixa tem).
 */
export interface ControlesFluxoProps {
  tudoRecolhido: boolean;
  onToggleTudo: () => void;
  visao: 'mensal' | 'anual';
  onVisao: (v: 'mensal' | 'anual') => void;
  fases: string[];
  faseFiltro: string;
  onFase: (v: string) => void;
  extra?: TemplateResult;
}

export function controlesFluxo(p: ControlesFluxoProps): TemplateResult {
  return html`
    <div class="controles">
      <urbi-botao variante="secundario" pequeno @click=${p.onToggleTudo}>
        ${p.tudoRecolhido ? 'Expandir tudo' : 'Recolher tudo'}
      </urbi-botao>
      <div role="group" aria-label="Período das colunas">
        <urbi-badge cor="info" interativo ?ativo=${p.visao === 'mensal'}
          @click=${() => p.onVisao('mensal')}
        >Mensal</urbi-badge>
        <urbi-badge cor="info" interativo ?ativo=${p.visao === 'anual'}
          @click=${() => p.onVisao('anual')}
        >Anual</urbi-badge>
      </div>
      ${p.fases.length > 1 ? html`
        <urbi-select
          .valor=${p.faseFiltro}
          .opcoes=${[{ valor: '', rotulo: 'Global (todos os grupos)' },
            ...p.fases.map((f) => ({ valor: f, rotulo: f }))]}
          @urbi:select-change=${(e: CustomEvent) => p.onFase(e.detail.valor)}
        ></urbi-select>` : nothing}
      <span class="espaco"></span>
      ${p.extra ?? nothing}
    </div>
  `;
}

/**
 * Chaves que NASCEM recolhidas. Nenhuma hoje — o único caso, o detalhamento
 * de financiamento à produção (oito linhas de auditoria por camada), saiu da
 * tabela (#472, decisão D12). A função fica como infraestrutura genérica: se
 * um bloco futuro precisar nascer recolhido, o padrão já é conhecido pelos
 * três consumidores que têm de concordar — o render (que arrow desenhar), o
 * toggle de uma chave (`_t` nas telas) e o "recolher/expandir tudo". Se o
 * toggle não soubesse do padrão, o primeiro clique no bloco calcularia
 * `!undefined === true` e o "expandir" recolheria o que já estava recolhido.
 */
export function nasceRecolhido(chave: string): boolean {
  return false;
}

/** Um bloco está recolhido quando o estado diz que sim — ou, sem estado, quando nasce recolhido. */
export function estaColapsado(colapso: Record<string, boolean>, chave: string): boolean {
  return colapso[chave] ?? nasceRecolhido(chave);
}

/** Inverte o estado de colapso de uma chave, respeitando o padrão de quem nasce recolhido. */
export function alternarColapso(colapso: Record<string, boolean>, chave: string): Record<string, boolean> {
  return { ...colapso, [chave]: !estaColapsado(colapso, chave) };
}

function linhaTabela(
  classe: 'grupo' | 'subgrupo' | 'item' | 'subitem',
  chaveToggle: string,
  nome: string,
  linha: Partial<LinhaCalc> & { mensal: number[]; total: number },
  dataInicio: string | null,
  colapso: Record<string, boolean>,
  toggle: (chave: string) => void,
  ehCusto: boolean,
  vgv: number,
  ocultarPct = false,
  expansivel = true,
  // #591: identidade ESTÁVEL da linha no DOM, para o caso de render poder
  // apontar para uma linha específica. Um seletor CSS não casa por texto, e
  // `tr.subgrupo.custo` sozinho também casa com os subgrupos de custo — sem
  // esta âncora, apagar o conserto da linha de deduções deixaria o caso VERDE.
  // Não tem efeito visual: nenhuma regra do CSS acima seleciona por ela.
  dataLinha = '',
): TemplateResult {
  const podeToggle = chaveToggle && expansivel;
  const recolhido = estaColapsado(colapso, chaveToggle);
  return html`
    <tr class=${`${classe} ${ehCusto ? 'custo' : 'receita'}`} data-linha=${dataLinha || nothing}>
      <td class="c1">
        ${podeToggle ? html`
          <button class="toggle" @click=${() => toggle(chaveToggle)} aria-expanded=${!recolhido}>
            <urbi-icone class="seta" classe=${recolhido ? 'fa-solid fa-caret-right' : 'fa-solid fa-caret-down'}></urbi-icone>${nome}
          </button>` : nome}
      </td>
      <td class="c2">${linha.duracao ? rotuloMesRelativo(dataInicio, linha.inicio!) : ''}</td>
      <td class="c3">${linha.duracao ? `${linha.duracao}m` : ''}</td>
      <td class="c4 num">${celula(linha.total, ehCusto)}</td>
      <td class="c5 num">${linha.vpl !== undefined ? celula(linha.vpl, ehCusto) : ''}</td>
      <td class="c6 num">${pctVgv(linha.total, vgv, ocultarPct)}</td>
      ${linha.mensal.map((v) => html`<td class="num">${celula(v, ehCusto)}</td>`)}
    </tr>
  `;
}

function linhaResultado(
  nome: string,
  valores: number[],
  vpl: number,
  // #592: mesma âncora de DOM da #591, aqui pelo mesmo motivo — seletor CSS
  // não casa por texto, e as quatro linhas de fecho (Livre × Fluxo de Caixa,
  // mensal × acumulado) são todas `tr.resultado`. Sem ela o caso de render
  // não consegue exigir UMA delas, nem a ORDEM entre elas. Sem efeito visual.
  dataLinha = '',
  /** Põe "(depois do funding)" no rótulo, numa segunda linha: a coluna corta o texto que não cabe. */
  depoisDoFunding = false,
): TemplateResult {
  const total = nome.includes('Acumulado') ? valores[valores.length - 1] : valores.reduce((s, v) => s + v, 0);
  // A cor segue o número publicado: −0,30 sai vazio, e vazio não é negativo.
  const sinal = (v: number) => (inteiroExibido(v) < 0 ? 'neg' : 'pos');
  return html`
    <tr class="resultado" data-linha=${dataLinha || nothing}>
      <td class="c1">${nome}${depoisDoFunding ? html`<br>${DEPOIS_DO_FUNDING}` : nothing}</td>
      <td class="c2"></td><td class="c3"></td>
      <td class="c4 num ${sinal(total)}">${celula(total, false)}</td>
      <td class="c5 num ${sinal(vpl)}">${celula(vpl, false)}</td>
      <td class="c6"></td>
      ${valores.map((v) => html`<td class="num ${sinal(v)}">${celula(v, false)}</td>`)}
    </tr>
  `;
}

/**
 * Tabela mensal do fluxo — reconstruída pela #349 para conter só o que o autor
 * pediu: **Receita Bruta (VGV) com as divisões por grupo de Receitas · os 5
 * tipos de Custos · o Fluxo ao final**.
 *
 * Saíram daqui (eram "as várias linhas desnecessárias" da issue): o bloco
 * Vendas contratadas (com desconto comercial e venda líquida), os 6
 * "Componente · …" de receita, as duas linhas "Auditoria · …" e o bloco
 * Carteira de clientes com seus 3 componentes. Continuam existindo no motor
 * (`FluxoCalc`) e nos testes — o que mudou é que não são mais despejados
 * nesta tabela.
 *
 * As duas linhas que **ficaram** entre a Receita Bruta e o Custo Total
 * ("(-) Impostos e deduções sobre a receita" e "= Receita Líquida do
 * Projeto") não são decoração: sem elas a tabela não fecha, porque quem
 * alimenta o Fluxo é a receita LÍQUIDA (`receitaMensal`), não a bruta. Só
 * aparecem quando existe alguma dedução — sem RET e sem permuta financeira as
 * duas grandezas são a mesma e as linhas seriam ruído.
 *
 * `funding` (#349) substitui a tabela separada "Programa Financeiro (Capital
 * Stack)", removida. **#592 mudou ONDE as duas pontas dele aparecem**, e é a
 * estrutura da planilha de referência do autor (`Caixa Livre` → fluxos de
 * funding → `Caixa`): nada de funding entra antes do fecho do desalavancado.
 * A tabela termina assim, com funding:
 *
 *     = Fluxo de Caixa Livre Mensal / Acumulado     (desalavancado, VPL = c.vpl)
 *     Funding — Capital (entradas)  + linhas
 *     Funding — Serviço (saídas)    + linhas
 *     = Fluxo de Caixa Mensal / Acumulado           (alavancado, VPL = c.vpl + vplLiquido)
 *
 * e a identidade que ela passa a AFIRMAR, mês a mês e no total, é
 * `Fluxo de Caixa = Fluxo de Caixa Livre + entradas − saídas` — a mesma da
 * planilha.
 *
 * Com `null` (estudo sem funding) a tabela renderiza **exatamente** como
 * antes: uma seção de fecho só, com os rótulos `Fluxo de Caixa Mensal` /
 * `Fluxo de Caixa Acumulado` e o VPL desalavancado. Mostrar as duas seções
 * ali seria a mesma linha duas vezes, porque sem funding Livre e Fluxo de
 * Caixa são o mesmo número.
 */
export function tabelaFluxo(
  c: FluxoCalc,
  dataInicio: string | null,
  colapso: Record<string, boolean>,
  toggle: (chave: string) => void,
  funding: FundingNoFluxo | null = null,
): TemplateResult {
  const somaLinhas = (linhas: LinhaCalc[]): number[] => {
    const out = new Array<number>(c.prazo).fill(0);
    for (const l of linhas) for (let i = 0; i < c.prazo; i++) out[i] += l.mensal[i];
    return out;
  };
  const custosPorGrupo = (g: string) => c.linhasCusto.filter((x) => x.grupo === g);
  // Ordem das 5 abas de Custos (#125): Terreno · Obra · Diretos · Indiretos · Financeiro.
  // #592 (O1): `financeiro` voltou a aparecer SÓ quando o usuário classificou
  // alguma linha nesse grupo. Ele deixou de ser o depósito das saídas de
  // funding — elas agora têm bloco próprio, ao fim da tabela.
  const grupos = GRUPOS_CUSTO.filter((g) => custosPorGrupo(g).length > 0);
  // VPL é linear no fluxo mensal, então o VPL de um agregado = Σ VPL das suas linhas (#126).
  const somaVpl = (linhas: LinhaCalc[]): number => linhas.reduce((s, l) => s + l.vpl, 0);
  const totalSerie = (serie: number[]): number => serie.reduce((s, v) => s + v, 0);

  // #592 (O1): o Custo Total volta a ser o custo do PROJETO, puro. As saídas de
  // funding saíram daqui — `custoMensalComFunding`, `vplSaidasFunding` e
  // `totalSaidasFunding` deixaram de existir, e com eles a razão de o grupo
  // `financeiro` aparecer sem linha do usuário. O serviço da dívida passa a ter
  // bloco próprio, depois do fecho do Fluxo de Caixa Livre.

  // A receita que alimenta o Fluxo é a LÍQUIDA; a bruta é o VGV recebido. A
  // diferença (RET + permuta financeira) vira uma linha-ponte, e só existe
  // quando é diferente de zero.
  const receitaLiquidaMensal = c.receitaMensal;
  const deducoesMensal = receitaLiquidaMensal.map((v, i) => v - (c.receitaBrutaMensal[i] ?? 0));
  const totalDeducoes = totalSerie(deducoesMensal);
  const temDeducoes = Math.abs(totalDeducoes) > 0.005;
  // #591: a linha de deduções sai como CUSTO (`DEDUCOES_RECEITA_EH_CUSTO`) —
  // ela vinha com a classe `receita` e o CSS a pintava com o token de sucesso,
  // na mesma faixa verde dos grupos de VGV logo acima. A linha irmã
  // "= Receita Líquida do Projeto" CONTINUA receita, e de propósito: ela é o
  // total de receita ao qual a dedução acabou de chegar, não uma redução. A
  // ordem das duas não muda — é ela que faz a leitura aritmética de cima para
  // baixo fechar (ver o comentário do cabeçalho desta função).

  // #592 (O3/O6) — a tabela fecha em DUAS seções, na ordem da planilha do autor
  // (`Caixa Livre` → fluxos de funding → `Caixa`):
  //
  //   · o Fluxo de Caixa LIVRE é o desalavancado do motor (`c.fluxoMensal`),
  //     com o VPL desalavancado (`c.vpl`) — é ele que a faixa do estudo e o
  //     Resumo leem, por §8.1; os KPIs do topo da página leem a
  //     linha de baixo (`fluxoCalcAposFunding`), por pedido do dono;
  //   · o Fluxo de Caixa é o alavancado (`funding.fluxoMensal`), com
  //     `c.vpl + funding.vplLiquido`.
  //
  // SEM funding as duas seções seriam a mesma linha duas vezes, então a tabela
  // mostra só a de baixo — com os rótulos de hoje (`Fluxo de Caixa Mensal` /
  // `Fluxo de Caixa Acumulado`) e o VPL de hoje (`c.vpl`), que é o contrato de
  // "renderiza exatamente como antes" declarado no cabeçalho desta função.
  const vplLivre = c.vpl;
  // #512 — soma de dois valores já publicados é, ela mesma, valor publicado:
  // o C7 vale para ela. Sem o `round2` a soma de duas parcelas de 2 casas pode
  // reintroduzir fração (ruído binário de ponto flutuante), e este é o número
  // que a tela e o relatório mostram. Achado do revisor externo no PR da #512.
  const vplAlavancado = Math.round((c.vpl + (funding?.vplLiquido ?? 0)) * 100) / 100;
  const fluxoMensalExib = funding?.fluxoMensal ?? c.fluxoMensal;
  const fluxoAcumuladoExib = funding?.fluxoAcumulado ?? c.fluxoAcumulado;
  const divisoria = html`<tr class="divisoria"><td class="c1"></td><td class="c2"></td><td class="c3"></td><td class="c4"></td><td class="c5"></td>${c.meses.map(() => html`<td></td>`)}</tr>`;

  return html`
    <div class="fx-wrap" ${caberNaArea()}>
      <table class="fx">
        <thead>
          <tr>
            <th class="c1">Linha</th>
            <th class="c2">Início</th>
            <th class="c3">Duração</th>
            <th class="c4">Total</th>
            <th class="c5">VPL</th>
            <th class="c6">% VGV</th>
            ${c.meses.map((m) => html`<th>${m}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${linhaTabela('grupo', 'receita-bruta', 'Receita Bruta — VGV',
            { mensal: c.receitaBrutaMensal, total: c.receitaBruta, vpl: somaVpl(c.linhasReceitaBruta) },
            dataInicio, colapso, toggle, false, c.vgvVendavel, true)}
          ${!colapso['receita-bruta'] ? c.linhasReceitaBruta.map((l) => html`
            ${linhaTabela('subgrupo', `rb${l.id}`,
              `Grupo · ${l.faseLabel ? `${l.nome} (${l.faseLabel})` : l.nome}`,
              l, dataInicio, colapso, toggle, false, c.vgvVendavel)}
            ${!colapso[`rb${l.id}`] ? (l.itens ?? []).map((t) =>
              linhaTabela('subitem', '', t.nome, t, dataInicio, colapso, toggle, false, c.vgvVendavel)) : nothing}
          `) : nothing}

          ${temDeducoes ? html`
            ${linhaTabela('subgrupo', '', '(-) Impostos e deduções sobre a receita',
              { mensal: deducoesMensal, total: totalDeducoes },
              dataInicio, colapso, toggle, DEDUCOES_RECEITA_EH_CUSTO, c.vgvVendavel, true, false, 'deducoes')}
            ${linhaTabela('subgrupo', '', '= Receita Líquida do Projeto',
              { mensal: receitaLiquidaMensal, total: totalSerie(receitaLiquidaMensal), vpl: somaVpl(c.linhasReceita) },
              dataInicio, colapso, toggle, false, c.vgvVendavel, true, false)}
          ` : nothing}

          ${linhaTabela('grupo', '', 'Custo Total',
            { mensal: c.custoMensal, total: totalSerie(c.custoMensal), vpl: somaVpl(c.linhasCusto) }, dataInicio, colapso, toggle, true, c.receitaBrutaVgv, false, false)}
          ${grupos.map((g) => {
            const doGrupo = custosPorGrupo(g);
            // #592 (O1) — "Custos Financeiros" volta a valer SÓ as linhas que o
            // usuário classificou nesse grupo. O serviço da dívida saiu daqui.
            //
            // ⚠️ O que a #426 registrava continua verdadeiro, e agora fica MAIS
            // fácil de ler, não menos: esta aba é visão de CAIXA e as DUAS
            // pontas do funding aparecem — só que agora as duas aparecem
            // JUNTAS, no bloco próprio ao fim da tabela, em vez de uma no meio
            // das receitas e a outra escondida num subtotal de custo. O
            // principal devolvido cancela o principal liberado; os juros e o
            // saldo devedor remanescente, não — as pontas NÃO se anulam, e é
            // por isso que o Fluxo de Caixa difere do Livre.
            // A proforma (`proforma-avancado.ts`) segue ECONÔMICA e sem
            // nenhuma ponta; esta issue não a toca.
            return html`
            ${linhaTabela('subgrupo', `custo-${g}`, GRUPO_CUSTO_LABEL[g],
              { mensal: somaLinhas(doGrupo), total: doGrupo.reduce((s, x) => s + x.total, 0), vpl: somaVpl(doGrupo) },
              dataInicio, colapso, toggle, true, c.receitaBrutaVgv)}
            ${!colapso[`custo-${g}`]
              ? doGrupo.map((x) => linhaTabela('item', '', x.nome, x, dataInicio, colapso, toggle, true, c.receitaBrutaVgv))
              : nothing}
          `;})}

          ${funding ? html`
            ${divisoria}
            ${linhaResultado('Fluxo de Caixa Livre Mensal', c.fluxoMensal, vplLivre, 'fcl-mensal')}
            ${linhaResultado('Fluxo de Caixa Livre Acumulado', c.fluxoAcumulado, vplLivre, 'fcl-acumulado')}

            ${divisoria}
            ${linhaTabela('grupo', 'funding-capital', 'Funding — Capital (entradas)',
              { mensal: funding.entradas, total: totalSerie(funding.entradas),
                vpl: funding.linhasEntrada.reduce((s, l) => s + l.vpl, 0) },
              dataInicio, colapso, toggle, false, c.vgvVendavel, true, true, 'funding-entradas')}
            ${!colapso['funding-capital'] ? funding.linhasEntrada.map((l) =>
              linhaTabela('subgrupo', '', l.nome, l, dataInicio, colapso, toggle, false, c.vgvVendavel, true, false)) : nothing}
            ${linhaTabela('grupo', 'funding-servico', 'Funding — Serviço (saídas)',
              { mensal: funding.saidas, total: totalSerie(funding.saidas),
                vpl: funding.linhasSaida.reduce((s, l) => s + l.vpl, 0) },
              dataInicio, colapso, toggle, true, c.receitaBrutaVgv, true, true, 'funding-saidas')}
            ${!colapso['funding-servico'] ? funding.linhasSaida.map((l) =>
              linhaTabela('subgrupo', '', l.nome, l, dataInicio, colapso, toggle, true, c.receitaBrutaVgv, true, false)) : nothing}
          ` : nothing}

          ${divisoria}
          ${linhaResultado('Fluxo de Caixa Mensal', fluxoMensalExib, vplAlavancado, 'fc-mensal', funding !== null)}
          ${linhaResultado('Fluxo de Caixa Acumulado', fluxoAcumuladoExib, vplAlavancado, 'fc-acumulado', funding !== null)}
        </tbody>
      </table>
    </div>
  `;
}

/**
 * Chaves de colapso de todos os grupos expansíveis (para "recolher/expandir
 * tudo"). `funding` é aceito por compatibilidade de assinatura dos dois
 * chamadores (`tela-fluxo-ver.ts`, `tela-cenarios.ts`) mas não é mais
 * consultado: o bloco de detalhamento de financiamento à produção que
 * consumia essa informação saiu da tabela (#472, decisão D12) — a
 * informação continua nas linhas de funding dentro de Custos Financeiros.
 */
export function chavesColapso(c: FluxoCalc, funding?: FundingNoFluxo | null): string[] {
  return chavesColapsoBase(c);
}

function chavesColapsoBase(c: FluxoCalc): string[] {
  // #349: sumiram `vendas-contratadas`, `carteira-clientes`, `receita-liquida`
  // e os `vc*` junto com os blocos que a tabela deixou de ter; entrou
  // `funding-capital`, que substitui as 3 chaves da tabela separada de
  // Capital Stack (`CHAVES_COLAPSO_CAPITAL_STACK`, removida com ela).
  // #592: `funding-servico` entrou junto com o bloco novo "Funding — Serviço
  // (saídas)". Sem ela, "recolher/expandir tudo" ignora o bloco — e as saídas
  // não têm mais o `custo-financeiro` para carregá-las, porque saíram de lá.
  return ['receita-bruta', 'funding-capital', 'funding-servico',
    'custo-terreno', 'custo-obra', 'custo-diretos', 'custo-indireto', 'custo-financeiro',
    ...c.linhasReceitaBruta.map((l) => `rb${l.id}`)];
}

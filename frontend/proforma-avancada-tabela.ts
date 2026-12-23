// A tabela da Proforma do Avançado: a leitura econômica do `FluxoCalc` em três
// colunas (R$ · R$/m² da área privativa · % VGV). Função pura, sem carga própria:
// quem a desenha é o Resumo, aba Proforma, com as leituras do contexto do estudo.
//
// O estilo é exportado porque a Análise Financeira (`tela-fluxo-ver.ts`) desenha
// as tabelas dela com a mesma classe.

import { html, css, nothing, type TemplateResult } from 'lit';
import { fmtNum, fmtPctOuIndef, celulaInteira, inteiroExibido, semZeroNegativo, negativoContabil } from './viab-format.js';
import {
  proformaAvancado, linhaInformativaFunding, linhaInformativaReceitaLiquidaEvi,
  comInformativasAntesDoResultado,
  type LinhaProformaAv,
} from './proforma-avancado.js';
import { areaPrivativaTotalLinhas } from './fluxo-shared.js';
import { receitaLiquidaDeProformaMensal, type FluxoCalc } from './fluxo-caixa-motor.js';
import { permutaFisicaPorTipologia, permutaFisicaDerivadaCatalogo } from './fluxo-invariantes.js';
import type { FundingNoFluxo } from './funding-motor.js';

/** O que a tabela lê além do fluxo: as listas do estudo e o funding já projetado. */
export interface DadosDaProforma {
  receitas: any[];
  custos: any[];
  tipologias: any[];
  /** Só para a linha informativa do serviço da dívida; não entra em conta nenhuma. */
  funding: FundingNoFluxo | null;
}

/**
 * #593 — sinal (`pos`/`neg`) da célula numérica da Proforma do Avançado.
 *
 * É o espelho de `sinalSensibilidade`/`ehLinhaReceitaOuResultado` do
 * Preliminar (`frontend/tela-proforma.ts`, decisão da #567): só linha de
 * RECEITA ou de RESULTADO ganha a classe; custo e informativo ficam sem
 * nenhuma, porque ali o negativo é o estado normal — marcar "neg" numa linha
 * de custo diria que algo está errado quando não está.
 *
 * Existe como função exportada, e não inline no template, por dois motivos:
 * o mapeamento fica aferível sem montar a tela, e apagar a CHAMADA
 * (`class="num ${sinal}"`) deixa o caso de render vermelho — que é onde a
 * fiação é medida.
 *
 * #754: a classe tem de acompanhar o TEXTO que a célula publica, não o valor
 * cru — e DUAS tabelas usam esta classe com formatadores diferentes. A Proforma
 * (`tabelaProformaAvancada`) publica `celulaInteira` (inteiro; −0,30 vira "0"), e a
 * Análise Financeira (`_renderAnaliseFinanceira`, em `tela-fluxo-ver.ts`) segue em `fmtR$` (2 casas;
 * −0,30 vira "-R$ 0,30", e todo negativo leva o sinal de menos, inclusive o
 * que arredonda a "-R$ 0,00"). Por isso `exibicao` é OBRIGATÓRIO, sem default:
 * o chamador declara qual formatador a célula usa, e omitir é erro de
 * compilação (TS2554), não um `'inteira'` silencioso pintando de verde um
 * "-R$ 0,30" da Análise Financeira — achado P2 do App do Codex no PR 758.
 */
export type ExibicaoR$ = 'inteira' | 'centavos';

/**
 * #754 — coluna R$/m² da Proforma do Avançado. Exportada para a regra de sinal ficar aferível sem montar a tela:
 * herda o sinal do R$ publicado — quando a coluna R$ mostra "0", esta não
 * mostra "(0)" (`semZeroNegativo`); custo sempre entre parênteses (#742).
 */
export function celulaM2ProformaAv(l: Pick<LinhaProformaAv, 'tipo' | 'valor'>, areaPrivativa: number): string {
  if (areaPrivativa <= 0) return '—';
  const v = semZeroNegativo(l.valor);
  const abs = fmtNum(Math.abs(v / areaPrivativa));
  return negativoContabil(v, l.tipo === 'custo') ? `(${abs})` : abs;
}

/**
 * #754 — % VGV da linha da Proforma do Avançado, como NÚMERO (`null` = sem
 * denominador; `fmtPctOuIndef` imprime "—"). Exportada para a regra ficar
 * aferível sem montar a tela — e porque ela tem DOIS ramos que precisam da
 * mesma normalização:
 *
 * ⚠️ #604 — `!== undefined`, e NÃO `??`, porque `null` em `pctOverride`
 * significa "base própria inválida", não "sem override": o `??` cairia no VGV
 * puro e publicaria um número com o denominador errado. Hoje essa troca é
 * **inobservável**, e isso está MEDIDO — as três bases de `pctOverride`
 * derivam de `receitaBruta` (`baseComPermutaFisica = receitaBruta +
 * vgvPermutaFisica`, com a permuta ≥ 0) e `p.vgv` É `receitaBruta`, então
 * `pctOverride === null` IMPLICA `pctVgv === null`. Fica assim mesmo: é o
 * contrato de três estados que torna seguro existir `pctOverride: null`, e
 * ele passa a morder no dia em que alguma linha ganhar base própria
 * independente do VGV. É guarda declarada, não conserto de defeito vivo.
 *
 * #754 — a coluna herda o sinal do R$ publicado: quando a coluna R$ mostra
 * "0" (|valor| < 0,5), esta publica o percentual EM MÓDULO, e não "-0,0%" —
 * nos DOIS ramos, e só o sinal muda (`semZeroNegativo`: com VGV minúsculo a
 * magnitude continua sendo a conta certa). O `pctOverride` das três linhas
 * de fecho ("= Resultado", "= Resultado + Permutas", "= Resultado + Perm.
 * Financ.", todas `tipo: 'resultado'`) vem pré-calculado do valor cru em
 * `proforma-avancado.ts`, e normalizar só o ramo do VGV puro deixava
 * exatamente essas linhas de fora (achado do App do Codex e da lente na
 * rodada 5 do PR 758). Fora dessa faixa o percentual é o cru.
 *
 * ⚠️ Vale para toda linha formatada com SINAL REAL — receita, resultado e
 * informativo, cujas células R$ (`celulaInteira` sem `custo`) e R$/m²
 * (`celulaM2ProformaAv`) já publicam o módulo na faixa do zero; as três
 * células da linha têm de concordar. Fica de fora só a linha de CUSTO: ela
 * guarda `valor` NEGATIVO no Avançado, é notação contábil (parêntese sempre,
 * indiferente ao sinal), não recebe classe, e o seu percentual negativo é a
 * leitura normal da coluna — normalizá-la publicaria "61,2%" onde a conta é
 * "-61,2%" (achados P2 do App do Codex nas rodadas 11 e 12).
 */
export function pctVgvProformaAv(
  l: Pick<LinhaProformaAv, 'tipo' | 'valor' | 'pctOverride'>,
  vgv: number,
): number | null {
  const pct = l.pctOverride !== undefined
    ? l.pctOverride
    : (vgv > 0 ? (l.valor / vgv) * 100 : null);
  if (pct === null) return null;
  const sinalReal = l.tipo !== 'custo';   // custo é contábil: parêntese sempre, percentual cru
  return sinalReal && inteiroExibido(l.valor) === 0 ? Math.abs(pct) : pct;
}

export function sinalLinhaProformaAv(
  l: Pick<LinhaProformaAv, 'tipo' | 'valor'>,
  exibicao: ExibicaoR$,
): '' | 'pos' | 'neg' {
  if (l.tipo !== 'receita' && l.tipo !== 'resultado') return '';
  const publicado = exibicao === 'inteira' ? inteiroExibido(l.valor) : l.valor;
  return publicado < 0 ? 'neg' : 'pos';
}


export const estiloTabelaProforma = css`
    .tabela-wrap { overflow-x: auto; }
    /* #351: tabela da Proforma e do quadro Livre × real — poucas linhas, sem
       sticky. #1030/#1031: cada uma vai dentro de .tabela-wrap, que rola na
       horizontal quando a tela não comporta as quatro colunas (celular de 360px). */
    table.proforma { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    table.proforma th, table.proforma td {
      padding: 6px 10px; font-size: 0.82rem; text-align: left;
      border-bottom: 1px solid var(--cor-borda-sutil);
    }
    table.proforma th.num, table.proforma td.num { text-align: right; }
    table.proforma th { color: var(--cor-texto-sec); font-weight: 600; }
    table.proforma tr.n1 td:first-child { padding-left: 26px; color: var(--cor-texto-sec); }
    table.proforma tr.n0 td { font-weight: 700; border-top: 1px solid var(--cor-borda); }
    /* Proforma itemizada — mesma convenção subgrupo vs. item simples que
       fluxo-tabela.ts (linha 168) já usa na aba Fluxo de Caixa: sem isto, o
       subtotal de um grupo de custo (nivel 1, igual aos itens que ele soma)
       ficava indistinguível deles na tela — achado da revisão do PR 713. */
    table.proforma tr.n1.subgrupo td { font-weight: 600; border-top: 1px solid var(--cor-borda-sutil); }

    /* #593 — cor por natureza de linha, o mesmo princípio que o Preliminar já
       usa. As classes (receita / custo / resultado / informativo, mais n0/n1)
       já chegavam ao DOM desde sempre; o que faltava eram as REGRAS.

       As declarações abaixo são CÓPIA LITERAL das do Preliminar
       (frontend/tela-proforma.ts) — mesmos tokens, mesmas proporções de
       color-mix, mesmos fallbacks. Isso é critério de aceite da #593 (o
       usuário que alterna entre os dois estudos lê a mesma convenção), e
       frontend/proforma-cores.test.ts confronta os DOIS arquivos entre si:
       mudar uma proporção aqui sem mudar lá (ou vice-versa) fica vermelho.
       Não "ajuste" um valor isolado — a origem é o Preliminar.

       Estas regras vêm DEPOIS de tr.n0 td de propósito: tr.receita td tem a
       mesma especificidade, então quem decide é a ordem do arquivo. */
    table.proforma tr.n1.custo { background: color-mix(in srgb, var(--cor-erro) 8%, transparent); }
    table.proforma tr.n0.custo td {
      font-weight: 700; background: var(--cor-superficie-hover);
      color: var(--cor-texto-forte);
    }
    table.proforma tr.receita td {
      background: color-mix(in srgb, var(--cor-sucesso) 14%, transparent);
      color: var(--cor-sucesso);
    }
    /* #567 (herdada do Preliminar): receita NEGATIVA num estudo deficitário —
       o verde fixo acima mentiria que é receita "boa". Precisa vir DEPOIS. */
    table.proforma tr.receita td.neg {
      background: color-mix(in srgb, var(--cor-erro) 14%, transparent);
      color: var(--cor-erro);
    }
    table.proforma tr.resultado td {
      font-weight: 800; font-size: 1.05rem; background: var(--cor-primaria-fundo);
      color: var(--cor-texto-forte);
      padding-top: 14px; border-top: 2px solid var(--cor-borda);
    }
    table.proforma tr.resultado td.pos { color: var(--cor-sucesso); }
    table.proforma tr.resultado td.neg { color: var(--cor-erro); }
    /* #447: linha informativa do funding — nunca somada, por isso o itálico
       e a borda tracejada (não é uma linha da hierarquia de totais acima). */
    table.proforma tr.informativo td {
      font-style: italic; color: var(--cor-texto-sec);
      border-top: 1px dashed var(--cor-borda-sutil);
    }
    /* #427 — nota do denominador do fecho "= Resultado + Permutas", só
       exibida quando a base difere do VGV (molde de Premissas e
       Resultados K36 da EVI: a nota é gerada e some quando não se aplica). */
    table.proforma .nota-base { font-size: 0.72rem; font-weight: 400; color: var(--cor-texto-sec); }
    /* #742 — espaçamento visual entre os blocos da Proforma (dedução de
       receita / custo direto / custo indireto / rodapé de resultado), no
       molde da planilha de referência do autor: uma linha em branco entre
       cada bloco, sem precisar de borda ou cor — só respiro. */
    table.proforma tr.espaco td { padding: 0; height: 14px; border: none; }
    /* #742 — bloco de permuta física acima da Proforma: mesma tipografia de
       apoio que o rodapé (".sec") já usa, para não competir com o título do
       card. */
    p.permuta-fisica-resumo {
      margin: 0 0 12px; font-size: 0.82rem; color: var(--cor-texto-sec);
    }
`;

/**
 * #742 — bloco informativo acima da tabela: quantas unidades (e de qual
 * tipo) estão sendo permutadas fisicamente, e o m² segmentado por família
 * residencial/não residencial. Só aparece quando o estudo tem permuta
 * física declarada.
 */
function resumoPermutaFisica(d: DadosDaProforma): TemplateResult | typeof nothing {
  const permuta = permutaFisicaPorTipologia(d.custos, d.tipologias);
  if (permuta.length === 0) return nothing;
  const totalUnidades = permuta.reduce((s, t) => s + t.quantidadePermutada, 0);
  const porTipo = permuta.map((t) => `${fmtNum(t.quantidadePermutada)} ${t.nome}`).join(', ');
  const familia = permutaFisicaDerivadaCatalogo(d.custos, d.tipologias);
  const partesArea: string[] = [];
  if (familia.residencial.quantidade > 0) partesArea.push(`${fmtNum(familia.residencial.areaM2)} m² residencial`);
  if (familia.naoResidencial.quantidade > 0) partesArea.push(`${fmtNum(familia.naoResidencial.areaM2)} m² não residencial`);
  return html`<p class="permuta-fisica-resumo">
    Permuta física: ${fmtNum(totalUnidades)} unidade(s) (${porTipo})${partesArea.length ? html` — ${partesArea.join(' + ')}` : ''}.
  </p>`;
}

/**
 * ⚠️ #426: a proforma é DESALAVANCADA — `proformaAvancado` nem recebe o
 * funding. #447: a linha informativa do serviço da dívida é montada AQUI, e
 * `linhaInformativaFunding` devolve `null` sem funding ou sem saída.
 */
export function tabelaProformaAvancada(c: FluxoCalc, d: DadosDaProforma): TemplateResult {
  const p = proformaAvancado(c, areaPrivativaTotalLinhas(d.receitas));
  const totalSaidasFunding = d.funding ? d.funding.linhasSaida.reduce((s, l) => s + l.total, 0) : 0;
  const informativa = linhaInformativaFunding(totalSaidasFunding);
  // #465: "Receita líquida de proforma" — composição de 4 parcelas da EVI
  // (imposto + corretagem + marketing + permuta financeira), ao lado da
  // "= Receita líquida" existente (que desde a #742 já deduz as mesmas
  // quatro parcelas — as duas leituras tendem a coincidir num estudo comum,
  // mas continuam sendo calculadas por caminhos diferentes). As duas
  // convivem; nenhuma substitui a outra.
  const receitaLiquidaEvi = receitaLiquidaDeProformaMensal(c.receitaMensal, c.linhasCusto, d.custos)
    .reduce((s, v) => s + v, 0);
  const informativaEvi = linhaInformativaReceitaLiquidaEvi(receitaLiquidaEvi);
  // ⚠️ #742 (achado do Codex, rodada 4): as informativas NÃO podem ir depois
  // do rodapé de resultado — `proformaAvancado` já garante que "= Resultado"
  // é a ÚLTIMA linha de `p.linhas` (rodada 1), mas um `[...p.linhas,
  // informativa, informativaEvi]` desfazia essa garantia aqui na tela,
  // porque as duas linhas informativas são sempre anexadas DEPOIS.
  // `comInformativasAntesDoResultado` insere as duas ANTES do primeiro
  // `tipo: 'resultado'`, preservando "= Resultado" como a última linha
  // renderizada de fato.
  const informativas = [informativa, informativaEvi].filter((l): l is LinhaProformaAv => l !== null);
  const linhas: LinhaProformaAv[] = comInformativasAntesDoResultado(p.linhas, informativas);
  // #427 — % VGV de toda linha usa o VGV puro, EXCETO os fechos cujo
  // `pctOverride` já veio calculado com a base própria (`= Resultado +
  // Permutas` soma a permuta física ao denominador — ver proforma-avancado.ts).
  // #604 — com VGV ≤ 0 devolve `null`, não 0: a coluna imprime "—" via
  // `fmtPctOuIndef`. A regra inteira (os dois ramos, o `!== undefined` e a
  // normalização de sinal da #754) mora em `pctVgvProformaAv`, acima.
  // #742 — notação contábil (parênteses para negativo/custo), igual ao
  // Preliminar (`celula`/`negativoContabil`, `frontend/viab-format.ts`) —
  // antes esta tabela usava `fmtR$`/`fmtNum` crus, com sinal de menos.
  // Só linha de CUSTO entra sempre entre parênteses (a app grava custo como
  // valor positivo); receita/resultado/informativo mostram o sinal real.
  const ehCusto = (l: LinhaProformaAv) => l.tipo === 'custo';
  const celulaM2 = (l: LinhaProformaAv): string => celulaM2ProformaAv(l, p.areaPrivativa);
  // #742 — espaçamento visual entre os 4 blocos da Proforma (dedução de
  // receita+Receita líquida / custo direto+Receita operacional / custo
  // indireto / rodapé de resultado), no molde da planilha de referência:
  // uma linha em branco logo depois do fecho de cada bloco.
  const ESPACO_APOS = new Set(['= Receita líquida', '= Receita operacional', '= Custo indireto total']);
  return html`
    ${resumoPermutaFisica(d)}
    <div class="tabela-wrap">
    <table class="proforma">
      <thead>
        <tr><th>Linha</th><th class="num">R$</th><th class="num" title="Por m² de área privativa">R$/m²</th><th class="num">% VGV</th></tr>
      </thead>
      <tbody>
        ${linhas.map((l) => {
          // #593 — mesma decisão do Preliminar (#567): o sinal vai nas TRÊS
          // colunas numéricas, não só na de R$, para que o negativo de uma
          // receita/resultado se leia igual em R$, R$/m² e % VGV.
          const sinal = sinalLinhaProformaAv(l, 'inteira');
          return html`
          <tr class=${`n${l.nivel} ${l.tipo}${l.subgrupo ? ' subgrupo' : ''}`}>
            <td>${l.nome}${l.notaBase ? html` <span class="nota-base">(${l.notaBase})</span>` : ''}</td>
            <td class="num ${sinal}">${celulaInteira(l.valor, { comParenteses: true, custo: ehCusto(l), sempreExibir: true })}</td>
            <td class="num ${sinal}">${celulaM2(l)}</td>
            <td class="num ${sinal}">${fmtPctOuIndef(pctVgvProformaAv(l, p.vgv))}</td>
          </tr>
          ${ESPACO_APOS.has(l.nome) ? html`<tr class="espaco"><td colspan="4"></td></tr>` : nothing}`;
        })}
      </tbody>
    </table>
    </div>
  `;
}

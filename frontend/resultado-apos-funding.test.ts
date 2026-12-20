// Decisão do dono (issue 1058): o Resumo, os indicadores principais do Dossiê
// e o Painel mostram o resultado DEPOIS do funding — como a sub-aba Fluxo de
// Caixa e os Cenários. A Análise Financeira continua sendo a comparação Livre ×
// Fluxo de Caixa, e a Proforma continua desalavancada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fonte = (arq: string) => readFileSync(new URL(arq, import.meta.url), 'utf8');

test('Resumo: lê as operações do contexto, monta o funding e usa o fluxo real nos KPIs e gráficos (fiação)', () => {
  const f = fonte('./tela-resumo.ts');
  // Rodada 18, fase 6: as operações chegam pelo contexto do estudo, não por
  // uma leitura própria do Resumo.
  assert.match(f, /benchmarks: bm, operacoesFunding: operacoes \} = d;/);
  assert.match(f, /const ops = listaOuVazia\(operacoes\);/);
  assert.match(f, /operacoesFunding: ops,/);
  assert.match(f, /this\.calc = fluxoCalcAposFunding\(livre, funding\?\.noFluxo \?\? null, dataInicio\);/);
  assert.match(f, /this\.aposFunding = funding !== null;/);
});

test('Painel: resultado, margem e ROI do Avançado com o efeito líquido do funding (fiação)', () => {
  const f = fonte('./tela-dashboard.ts');
  assert.match(f, /listarFundingOperacoes\(estudo\.id\)/);
  assert.match(f, /operacoesFunding: ops,/);
  assert.match(f, /const resultadoPainel = Math\.round\(\(p\.resultado \+ efeitoFunding\) \* 100\) \/ 100;/);
  assert.match(f, /resultado: resultadoPainel,/);
  assert.match(f, /margemPct: margemPainel \?\? 0,/);
  assert.match(f, /roiPct: roiPainel,/);
});

test('Dossiê: indicadores principais no fluxo real; ROI do projeto e Visão do investidor no Livre (fiação)', () => {
  const f = fonte('./dossie-montar.ts');
  assert.match(f, /const c = e\.fluxoReal\(livre\);/);
  assert.match(f, /proformaAvancado\(livre,/);
  assert.match(f, /fluxoLivreMensal: livre\.fluxoMensal/);
});

// Achado P1 do App do Codex: falha na LEITURA das operações de funding não
// pode virar "estudo sem funding" — a tela publicaria o Livre como resultado real.
test('falha ao ler as operações de funding: Painel indisponível; Resumo, Fluxo de Caixa e Cenários avisam (fiação)', () => {
  assert.match(fonte('./tela-dashboard.ts'), /if \(operacoes\?\.erro\) throw new Error\(/);
  for (const arq of ['./tela-resumo.ts', './tela-fluxo-ver.ts', './tela-cenarios.ts']) {
    const f = fonte(arq);
    assert.match(f, /this\.fundingIlegivel = !!operacoes\?\.erro;/, arq);
    assert.match(f, /\$\{this\.fundingIlegivel \? html`<urbi-banner class="aviso-funding" variante="alerta">\$\{AVISO_FUNDING_ILEGIVEL\}<\/urbi-banner>` : nothing\}/, arq);
  }
});

test('falha ao ler as operações de funding: CSV, PDF e Dossiê são recusados (fiação)', () => {
  const f = fonte('./tela-fluxo-ver.ts');
  for (const m of ['_csv', '_pdf']) assert.match(f, new RegExp(`private ${m} = \\(\\) => \\{\\n    if \\(this\\._recusarSemFunding\\(\\)\\) return;`), m);
  assert.match(f, /private _dossie = async \(\) => \{\n    if \(this\._recusarSemFunding\(\)\) return;/);
});

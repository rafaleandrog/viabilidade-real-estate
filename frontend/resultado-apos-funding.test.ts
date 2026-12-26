// Decisão do dono: Resultado, Margem, ROI, TIR, VPL, payback e exposição são
// ANTES do funding no Resumo, no Painel, nos Cenários e no Dossiê; o depois do
// funding fica no Fluxo de Caixa e no Funding. Aqui se trava a FIAÇÃO de cada
// tela; os números, na mesma fixture, estão em `base-unica.test.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fonte = (arq: string) => readFileSync(new URL(arq, import.meta.url), 'utf8');

test('Resumo: lê as operações do contexto, monta o funding e mostra o fluxo antes dele nos KPIs e gráficos (fiação)', () => {
  const f = fonte('./tela-resumo.ts');
  // Rodada 18, fase 6: as operações chegam pelo contexto do estudo, não por
  // uma leitura própria do Resumo.
  assert.match(f, /benchmarks: bm, operacoesFunding: operacoes, tipologias \} = d;/);
  assert.match(f, /const ops = listaOuVazia\(operacoes\);/);
  assert.match(f, /operacoesFunding: ops,/);
  assert.match(f, /this\.calc = livre;/);
  assert.match(f, /const p = proformaAvancado\(c, /);
  assert.doesNotMatch(f, /fluxoCalcAposFunding/);
});

test('Painel: resultado, margem e ROI do Avançado são os da Proforma; as operações só dão o prazo (fiação)', () => {
  const f = fonte('./tela-dashboard.ts');
  assert.match(f, /listarFundingOperacoes\(estudo\.id\)/);
  assert.match(f, /operacoesFunding: ops,/);
  assert.match(f, /resultado: p\.resultado,/);
  assert.match(f, /margemPct: p\.margemPct \?\? 0,/);
  assert.match(f, /roiPct: p\.roiPct,/);
  assert.doesNotMatch(f, /fundingDoEstudo\(/);
});

test('Dossiê: todos os indicadores no fluxo antes do funding (fiação)', () => {
  const f = fonte('./dossie-montar.ts');
  assert.match(f, /const c = e\.calc;/);
  assert.match(f, /proformaAvancado\(c,/);
  assert.match(f, /fluxoLivreMensal: c\.fluxoMensal/);
  assert.doesNotMatch(f, /fluxoReal/);
});

// Achado P1 do App do Codex: falha na LEITURA das operações de funding não
// pode virar "estudo sem funding" — a tela publicaria o Livre como resultado real.
test('falha ao ler as operações de funding: Painel indisponível; Resumo, Fluxo de Caixa e Cenários avisam (fiação)', () => {
  assert.match(fonte('./tela-dashboard.ts'), /if \(operacoes\?\.erro\) throw new Error\(/);
  // Onde os indicadores são antes do funding o aviso fala do prazo; no Fluxo de Caixa, do resultado.
  const avisos = {
    './tela-resumo.ts': 'AVISO_FUNDING_ILEGIVEL_ANTES', './tela-fluxo-ver.ts': 'AVISO_FUNDING_ILEGIVEL',
    './tela-cenarios.ts': 'AVISO_FUNDING_ILEGIVEL_ANTES',
  };
  for (const [arq, aviso] of Object.entries(avisos)) {
    const f = fonte(arq);
    assert.match(f, /this\.fundingIlegivel = !!operacoes\?\.erro;/, arq);
    assert.ok(f.includes('${this.fundingIlegivel ? html`<urbi-banner class="aviso-funding" variante="alerta">${' + aviso + '}${botaoTentarDeNovo('), arq);
  }
});

test('falha ao ler as operações de funding: CSV, PDF e Dossiê são recusados (fiação)', () => {
  const f = fonte('./tela-fluxo-ver.ts');
  for (const m of ['_csv', '_pdf']) assert.match(f, new RegExp(`private ${m} = async \\(\\) => \\{\\n    if \\(this\\._recusarSemLeitura\\(\\)\\) return;`), m);
  assert.match(f, /return this\.fundingIlegivel \? 'Não foi possível ler as operações de Funding\.' : '';/);
  assert.match(f, /private _dossie = async \(\) => \{\n    if \(this\._recusarSemLeitura\(\)\) return;/);
});

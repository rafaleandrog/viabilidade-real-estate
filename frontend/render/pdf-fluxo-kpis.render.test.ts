// Render dos cartões de KPI do PDF do Fluxo de Caixa (#1060): com os rótulos
// "(depois do funding)" eles continuam cabendo na largura útil de uma folha A4 em
// paisagem, sem cartão fora da faixa, sem texto fora do cartão e sem faixa
// mais alta que a do PDF sem funding. Ver o topo de `casos/pdf-fluxo-kpis.ts`.
//
// ⚠️ Escopo declarado: só a faixa `div.kpis`. A TABELA mensal do PDF mede mais
// que a folha (18 colunas de mês + 6 fixas a 9px) e o documento rola — isso é
// do desenho da tabela, não dos cartões, e não é o que este caso mede.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender, type Achados } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

const naFaixa = (a: Achados) => Object.values(a.larguras).flatMap((m) =>
  [...m.transbordoDeCaixa, ...m.transbordoDeTexto, ...m.corte].filter((x) => x.onde.includes('div.kpis')));

test('PDF do Fluxo de Caixa: os cartões de KPI "(depois do funding)" cabem na folha A4 em paisagem', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'pdf-fluxo-kpis', larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(naFaixa(a), [], 'algo transbordou ou foi cortado na faixa de KPIs' + relato(a));

  const x = a.extra?.['1280'] as any;
  assert.ok(x?.livre && x?.funding, '`medir()` não devolveu as duas folhas' + relato(a));
  assert.deepEqual(x.funding.rotulos.slice(0, 4),
    ['TIR (depois do funding)', 'VPL (depois do funding)', 'Payback (depois do funding)', 'Exposição Máx. (depois do funding)'],
    'o PDF com funding não publica os KPIs depois do funding');
  assert.deepEqual(x.livre.rotulos.slice(0, 4), ['TIR', 'VPL', 'Payback', 'Exposição Máx.']);
  for (const chave of ['livre', 'funding']) {
    const f = x[chave];
    assert.ok(f.larguraFaixa <= 1047, `a faixa da folha ${chave} é mais larga que a folha: ${f.larguraFaixa}px`);
    assert.equal(f.foraDaFaixa, 0, `cartão fora da faixa na folha ${chave}`);
    assert.equal(f.textoTransborda, 0, `texto fora do cartão na folha ${chave}`);
    assert.equal(f.rotulosQuebrados, 0, `rótulo partido em duas linhas na folha ${chave}`);
  }
  // Os rótulos mais longos não custam uma linha de cartões a mais no topo de cada página.
  assert.equal(x.funding.linhas, x.livre.linhas, `a faixa com funding tem ${x.funding.linhas} linha(s) de cartões, a sem funding ${x.livre.linhas}`);
  assert.ok(x.funding.linhas <= 2, `a faixa ocupa ${x.funding.linhas} linhas de cartões`);
  // E não fica mais ALTA: um valor que quebre em duas linhas aumentaria o cartão sem mudar a contagem de linhas.
  assert.ok(x.funding.alturaFaixa <= x.livre.alturaFaixa, `a faixa com funding mede ${x.funding.alturaFaixa}px, a sem funding ${x.livre.alturaFaixa}px`);
});

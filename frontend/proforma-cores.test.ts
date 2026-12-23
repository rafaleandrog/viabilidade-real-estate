// #593 — a Proforma do Avançado passa a distinguir receita, custo, resultado e
// informativo por cor, com a MESMA linguagem visual do Preliminar.
//
// ⚠️ O QUE ESTE ARQUIVO MEDE, E POR QUE ELE NÃO COMPARA CONTRA UMA CONSTANTE.
// O critério de aceite 2 da issue não é "o Avançado tem cor": é "a linguagem
// visual é a mesma do Preliminar — mesmos tokens, mesmas proporções de
// `color-mix`". Isso é uma afirmação sobre DOIS arquivos, então o teste
// confronta os dois entre si, lendo as regras reais de
// `frontend/tela-proforma.ts` (o Preliminar, a origem) e de
// `frontend/proforma-avancada-tabela.ts` (o Avançado, o destino).
//
// Comparar contra um literal escrito aqui deixaria passar exatamente o defeito
// que se quer barrar: a constante teria de ser copiada de um dos dois lados, e
// a partir daí os três podem divergir sem nada ficar vermelho. É a mesma razão
// pela qual `proforma-ordem-linhas.test.ts` compara tela × exportação em vez de
// comparar cada uma com uma lista fixa.
//
// O que este arquivo NÃO mede: se o navegador pinta. Nenhuma etapa de lógica
// pura lê CSS aplicado — quem prova que as classes chegam ao DOM da tela
// montada é `frontend/render/casos/proforma-avancada-cores.ts` (Chromium), e a
// especificidade/ordem das regras é responsabilidade do comentário que mora
// junto ao bloco em `proforma-avancada-tabela.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sinalLinhaProformaAv, celulaM2ProformaAv, pctVgvProformaAv } from './proforma-avancada-tabela.js';
import { sinalSensibilidade } from './tela-proforma.js';
import { celulaInteira, fmtR$, fmtPctOuIndef, semZeroNegativo, inteiroExibido } from './viab-format.js';

const PRELIMINAR = readFileSync(new URL('./tela-proforma.ts', import.meta.url), 'utf8');
const AVANCADO = readFileSync(new URL('./proforma-avancada-tabela.ts', import.meta.url), 'utf8');
/** A Análise Financeira, que usa a mesma classe com outro formatador. */
const RESULTADOS = readFileSync(new URL('./tela-fluxo-ver.ts', import.meta.url), 'utf8');

/**
 * Extrai o CORPO de uma regra CSS pelo seletor literal, normalizando espaço.
 * Os dois arquivos escrevem CSS dentro de template literal do lit, então não há
 * CSSOM para consultar — mas a regra é texto, e o seletor é âncora estável.
 */
function declaracoes(fonte: string, seletor: string): string {
  const i = fonte.indexOf(`\n    ${seletor} {`);
  assert.notEqual(i, -1, `regra \`${seletor}\` não existe no arquivo`);
  const abre = fonte.indexOf('{', i);
  const fecha = fonte.indexOf('}', abre);
  assert.ok(fecha > abre, `regra \`${seletor}\` não fecha`);
  return fonte
    .slice(abre + 1, fecha)
    .split(';')
    .map((d) => d.replace(/\s+/g, ' ').trim())
    .filter((d) => d !== '')
    .sort()
    .join('; ');
}

// Cada par é "a regra do Preliminar que define o tratamento" → "a regra do
// Avançado que tem de aplicá-lo". O mapeamento é o da issue #593.
const PARES: { o_que: string; preliminar: string; avancado: string }[] = [
  {
    o_que: 'consolidado de RECEITA (fundo verde) — #74',
    preliminar: '.pf tr.consolidado.nat-receita td',
    avancado: 'table.proforma tr.receita td',
  },
  {
    o_que: 'receita NEGATIVA sobrepõe o verde — #567',
    preliminar: '.pf tr.consolidado.nat-receita td.neg',
    avancado: 'table.proforma tr.receita td.neg',
  },
  {
    o_que: 'consolidado NEUTRO (subtotal de custo)',
    preliminar: '.pf tr.consolidado td',
    avancado: 'table.proforma tr.n0.custo td',
  },
  {
    o_que: 'linha de DESPESA (fundo vermelho a 8%) — #11',
    preliminar: '.pf.sens tr.nat-despesa',
    avancado: 'table.proforma tr.n1.custo',
  },
  {
    o_que: 'RESULTADO final',
    preliminar: '.pf tr.resultado td',
    avancado: 'table.proforma tr.resultado td',
  },
  {
    o_que: 'resultado positivo',
    preliminar: '.pf tr.resultado td.pos',
    avancado: 'table.proforma tr.resultado td.pos',
  },
  {
    o_que: 'resultado negativo',
    preliminar: '.pf tr.resultado td.neg',
    avancado: 'table.proforma tr.resultado td.neg',
  },
];

for (const par of PARES) {
  test(`#593: ${par.o_que} — o Avançado usa as MESMAS declarações do Preliminar`, () => {
    const origem = declaracoes(PRELIMINAR, par.preliminar);
    const destino = declaracoes(AVANCADO, par.avancado);
    assert.notEqual(origem, '', `a regra de origem \`${par.preliminar}\` ficou vazia`);
    assert.equal(
      destino,
      origem,
      `\`${par.avancado}\` (Avançado) divergiu de \`${par.preliminar}\` (Preliminar).\n`
      + `  Preliminar: ${origem}\n  Avançado:   ${destino}`,
    );
  });
}

test('#593: a ORDEM das regras sustenta a especificidade que o comentário promete', () => {
  // ⚠️ Este teste existe porque o bloco novo traz um comentário afirmando que
  // certas regras "precisam vir depois" — e comentário não é defesa. Duas
  // dessas ordens são a diferença entre pintar e não pintar, e nenhuma outra
  // camada as enxerga: trocar a ordem compila, passa nos testes de lógica pura
  // e passa no caso de render (que mede presença de classe, não estilo
  // computado). É exatamente a classe "defesa declarada e inexistente".
  const pos = (seletor: string) => {
    const i = AVANCADO.indexOf(`\n    ${seletor} {`);
    assert.notEqual(i, -1, `regra \`${seletor}\` não existe`);
    return i;
  };
  // `tr.receita td` e `tr.n0 td` têm a MESMA especificidade (1 classe + 3
  // tipos). Quem vier por último vence, e as duas casam as linhas de receita.
  assert.ok(
    pos('table.proforma tr.receita td') > pos('table.proforma tr.n0 td'),
    'tr.receita td precisa vir DEPOIS de tr.n0 td, senão o fundo verde nunca aparece',
  );
  // O override de receita negativa (#567) sobre o verde fixo.
  assert.ok(
    pos('table.proforma tr.receita td.neg') > pos('table.proforma tr.receita td'),
    'tr.receita td.neg precisa vir DEPOIS de tr.receita td',
  );
  // O `informativo` mantém tratamento próprio e não pode ser abafado pelas
  // regras novas (é `n1`, mas nunca `custo` — a garantia é o seletor, e a
  // ordem confirma).
  assert.ok(
    pos('table.proforma tr.informativo td') > pos('table.proforma tr.n1.custo'),
    'tr.informativo td precisa vir DEPOIS das regras de natureza',
  );
});

test('#593: nenhuma cor literal entrou junto — só token do design system', () => {
  // O contrato do CLAUDE.md é token sem fallback (`var(--token)`, nunca
  // `var(--token, …)`): um `#hex` ou `rgb()` solto numa declaração de
  // cor seria violação — inclusive no CSS de impressão de `exportar.ts`, que
  // também é só token. `guard-tokens-css.mjs` confere que o token existe; o que ele
  // não confere é uma cor SEM token nenhum.
  for (const par of PARES) {
    for (const d of declaracoes(AVANCADO, par.avancado).split('; ')) {
      if (!/^(color|background(-color)?)\s*:/.test(d)) continue;
      assert.ok(
        d.includes('var(--'),
        `declaração de cor sem token em \`${par.avancado}\`: ${d}`,
      );
    }
  }
});

// ─────────────────────────────────────────────────────────────────────────
// O mapeamento de sinal — a única lógica nova, e ela é pura
// ─────────────────────────────────────────────────────────────────────────

const linha = (tipo: string, valor: number) => ({ tipo, valor } as any);

test('#593: só receita e resultado ganham pos/neg — custo e informativo, nunca', () => {
  // Custo é NEGATIVO por construção na Proforma do Avançado
  // (`frontend/proforma-avancado.ts`, `(-) …` e `= Custo … total`). Marcá-lo
  // como `neg` pintaria de "erro" o estado normal da tabela.
  assert.equal(sinalLinhaProformaAv(linha('custo', -1_000_000), 'inteira'), '');
  assert.equal(sinalLinhaProformaAv(linha('custo', 0), 'inteira'), '');
  // A linha do serviço da dívida do funding (#447) e a da receita líquida da
  // EVI (#465) são somadas de fora — não pertencem à leitura vertical.
  assert.equal(sinalLinhaProformaAv(linha('informativo', -500), 'inteira'), '');
  assert.equal(sinalLinhaProformaAv(linha('informativo', 500), 'inteira'), '');
});

test('#593: receita e resultado recebem o sinal do próprio valor', () => {
  assert.equal(sinalLinhaProformaAv(linha('receita', 12_000_000), 'inteira'), 'pos');
  assert.equal(sinalLinhaProformaAv(linha('receita', -3), 'inteira'), 'neg');
  assert.equal(sinalLinhaProformaAv(linha('resultado', 2_500_000), 'inteira'), 'pos');
  assert.equal(sinalLinhaProformaAv(linha('resultado', -2_500_000), 'inteira'), 'neg');
  // Zero é `pos`, não `neg` — mesma convenção do Preliminar (sinal sobre o
  // valor PUBLICADO, `inteiroExibido(v) < 0`, desde a #754).
  assert.equal(sinalLinhaProformaAv(linha('resultado', 0), 'inteira'), 'pos');
});

// ─────────────────────────────────────────────────────────────────────────
// Critério 7 — paridade Loteamento × Incorporação
// ─────────────────────────────────────────────────────────────────────────

test('#593: a Proforma do Avançado não ramifica por padrão de estudo', () => {
  // A paridade aqui é ESTRUTURAL, não uma coincidência de valores: nem quem
  // classifica a linha (`proformaAvancado`, que atribui `tipo`) nem quem a
  // renderiza (`tabelaProformaAvancada`) lê padrão de estudo em lugar nenhum, então a
  // mesma tabela e as mesmas cores servem os dois. Este teste não celebra a
  // paridade de hoje — ele barra a introdução da ramificação amanhã, que é o
  // que nenhuma outra camada acusaria (a ramificação compilaria limpa).
  //
  // Lê o fonte com os COMENTÁRIOS REMOVIDOS: a prosa dos dois arquivos cita
  // "incorporação" ao explicar a EVI, e um `includes()` ingênuo acusaria isso.
  const semComentarios = (c: string) => c
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => { const i = l.indexOf('//'); return i === -1 ? l : l.slice(0, i); })
    .join('\n');

  const fonteProforma = semComentarios(readFileSync(new URL('./proforma-avancado.ts', import.meta.url), 'utf8'));
  const fonteTela = semComentarios(AVANCADO);
  for (const termo of ['tipo_empreendimento', 'loteamento', 'incorporacao']) {
    assert.ok(!fonteProforma.includes(termo), `proforma-avancado.ts passou a ramificar por "${termo}"`);
    assert.ok(!fonteTela.includes(termo), `proforma-avancada-tabela.ts passou a ramificar por "${termo}"`);
  }
});

test('#593: a convenção de sinal é a MESMA do Preliminar, para os dois sinais', () => {
  // Confronto direto com a função do Preliminar, em vez de reafirmar a regra:
  // se um dos dois mudar de convenção, este teste acusa.
  for (const v of [-1_000_000, -0.01, 0, 0.01, 1_000_000]) {
    assert.equal(sinalLinhaProformaAv(linha('receita', v), 'inteira'), sinalSensibilidade(v, 'receita'), `valor ${v}`);
    assert.equal(sinalLinhaProformaAv(linha('custo', v), 'inteira'), sinalSensibilidade(v, 'despesa'), `valor ${v}`);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// #754 — a classe acompanha o TEXTO da célula, e o arquivo tem dois formatadores
// ─────────────────────────────────────────────────────────────────────────

test('#754: `exibicao` casa a classe com o texto que cada formatador publica', () => {
  // Confronto direto com os formatadores, em vez de reafirmar a regra: a classe
  // `neg` existe se e só se o texto publicado leva marca de negativo.
  const VALORES = [-1_000_000, -1, -0.5, -0.49, -0.3, -0.004, -0, 0, 0.3, 0.5, 1, 1_000_000];
  for (const v of VALORES) {
    const textoInteiro = celulaInteira(v, { comParenteses: false, sempreExibir: true });
    assert.equal(
      sinalLinhaProformaAv(linha('receita', v), 'inteira'),
      textoInteiro.startsWith('-') ? 'neg' : 'pos',
      `inteira, valor ${v} → texto "${textoInteiro}"`,
    );
    const textoCentavos = fmtR$(v);
    assert.equal(
      sinalLinhaProformaAv(linha('resultado', v), 'centavos'),
      textoCentavos.startsWith('-') ? 'neg' : 'pos',
      `centavos, valor ${v} → texto "${textoCentavos}"`,
    );
  }
  // O ponto em que os dois DIVERGEM — e o motivo de `exibicao` existir: a mesma
  // receita a −R$ 0,30 publica "0" na Proforma (inteira → `pos`) e "-R$ 0,30"
  // na Análise Financeira (centavos → `neg`). Achado P2 do App do Codex no PR 758.
  assert.equal(sinalLinhaProformaAv(linha('receita', -0.3), 'inteira'), 'pos');
  assert.equal(sinalLinhaProformaAv(linha('receita', -0.3), 'centavos'), 'neg');
  // Custo e informativo continuam sem classe nos dois modos.
  assert.equal(sinalLinhaProformaAv(linha('custo', -0.3), 'centavos'), '');
  assert.equal(sinalLinhaProformaAv(linha('informativo', -0.3), 'centavos'), '');
});

test('#754: cada tabela do Avançado declara o formatador que a sua célula usa', () => {
  // Fiação, não lógica: a Proforma (`tabelaProformaAvancada`, `celulaInteira`) chama com
  // `'inteira'`; a Análise Financeira (`_renderAnaliseFinanceira`, `fmtR$`) chama
  // com `'centavos'`, nas três linhas. Contagem EXATA nos dois sentidos — trocar
  // um modo pelo outro, ou acrescentar um chamador sem decidir, reprova aqui.
  const semLinha = (texto: string) => texto
    .split('\n')
    .map((l) => { const i = l.indexOf('//'); return i === -1 ? l : l.slice(0, i); })
    .join('\n');
  const contar = (texto: string, re: RegExp) => (semLinha(texto).match(re) ?? []).length;
  assert.equal(contar(AVANCADO, /sinalLinhaProformaAv\(l, 'inteira'\)/g), 1, 'Proforma: uma chamada, inteira');
  assert.equal(contar(AVANCADO, /sinalLinhaProformaAv\(/g), 1 + 1, 'Proforma: a chamada + a declaração');
  assert.equal(contar(RESULTADOS, /sinalLinhaProformaAv\([^)]*\}, 'centavos'\)/g), 3, 'Análise Financeira: três chamadas, centavos');
  assert.equal(contar(RESULTADOS, /sinalLinhaProformaAv\(/g), 3, 'Análise Financeira: nenhuma outra chamada');
});

test('#754: R$/m² do Avançado herda o sinal do R$ publicado — "0" em R$ nunca vem com "(0)" ao lado', () => {
  const AREA = 1_000;
  // Faixa em que o R$ publica "0": nada de marca de negativo nas derivadas.
  assert.equal(celulaM2ProformaAv({ tipo: 'receita', valor: -0.3 }, AREA), '0');
  assert.equal(celulaM2ProformaAv({ tipo: 'resultado', valor: -0.49 }, AREA), '0');
  // Fora dela, o valor CRU: magnitude intacta e sinal do próprio valor.
  assert.equal(celulaM2ProformaAv({ tipo: 'resultado', valor: -0.6 }, AREA), '(0)');
  assert.equal(celulaM2ProformaAv({ tipo: 'resultado', valor: -2_500_000 }, AREA), '(2.500)');
  assert.equal(celulaM2ProformaAv({ tipo: 'receita', valor: 12_000_000 }, AREA), '12.000');
  // Custo: na faixa do zero também sai sem parênteses; fora dela, sempre com (#742).
  assert.equal(celulaM2ProformaAv({ tipo: 'custo', valor: 0.3 }, AREA), '0');
  assert.equal(celulaM2ProformaAv({ tipo: 'custo', valor: -0 }, AREA), '0');
  assert.equal(celulaM2ProformaAv({ tipo: 'custo', valor: -0.6 }, AREA), '(0)');
  assert.equal(celulaM2ProformaAv({ tipo: 'custo', valor: 1_000_000 }, AREA), '(1.000)');
  assert.equal(celulaM2ProformaAv({ tipo: 'receita', valor: 1 }, 0), '—');
  // A linha inteira concorda: onde o R$ é 'pos' por publicar "0", a R$/m² não
  // tem parêntese; onde é 'neg', tem. Confronto direto, valor a valor.
  for (const v of [-1_000_000, -1, -0.5, -0.49, -0.3, -0, 0, 0.3, 1]) {
    const sinal = sinalLinhaProformaAv({ tipo: 'resultado', valor: v }, 'inteira');
    const m2 = celulaM2ProformaAv({ tipo: 'resultado', valor: v }, AREA);
    assert.equal(m2.startsWith('('), sinal === 'neg', `valor ${v}: R$/m² "${m2}" com classe ${sinal}`);
    assert.equal(semZeroNegativo(v) < 0, sinal === 'neg', `valor ${v}`);
    assert.equal(Math.abs(semZeroNegativo(v)), Math.abs(v), `valor ${v}: só o sinal é normalizado, nunca a magnitude`);
  }
  // Magnitude preservada com denominador minúsculo — só o sinal sai (App, rodada 7).
  assert.equal(celulaM2ProformaAv({ tipo: 'resultado', valor: -0.3 }, 0.01), '30');
  assert.equal(celulaM2ProformaAv({ tipo: 'resultado', valor: 0.3 }, 0.01), '30');
});

test('#754: % VGV do Avançado herda o sinal do R$ publicado — nos DOIS ramos, override incluído', () => {
  const VGV = 10_000_000;
  const res = (valor: number, pctOverride?: number | null) =>
    ({ tipo: 'resultado', valor, ...(pctOverride === undefined ? {} : { pctOverride }) }) as any;
  // Ramo do VGV puro (sem override).
  assert.equal(pctVgvProformaAv(res(-0.3), VGV), (0.3 / VGV) * 100, 'em módulo, magnitude intacta');
  assert.equal(pctVgvProformaAv(res(-0.6), VGV), (-0.6 / VGV) * 100);
  // Denominador minúsculo: a conta certa sobrevive, só o sinal sai; positivo na faixa passa intacto.
  assert.equal(pctVgvProformaAv(res(-0.3), 0.49), (0.3 / 0.49) * 100);
  assert.equal(pctVgvProformaAv(res(0.3), 0.49), (0.3 / 0.49) * 100);
  assert.equal(pctVgvProformaAv({ tipo: 'receita', valor: 0.49 } as any, 0.49), 100, 'Receita bruta de um VGV de R$ 0,49 é 100%, não 0%');
  assert.equal(pctVgvProformaAv(res(-2_500_000), VGV), -25);
  assert.equal(pctVgvProformaAv(res(1), 0), null, 'VGV ≤ 0 → null, nunca 0 (#604)');
  // Ramo do override — as três linhas de fecho de `proforma-avancado.ts` vêm por
  // aqui, com o percentual PRÉ-CALCULADO do valor cru: era a fresta que sobrou.
  assert.equal(pctVgvProformaAv(res(-0.3, -0.000003), VGV), 0.000003);
  assert.equal(pctVgvProformaAv(res(-0.3, -61.2), 0.49), 61.2, 'override em módulo, magnitude intacta');
  assert.equal(pctVgvProformaAv(res(-0.6, -0.000006), VGV), -0.000006);
  assert.equal(pctVgvProformaAv(res(-2_500_000, -20), VGV), -20, 'override vence o VGV puro');
  assert.equal(pctVgvProformaAv(res(5, null), VGV), null, '`null` é "base própria inválida", não "sem override" (#604)');
  // CUSTO guarda `valor` NEGATIVO no Avançado, e o percentual negativo é a leitura normal
  // da coluna, menos onde o R$ publica "0": ali as três células saem sem marca de negativo.
  assert.equal(pctVgvProformaAv({ tipo: 'custo', valor: -0.3 } as any, 0.49), (0.3 / 0.49) * 100);
  assert.equal(pctVgvProformaAv({ tipo: 'custo', valor: -0.6 } as any, 0.49), (-0.6 / 0.49) * 100);
  assert.equal(pctVgvProformaAv({ tipo: 'custo', valor: -1_000_000 } as any, VGV), -10);
  // INFORMATIVO é sinal real (R$ "0" e R$/m² "0" na faixa, como receita/resultado), então
  // a % VGV acompanha — as três células da linha concordam (App do Codex, rodada 12).
  assert.equal(pctVgvProformaAv({ tipo: 'informativo', valor: -0.3 } as any, 0.49), (0.3 / 0.49) * 100);
  assert.equal(pctVgvProformaAv({ tipo: 'informativo', valor: -0.6 } as any, 0.49), (-0.6 / 0.49) * 100, 'fora da faixa: cru');
  // A linha inteira concorda: o texto da % VGV tem sinal exatamente quando o R$ publicado
  // é negativo — nos dois ramos, para toda linha de sinal real (receita, resultado,
  // informativo). Para receita/resultado isso é também a classe `neg` da linha.
  for (const tipo of ['receita', 'resultado', 'informativo'] as const) {
    for (const v of [-1_000_000, -1, -0.5, -0.49, -0.3, -0, 0, 0.3, 1]) {
      const negativoPublicado = inteiroExibido(v) < 0;
      if (tipo !== 'informativo') {
        assert.equal(sinalLinhaProformaAv({ tipo, valor: v }, 'inteira') === 'neg', negativoPublicado, `${tipo} ${v}: classe`);
      }
      for (const l of [{ tipo, valor: v }, { tipo, valor: v, pctOverride: (v / VGV) * 100 }]) {
        const txt = fmtPctOuIndef(pctVgvProformaAv(l as any, VGV));
        assert.equal(txt.startsWith('-'), negativoPublicado, `${tipo} ${v}, override=${'pctOverride' in l}: "${txt}" com R$ publicado ${inteiroExibido(v)}`);
        const m2 = celulaM2ProformaAv({ tipo, valor: v }, 1_000);
        assert.equal(m2.startsWith('('), negativoPublicado, `${tipo} ${v}: R$/m² "${m2}"`);
      }
    }
  }
});

// O canal de edição do Avançado (Rodada 18, fase 3): `viab:estudo-alterado`.
//
// Duas camadas. A primeira testa `avisarSeGravou` como função: emite depois de
// uma gravação aceita, não emite na recusa, devolve a resposta intacta. A
// segunda é a FIAÇÃO, tela a tela: toda chamada de gravação das telas do
// estudo que alimentam o cálculo tem de estar embrulhada por
// `avisarSeGravou(this, [partes], await …)`. Desembrulhar uma chamada (apagar
// a emissão) deixa este teste vermelho, com o arquivo e a função no texto.
// Quem prova que o evento de uma tela real atravessa as shadow roots até o
// contexto é o caso de render `contexto-estudo-alterado`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  avisarSeGravou, EVENTO_ESTUDO_ALTERADO, PARTES_ESTUDO, type DetalheEstudoAlterado,
} from './estudo-alterado.js';

function capturar(alvo: EventTarget): CustomEvent<DetalheEstudoAlterado>[] {
  const ev: CustomEvent<DetalheEstudoAlterado>[] = [];
  alvo.addEventListener(EVENTO_ESTUDO_ALTERADO, (e) => ev.push(e as CustomEvent<DetalheEstudoAlterado>));
  return ev;
}

test('avisarSeGravou: gravação aceita emite o evento com as partes, borbulhando e atravessando shadow root', () => {
  const alvo = new EventTarget();
  const ev = capturar(alvo);
  const resposta = { id: 7, valor: 1 };
  assert.equal(avisarSeGravou(alvo, ['custos', 'parametros', 'custos'], resposta), resposta, 'a resposta volta intacta');
  assert.equal(ev.length, 1);
  assert.deepEqual(ev[0].detail, { partes: ['custos', 'parametros'] }, 'partes sem repetição');
  assert.equal(ev[0].bubbles, true);
  assert.equal(ev[0].composed, true);
});

test('avisarSeGravou: gravação recusada (`erro` na resposta) não emite', () => {
  const alvo = new EventTarget();
  const ev = capturar(alvo);
  const recusa = { erro: 'VALIDACAO', mensagem: 'não' };
  assert.equal(avisarSeGravou(alvo, ['funding'], recusa), recusa);
  assert.equal(ev.length, 0);
});

test('avisarSeGravou: resposta vazia de uma gravação aceita também emite (a tela só olha `res?.erro`)', () => {
  const alvo = new EventTarget();
  const ev = capturar(alvo);
  avisarSeGravou(alvo, ['receitas'], undefined);
  avisarSeGravou(alvo, ['receitas'], null);
  assert.equal(ev.length, 2);
});

// ── Fiação ────────────────────────────────────────────────────────────────

/**
 * As telas que gravam o que o cálculo do estudo lê, cada uma com as funções
 * de gravação que usa e as partes que cada uma avisa. `tela-terreno-nucleo` é
 * o bloco do terreno do Núcleo DENTRO de Informações: a área que ele grava
 * entra no cálculo.
 *
 * `exatas` é quantas chamadas embrulhadas a tela tem. Uma chamada de gravação
 * nova sem embrulho já reprova pela regra geral; a contagem pega também o
 * embrulho com partes trocadas por cópia.
 */
const TELAS: { arquivo: string; tela: string; partes: Record<string, string>; exatas: number }[] = [
  { arquivo: 'tela-empreendimento-info.ts', tela: 'Informações', exatas: 1,
    partes: { atualizarEstudo: "['estudo']" } },
  { arquivo: 'tela-terreno-nucleo.ts', tela: 'Informações (terreno do Núcleo)', exatas: 1,
    partes: { atualizarEstudo: "['estudo']" } },
  { arquivo: 'tela-fluxo-cronograma.ts', tela: 'Cronograma', exatas: 5,
    partes: {
      atualizarParametrosAvancado: "['parametros', 'cronograma']",
      atualizarCronogramaLote: "['cronograma']", criarFaseAvancado: "['cronograma']",
      atualizarFaseAvancado: "['cronograma']", removerFaseAvancado: "['cronograma']",
    } },
  { arquivo: 'tela-empreendimento-tipologias.ts', tela: 'Tipologias', exatas: 3,
    partes: { criarTipologia: "['tipologias']", atualizarTipologia: "['tipologias']", removerTipologia: "['tipologias']" } },
  { arquivo: 'tela-fluxo-custos.ts', tela: 'Custos', exatas: 4,
    partes: {
      atualizarParametrosAvancado: "['parametros']", criarCustoAvancado: "['custos']",
      atualizarCustoAvancado: "['custos']", removerCustoAvancado: "['custos']",
    } },
  { arquivo: 'tela-fluxo-receitas.ts', tela: 'Receitas', exatas: 9,
    partes: {
      criarFaseAvancado: "['receitas']", atualizarFaseAvancado: "['receitas']", removerFaseAvancado: "['receitas']",
      criarAlocacao: "['receitas']", atualizarAlocacao: "['receitas']", removerAlocacao: "['receitas']",
    } },
  { arquivo: 'tela-financeiro.ts', tela: 'Financeiro', exatas: 1,
    partes: { atualizarEstudo: "['estudo']" } },
  { arquivo: 'tela-funding.ts', tela: 'Funding', exatas: 7,
    partes: {
      criarFundingOperacao: "['funding']", atualizarFundingOperacao: "['funding']", removerFundingOperacao: "['funding']",
    } },
];

/**
 * Gravações que NÃO avisam, uma a uma, com o motivo. A lista é conferida nos
 * dois sentidos: entrada que deixou de casar reprova.
 */
const SEM_AVISO: { arquivo: string; trecho: string; motivo: string }[] = [
  { arquivo: 'tela-fluxo-custos.ts', trecho: 'await criarCustoAvancado(estudoId, dados)',
    motivo: 'semeadura das linhas obrigatórias, sem valor, feita na carga e não por uma gravação do usuário' },
  { arquivo: 'tela-empreendimento-info.ts', trecho: 'await uploadDocumentoEmpreendimento(',
    motivo: 'documento do empreendimento: o contexto não carrega documentos e o cálculo não os lê' },
  { arquivo: 'tela-empreendimento-info.ts', trecho: 'await anexarDocumentoEmpreendimento(',
    motivo: 'idem' },
  { arquivo: 'tela-empreendimento-info.ts', trecho: 'await removerDocumentoEmpreendimento(',
    motivo: 'idem' },
  { arquivo: 'tela-terreno-nucleo.ts', trecho: 'await vincularImovel(',
    motivo: 'o vínculo em si não entra no cálculo; a área que ele muda é gravada logo depois, por atualizarEstudo, que avisa; se uma leitura falha, nada é gravado e o cálculo não muda' },
  { arquivo: 'tela-terreno-nucleo.ts', trecho: 'await desvincularImovel(',
    motivo: 'idem' },
];

const fonte = (arq: string) => readFileSync(new URL(`./${arq}`, import.meta.url), 'utf8');

/**
 * Arquivos do frontend que gravam pela API e NÃO estão em TELAS, cada um com o
 * motivo. A varredura abaixo exige que todo arquivo que importa uma função de
 * gravação esteja numa das duas listas: uma tela nova que grava dado do
 * estudo Avançado não passa calada por fora do canal.
 */
const FORA_DO_CANAL: Record<string, string> = {
  'tela-estudo.ts': 'a tela do estudo é o PAI de viab-tela-avancado: renomear, status, membros e derivar não entram no cálculo, e um evento dali nem alcançaria o contexto',
  'tela-premissas.ts': 'Premissas e produtos do Preliminar; a tela não é montada no Avançado',
  'tela-dashboard.ts': 'Painel de estudos, fora do estudo aberto',
  'tela-cenarios.ts': 'cenários salvos não entram no contexto nem nos indicadores',
  'tela-analise-mercado.ts': 'região e análise de mercado não entram no cálculo do estudo',
  'apelo-blocos.ts': 'blocos do Apelo na Análise de mercado (fontes e nota por IA), fora do cálculo',
  'data-room-painel.ts': 'itens do Data room: documento do empreendimento, que o contexto não carrega e o cálculo não lê',
  'data-room-janela.ts': 'idem',
  'viab-imagem-principal.ts': 'imagem principal: documento do empreendimento, que o contexto não carrega',
  'viabilidade-config-benchmarks.ts': 'cadastro global do Painel, editado fora do estudo',
  'viabilidade-config-curvas.ts': 'cadastro global do Painel, editado fora do estudo',
  'viabilidade-config-mercado.ts': 'cadastro global do Painel, editado fora do estudo',
};

/** Funções de gravação que a API do app exporta (tudo o que não é `listar*`/`buscar*`). */
const GRAVACOES_DA_API: string[] = [...fonte('viabilidade-api.ts').matchAll(/export (?:async )?function (\w+)/g)]
  .map((m) => m[1]).filter((n) => !/^(listar|buscar)/.test(n));

/** Funções de gravação que o arquivo importa da API, e as que importa com outro nome. */
function gravacoesImportadas(src: string): { nomes: string[]; comAlias: string[] } {
  const nomes: string[] = [];
  const comAlias: string[] = [];
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/viabilidade-api\.js'/g)) {
    for (const bruto of m[1].split(',')) {
      const [nome, alias] = bruto.trim().split(/\s+as\s+/);
      if (!nome || !GRAVACOES_DA_API.includes(nome)) continue;
      nomes.push(nome);
      if (alias) comAlias.push(nome);
    }
  }
  return { nomes, comAlias };
}

for (const { arquivo, tela, partes, exatas } of TELAS) {
  test(`fiação: ${tela} (${arquivo}) avisa viab:estudo-alterado em toda gravação`, () => {
    const src = fonte(arquivo);
    assert.match(src, /import \{ avisarSeGravou \} from '\.\/estudo-alterado\.js';/, `${arquivo} não importa avisarSeGravou`);
    const { nomes: importadas, comAlias } = gravacoesImportadas(src);
    assert.deepEqual(comAlias, [], `${arquivo}: gravação importada com outro nome escapa desta trava; importe pelo nome`);
    let embrulhadas = 0;
    for (const fn of importadas) {
      // Toda chamada da gravação é `await fn(`: uma chamada solta (sem await,
      // `void fn(`, `.then`) não passaria pelo embrulho nem por este teste.
      const chamadas = [...src.matchAll(new RegExp(`\\b${fn}\\(`, 'g'))].length;
      const comAwait = [...src.matchAll(new RegExp(`await ${fn}\\(`, 'g'))].length;
      assert.equal(chamadas, comAwait, `${arquivo}: \`${fn}\` é chamada sem \`await\` — a emissão depende da resposta`);
      for (const m of src.matchAll(new RegExp(`await ${fn}\\(`, 'g'))) {
        const antes = src.slice(Math.max(0, m.index! - 120), m.index!);
        const resto = src.slice(m.index!);
        const declarada = SEM_AVISO.some((s) => s.arquivo === arquivo && resto.startsWith(s.trecho));
        if (declarada) continue;
        const embrulho = antes.match(/avisarSeGravou\(this, (\[[^\]]*\]), $/);
        assert.ok(embrulho,
          `${arquivo}: a gravação \`await ${fn}(\` não avisa viab:estudo-alterado. ` +
          'Embrulhe-a como `avisarSeGravou(this, [partes], await …)`, ou declare em SEM_AVISO com o motivo.');
        assert.ok(fn in partes, `${arquivo}: \`${fn}\` grava e não tem partes declaradas neste teste`);
        assert.equal(embrulho![1], partes[fn], `${arquivo}: \`${fn}\` avisa as partes erradas`);
        embrulhadas += 1;
      }
    }
    assert.equal(embrulhadas, exatas, `${arquivo}: ${embrulhadas} gravações embrulhadas, esperado ${exatas}`);
  });
}

test('varredura: todo arquivo do frontend que grava pela API está no canal ou declarado fora dele', () => {
  const declarados = new Set([...TELAS.map((t) => t.arquivo), ...Object.keys(FORA_DO_CANAL)]);
  const arquivos = execFileSync('git', ['ls-files', 'frontend/*.ts'], { encoding: 'utf8' }).split('\n')
    .filter((f) => f && !f.endsWith('.test.ts') && !f.includes('/render/') && !f.includes('/fixtures/'))
    .map((f) => f.replace(/^frontend\//, ''))
    .filter((f) => f !== 'viabilidade-api.ts');
  // A varredura lê só `import { … } from './viabilidade-api.js'`. Outra forma
  // (default junto, `import * as`) passaria calada, então ela é recusada.
  const outraForma = arquivos.filter((f) => {
    const src = fonte(f);
    const todos = [...src.matchAll(/from\s*'\.\/viabilidade-api\.js'/g)].length;
    const nomeados = [...src.matchAll(/import\s*\{[^}]*\}\s*from\s*'\.\/viabilidade-api\.js'/g)].length;
    return todos !== nomeados;
  });
  assert.deepEqual(outraForma, [], 'import de viabilidade-api.js fora da forma `import { … } from` escapa desta varredura');
  const gravam = arquivos.filter((f) => gravacoesImportadas(fonte(f)).nomes.length > 0);
  const soltos = gravam.filter((f) => !declarados.has(f));
  assert.deepEqual(soltos, [],
    'arquivo que grava pela API fora de TELAS e de FORA_DO_CANAL. Se ele grava dado que o cálculo do ' +
    'estudo Avançado lê, embrulhe as gravações com avisarSeGravou e ponha-o em TELAS; senão, declare o motivo em FORA_DO_CANAL.');
  const mortos = Object.keys(FORA_DO_CANAL).filter((f) => !gravam.includes(f));
  assert.deepEqual(mortos, [], 'entrada de FORA_DO_CANAL que não grava mais: tire-a');
});

test('fiação: cada gravação declarada sem aviso ainda existe (a lista não envelhece calada)', () => {
  for (const s of SEM_AVISO) {
    assert.ok(fonte(s.arquivo).includes(s.trecho), `${s.arquivo}: \`${s.trecho}\` não existe mais — tire a entrada de SEM_AVISO`);
  }
});

test('as partes declaradas nas telas são todas partes que o contexto conhece', () => {
  for (const { partes } of TELAS) {
    for (const lista of Object.values(partes)) {
      for (const p of lista.match(/'([a-z]+)'/g)!.map((x) => x.slice(1, -1))) {
        assert.ok((PARTES_ESTUDO as readonly string[]).includes(p), `parte desconhecida: ${p}`);
      }
    }
  }
});

test('o canal antigo `viab:premissas-change` continua onde estava', () => {
  assert.match(fonte('tela-financeiro.ts'), /new CustomEvent\('viab:premissas-change'/);
  assert.match(fonte('tela-fluxo-custos.ts'), /new CustomEvent\('viab:premissas-change'/);
});

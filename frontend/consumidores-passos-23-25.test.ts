import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// #474 critério de aceite 2: "um teste de inventário... o número de arquivos
// que chamam fundingDoEstudo( ou remontam fluxoAcumulado[...length - 1] fora
// dos testes é EXATAMENTE 6" — e a vistoria de pré-PR desta issue (contra
// `85e6d617`) mediu 6. Esta sessão reconferiu contra a `main` de hoje e achou
// **5**: a #521/#529 (proforma do Avançado desalavancada) tiraram
// `frontend/tela-dashboard.ts` da lista — ele não chama mais
// `fundingDoEstudo` nem remonta `fluxoAcumulado[...]` diretamente (só lê
// `proformaAvancado`, que não recebe funding desde a #426). Ver
// `referencia/fluxo-investidor-formulas.md` §9.2.
//
// A metodologia replica EXATAMENTE os dois greps do corpo da issue #474:
//   1. `fundingDoEstudo(` em `frontend/` + `scripts/`, excluindo o motor
//      (`funding-motor.ts`) e os testes.
//   2. `fluxoAcumulado[` em `frontend/tela-*.ts` (só telas — é aqui que
//      `fluxo-tabela.ts`/`exportar.ts` ficam de fora de propósito: eles
//      remontam a MESMA fórmula para exibir um KPI "Resultado", não para
//      alimentar `fundingDoEstudo`, e não são o que a #474 rastreia).
// A UNIÃO das duas listas é o inventário. Uma montagem nova — em QUALQUER
// arquivo, telas ou scripts — muda a contagem e este teste quebra.
//
// Rodada 18, fase 3: `frontend/indicadores-ao-vivo.ts` entrou como o SÉTIMO
// consumidor declarado — o painel "Resultado ao vivo" monta o resultado
// depois do funding com a mesma montagem do Resumo. Não é a fonte única que
// D-Q03 recusou: é mais um consumidor, com a paridade travada em
// `frontend/render/indicadores-ao-vivo.render.test.ts`.
//
// Rodada 19: `frontend/tela-dashboard.ts`, que tinha voltado à lista para
// mostrar o resultado depois do funding, saiu de novo — o Painel de estudos
// mostra a Proforma. São SEIS. Ele ainda lê as operações, porque elas definem o
// prazo do fluxo; quem trava isso é `frontend/base-unica.test.ts`.

function arquivosEm(pastaRelativa: string, prefixo?: string): string[] {
  const abs = new URL(`../${pastaRelativa}/`, import.meta.url);
  return readdirSync(abs)
    .filter((f) => f.endsWith('.ts'))
    .filter((f) => !f.endsWith('.test.ts'))
    .filter((f) => !prefixo || f.startsWith(prefixo))
    .map((f) => `${pastaRelativa}/${f}`);
}

function contemPadrao(caminhoRelativo: string, padrao: RegExp): boolean {
  const conteudo = readFileSync(new URL(`../${caminhoRelativo}`, import.meta.url), 'utf8');
  return padrao.test(conteudo);
}

const CONSUMIDORES_DECLARADOS = [
  'frontend/indicadores-ao-vivo.ts',
  'frontend/tela-fluxo-ver.ts',
  'frontend/tela-funding.ts',
  'frontend/tela-cenarios.ts',
  'frontend/tela-resumo.ts',
  'scripts/conferir-estudo.ts',
].sort();

test('Passos 23-25: exatamente 6 consumidores chamam fundingDoEstudo( ou remontam fluxoAcumulado[ (fora de testes)', () => {
  // Grep 1 — fundingDoEstudo(, em frontend/ + scripts/, excluindo o motor.
  const candidatosFrontend = arquivosEm('frontend').filter((f) => !f.endsWith('/funding-motor.ts'));
  const candidatosScripts = arquivosEm('scripts');
  const chamamFunding = [...candidatosFrontend, ...candidatosScripts]
    .filter((f) => contemPadrao(f, /fundingDoEstudo\(/));

  // Grep 2 — fluxoAcumulado[, só em frontend/tela-*.ts (telas, não scripts
  // nem os helpers de exibição de KPI como fluxo-tabela.ts/exportar.ts).
  const telas = arquivosEm('frontend', 'tela-');
  const remontamResultado = telas.filter((f) => contemPadrao(f, /fluxoAcumulado\[/));

  const uniao = [...new Set([...chamamFunding, ...remontamResultado])].sort();

  assert.deepEqual(
    uniao, CONSUMIDORES_DECLARADOS,
    `inventário de consumidores dos Passos 23-25 mudou.\n` +
    `esperado (referencia/fluxo-investidor-formulas.md §9.2): ${CONSUMIDORES_DECLARADOS.join(', ')}\n` +
    `encontrado agora: ${uniao.join(', ')}\n` +
    'Se um arquivo NOVO apareceu: ele precisa do comentário "Passos 23" citando os outros e a §9.2 ' +
    'do doc precisa ser atualizada (é a sexta montagem que a #474 existe para não deixar passar em silêncio). ' +
    'Se um arquivo SAIU: atualize a mesma seção declarando o passo que ficou obsoleto (como a #521/#529 fez com tela-dashboard.ts).',
  );
  assert.equal(uniao.length, 6, 'a contagem declarada (§9.2 do doc) é 6 — o Painel de estudos saiu quando o dono decidiu que ele mostra o resultado da Proforma, antes do funding');
});

test('Passos 23-25: cada um dos 6 consumidores carrega o comentário-aviso (grep -c "Passos 23" === 1)', () => {
  for (const arquivo of CONSUMIDORES_DECLARADOS) {
    const conteudo = readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
    const ocorrencias = conteudo.split('\n').filter((linha) => linha.includes('Passos 23')).length;
    assert.equal(
      ocorrencias, 1,
      `${arquivo} deveria ter exatamente 1 linha citando "Passos 23" (tem ${ocorrencias})`,
    );
  }
});

test('Passos 23-25: cada comentário cita os OUTROS cinco consumidores por nome de arquivo', () => {
  for (const arquivo of CONSUMIDORES_DECLARADOS) {
    const conteudo = readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
    const outros = CONSUMIDORES_DECLARADOS.filter((a) => a !== arquivo);
    for (const outro of outros) {
      const nomeArquivo = outro.split('/').pop()!;
      assert.ok(
        conteudo.includes(nomeArquivo),
        `${arquivo} não cita ${nomeArquivo} — cada consumidor precisa citar os outros cinco (critério de aceite 1 da #474)`,
      );
    }
  }
});

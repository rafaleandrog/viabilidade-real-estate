import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// ─────────────────────────────────────────────────────────────────────────
// #678 — bateria de fiação MOVIDA de `frontend/tela-dashboard.test.ts` (era
// a bateria #660), porque a #678 moveu renomear do Painel para o cabeçalho
// do estudo. `frontend/estudo-status.test.ts` prova que `nomeEstudoLimpo`
// responde certo; nenhum daqueles testes fica vermelho se o componente
// parar de chamá-la — é a classe de defeito nº 1 do CLAUDE.md. Estes testes
// olham para o FONTE do componente, como a bateria original fazia.
//
// A asserção de "à esquerda de Duplicar" da bateria original não tem
// equivalente aqui: o botão saiu da coluna de ações da tabela (que tinha
// ordem entre botões) para o cabeçalho do estudo (um botão isolado, sem
// vizinho para ordenar contra) — substituída pela guarda de alçada, que é a
// que de fato importa neste local novo.
// ─────────────────────────────────────────────────────────────────────────

// Mesma função das outras suítes de fiação (`tela-dashboard.test.ts`,
// `kpi-casas-decimais.test.ts`): comentário `//` casando por acidente com o
// literal buscado não pode fingir que a chamada real ainda existe.
function semComentarios(conteudo: string): string {
  return conteudo
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((linha) => {
      const i = linha.indexOf('//');
      return i === -1 ? linha : linha.slice(0, i);
    })
    .join('\n');
}

const FONTE_ESTUDO = semComentarios(
  readFileSync(new URL('./tela-estudo.ts', import.meta.url), 'utf8'),
);

test('#678: o botão de renomear existe no cabeçalho e é guardado por podeEditarEstudo(st, funcaoEfetiva)', () => {
  // ⚠️ A guarda é conferida pela forma INTEIRA da ternária, não pela presença
  // da chamada — mesma lição da #660: invertida, ela mostra o botão a quem o
  // PATCH recusa, e uma asserção de presença continuaria verde.
  //
  // ⚠️ `p.podeEditar` sozinho NÃO BASTA aqui — é role-only (`perm.ehEditor ||
  // podeAprovar`, `backend/rotas/estudos.ts:654`), e o PATCH real usa
  // `podeEditarEstudo(status, funcao)` (`backend/rotas/estudos.ts:701`), que
  // trava rascunho/aprovado/reprovado/arquivado para só o aprovador editar.
  // Um editor num estudo travado veria o lápis com `p.podeEditar` e levaria
  // 403 ao salvar — foi exatamente o defeito que esta issue introduziu na
  // primeira versão deste arquivo, achado relendo o próprio diff.
  assert.ok(
    FONTE_ESTUDO.includes('${podeEditarEstudo(st, funcaoEfetiva) ? html`'),
    'a guarda tem de ser a MESMA função que o PATCH usa, com o status do estudo — não só o papel do usuário',
  );
  assert.ok(
    FONTE_ESTUDO.includes('@click=${this._abrirEditarNome}'),
    'o botão do cabeçalho precisa abrir o modal de renomear',
  );
});

test('#678: `funcaoEfetiva` eleva admin de app a aprovador, como o PATCH faz — não usa `p.funcao` cru', () => {
  // Achado do Codex na 1ª correção (`7647f42`): `_permissao.funcao` vem CRU
  // (`funcao: perm.funcao,`, `backend/rotas/estudos.ts:661`) e NÃO carrega a
  // elevação de admin de app; `p.podeAprovar` sim (`perm.ehAprovador ||
  // perm.ehAdminApp`). Usar `p.funcao` puro esconde o lápis de um admin
  // não-membro num estudo travado, mesmo o PATCH permitindo — a mesma
  // classe de defeito da guarda original, na direção oposta (esconde demais
  // em vez de mostrar demais).
  assert.ok(
    FONTE_ESTUDO.includes("return p.podeAprovar ? 'aprovador' : (p.funcao === 'editor' ? 'editor' : 'leitor');"),
    'a elevação de admin (`p.podeAprovar`) tem que vir ANTES do papel bruto — mesma prioridade do `funcaoEfetiva` do backend',
  );
});

test('#678: o modal de renomear edita `nome` cru e valida com o MESMO parser do portão', () => {
  assert.ok(
    FONTE_ESTUDO.includes('nomeEstudoLimpo(this.editarNome)'),
    'a tela precisa usar o parser compartilhado, não uma segunda regra de validação',
  );
  // O resultado do parser tem de GOVERNAR o botão — sem esta asserção, trocar
  // `?desabilitado=${limpo === null}` por `${false}` deixava a chamada no
  // lugar, o resultado ignorado, e a suíte verde.
  assert.ok(
    FONTE_ESTUDO.includes('?desabilitado=${limpo === null}'),
    'o Salvar tem de estar desabilitado enquanto o nome não for válido — senão o parser é decorativo',
  );
  assert.ok(
    FONTE_ESTUDO.includes("this.editarNome = String(this._estudoSalvo?.nome ?? '')"),
    'o campo editável é o `nome` cru GRAVADO, não o digitado e ainda não salvo em Informações',
  );
  assert.ok(
    FONTE_ESTUDO.includes('atualizarEstudo(id, { nome: limpo })'),
    'salvar tem de chamar o PATCH — sem isso o modal fecha sem persistir',
  );
});

test('#678: renomear mescla a linha salva e recompõe o que está digitado por cima, sem apagar o não salvo', () => {
  assert.match(FONTE_ESTUDO, /this\._estudoSalvo = \{ \.\.\.this\._estudoSalvo, \.\.\.res \};\s*this\._recompor\(\);/);
});

test('#678: o modal está ligado ao render — estado sem montagem não desenha nada', () => {
  assert.ok(
    FONTE_ESTUDO.includes('${this.editarAlvo ? this._renderEditarNome() : nothing}'),
    'o modal existe mas nunca é montado',
  );
});

test('o listener de beforeunload entra e sai com a tela', () => {
  assert.ok(FONTE_ESTUDO.includes("window.addEventListener('beforeunload', this._antesDeSair)"),
    'sem beforeunload, recarregar com rascunho perde a edição sem aviso');
  assert.ok(FONTE_ESTUDO.includes("window.removeEventListener('beforeunload', this._antesDeSair)"),
    'o listener de beforeunload não sai com a tela');
});

test('fiação: toda ação que deixa o não salvo para trás pergunta antes', () => {
  // O comportamento (cancelar, seguir, salvar) é medido em `render/salvar-alteracoes.render.test.ts`.
  for (const metodo of ['_duplicar', '_abrirDerivar', '_pedirConfirmacao', '_pedirStatus', '_podeExportar', 'podeSair']) {
    const i = FONTE_ESTUDO.search(new RegExp(`(private |async )+${metodo}\\b`));
    assert.ok(i > 0, `${metodo} sumiu`);
    assert.match(FONTE_ESTUDO.slice(i, i + 420), /await this\._perguntar\(/, `${metodo} segue sem perguntar`);
  }
  assert.match(FONTE_ESTUDO, /_exportar = async \(\) => \{\s*if \(!\(await this\._podeExportar\(\)\)\) return;/);
  assert.match(FONTE_ESTUDO, /_voltar = async \(\) => \{ if \(await this\.podeSair\(\)\)/);
  assert.doesNotMatch(FONTE_ESTUDO, /@click=\$\{\(\) => this\._status\(/, 'um botão muda o status sem perguntar');
});

test('Premissas só de leitura: uma regra só, usada pelas telas e pelo botão de salvar', () => {
  const pre = semComentarios(readFileSync(new URL('./tela-preliminar.ts', import.meta.url), 'utf8'));
  assert.ok(pre.includes('return this._podeEscrever && !premissasSoLeitura(this.status);'),
    '`_editavelPremissas` deixou de usar `premissasSoLeitura` — a regra duplicada volta a divergir');
  const ava = semComentarios(readFileSync(new URL('./tela-avancado.ts', import.meta.url), 'utf8'));
  assert.ok(ava.includes('return this._podeEscrever && !premissasSoLeitura(this.status);'),
    '`_editavelPremissas` do Avançado deixou de usar `premissasSoLeitura`');
  assert.ok(FONTE_ESTUDO.includes('&& !premissasSoLeitura(st);'), 'o botão deixou de usar `premissasSoLeitura`');
  assert.ok(!/['"]aprovado['"][\s\S]{0,40}['"]reprovado['"]/.test(pre),
    'a lista aprovado/reprovado voltou a ser escrita à mão fora de `premissasSoLeitura`');
});

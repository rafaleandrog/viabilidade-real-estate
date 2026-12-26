// A barra de etapas do estudo Avançado — a navegação de páginas (nível 1).
//
// História: #589 pôs Custos antes de Viabilidade; #718 promoveu Funding a
// página logo abaixo de Viabilidade; a #1049 tirou o Apelo Comercial; a
// Rodada 18, fase 4, trocou a lista lateral (`urbi-nav`, desktop) e a barra do
// celular por UMA barra de etapas (`urbi-abas`) em toda largura, com o sinal
// do que falta em cada etapa (decisões D1 e D13 da guarda-chuva da rodada).
//
// ⚠️ ONDE ESTE ARQUIVO ANCORA, E POR QUÊ. A constante `PAGINAS` é privada do
// módulo, e testá-la seria testar a DECLARAÇÃO. O que este arquivo mede é a
// CHAMADA: roda o `render()` real de `ViabTelaAvancado` e lê o valor que o
// binding `.abas` da barra recebe de fato. Quem trocar `PAGINAS` por um literal
// escrito à mão no template continua sendo aferido, porque a asserção é sobre o
// que o primitivo recebe — não sobre de onde veio.
//
// Isso funciona sem DOM porque `render()` só CONSTRÓI `TemplateResult`s: as
// tags `viab-*`/`urbi-*` viram texto estático e valores de binding, e nada é
// instanciado. `LitElement` se instancia em Node sem `customElements` nem
// `document` (mesma constatação de `carregamento-corrida.test.ts:15-17`); o que
// exigiria DOM é `renderRoot`/`update()`, que este arquivo nunca aciona.
//
// O stub de `scripts/render-check.mjs` não reproduz `.abas` (é binding de
// PROPRIEDADE), então a ordem e os rótulos da barra são aferidos aqui; a
// presença da barra em cada página e a ausência da lista lateral, no Chromium
// (`frontend/render/paginas-celular.render.test.ts`).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nothing } from 'lit';

const { ViabTelaAvancado } = await import('./tela-avancado.js');
const { ETAPAS } = await import('./etapas-estado.js');

type ResultadoLit = { strings: readonly string[]; values: readonly unknown[] };
type Aba = { id: string; label: string; icone?: string; dot?: string };

// Localiza o valor de UM binding pelo texto estático que o precede. `strings`
// e `values` de um `TemplateResult` são intercalados: o valor `i` fica entre
// `strings[i]` e `strings[i + 1]`. Procurar pelo sufixo prende a asserção ao
// ponto do template, não a um índice posicional que qualquer edição vizinha
// deslocaria em silêncio.
function indicePorSufixo(tr: unknown, sufixo: string): number {
  const { strings, values } = tr as ResultadoLit;
  assert.ok(Array.isArray(strings) && Array.isArray(values), 'render() não devolveu um TemplateResult');
  const i = strings.findIndex((s) => s.trimEnd().endsWith(sufixo));
  assert.notEqual(i, -1, `nenhum binding \`${sufixo}\` no render() de viab-tela-avancado`);
  return i;
}
function bindingPorSufixo(tr: unknown, sufixo: string): unknown {
  return (tr as ResultadoLit).values[indicePorSufixo(tr, sufixo)];
}

function telaAvancado(): any {
  // Construir a classe direto é legítimo: `@customElement` já rodou na
  // importação acima e a instância não é anexada a documento nenhum.
  return new (ViabTelaAvancado as any)();
}

/** As abas que a barra de etapas recebe. */
const barra = (el: any): Aba[] => bindingPorSufixo(el.render(), '.abas=') as Aba[];

/** O que vai no slot da página ativa: um elemento só, com a página e mais nada. */
function slotDaPagina(el: any): { tag: string; slot: unknown; pagina: ResultadoLit } {
  const tr = el.render() as ResultadoLit;
  const corpos = (tr.values as ResultadoLit[]).filter((v) =>
    /^<urbi-\S+ slot=$/.test(v?.strings?.[0]?.trim() ?? ''));
  assert.equal(corpos.length, 1, 'a barra não tem exatamente um corpo de página');
  assert.equal(tr.strings.at(-1)!.replace(/\s+/g, ''), '</urbi-abas>', 'há mais coisa na barra além do corpo da página');
  const { strings, values } = corpos[0];
  const tag = strings[0].trim().split(' ')[0].slice(1);
  assert.equal(values.length, 2, 'o corpo da página tem mais do que o slot e a página');
  assert.equal(strings[2].trim(), `</${tag}>`, 'há mais coisa no slot além da página');
  return { tag, slot: values[0], pagina: values[1] as ResultadoLit };
}

// ─────────────────────────────────────────────────────────────────────────
// As etapas, na ordem de D1
// ─────────────────────────────────────────────────────────────────────────

test('D1: a barra mostra as oito etapas, nesta ordem, com Custos antes de Viabilidade (#589)', () => {
  const rotulos = barra(telaAvancado()).map((p) => p.label);
  assert.deepEqual(rotulos, [
    'Resumo', 'Empreendimento', 'Custos', 'Viabilidade', 'Funding', 'Resultados', 'Cenários', 'Análise de mercado',
  ]);
  // Redundante com o `deepEqual` de propósito: é esta a frase do pedido da #589.
  assert.ok(rotulos.indexOf('Custos') < rotulos.indexOf('Viabilidade'), 'Custos tem de vir antes de Viabilidade');
});

test('D1: a barra é a lista de etapas do módulo do que falta (`ETAPAS`), página por página', () => {
  // A barra e o módulo das pendências falam das MESMAS páginas: uma etapa sem
  // página (ou uma página sem etapa) ficaria sem sinal, calada.
  assert.deepEqual(barra(telaAvancado()).map((a) => a.id), ETAPAS.map((e) => e.pagina));
  assert.deepEqual(barra(telaAvancado()).map((a) => a.label), ETAPAS.map((e) => e.rotulo));
});

test('#718: Funding é página de nível 1, logo abaixo de Viabilidade', () => {
  const itens = barra(telaAvancado());
  assert.equal(itens.length, 8, 'a barra do Avançado tem 8 etapas (a #1049 tirou o Apelo Comercial)');
  const idxViabilidade = itens.findIndex((p) => p.label === 'Viabilidade');
  const idxFunding = itens.findIndex((p) => p.label === 'Funding');
  assert.notEqual(idxFunding, -1, '"Funding" precisa existir na barra');
  assert.equal(idxFunding, idxViabilidade + 1, 'Funding vem IMEDIATAMENTE depois de Viabilidade');
  assert.equal(itens.find((p) => p.label === 'Funding')?.id, 'funding');
});

test('#718: Funding (nível 1) renderiza viab-funding direto, sem urbi-abas de 2º nível', () => {
  const el = telaAvancado();
  el.aba = 'funding';
  const { slot, pagina } = slotDaPagina(el);
  assert.equal(slot, 'funding', 'a página vai no slot da etapa ativa');
  assert.ok(pagina.strings.some((s) => s.includes('<viab-funding')), 'a página funding tem que montar <viab-funding>');
  // viab-funding tem navegação própria (#586): envolvê-la duplicaria chassi.
  assert.ok(!pagina.strings.some((s) => s.includes('<urbi-abas')),
    'a página Funding não usa urbi-abas de nível 2 — a navegação interna é do próprio componente');
});

test('Funding: a aba vem da URL e a troca volta para ela; o endereço sem sub-aba abre Operações', () => {
  const el = telaAvancado();
  el.aba = 'funding';
  const pagina = () => slotDaPagina(el).pagina;
  assert.equal(bindingPorSufixo(pagina(), '.aba='), 'operacoes');
  const avisos: unknown[] = [];
  el.dispatchEvent = (e: CustomEvent) => { avisos.push([e.type, e.detail]); return true; };
  (bindingPorSufixo(pagina(), '@viab:funding-aba=') as (e: unknown) => void)({ detail: { id: 'estrutura' } });
  assert.equal(bindingPorSufixo(pagina(), '.aba='), 'estrutura', 'a troca de aba não chegou a viab-funding');
  assert.deepEqual(avisos, [['viab:subaba-topo', { aba: 'funding', sub: 'estrutura' }]], 'a troca de aba não foi para a URL');
});

test('Resumo: a aba vem da URL e a troca volta para ela; o endereço sem sub-aba abre a Proforma', () => {
  const el = telaAvancado();
  const pagina = () => slotDaPagina(el).pagina;
  assert.equal(el.aba, 'resumo', 'abrir o estudo cai no Resumo');
  assert.equal(bindingPorSufixo(pagina(), '.aba='), 'proforma');
  const avisos: unknown[] = [];
  el.dispatchEvent = (e: CustomEvent) => { avisos.push([e.type, e.detail]); return true; };
  (bindingPorSufixo(pagina(), '@viab:resumo-aba=') as (e: unknown) => void)({ detail: { id: 'pendencias' } });
  assert.equal(bindingPorSufixo(pagina(), '.aba='), 'pendencias', 'a troca de aba não chegou ao Resumo');
  assert.deepEqual(avisos, [['viab:subaba-topo', { aba: 'resumo', sub: 'pendencias' }]], 'a troca de aba não foi para a URL');
});

// Cada página com sub-abas: o endereço sem sub-aba abre a primeira delas.
for (const [slug, id, outra, primeira] of [
  ['resumo', 'resumo', 'indicadores', 'proforma'],
  ['empreendimento', 'empreendimento', 'tipologias', 'informacoes'],
  ['custos', 'obra', 'diretos', 'terreno'],
  ['viabilidade', 'viabilidade', 'financeiro', 'receitas'],
  ['funding', 'funding', 'estrutura', 'operacoes'],
] as const) {
  test(`${slug}: voltar do navegador até o endereço sem sub-aba (ou com uma inválida) mostra a primeira`, () => {
    // Resumo e Funding desenham a própria barra e recebem `.aba`; as outras usam o `urbi-abas` daqui.
    const abaNaTela = (el: any) => {
      const pagina = slotDaPagina(el).pagina;
      return bindingPorSufixo(pagina, id === 'resumo' || id === 'funding' ? '.aba=' : '.ativa=');
    };
    const abrir = () => {
      const el = telaAvancado();
      el.aba = slug;
      el.updated(new Map([['aba', 'cenarios']]));
      el.subAba = outra;
      el.updated(new Map([['subAba', '']]));
      assert.equal(abaNaTela(el), outra);
      return el;
    };
    for (const destino of ['', 'inexistente']) {
      const el = abrir();
      el.subAba = destino;
      el.updated(new Map([['subAba', outra]]));
      assert.equal(abaNaTela(el), primeira, `/${slug}/${destino} ficou na aba anterior`);
      // Avançar do navegador: a sub-aba volta ao endereço, e a tela a segue.
      el.subAba = outra;
      el.updated(new Map([['subAba', destino]]));
      assert.equal(abaNaTela(el), outra, `avançar até /${slug}/${outra}`);
    }
    // Ir a outra página e voltar pela barra mantém a aba.
    const el = abrir();
    el.aba = 'cenarios'; el.subAba = '';
    el.updated(new Map([['aba', id], ['subAba', outra]]));
    el.aba = slug;
    el.updated(new Map([['aba', 'cenarios']]));
    assert.equal(abaNaTela(el), outra);
  });
}

test('Resumo: leitura de outro estudo que chega depois da troca não entra na tela', async () => {
  const { ViabTelaResumo } = await import('./tela-resumo.js');
  const el = new (ViabTelaResumo as any)();
  el.estudo = { id: 2 };
  const aplicados: number[] = [];
  el._aplicar = (d: { de: number }) => { aplicados.push(d.de); };
  const estado = (id: number) => ({ estudoId: id, dados: { de: id }, indicadores: { vgv: 1, motivos: [] } });
  el._aoEstado(estado(1));
  assert.deepEqual([aplicados, el.carregando], [[], true], 'o estudo anterior preencheu a tela');
  el._aoEstado(estado(2));
  assert.deepEqual([aplicados, el.carregando], [[2], false]);
});

test('Proforma saiu de Resultados: os endereços antigos abrem o Resumo na Proforma', () => {
  // `aba` e `subAba` chegam em qualquer ordem.
  for (const slug of ['fluxo', 'resultados']) {
    for (const ordem of [['aba', 'subAba'], ['subAba', 'aba']]) {
      const el = telaAvancado();
      const valor: Record<string, string> = { aba: slug, subAba: 'proforma' };
      for (const p of ordem) el[p] = valor[p];
      el.updated(new Map([['aba', undefined], ['subAba', undefined]]));
      assert.equal(el.aba, 'resumo', `/${slug}/proforma (${ordem.join(' antes de ')})`);
      assert.equal(bindingPorSufixo(slotDaPagina(el).pagina, '.aba='), 'proforma');
    }
  }
});

test('Resultados abre o Fluxo de Caixa direto, sem sub-abas, por qualquer endereço', () => {
  for (const slug of ['fluxo', 'resultados']) {
    for (const sub of ['', 'fluxo-caixa', 'analise-financeira', 'nao-existe']) {
      const el = telaAvancado();
      el.aba = slug;
      el.subAba = sub;
      el.updated(new Map([['aba', undefined], ['subAba', undefined]]));
      const { pagina } = slotDaPagina(el);
      assert.equal(el.aba, 'fluxo', `/${slug}/${sub}`);
      assert.match(pagina.strings.join(''), /<viab-fluxo-ver /, `/${slug}/${sub} não abriu o Fluxo de Caixa`);
      assert.ok(!pagina.strings.some((s) => s.includes('.abas=')), `/${slug}/${sub} ainda tem sub-abas`);
    }
  }
});

test('#718: a página Viabilidade tem só Receitas e Financeiro', () => {
  const el = telaAvancado();
  el.aba = 'viabilidade';
  const abas = bindingPorSufixo(slotDaPagina(el).pagina, '.abas=') as { id: string; label: string }[];
  assert.deepEqual(abas.map((a) => a.label), ['Receitas', 'Financeiro']);
});

// ─────────────────────────────────────────────────────────────────────────
// Ids internos, slugs públicos e aliases não mudam
// ─────────────────────────────────────────────────────────────────────────

test('#589: o id interno da página de Custos continua `obra` (#40)', () => {
  const ids = barra(telaAvancado()).map((p) => p.id);
  assert.deepEqual(ids, ['resumo', 'empreendimento', 'obra', 'viabilidade', 'funding', 'fluxo', 'cenarios', 'mercado']);
});

test('#589: deep link continua abrindo a página certa — slug público e alias antigo', () => {
  const el = telaAvancado();
  // #250 — slug público de Custos, e o alias antigo.
  el.aba = 'custos';
  assert.equal(el.aba, 'obra', '/detalhe/:id/custos abre a página de Custos');
  el.aba = 'obra';
  assert.equal(el.aba, 'obra', '/detalhe/:id/obra (alias antigo) ainda abre a página de Custos');
  // #350 — o mesmo par para Resultados.
  el.aba = 'resultados';
  assert.equal(el.aba, 'fluxo', '/detalhe/:id/resultados abre Resultados');
  el.aba = 'fluxo';
  assert.equal(el.aba, 'fluxo', '/detalhe/:id/fluxo (alias antigo) ainda abre Resultados');
  // Página sem tradução: slug = id.
  el.aba = 'viabilidade';
  assert.equal(el.aba, 'viabilidade');
});

test('#1049: o Avançado não tem a página Apelo Comercial, e o link antigo `…/apelo` abre o Resumo', () => {
  const el = telaAvancado();
  assert.ok(!barra(el).some((p) => p.id === 'apelo' || p.label === 'Apelo Comercial'),
    'a página Apelo Comercial voltou à barra do Avançado');
  el.aba = 'viabilidade';
  el.aba = 'apelo';
  assert.equal(el.aba, 'resumo', '/detalhe/:id/apelo cai no fallback da aba padrão');
  // O setter já normaliza 'apelo' para 'resumo'; para provar que o `case 'apelo'` saiu do
  // render, força o estado interno e pede a página: sem o case, cai no default (Resumo).
  el._aba = 'apelo';
  const pagina = el._renderPagina();
  assert.ok(!(pagina.strings ?? []).join('').includes('viab-tela-apelo'),
    'o render do Avançado voltou a montar o viab-tela-apelo');
});

/** O handler da barra, chamado como o `urbi-abas` o chama: alvo = a própria barra. */
function selecionarNaBarra(el: any, id: string, deDentro = false) {
  const aoSelecionar = bindingPorSufixo(el.render(), '@urbi:aba-selecionar=') as (e: any) => void;
  const barraEl = {};
  aoSelecionar({ detail: { id }, target: deDentro ? {} : barraEl, currentTarget: barraEl });
}

test('#589: selecionar Custos na barra leva o SLUG público para a URL, não o id', () => {
  const el = telaAvancado();
  const emitidos: any[] = [];
  el.dispatchEvent = (e: any) => { emitidos.push(e); return true; };
  selecionarNaBarra(el, 'obra');
  selecionarNaBarra(el, 'fluxo');
  selecionarNaBarra(el, 'viabilidade');
  assert.deepEqual(emitidos.map((e) => e.type), ['viab:aba-topo', 'viab:aba-topo', 'viab:aba-topo']);
  assert.deepEqual(emitidos.map((e) => e.detail.id), ['custos', 'resultados', 'viabilidade']);
});

test('fase 4: a escolha de uma SUB-aba, que borbulha até a barra, não troca de página', () => {
  // As sub-abas (outro urbi-abas, dentro do slot da barra) emitem o mesmo
  // `urbi:aba-selecionar`, e ele borbulha até a barra. Tratado como escolha de
  // etapa, "Financeiro" levaria a uma página inexistente — o Resumo.
  const el = telaAvancado();
  const emitidos: any[] = [];
  el.dispatchEvent = (e: any) => { emitidos.push(e); return true; };
  selecionarNaBarra(el, 'financeiro', true);
  assert.deepEqual(emitidos, []);
});

// ─────────────────────────────────────────────────────────────────────────
// A aba default continua `resumo`, inclusive para slug desconhecido
// ─────────────────────────────────────────────────────────────────────────

// ⚠️ O LIMITE DESTE TESTE CONTINUA VALENDO, e agora ele tem par. Este bloco já
// se chamou "a aba default não vira a 1ª posição do array por acidente", e essa
// defesa não existia: `resumo` É `PAGINAS[0]`, então nenhuma asserção de
// caixa-preta distingue o literal `'resumo'` de um `PAGINAS[0].id`. Medido de
// novo em 2026-09-02, com a mutação nas DUAS origens do default (`_aba` inicial
// e o fallback do setter, `frontend/tela-avancado.ts`): 1048 testes de frontend
// e 74 casos de render VERDES. Este arquivo não enxerga a diferença — e, SEM
// mexer em produção, não há como fazê-lo enxergar.
//
// ⚠️ A ressalva não é decorativa, e a #638 é quem a exige: a **Opção 2** dela
// descreve uma costura de injeção em `PAGINAS` que tornaria a pergunta de
// comportamento outra vez, e diz, com todas as letras, que essa seria a defesa
// **mais forte**. Ela foi recusada aqui por ESCOPO — criar ponto de injeção em
// produção só para viabilizar teste tem risco próprio —, não por ser impossível.
// Escrever "não há como" sem a cláusula faria quem considerar a Opção 2 no futuro
// ler impossibilidade onde houve escolha.
//
// O que MUDOU é que a defesa passou a existir fora daqui, na camada que responde
// à pergunta sem tocar em produção: `scripts/guard-aba-default-literal.mjs`
// (#638) pergunta à ÁRVORE do TypeScript duas coisas: se cada origem do default
// é um literal de string que concorda com a outra, e se o setter ou o
// inicializador leem as listas de páginas de um jeito sensível à ORDEM.
//
// A segunda regra não é redundante, e custou quatro rodadas de revisão para
// aparecer: perguntar só "o fallback é literal?" depende de ALCANÇABILIDADE — um
// ternário de condição sempre-verdadeira tem o ramo falso morto, e o literal
// aprovado é código que não roda. A pergunta decidível na árvore é a da ordem, e
// é a que a issue de fato faz.
//
// A divisão de trabalho, para não se procurar aqui o que não mora aqui: este
// teste mede o COMPORTAMENTO (sem URL, e com slug desconhecido, a aba resolvida
// é `resumo`); o guard mede a FORMA que sustenta esse comportamento quando
// alguém reordenar `PAGINAS`.
test('#589: a aba default continua `resumo`, inclusive para slug desconhecido', () => {
  // Sem nada vindo da URL.
  assert.equal(telaAvancado().aba, 'resumo');

  // Slug desconhecido (ex.: uma URL de Preliminar) cai no default, não na 1ª
  // página da lista.
  const el = telaAvancado();
  el.aba = 'premissas';
  assert.equal(el.aba, 'resumo');
  el.aba = 'inexistente';
  assert.equal(el.aba, 'resumo');
});

// ─────────────────────────────────────────────────────────────────────────
// Paridade Loteamento × Incorporação
// ─────────────────────────────────────────────────────────────────────────

test('#589: a barra é a MESMA para Loteamento e Incorporação', () => {
  const listaDe = (padrao: string) => {
    const el = telaAvancado();
    // `tipo_empreendimento` é o campo CANÔNICO do estudo; sem ele as duas
    // chamadas exercitariam o MESMO caminho e o deepEqual passaria por construção.
    el.estudo = { id: 1, tipo_empreendimento: padrao, padrao, tipo: padrao };
    return barra(el).map((p) => `${p.id}:${p.label}`);
  };
  assert.deepEqual(listaDe('loteamento'), listaDe('incorporacao'));
  assert.equal(listaDe('loteamento')[2], 'obra:Custos');
});

// ─────────────────────────────────────────────────────────────────────────
// O sinal de cada etapa chega à barra (fiação)
// ─────────────────────────────────────────────────────────────────────────

test('fase 4: a barra recebe o estado do contexto — grupo sem Absorção acende Viabilidade', () => {
  const el = telaAvancado();
  el.estudo = { id: 7, nivel_analise: 'avancado', data_inicio_projeto: '2027-01', taxa_desconto_aa: 12 };
  const grupo = (absorcao: boolean) => ({
    id: 1, nome: 'Torre A', tipologias: [],
    absorcao: absorcao ? { aplicado: true } : null,
    fluxo_pagamento: { aplicado: true, componentes: [] },
  });
  const dados = (absorcao: boolean) => ({
    estudo: el.estudo,
    receitas: { dados: [grupo(absorcao)] },
    // Leituras que falharam: o fluxo não é montado, e Viabilidade lê só os grupos.
    custos: { erro: true }, curvas: { erro: true }, cronograma: { erro: true }, parametros: { erro: true },
    benchmarks: { dados: [] }, operacoesFunding: { dados: [] }, tipologias: { dados: [] },
  });
  el._estadoContexto = { estudoId: 7, dados: dados(false), indicadores: { motivos: [] }, versao: 1 };
  const viab = barra(el).find((a) => a.id === 'viabilidade')!;
  assert.match(viab.label, /^Viabilidade · \d+$/, viab.label);
  assert.equal(viab.dot, 'aviso');
  assert.equal(viab.icone, 'fa-solid fa-circle-exclamation');
  // Aplicada a Absorção (uma recarga do contexto depois de salvar), o sinal da
  // Absorção some sem recarregar a página.
  el._estadoContexto = { estudoId: 7, dados: dados(true), indicadores: { motivos: [] }, versao: 2 };
  const depois = barra(el).find((a) => a.id === 'viabilidade')!;
  assert.ok(!/Absor/.test(JSON.stringify(depois)), JSON.stringify(depois));
  assert.notEqual(depois.label, viab.label, 'a contagem de Viabilidade não mudou depois de aplicar a Absorção');
  // Estado de OUTRO estudo não acende nada neste.
  el._estadoContexto = { estudoId: 8, dados: dados(false), indicadores: { motivos: [] }, versao: 3 };
  assert.equal(barra(el).find((a) => a.id === 'viabilidade')!.label, 'Viabilidade');
});

// ─────────────────────────────────────────────────────────────────────────
// A faixa de indicadores e o corpo da página
// ─────────────────────────────────────────────────────────────────────────

test('toda página: a faixa de indicadores antes da barra, e no slot só a página', () => {
  for (const { pagina } of ETAPAS) {
    const el = telaAvancado();
    el.aba = pagina;
    const tr = el.render() as ResultadoLit;
    const faixa = tr.values[0] as ResultadoLit;
    assert.ok(faixa?.strings?.[0]?.includes('class="faixa-indicadores"'), `${pagina}: a faixa não é o primeiro bloco da tela`);
    // Entre as duas só cabe o aviso do que não foi lido, que aqui não existe.
    assert.equal(tr.values[1], nothing, `${pagina}: aviso sem falha nenhuma`);
    assert.ok(tr.strings[2].includes('<urbi-abas class="etapas"'), `${pagina}: a barra não vem logo depois da faixa`);
    assert.ok(slotDaPagina(el).pagina?.strings, `${pagina}: a página não foi montada`);
  }
});

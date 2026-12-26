// Render da aba Terrenos do Painel: lote só se não for de regularização fundiária; glebas, qualquer
// uma. Ver `casos/painel-terrenos-regularizacao.ts` para o cenário e para o porquê de existir.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { naoDeclaradas, declaracoesOciosas, motivoParaPular, relato } from './apoio.js';

const pular = await motivoParaPular();

type Extra = { linhas: string[]; aviso: string; carregada: boolean };

async function rodar(caso: string) {
  const a = await verificarRender({ caso, larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const extra = a.extra?.['1280'] as Extra | undefined;
  assert.ok(extra, 'o caso não devolveu a medida extra — medir() não rodou' + relato(a));
  return { extra: extra!, a };
}

test('Terrenos: lote fora de regularização entra (inclusive sem parcelamento ou com setor); gleba, qualquer uma', { skip: pular ?? false }, async () => {
  const { extra, a } = await rodar('painel-terrenos-regularizacao');
  assert.deepEqual(
    [...extra.linhas].sort(),
    ['GLEBA-A', 'GLEBA-B', 'LOTE-COM-SETOR', 'LOTE-NORMAL', 'LOTE-SEM-PARCELAMENTO'],
    `só o lote do parcelamento de regularização podia ficar de fora. Linhas: ${JSON.stringify(extra.linhas)}` + relato(a),
  );
  assert.equal(extra.aviso, '', 'com a regularização resolvida não há banner de lotes ocultos' + relato(a));
  assert.equal(extra.carregada, true, 'carga completa marca a aba como carregada' + relato(a));
});

test('Terrenos: sem permissão em parcelamentos, esconde TODOS os lotes e avisa (fail-closed)', { skip: pular ?? false }, async () => {
  const { extra, a } = await rodar('painel-terrenos-regularizacao-sem-permissao');
  assert.deepEqual(
    [...extra.linhas].sort(), ['GLEBA-A', 'GLEBA-B'],
    `sem saber a regularização nenhum lote pode aparecer; as glebas seguem. Linhas: ${JSON.stringify(extra.linhas)}` + relato(a),
  );
  assert.match(extra.aviso, /Lotes ocultos.*parcelamentos/, 'o motivo tem que aparecer na tela' + relato(a));
  assert.equal(
    extra.carregada, false,
    'falha de leitura não pode marcar a aba como carregada — senão conceder a permissão só vale recarregando o app' + relato(a),
  );
});

async function medida(caso: string) {
  const a = await verificarRender({ caso, larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  const m = a.extra?.['1280'] as any;
  assert.ok(m, 'o caso não devolveu a medida extra — medir() não rodou' + relato(a));
  return { m, a };
}

test('Terrenos: os parâmetros aparecem no lote certo; o detalhe do lote abre a janela deles, o da gleba não', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-parametros');
  assert.equal(m.coefMax['LOTE-NORMAL'], '3,5', 'coeficiente máximo do lote com registro' + relato(a));
  assert.equal(m.coefMin['LOTE-NORMAL'], '1', 'coeficiente mínimo do lote com registro' + relato(a));
  assert.equal(m.gabarito['LOTE-NORMAL'], '12', 'gabarito do lote com registro' + relato(a));
  assert.equal(m.areaMax['LOTE-NORMAL'], '1.050,00 m²', 'área máx. construída = área do lote (300) × coef. máx. (3,5)' + relato(a));
  assert.equal(m.areaMax['LOTE-COM-SETOR'], '—', 'sem coef. máx. não há área máx. construída' + relato(a));
  assert.match(m.vinculo['LOTE-SEM-PARCELAMENTO'], /Lote mudou/, 'carimbo de outra rua' + relato(a));
  assert.equal(m.coefMax['LOTE-SEM-PARCELAMENTO'], '3,5', 'o coeficiente da identidade anterior segue visível' + relato(a));
  assert.equal(m.areaMax['LOTE-SEM-PARCELAMENTO'], '—', 'com o vínculo a conferir, a área máx. não mistura o coeficiente antigo à área de hoje' + relato(a));
  assert.equal(m.areaMax['GLEBA-A'], 'ausente', 'o detalhe da gleba não tem os parâmetros de lote' + relato(a));
  assert.equal(m.coefMax['LOTE-COM-SETOR'], '—', 'lote sem registro não herda valor de outro' + relato(a));
  assert.equal(m.coefMax['GLEBA-A'], '—', 'gleba não tem parâmetro de lote' + relato(a));
  assert.match(m.vinculo['LOTE-NORMAL'], /Conferido/, 'carimbo bate com o lote de hoje' + relato(a));
  assert.match(m.vinculo['LOTE-COM-SETOR'], /Sem dados/, 'lote sem registro' + relato(a));
  assert.equal(m.modalAntes, false, 'o modal não abre sozinho' + relato(a));
  assert.equal(m.gleba, false, 'o detalhe da gleba não oferece os parâmetros de lote' + relato(a));
  assert.equal(m.modalNoClique, false, 'selecionar um lote mostra o detalhe sem abrir janela' + relato(a));
  assert.equal(m.modalLote, 'LOTE-NORMAL', 'o botão do detalhe abre a janela do lote selecionado' + relato(a));
  assert.equal(m.modalCoefMax, '3.50', 'o modal recebe o registro desse lote' + relato(a));
  assert.equal(m.modalStatus, 'ok', 'o modal recebe a conferência do vínculo' + relato(a));
  assert.equal(m.modalEditavel, true, 'nível admin edita' + relato(a));
  assert.equal(m.orfaos, true, 'registro cujo lote não existe no módulo vira o aviso de órfãos' + relato(a));
});

for (const modo of ['rejeita', 'erro-payload']) {
  test(`Terrenos: leitura dos parâmetros falha (${modo}) → avisa, não carrega a aba e o modal NÃO edita`, { skip: pular ?? false }, async () => {
    const { m, a } = await medida(`painel-terrenos-parametros-${modo}`);
    assert.match(m.aviso, /Cadastro dos terrenos indisponível/, 'o banner de falha tem que aparecer' + relato(a));
    assert.equal(m.carregada, false, 'falha de leitura não marca a aba como carregada: voltar a ela tenta de novo' + relato(a));
    assert.equal(m.modalLote, 'LOTE-NORMAL', 'a lista de terrenos segue valendo e o detalhe abre a janela' + relato(a));
    assert.equal(m.modalEditavel, false, 'sem ler o registro o modal não pode ser editável (o PUT total apagaria dados)' + relato(a));
  });
}

test('Modal do lote: um pedido por Salvar, com carimbo só no cadastro; salvando ou vínculo a conferir bloqueiam tudo', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('lote-parametros-salvando');
  assert.equal(m.salvarEmitidos, 1, 'Salvar livre emite exatamente um pedido' + relato(a));
  assert.equal(m.imovelId, 3, 'o pedido identifica o lote pelo id do módulo' + relato(a));
  assert.deepEqual(
    m.chavesDoCorpoNovo,
    ['area_m2', 'ausente', 'coef_maximo', 'coef_minimo', 'conjunto', 'gabarito_maximo', 'numero_lote', 'parcelamento_id', 'quadra', 'rua', 'uos', 'uso'],
    'o cadastro leva o carimbo do lote, todos os campos editáveis e `ausente` (o modal abriu sem registro)' + relato(a),
  );
  assert.equal(m.chavesDoCorpoExistente, 6, 'a atualização leva os 5 campos editáveis mais o registro visto (`base`), sem reescrever o carimbo' + relato(a));
  assert.equal(m.fecharComSalvando, 0, 'fechar com o Painel salvando é ignorado' + relato(a));
  assert.equal(m.salvarComSalvando, 0, 'segundo Salvar com o Painel salvando é ignorado' + relato(a));
  assert.equal(m.cancelarDesabilitado, true, 'o botão Cancelar fica desabilitado enquanto salva' + relato(a));
  assert.equal(m.camposTotal, 8, 'o modal tem 3 campos de localização, 4 de parâmetros e o uso, derivado da UOS' + relato(a));
  assert.equal(m.camposDesabilitadosLivre, 1, 'livre e com permissão, só o uso (derivado da UOS) fica desabilitado' + relato(a));
  assert.equal(m.usoDaUosEscolhida, 'Comercial', 'escolher a UOS preenche o uso' + relato(a));
  assert.equal(m.uosLimpaLimpaUso, true, 'limpar a UOS limpa o uso' + relato(a));
  assert.equal(m.camposDesabilitadosSalvando, 8, 'com o PUT em voo TODOS os campos ficam desabilitados' + relato(a));
  assert.equal(m.camposBloqueadosPorVinculo, 5, 'com o vínculo a conferir (lote mudou) nenhum parâmetro edita; a localização, que não depende dele, sim' + relato(a));
  assert.equal(m.fecharDepois, 1, 'depois de salvar, fechar volta a funcionar' + relato(a));
  assert.deepEqual(m.botaoReconfirmar, { ok: false, area: true, identificacao: true, semPermissao: false },
    'Reconfirmar vínculo só aparece com o vínculo a conferir e para quem edita' + relato(a));
  assert.equal(m.reconfirmarEmitidos, 1, 'Reconfirmar emite um pedido' + relato(a));
  assert.deepEqual(m.chavesReconfirmar, ['area_m2', 'base', 'coef_maximo', 'coef_minimo', 'conjunto', 'gabarito_maximo', 'numero_lote', 'parcelamento_id', 'quadra', 'rua', 'uos', 'uso'],
    'Reconfirmar regrava o carimbo com o lote de hoje e leva junto o que já foi digitado (`base` protege contra edição alheia)' + relato(a));
  assert.equal(m.reconfirmarComSalvando, 0, 'Reconfirmar com o Painel salvando é ignorado' + relato(a));
});

test('Painel: PUT em voo + troca de aba — o cache ainda recebe o registro gravado', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-salvando-troca-aba');
  assert.equal(m.modalAbriu, true, 'o clique abre o modal' + relato(a));
  assert.equal(m.putChamado, true, 'o Painel (e não o modal) chamou o PUT' + relato(a));
  assert.equal(m.putUrl, '/lote-parametros/3', 'o PUT vai para o id do lote no módulo' + relato(a));
  assert.equal(m.salvandoDuranteVoo, true, 'o Painel marca o salvamento em voo' + relato(a));
  assert.equal(m.modalRecebeSalvando, true, 'o Painel liga `.salvando` no modal' + relato(a));
  assert.equal(m.cacheDepois, '4.00', 'o resultado do PUT chegou ao cache mesmo com o modal fora da tela' + relato(a));
  assert.equal(m.salvandoDepois, false, 'o salvamento termina' + relato(a));
  assert.equal(m.modalAbertoDepois, false, 'o modal é fechado pelo Painel' + relato(a));
});

test('Painel: importar CSV casa por rua e número, confere a área, grava só o casado e relê o cache', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-importar');
  assert.equal(m.botao, true, 'o botão de importar aparece para quem edita' + relato(a));
  assert.equal(m.dialogoAbriu, true, 'o botão abre o diálogo' + relato(a));
  assert.equal(m.linhasLidas, 3, 'as 3 linhas do CSV foram lidas' + relato(a));
  assert.equal(m.importaveis, 1, 'só a linha que casa (rua, número e área) é importável' + relato(a));
  assert.equal(m.postUrl, '/lote-parametros/importar', 'o Painel faz o POST de importação' + relato(a));
  assert.deepEqual(m.postItens, [{ imovel_nucleo_id: 3, coef_maximo: 3.5, area_m2: 300, origem: 'quadro.csv' }], 'o item leva o id do lote, o valor, o carimbo e a origem' + relato(a));
  assert.equal(m.cacheTamanho, 1, 'o cache foi relido depois da importação' + relato(a));
  assert.equal(m.cacheCoefMax, '3.5', 'o cache reflete o que ficou gravado' + relato(a));
  assert.equal(m.resumoOk, 1, 'o diálogo mostra o resultado da gravação' + relato(a));
  assert.equal(m.resumoFalhas, 0, 'sem falhas' + relato(a));
  assert.equal(m.importandoDepois, false, 'a importação termina' + relato(a));
});

test('Painel: importar por cima de registro existente não regrava o carimbo nem apaga o que a planilha não traz', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-importar-existente');
  assert.equal(m.importaveis, 1, 'a linha casa com o lote que já tem registro' + relato(a));
  assert.deepEqual(m.chavesDoItem, ['carimbo_esperado', 'coef_maximo', 'imovel_nucleo_id', 'origem'],
    'o item leva o id, o valor que a planilha trouxe, a origem e o carimbo visto como precondição — sem carimbo para gravar e sem null' + relato(a));
});

test('Painel: nível leitura vê os parâmetros, mas não importa nem edita', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-leitor');
  assert.equal(m.botaoImportar, false, 'sem botão de importar para quem não escreve' + relato(a));
  assert.equal(m.coefMax, '3,5', 'a leitura continua' + relato(a));
  assert.equal(m.modalLote, 'LOTE-NORMAL', 'o modal abre' + relato(a));
  assert.equal(m.modalEditavel, false, 'mas somente leitura' + relato(a));
  assert.equal(m.botaoCriar, false, 'sem "Criar estudo" para quem não escreve' + relato(a));
  assert.equal(m.rotuloParametros, 'Ver localização e parâmetros', 'o botão do detalhe não promete edição' + relato(a));
  assert.equal(m.botaoGleba, false, 'na gleba o cartão já mostra tudo' + relato(a));
});

test('Painel: salvamento ambíguo (PUT rejeitou) relê o cache e o corpo leva o registro que o modal viu', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-salvar-ambiguo');
  assert.equal(m.modalAbriu, true, 'o modal do lote abriu' + relato(a));
  assert.equal(m.corpoBase?.coef_maximo, '3.50', 'o PUT leva o valor que o modal viu (`base`)' + relato(a));
  assert.equal(m.corpoBase?.parcelamento_id, 30, 'e o carimbo que o modal viu' + relato(a));
  assert.equal(m.cacheDepois, '4.00', 'depois do PUT perdido o cache foi relido e mostra o que ficou gravado' + relato(a));
  assert.equal(m.salvandoDepois, false, 'o ciclo de salvamento terminou' + relato(a));
  assert.equal(m.cacheDepoisConflito, '5.00', 'conflito INVARIANTE também relê o cache' + relato(a));
  assert.equal(m.modalFechouNoConflito, true, 'e fecha o modal, para reabrir mostrar o valor atual' + relato(a));
});

test('Painel: importação gravou mas a releitura falhou — aviso, edição bloqueada e aba recarrega na volta', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-importar-releitura-falha');
  assert.equal(m.resumoOk, 1, 'o resumo continua dizendo que gravou' + relato(a));
  assert.match(m.aviso, /a importação pode ter gravado, mas a lista não pôde ser atualizada/, 'o aviso de lista velha aparece' + relato(a));
  assert.equal(m.editavelDepois, false, 'com o cache velho nada edita (um Salvar desfaria a importação)' + relato(a));
  assert.equal(m.terrenosCarregadosDepois, false, 'a aba volta a carregar quando o usuário retornar' + relato(a));
});

test('Terrenos: selecionar mostra o detalhe e os estudos vinculados, sem abrir janela', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-detalhe');
  assert.equal(m.estudosLidosAntes, 0, 'sem terreno selecionado a aba não busca estudos' + relato(a));
  assert.match(m.vazio, /Selecione um terreno/, 'sem seleção, o painel diz o que fazer' + relato(a));
  assert.deepEqual(m.gleba.cartoes, ['GLEBA-A', 'Localização', 'Estudos neste terreno'], 'gleba não tem parâmetros de lote' + relato(a));
  assert.deepEqual(m.gleba.estudos, ['Vinculado à gleba'], 'só o estudo vinculado à gleba 7: nem o do LOTE 7, nem o de terreno manual de mesmo nome' + relato(a));
  assert.deepEqual(m.lote.cartoes, ['LOTE-NORMAL', 'Localização', 'Parâmetros do lote', 'Estudos neste terreno'], 'o lote tem os quatro blocos' + relato(a));
  assert.deepEqual(m.lote.estudos, ['Vinculado ao lote A', 'Vinculado ao lote B'], 'os estudos do lote 3' + relato(a));
  assert.equal(m.lote.linhas['Rua'], 'Amsterdam', 'os dados do módulo aparecem' + relato(a));
  assert.equal(m.lote.linhas['Coeficiente (mín. – máx.)'], '1 – 3,5', 'os parâmetros do registro aparecem' + relato(a));
  assert.deepEqual(m.selecionados, ['LOTE-NORMAL'], 'só a linha do terreno do painel é marcada' + relato(a));
  assert.equal(m.modal, false, 'nenhuma janela abre ao selecionar' + relato(a));
  assert.equal(m.estudosLidosDepois, 1, 'trocar de terreno não relê a listagem' + relato(a));
  assert.equal(m.navegou, '/detalhe/12', 'clicar no estudo abre o estudo' + relato(a));
  assert.match(m.semEstudos, /Nenhum estudo a que você tem acesso usa este terreno/, 'terreno livre' + relato(a));
  assert.deepEqual(m.busca, ['LOTE-SEM-PARCELAMENTO'], 'a busca acha pela rua, sem caixa' + relato(a));
  assert.equal(m.relidosNaVolta, 2, 'voltar à aba com um terreno selecionado relê os estudos' + relato(a));
  assert.match(m.falha, /Não foi possível ler os estudos deste terreno\. Sem acesso\.Tentar de novo/, 'falha de leitura não vira "nenhum estudo"' + relato(a));
  assert.deepEqual(m.depoisDaCorrida, ['Vinculado ao lote A', 'Vinculado ao lote B'], 'a leitura atrasada não sobrescreve a mais nova' + relato(a));
});

test('Terrenos: a rota /terrenos/{id} abre o terreno, e diz quando ele não está na lista', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-rota');
  assert.deepEqual(m, { aoAbrir: 'GLEBA-A', avisosAoAbrir: [], depois: 'LOTE-NORMAL', fora: 'GLEBA-A', avisos: ['Este terreno não aparece na lista de Terrenos.'], semId: '' },
    'cada rota abre o seu terreno' + relato(a));
});

test('Terrenos: "Criar estudo" abre a janela com o terreno, cria e vincula', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-criar-estudo');
  assert.deepEqual(m.janela, { terreno: 'LOTE-NORMAL · 300 m²', tipo: 'incorporacao', tipoTravado: true, origem: 'nucleo', origemTravada: true, uf: 'DF', semUf: '' },
    'a janela abre com o terreno escolhido e o tipo que ele permite' + relato(a));
  assert.deepEqual(m.escritas, [
    ['POST', '/estudos', { nome: 'Torre', tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar', origem_terreno: 'nucleo', uf: 'DF' }],
    ['POST', '/estudos/99/imoveis', { imovel_nucleo_id: 3, tipo_imovel: 'lote' }],
    ['PATCH', '/estudos/99', { area_terreno_nucleo: 300, coef_aproveitamento_basico: 1, coef_aproveitamento_maximo: 3.5 }],
  ], 'cria, vincula o terreno e grava a área e os coeficientes dele' + relato(a));
  assert.deepEqual(m.semMinimo.patch[2], { area_terreno_nucleo: 300, coef_aproveitamento_maximo: 3.5 }, 'o que falta no cadastro não é inventado' + relato(a));
  assert.deepEqual(m.semMinimo.aviso, ['Estudo criado (rascunho). Coeficiente não veio do terreno: LOTE-NORMAL está sem coeficiente mínimo.', 'sucesso'], 'e o motivo é dito' + relato(a));
  assert.deepEqual([m.gleba.patch[2], m.gleba.aviso[0]], [{ area_terreno_nucleo: 1000 }, 'Estudo criado (rascunho).'], 'gleba leva só a área' + relato(a));
  assert.deepEqual(m.aviso, ['Estudo criado (rascunho).', 'sucesso'], 'avisa que criou' + relato(a));
  assert.equal(m.destino, '/detalhe/99', 'abre o estudo criado' + relato(a));
  assert.deepEqual(m.tipoGleba, ['loteamento', 'GO'], 'gleba cria loteamento, com a UF dela' + relato(a));
  assert.match(m.avisoFalha[0], /Estudo criado, mas o terreno não foi vinculado por completo \(sem acesso ao imóvel\)/, 'a falha do vínculo é dita' + relato(a));
  assert.equal(m.avisoFalha[1], 'alerta', 'e não sai como sucesso' + relato(a));
  assert.equal(m.criadosNaFalha, 1, 'a falha do vínculo não cria um segundo estudo' + relato(a));
  assert.equal(m.janelaDepoisDaFalha, false, 'nem deixa a janela aberta para salvar de novo' + relato(a));
  assert.deepEqual(m.formComum, [false, ''], 'a janela comum não herda o terreno nem a UF' + relato(a));
});

test('Terrenos: cadastro de lote e gleba — ler, buscar, gravar por grupo, falhar sem perder o digitado', { skip: pular ?? false }, async () => {
  const { m, a } = await medida('painel-terrenos-cadastro');
  assert.equal(m.orfaos, false, 'gleba com cadastro não vira órfã' + relato(a));
  assert.deepEqual([m.gleba.linhas['Cidade'], m.gleba.linhas['UF'], m.gleba.linhas['Bairro, setor ou endereço']], ['Goiânia', 'GO', 'Setor Bueno'], 'o cartão da gleba' + relato(a));
  assert.deepEqual(m.gleba.botoes, ['Marcar situação', 'Editar localização', 'Criar estudo'], 'uma janela só para o cadastro' + relato(a));
  assert.match(m.glebaSem.texto, /Nenhuma cidade ou localização cadastrada/, 'sem cadastro' + relato(a));
  assert.deepEqual(m.lote.botoes, ['Marcar situação', 'Editar localização e parâmetros', 'Criar estudo'], 'no lote, a mesma janela edita os dois' + relato(a));
  assert.deepEqual(m.buscas.cidade.linhas, ['GLEBA-A'], 'busca por cidade sem acento' + relato(a));
  assert.deepEqual(m.buscas.local.linhas, ['GLEBA-A'], 'busca por localização' + relato(a));
  assert.deepEqual(m.buscas.nada, { linhas: [], vazio: 'Nenhum terreno bate com a busca e o filtro.' }, 'busca sem resultado' + relato(a));
  assert.deepEqual(m.janelaGleba, { titulo: 'Gleba GLEBA-B', campos: ['Cidade', 'UF', 'Bairro, setor ou endereço'] }, 'gleba não mostra campo de lote' + relato(a));
  assert.match(m.vazia.erro, /Preencha a cidade/); assert.match(m.longa.erro, /até 100 caracteres/);
  assert.deepEqual([m.vazia.puts, m.longa.puts], [0, 0], 'nada é pedido ao servidor' + relato(a));
  assert.deepEqual(m.foraDoAr, { erro: 'O módulo imobiliário não respondeu; nada foi gravado', cidade: 'Anápolis', aberta: true }, 'módulo fora do ar' + relato(a));
  assert.deepEqual(m.perdida, { erro: 'conexão perdida', cidade: 'Anápolis' }, 'resposta perdida não apaga o digitado' + relato(a));
  assert.deepEqual(m.glebaSalva.corpo, { cidade: 'Anápolis', uf: 'GO', localizacao: null, base: { cidade: null, uf: null, localizacao: null } }, 'corpo da gleba' + relato(a));
  assert.deepEqual([m.glebaSalva.rota, m.glebaSalva.fechou, m.glebaSalva.linhas['Cidade'], m.glebaSalva.linhas['Bairro, setor ou endereço']], ['/lote-parametros/8', true, 'Anápolis', '—'], 'gravou e apareceu' + relato(a));
  assert.deepEqual(Object.keys(m.soLocal).sort(), ['base', 'cidade', 'localizacao', 'uf'], 'só a localização: sem parâmetro nem carimbo' + relato(a));
  assert.deepEqual(Object.keys(m.soCoef).sort(), ['base', 'coef_maximo', 'coef_minimo', 'gabarito_maximo', 'uos', 'uso'], 'só o coeficiente: sem localização' + relato(a));
  assert.deepEqual([m.loteDepois['Bairro, setor ou endereço'], m.loteDepois['Coeficiente (mín. – máx.)']], ['Quadra 305', '1 – 4'], 'os dois salvamentos ficaram' + relato(a));
  assert.deepEqual(m.travados.length, 5, 'vínculo a conferir trava só os parâmetros' + relato(a));
  assert.deepEqual(Object.keys(m.semMexer).sort(), ['base', 'cidade', 'localizacao', 'uf'], 'Salvar sem mexer não manda parâmetro de lote que mudou' + relato(a));
  assert.deepEqual(m.relida, { cidade: 'Inhumas', salva: 'Goiânia' }, 'a releitura não apaga o digitado' + relato(a));
  assert.deepEqual(m.reiniciou, { cidade: 'Inhumas', salva: 'Inhumas', erro: 'A plataforma reiniciou', aberta: true }, 'reinício no meio da gravação: o Painel relê o que ficou gravado' + relato(a));
  assert.equal(m.areaInteira, '1.234.568\u00a0m²', 'a área não se separa da unidade' + relato(a));
  assert.deepEqual(Object.keys(m.comVinculoMudado).sort(), ['base', 'cidade', 'localizacao', 'uf'], 'e a localização grava sem tocar neles' + relato(a));
  assert.deepEqual(m.noAr, { durante: { cidade: 'Anápolis', travada: true }, aberta: 'GLEBA-B', cidade: 'Anápolis', salva: 'Trindade' }, 'o resultado vai para o terreno certo' + relato(a));
  assert.deepEqual(m.conflito, { aberta: false, cidade: 'Rio Verde', aviso: 'Este terreno foi alterado por outra pessoa' }, 'conflito relê e fecha' + relato(a));
  assert.match(m.orfaoGleba, /^1 cadastro\(s\) apontam para lote ou gleba/, 'gleba removida vira aviso' + relato(a));
  assert.equal(m.listaVazia, 'Nenhuma gleba ou lote (fora de regularização) cadastrado no Núcleo.', 'lista vazia' + relato(a));
});

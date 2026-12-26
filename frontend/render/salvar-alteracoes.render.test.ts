// O "Salvar alterações" de ponta a ponta: digitar nos campos de verdade, trocar de
// página e de estudo, gravar com falha no meio, e as perguntas ao sair. O que cada
// caso monta está no topo de `casos/salvar-alteracoes-*.ts`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();
const opcoes = { skip: pular ?? false };

const _medidas = new Map<string, Promise<any>>();
function medir(caso: string): Promise<any> {
  if (!_medidas.has(caso)) _medidas.set(caso, (async () => {
    const a = await verificarRender({ caso, larguras: [1280] });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
    assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
    assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
    assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
    assert.ok(a.extra?.['1280'], '`medir()` não rodou' + relato(a));
    return a.extra['1280'];
  })());
  return _medidas.get(caso)!;
}

const AVANCADO = 'salvar-alteracoes-avancado';
const SAIDAS = 'salvar-alteracoes-saidas';
const PRELIMINAR = 'salvar-alteracoes-preliminar';

test('abrir qualquer página do Avançado sem mexer não liga o botão nem grava', opcoes, async () => {
  const x = await medir(AVANCADO);
  assert.equal(Object.keys(x.abrirSemMexer).length, 12);
  for (const [pagina, estado] of Object.entries(x.abrirSemMexer)) assert.equal(estado, 'desligado', pagina);
  assert.equal(x.escritasSemMexer, 0);
});

test('mudar em Informações, ir a Custos e voltar mantém a mudança; desfazer à mão desliga', opcoes, async () => {
  const x = await medir(AVANCADO);
  assert.equal(x.mudou, 'ligado');
  assert.equal(x.emCustos, 'ligado');
  assert.deepEqual(x.voltou, { valor: '45.211', botao: 'ligado' });
  assert.equal(x.desfez, 'desligado');
});

test('cada tela do Avançado guarda o digitado sem gravar, e a faixa segue o salvo', opcoes, async () => {
  const x = await medir(AVANCADO);
  // Com vírgula decimal e sem sair do campo.
  assert.deepEqual(x.telas.info, [3.5, 'ligado']);
  assert.equal(x.telas.infoDesfeito, 'desligado', 'voltar ao número original não desligou o botão');
  assert.deepEqual(x.telas.cronograma, [30, 16, true], 'duração da Obra, início da fase e o período da própria tela');
  assert.equal(x.telas.financeiro, 10.5);
  assert.equal(x.telas.imposto, 6);
  assert.deepEqual(x.antesDoClique, { escritas: 0, faixaParada: true });
});

test('500 num registro: os outros gravam, ele fica no rascunho e o aviso diz qual é', opcoes, async () => {
  const { falhaParcial: f, depoisDaFalha, segundaVez } = await medir(AVANCADO);
  assert.equal(f.gravando, 'gravando', 'o botão não mostrou que está gravando');
  // Ordem de dependência, um pedido por registro mesmo com clique duplo, só os campos mudados.
  assert.deepEqual(f.corpos, [
    ['/estudos/4242', { coef_aproveitamento_maximo: 3.5, juros_tabela_aa_padrao: 10.5 }],
    ['/estudos/4242/avancado/parametros', { ret_pct: 6 }],
    ['/estudos/4242/avancado/cronograma', { eventos: { obra: { duracao_meses: 30 } } }],
    ['/estudos/4242/avancado/fases/31', { inicio_mes: 16 }],
  ]);
  assert.deepEqual(f.avisos, [{
    mensagem: 'Não foi salvo: Obra (Erro interno do servidor). As outras alterações foram salvas.', tipo: 'erro',
  }]);
  assert.equal(f.botao, 'ligado');
  assert.equal(f.editadoNoMeio, 5, 'a edição feita durante a gravação se perdeu');
  assert.equal(f.faixaMudou, true, 'a faixa não releu o que foi salvo');
  assert.deepEqual(depoisDaFalha, { obra: 30, clube: 16 });
  // O segundo clique leva o que falhou e o que foi digitado no meio.
  assert.deepEqual(segundaVez, {
    aviso: 'sucesso: Alterações salvas.', botao: 'desligado', obra: 30,
    corpos: [
      ['/estudos/4242/avancado/parametros', { ret_pct: 5 }],
      ['/estudos/4242/avancado/cronograma', { eventos: { obra: { duracao_meses: 30 } } }],
    ],
  });
});

test('data de início e Pré-lançamento só gravam no botão, num pedido só', opcoes, async () => {
  const { parametros } = await medir(AVANCADO);
  assert.deepEqual(parametros, {
    antes: { botao: 'ligado', escritas: 0 }, botao: 'desligado',
    corpos: [['/estudos/4242/avancado/parametros', { data_inicio_projeto: 'mar/2027', tem_pre_lancamento: false }]],
  });
});

test('a releitura dos anexos que falha avisa na página, e a lista lida antes fica', opcoes, async () => {
  const { aviso, lista } = (await medir(AVANCADO)).anexosFalha;
  assert.match(aviso, /^Não foi possível ler os arquivos do estudo\. Anexos fora do ar\..*Tentar de novo$/);
  assert.equal(lista, 'Planta do estudo 4242');
});

test('exportar por um botão de dentro da página pergunta', opcoes, async () => {
  const botoes = ['Cancelar', 'Exportar sem salvar', 'Salvar e continuar'];
  assert.deepEqual((await medir(AVANCADO)).exportar, { CSV: botoes, PDF: botoes, 'Dossiê do projeto': botoes });
  assert.deepEqual((await medir(PRELIMINAR)).exportar, { 'Exportar Excel': botoes, 'Exportar PDF': botoes, 'Dossiê do projeto': botoes });
});

test('remover a linha descarta a mudança nela, por aqui ou por outra pessoa', opcoes, async () => {
  const x = await medir(AVANCADO);
  assert.deepEqual(x.removeuAqui, {
    antes: 'ligado', depois: 'desligado', haClube: false, aviso: { mensagem: 'Fase removida.', tipo: 'sucesso' },
  });
  assert.equal(x.removeuOutro.botao, 'desligado');
  assert.equal(x.removeuOutro.aviso.tipo, 'alerta');
  assert.match(x.removeuOutro.aviso.mensagem, /^Portaria: a fase foi removida/);
  assert.deepEqual((await medir(PRELIMINAR)).removeu, { antes: 'ligado', depois: 'desligado', aviso: 'Produto removido.' });
});

test('trocar de estudo sem recarregar: o rascunho de um não aparece nem grava no outro', opcoes, async () => {
  const x = await medir(AVANCADO);
  assert.deepEqual(x.noB, {
    matricula: '99.001', coef: '2', botao: 'desligado',
    anexosNoA: 'Planta do estudo 4242', anexos: 'Planta do estudo 4243',
  });
  assert.deepEqual(x.deVolta, { matricula: '45.299', botao: 'ligado' });
  // A resposta que chega depois da troca não mexe no estudo aberto.
  assert.deepEqual(x.atrasada, {
    corpos: [['/estudos/4242', { matricula: '45.299' }]],
    matricula: '99.002', titulo: 'Parque das Águas', botao: 'ligado',
  });
});

test('cada saída com mudança pendente pergunta, e cancelar não faz nada', opcoes, async () => {
  const x = await medir(SAIDAS);
  assert.equal(x.fecharLimpo, false, 'fechar a aba sem mudança pediu confirmação');
  assert.equal(x.fecharSujo, true, 'fechar a aba com mudança não pediu confirmação');
  const cancelada = (seguir: string) => ({
    abriu: ['Cancelar', seguir, 'Salvar e continuar'], fechou: true, escritas: 0, valor: '45.300',
  });
  assert.deepEqual(x.comMudanca, {
    'Submeter para análise': cancelada('Continuar sem salvar'),
    Exportar: cancelada('Exportar sem salvar'),
    Duplicar: cancelada('Duplicar sem salvar'),
  });
  assert.equal(x.mesmaTela, 0, 'trocar de página do mesmo estudo perguntou');
  assert.deepEqual(x.aoSair, ['Cancelar', 'Sair sem salvar', 'Salvar e continuar']);
  assert.deepEqual(x.cancelou, { navegou: ['/detalhe/4242/empreendimento/informacoes'], botao: 'ligado', valor: '45.300' });
  assert.equal(x.paraOutro, 3, 'ir para outro estudo não perguntou');
  assert.equal(x.sujoNoPreliminar, 'ligado');
  assert.deepEqual(x.derivar, ['Cancelar', 'Continuar sem salvar', 'Salvar e continuar']);
  assert.equal(x.derivarFechado, true);
  const decidir = ['Cancelar', 'Continuar sem salvar', 'Salvar e continuar'];
  assert.deepEqual(x.decidir, { Aprovar: decidir, Reprovar: decidir });
});

test('duas saídas seguidas: a segunda pergunta fica na tela, e cancelar repõe a URL uma vez', opcoes, async () => {
  assert.deepEqual((await medir(SAIDAS)).duasVezes, {
    pergunta: 3, navegou: ['/detalhe/4242/empreendimento/informacoes'], pergunta2: 0, valor: '45.300',
  });
});

test('"Salvar e continuar" com gravação em curso espera, grava o que foi digitado depois e sai', opcoes, async () => {
  assert.deepEqual((await medir(SAIDAS)).salvarComGravacao, {
    noMeio: { pergunta: 3, escritas: 1 }, saiu: true, corpos: [{ matricula: '46.001' }, { matricula: '46.002' }],
  });
});

test('"Sair sem salvar" com o pedido já enviado não diz "Alterações salvas"', opcoes, async () => {
  assert.deepEqual((await medir(SAIDAS)).abandonadas, [
    ['alerta: Você saiu sem salvar, mas parte das alterações já tinha sido enviada e foi salva.'], [],
  ]);
});

test('salvar antes de seguir: com falha não sai; sem falha grava e só então segue', opcoes, async () => {
  const x = await medir(SAIDAS);
  assert.deepEqual(x.salvarFalhou, { ficou: true, botao: 'ligado' });
  assert.deepEqual(x.submeteu, ['PATCH /estudos/4242', 'POST /estudos/4242/status']);
  assert.deepEqual(x.saiuSemSalvar, { saiu: true, escritas: 0, fechar: false });
  assert.deepEqual(x.reaberto, { valor: true, botao: 'desligado' });
});

test('quem só lê não vê o botão, e o estudo travado descarta a mudança com aviso', opcoes, async () => {
  const x = await medir(SAIDAS);
  assert.deepEqual(x.papeis, { 'editor em rascunho': 'desligado', 'editor em análise': 'desligado', leitor: 'ausente' });
  assert.deepEqual(x.aprovado, { botao: 'ausente', valor: '45.300', aviso: 'alerta' });
});

test('Preliminar: as páginas guardam a mesma mudança, e salvar grava estudo e produto', opcoes, async () => {
  const x = await medir(PRELIMINAR);
  for (const [pagina, estado] of Object.entries(x.abrirSemMexer)) assert.equal(estado, 'desligado', pagina);
  assert.equal(x.escritasSemMexer, 0);
  assert.deepEqual(x.digitado, { construcao: 4200, preco: 11_500, botao: 'ligado', escritas: 0, faixaParada: true });
  assert.deepEqual(x.voltou, { construcao: 4200, preco: 11_500 }, 'trocar de página perdeu o digitado');
  assert.equal(x.proformaSegue, true, 'a página Proforma não acompanhou o digitado');
  assert.deepEqual(x.avisoParcial, 'erro: Não foi salvo: Produto Torre A (Erro interno do servidor). As outras alterações foram salvas.');
  assert.deepEqual(x.pendenteDepois, { construcao: 4200, preco: 11_500, botao: 'ligado' });
  assert.equal(x.avisoFinal, 'sucesso: Alterações salvas.');
  assert.equal(x.botaoFinal, 'desligado');
  assert.equal(x.faixaMudou, true);
});

test('Preliminar: recarregar o estudo não desfaz o digitado nem regrava a área nova do módulo', opcoes, async () => {
  const x = await medir(PRELIMINAR);
  assert.deepEqual(x.areaNova, { construcao: 4300, area: 9000 });
  assert.equal('area_terreno_nucleo' in x.corpoAreaNova, false, 'a gravação levou de volta a área antiga');
  assert.equal(x.corpoAreaNova.custo_construcao_m2, 4300);
});

test('Preliminar: obrigatório apagado não é gravado, e o aviso diz qual', opcoes, async () => {
  const x = await medir(PRELIMINAR);
  assert.match(x.obrigatorio.aviso, /^erro: .*[Cc]onstrução/);
  assert.equal(x.obrigatorio.escritas, 0);
  assert.equal(x.obrigatorio.botao, 'ligado');
});

test('leitura que saiu antes da gravação e chega depois não devolve o valor antigo', opcoes, async () => {
  const x = await medir('salvar-alteracoes-releitura');
  const salvo = { botao: 'desligado', aviso: 'Alterações salvas.' };
  assert.deepEqual(x.estudo, { valor: '45.777', ...salvo }, 'estudo');
  assert.deepEqual(x.fase, { valor: 17, ...salvo }, 'fase do cronograma');
  assert.deepEqual(x.produto, { valor: 11_500, ...salvo }, 'produto');
});

test('salvar com o Fluxo de Caixa aberto refaz a página, sem sair dela', opcoes, async () => {
  assert.equal((await medir('salvar-alteracoes-releitura')).paginaRelida, true);
});

test('Financiamento à produção: os campos gravam pelo botão do cabeçalho, e só por ele', opcoes, async () => {
  const x = await medir('salvar-alteracoes-funding');
  assert.deepEqual(x.semMexer, { botao: 'desligado', proprio: false, escritas: 0 });
  assert.deepEqual(x.digitou, { botao: 'ligado', previaMudou: true, escritas: 0 });
  assert.deepEqual(x.apagouTaxa, { botao: 'ligado', previaDoSalvo: true }, 'campo apagado entrou na prévia como zero');
  assert.deepEqual(x.desfez, { botao: 'desligado', previaVoltou: true });
  assert.deepEqual(x.base, { mudou: 'ligado', desfez: 'desligado' }, 'marcar e desmarcar uma linha de custo não é mudança');
  assert.deepEqual(x.voltou, { emCustos: 'ligado', taxa: 15, botao: 'ligado' }, 'sair da página perdeu o digitado');
});

test('Financiamento à produção: o interruptor grava na hora sem levar nem perder o digitado', opcoes, async () => {
  const x = await medir('salvar-alteracoes-funding');
  const rota = '/estudos/4242/avancado/funding/90';
  assert.deepEqual(x.desligou, { corpos: [[rota, { ativo: false }]], taxa: 15, botao: 'ligado', indicadores: null });
  assert.deepEqual(x.ligou, { corpos: [[rota, { ativo: true }]], taxa: 15, botao: 'ligado', previa: true });
});

test('Financiamento à produção: campo apagado fica por salvar, com aviso, e os outros gravam', opcoes, async () => {
  const x = await medir('salvar-alteracoes-funding');
  assert.deepEqual(x.apagado, {
    aviso: 'erro: Não foi salvo: Financiamento à produção, Exposição mín. p/ liberação (informe um percentual entre 0 e 100). As outras alterações foram salvas.',
    corpos: [['/estudos/4242/avancado/funding/90', { taxa_anual: 15 }]], exposicao: null, taxa: 15, botao: 'ligado',
  });
  assert.equal(x.consertou, 'desligado');
});

test('Financiamento à produção: leitura atrasada não devolve o valor antigo, e nada passa para outro estudo', opcoes, async () => {
  const x = await medir('salvar-alteracoes-funding');
  assert.deepEqual(x.atrasada, { taxa: 18, botao: 'desligado' });
  assert.equal(x.conciliou, 'desligado', 'o valor que já está gravado seguiu como mudança');
  assert.deepEqual(x.outro, { taxa: 9, botao: 'desligado' });
});

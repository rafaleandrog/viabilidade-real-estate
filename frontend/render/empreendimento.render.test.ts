// Render do Empreendimento no estudo Avançado (Rodada 18, fase 7): Informações
// em `urbi-grid` e Cronograma com o Gantt acima das fases. As duas provas são
// de FIAÇÃO — a ordem e o contêiner que a tela de verdade desenha — e não de
// função pura; apagar a mudança na tela deixa estes casos vermelhos.

import esquema from '../../schema.json';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { contar, declaracoesOciosas, larguraComOverflowDeDocumento, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

test('Empreendimento › Informações: com 8 imagens a faixa rola sozinha, sem a página rolar de lado', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'empreendimento-informacoes', larguras: [1360, 390] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  assert.equal(contar(a, 'corte'), 0, 'conteúdo cortado por overflow oculto' + relato(a));
  for (const l of [1360, 390]) {
    const m = a.extra?.[String(l)] as { titulos: string[]; rola: boolean; primeira: string; botoesDeSalvar: number } | undefined;
    assert.ok(m, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(m!.titulos, ['Imagens do projeto', 'Dados gerais', 'Projetos e links'], `os blocos, em ${l}px` + relato(a));
    assert.equal(m!.rola, true, `a faixa de imagens não rola de lado em ${l}px` + relato(a));
    assert.equal(m!.primeira, 'Perspectiva 3 (principal)', 'a principal vem primeiro' + relato(a));
    assert.equal(m!.botoesDeSalvar, 0, 'quem salva é o botão do cabeçalho do estudo' + relato(a));
  }
});

const _medidas: Record<string, Promise<any>> = {};
function medidas(caso: string): Promise<any> {
  return (_medidas[caso] ??= (async () => {
    const a = await verificarRender({ caso, larguras: [1280] });
    assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
    assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
    assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
    assert.ok(a.extra?.['1280'], '`medir()` não rodou' + relato(a));
    return a.extra['1280'];
  })());
}
const informacoes = () => medidas('informacoes-comportamento');
const lapis = () => medidas('informacoes-lapis');
const opcoes = { skip: pular ?? false };
const NOMES = (ns: number[]) => ns.map((n) => `Imagem ${n}`);

test('Informações: 8 imagens com a principal primeiro, ampliar e fechar, sem campo de envio', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.oito.nomes, ['Imagem 5 (principal)', ...NOMES([1, 2, 3, 4, 6, 7, 8])]);
  assert.equal(x.oito.imagens, 8);
  assert.equal(x.oito.enviar, 0, 'a página não envia arquivo');
  assert.deepEqual(x.ampliada, { titulo: 'Imagem 1', src: true });
  assert.equal(x.fechou, true);
});

test('Informações: os dados em leitura saem das mesmas fontes das páginas donas', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(Object.fromEntries(x.oito.dados), {
    tipo: 'Incorporação', 'terreno-origem': 'Digitado', 'terreno-nome': 'Quadra 12', 'terreno-cidade': 'Goiânia', 'terreno-area': '12.500,00 m²', 'coef-minimo': '1', 'coef-maximo': '4',
    unidades: '120', 'area-privativa': '8.560,00 m²', inicio: 'jan/2027', lancamento: 'jan/28', entrega: 'jan/30',
  });
});

test('Informações: o que muda no Data room aparece ao voltar; imagem que não carrega mostra o nome', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.depoisDoDataRoom, ['Imagem 5 (principal)', ...NOMES([1, 3, 4, 6, 7, 8, 9])]);
  assert.deepEqual(x.quebrada, { nomes: ['Imagem 1'], texto: 'Imagem indisponível Imagem 1' });
});

test('Informações: arquivos antigos de capa, render e planta continuam visíveis', opcoes, async () => {
  const { antigos } = await informacoes();
  assert.deepEqual(antigos.faixa, ['capa.jpg (principal)', 'fachada.png', 'implantacao.jpg']);
  assert.deepEqual(antigos.tabela, ['planta-tipo.pdf', 'Pasta comercial', 'mercado.pdf']);
});

test('Informações: estudo vazio mostra "—", nunca zero ou null, e o atalho abre o Data room', opcoes, async () => {
  const x = await informacoes();
  assert.equal(x.vazio.valores.length, 12);
  assert.deepEqual(x.vazio.valores.slice(1), ['Digitado', ...Array(10).fill('—')]);
  assert.match(x.vazio.imagens, /^Nenhuma imagem\./);
  assert.match(x.vazio.projetos, /^Nenhum projeto ou link\./);
  assert.equal(x.vazio.tabela, false);
  assert.deepEqual(x.atalho, { sub: 'data-room', navegou: '/detalhe/4242/empreendimento/data-room' });
});

test('Informações: cada campo só grava no clique, e voltar ao valor desliga o botão', opcoes, async () => {
  const x = await informacoes();
  for (const c of ['nome', 'matricula', 'uf', 'descricao']) assert.deepEqual(x.desfazer[c], ['ligado', 'desligado'], c);
  assert.deepEqual(x.antesDoClique, { escritas: 0, titulo: 'Residencial Aurora' });
  assert.deepEqual(x.salvo, {
    corpos: [{ nome: 'Residencial Aurora II', matricula: '45.999', uf: 'DF', descricao: 'Três torres.' }],
    titulo: 'Residencial Aurora II', botao: 'desligado',
  });
});

test('Informações: nome vazio não vai ao servidor, e a recusa dele deixa o campo por salvar', opcoes, async () => {
  const x = await informacoes();
  assert.equal(x.nomeVazio.escritas, 0);
  assert.match(x.nomeVazio.aviso, /Nome \(informe um nome/);
  assert.deepEqual([x.recusado.valor, x.recusado.botao], ['Palmas', 'ligado']);
  assert.match(x.recusado.aviso, /Descrição \(Sem permissão para editar\)/);
});

test('Informações: editar durante a gravação e trocar de estudo com gravação em voo', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.durante, { matricula: '46.000', descricao: 'Palmas', botao: 'ligado' });
  assert.deepEqual(x.troca, { matricula: '99.001', descricao: 'Anápolis', botao: 'desligado' });
});

test('Informações: renomear pelo lápis vence o nome digitado e não mexe no resto', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.lapis, { nome: 'Nome do lápis', descricao: 'Catalão', botao: 'ligado' });
  assert.deepEqual(x.soONome, { nome: 'Segundo lápis', botao: 'desligado' });
  assert.deepEqual(x.emVoo, {
    nomes: ['Vai pelo botão', 'Terceiro lápis'], campo: 'Terceiro lápis', gravado: 'Terceiro lápis', botao: 'desligado',
  });
});

test('Informações: salvar o Cronograma com a página aberta atualiza a entrega', opcoes, async () => {
  assert.deepEqual((await informacoes()).releitura, { antes: 'jan/30', depois: 'jul/30' });
});

test('Informações: o terreno é lido; "Alterar terreno" abre os campos e grava pelo mesmo botão', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.fechado, { cartao: false, numeros: 0 });
  assert.deepEqual(x.alterando, {
    area: '13.000,00 m²', rotulo: 'Área do terreno (por salvar)', botao: 'ligado',
    numeros: ['Área do terreno', 'Coeficiente mínimo', 'Coeficiente máximo'],
  });
  assert.deepEqual(x.alterado, { corpo: { terreno_manual_area: 13000 }, area: '13.000,00 m²', rotulo: 'Área do terreno' });
});

test('Informações: imóveis do Núcleo (nenhum e dois) e Loteamento sem coeficientes', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.nucleo, {
    nenhum: { area: '—', editavel: false, itens: 0, nome: null, cidade: '—', imoveis: '—', origem: 'Real', rascunho: true, aberto: true, campoCidade: false },
    dois: { area: '1.000,00 m²', editavel: false, itens: 2, nome: null, cidade: 'Cidade A/DF, Cidade B/GO', imoveis: 'Q11-L01, Q12-L01', origem: 'Real', rascunho: true, aberto: true, campoCidade: false },
  });
  assert.deepEqual(x.loteamento, { tipo: 'Loteamento', coef: [null, null] });
});

test('Informações: quem só lê não tem campos, e o Preliminar não lê nem desenha nada', opcoes, async () => {
  const x = await informacoes();
  assert.deepEqual(x.leitura, {
    campos: 0, alterar: false, botao: 'ausente', valores: ['Residencial Aurora', '45.210', 'Goiânia', 'GO'],
  });
  assert.deepEqual(x.preliminar, { conteudo: 0, pedidos: 0, escritas: 0 });
});

test('Lápis do nome: a falha devolvida ou lançada mostra o motivo e não mexe no nome nem no digitado', opcoes, async () => {
  const { falha, igual } = await lapis();
  const esperado = { motivo: true, titulo: 'Residencial Aurora', campo: 'Digitado', botao: 'ligado', avisos: 0 };
  assert.deepEqual(falha, { devolvido: esperado, lancado: esperado });
  assert.deepEqual(igual, { escritas: 0, aberta: false, campo: 'Digitado', botao: 'ligado' }, 'nome igual ao gravado');
});

test('Lápis do nome: "Salvar alterações" espera a resposta dele, e o digitado depois do clique fica', opcoes, async () => {
  const x = await lapis();
  assert.deepEqual(x.ordem, {
    antesDaResposta: 1, corpos: [{ nome: 'Do lápis' }, { descricao: 'Catalão' }], titulo: 'Do lápis', gravado: 'Do lápis',
  });
  assert.deepEqual(x.depois, { campo: 'Digitado depois', botao: 'ligado' });
});

test('Lápis do nome: trocar de estudo fecha a janela, e a resposta que chega depois não toca o outro', opcoes, async () => {
  const x = await lapis();
  assert.deepEqual(x.aberta, { abriu: true, aindaAberta: false });
  assert.deepEqual(x.voo, { titulo: 'Estudo B', janela: true, emB: [], A: 'A renomeado', B: 'Estudo B' });
});

test('Informações: a UF do cabeçalho é a gravada', opcoes, async () => {
  const [antes, pendente, salva] = (await lapis()).uf;
  assert.match(antes, /GO/);
  assert.equal(pendente, antes);
  assert.match(salva, /DF/);
});

test('Informações: texto maior que a coluna não vai ao servidor; no limite, vai', opcoes, async () => {
  const { limite } = await lapis();
  for (const [c, rotulo] of [['matricula', 'Matrícula'], ['terreno_manual_cidade', 'Cidade do terreno'], ['terreno_manual_nome', 'Nome do terreno']]) {
    const max = (esquema as any).tabelas.estudos.colunas[c].limite;
    assert.deepEqual([limite[c].escritas, limite[c].botao, limite[c].gravou], [0, 'ligado', max], c);
    assert.match(limite[c].aviso, new RegExp(`${rotulo} \\(use até ${max} caracteres\\)`));
  }
});

test('Informações: estudo lido sem a coluna da cidade mostra "—" e salva os outros', opcoes, async () => {
  assert.deepEqual((await lapis()).semColuna, { vazia: '—', corpos: [{ matricula: '46.001' }], botao: 'desligado' });
});

test('Informações: terreno digitado tem cidade; o do módulo mostra os imóveis, e a falha dele aparece em texto', opcoes, async () => {
  const { terreno, imoveis } = await lapis();
  // Um ilegível não apaga o nome do outro, e a resposta de outro estudo não entra neste.
  assert.deepEqual(imoveis, { parcial: 'Q11-L01, #12', deOutro: 'Q11-L01, #12' });
  const digitado = {
    nome: 'Quadra 12', imoveis: null, cidade: 'Goiânia', area: '12.500,00 m²', campoCidade: true, aviso: false,
    porSalvar: ['Anápolis', 'ligado', 0], corpos: [{ terreno_manual_cidade: 'Anápolis' }],
  };
  // A cidade vem do cadastro do app: continua à vista com o módulo recusando ou fora do ar.
  const real = (imoveis: string, area: string, aviso = false) => ({ nome: null, imoveis, cidade: area === '500,00 m²' ? 'Cidade A/DF' : 'Cidade A/DF, Cidade B/GO', area, campoCidade: false, aviso });
  const NAO_LIDO = 'não foi possível ler';
  assert.deepEqual(terreno, {
    'incorporacao-digitado': digitado, 'loteamento-digitado': digitado,
    'incorporacao-modulo': real('Q11-L01, Q12-L01', '1.000,00 m²'), 'loteamento-modulo': real('Q11-L01', '500,00 m²'),
    'incorporacao-recusa': real(NAO_LIDO, '1.000,00 m²', true), 'loteamento-recusa': real(NAO_LIDO, '500,00 m²', true),
    'incorporacao-cai': real(NAO_LIDO, '1.000,00 m²', true), 'loteamento-cai': real(NAO_LIDO, '500,00 m²', true),
  });
});

test('Informações: soma dos imóveis divergente avisa e refaz sem abrir "Alterar terreno"; quem só lê não refaz', opcoes, async () => {
  assert.deepEqual((await lapis()).soma, {
    rascunho: { editavel: false, aviso: true, botoes: ['Atualizar do terreno', 'Ver em Terrenos', 'Ver em Terrenos'] },
    aprovado: { editavel: false, aviso: false, botoes: ['Ver em Terrenos', 'Ver em Terrenos'] },
  });
});

test('Informações: mais de uma principal ou nenhuma, nome hostil e fontes do Apelo com e sem endereço', opcoes, async () => {
  const x = await lapis();
  assert.deepEqual(x.varias, ['Imagem 2 (principal)', 'Imagem 4 (principal)', 'Imagem 1', 'Imagem 3']);
  assert.deepEqual(x.nenhuma, ['Imagem 1', 'Imagem 2']);
  assert.deepEqual(x.nomeHostil, { legenda: '<img src=x onerror=alert(1)>.png', imagens: 1 });
  assert.deepEqual(x.apelo, [['Abrir', 1], ['Arquivo indisponível', 0], ['Não abriu agora', 0]]);
  assert.deepEqual(x.releituraApelo, [false, true, 3, false, 3], 'releitura que falha é dita, e a que dá certo tira o aviso');
});

test('Empreendimento › Cronograma: o Gantt fica entre a data de início e as fases, e redesenha com o rascunho', { skip: pular ?? false }, async () => {
  const a = await verificarRender({ caso: 'empreendimento-cronograma', larguras: [1360, 390] });
  assert.equal(a.montagem?.assentou, true, 'o Lit não assentou antes da medição' + relato(a));
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro durante a montagem' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], 'prop que o stub não reproduz, em uso e não declarada' + relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], 'declaração ociosa em aceitaNaoReproduzido' + relato(a));
  assert.deepEqual(larguraComOverflowDeDocumento(a), [], 'o documento rolou na horizontal' + relato(a));
  for (const l of [1360, 390]) {
    const m = a.extra?.[String(l)] as
      | { ordem: string[]; ganttAntesDaTabela: boolean; ganttAntes: string; ganttDepois: string; ganttDepoisFase: string; larguraData: number }
      | undefined;
    assert.ok(m, `o caso não devolveu a medida extra em ${l}px` + relato(a));
    assert.deepEqual(m!.ordem, ['params', 'gantt', 'fases', 'adicionar'],
      `ordem do cartão em ${l}px: data e Pré-lançamento, Gantt, fases` + relato(a));
    assert.ok(m!.larguraData >= 220, `o asterisco de "Data de início do projeto" cai sozinho na linha de baixo em ${l}px` + relato(a));
    assert.equal(m!.ganttAntesDaTabela, true, 'o Gantt vem antes das fases' + relato(a));
    assert.ok(m!.ganttAntes.length > 0, 'o Gantt foi desenhado' + relato(a));
    assert.notEqual(m!.ganttAntes, m!.ganttDepois,
      `o Gantt não redesenhou ao mudar uma duração no rascunho, em ${l}px` + relato(a));
    assert.notEqual(m!.ganttDepois, m!.ganttDepoisFase,
      `o Gantt não redesenhou ao mudar a duração de uma fase customizada no rascunho, em ${l}px` + relato(a));
  }
});

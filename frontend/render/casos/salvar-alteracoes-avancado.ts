// Caso de render: o "Salvar alterações" no estudo Avançado, do primeiro campo ao
// aviso. `viab-tela-estudo` de verdade, com dois estudos num servidor que guarda o
// que recebe; cada passo digita nos campos das telas e lê o botão do cabeçalho.
//
// O que cada bloco de `medir()` prova está no nome da chave que ele devolve; as
// asserções moram em `salvar-alteracoes.render.test.ts`.

import '../../tela-estudo.js';
import { cascaDe, esperarAte, lerFaixa, pausa } from './faixa-apoio.js';
import {
  abrir, achar, assentar, botaoSalvar, clicarSalvar, digitarNumero, emitir, estadoDoBotao, estudoAvancado, montarTela,
  patches, pergunta, repintarAbas, responder, servidor, type Servidor,
} from './salvar-apoio.js';

const A = 4242;
const B = 4243;
let el: any;
let s: Servidor;

const dentro = (tela: string, seletor: string) => achar(achar(el.shadowRoot, tela)?.shadowRoot, seletor);
const matricula = () => dentro('viab-empreendimento-info', '.campo.matricula urbi-input');
const coefMaximo = () => dentro('viab-empreendimento-info', 'viab-num[label="Coeficiente máximo"]');
const doCrono = (rotulo: string) => dentro('viab-fluxo-cronograma', `viab-num[rotulo-acessivel="${rotulo}"]`);
const juros = () => dentro('viab-tela-financeiro', 'viab-num[label="Juros de tabela"]');
const aliquota = () => achar(el.shadowRoot, '.ret-box viab-num');
const corpos = (desde: number) => patches(s).slice(desde).map((e) => [e.rota, e.corpo]);

export const caso = {
  nome: 'salvar-alteracoes-avancado',
  exigir: [{ seletor: '.salvar-alteracoes', minimo: 1 }, { seletor: 'viab-empreendimento-info', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado', 'urbi-botao.icone',
    'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-input.label', 'urbi-linha.alinhar', 'urbi-linha.quebrar', 'urbi-input-data.label',
    'urbi-input-data.obrigatorio', 'urbi-input.placeholder', 'urbi-kpi.formato', 'urbi-kpi.variante',
    'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo', 'urbi-textarea.label',  
    'urbi-textarea.rows',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({
      [A]: estudoAvancado(A),
      [B]: estudoAvancado(B, { nome: 'Parque das Águas', matricula: '99.001', coef_aproveitamento_maximo: '2.00' }),
    });
    el = await montarTela(raiz, A, 'empreendimento', 'informacoes');
    await esperarAte(() => (lerFaixa(cascaDe(el)).valores.resultado ?? '—') !== '—');
  },
  async medir() {
    const faixa = () => lerFaixa(cascaDe(el)).valores.resultado;

    // Abrir todas as páginas sem mexer.
    const abrirSemMexer: Record<string, string> = {};
    for (const [aba, sub] of [
      ['resumo'], ['empreendimento', 'informacoes'], ['empreendimento', 'cronograma'], ['empreendimento', 'tipologias'],
      ['empreendimento', 'data-room'], ['viabilidade', 'receitas'], ['viabilidade', 'financeiro'], ['custos', 'terreno'],
      ['custos', 'financeiro'], ['funding'], ['resultados'], ['cenarios'],
    ]) {
      await abrir(el, aba, sub);
      await pausa(30);
      abrirSemMexer[`${aba}/${sub ?? ''}`] = estadoDoBotao(el);
    }
    const escritasSemMexer = patches(s).length;

    // Mudar, ir a Custos, voltar; desfazer à mão.
    await abrir(el, 'empreendimento', 'informacoes');
    await emitir(el, matricula(), 'urbi:input-change', { valor: '45.211' });
    const mudou = estadoDoBotao(el);
    await abrir(el, 'custos', 'terreno');
    const emCustos = estadoDoBotao(el);
    await abrir(el, 'empreendimento', 'informacoes');
    const voltou = { valor: matricula().valor, botao: estadoDoBotao(el) };
    await emitir(el, matricula(), 'urbi:input-change', { valor: '45.210' });
    const desfez = estadoDoBotao(el);

    // Um campo em cada tela que adotou a base; nada é gravado antes do clique.
    const faixaAntes = faixa();
    dentro('viab-empreendimento-info', '.alterar-terreno').click();
    await assentar(el);
    await digitarNumero(el, coefMaximo(), '3,5');
    const telas: Record<string, unknown> = { info: [coefMaximo().valor, estadoDoBotao(el)] };
    await digitarNumero(el, coefMaximo(), '4');
    telas.infoDesfeito = estadoDoBotao(el);
    await digitarNumero(el, coefMaximo(), '3,5');
    await abrir(el, 'empreendimento', 'cronograma');
    await esperarAte(() => !!doCrono('Duração de Obra'));
    const periodoDaObra = () => (doCrono('Duração de Obra').closest('tr').querySelector('.periodo').textContent ?? '').trim();
    const periodoAntes = periodoDaObra();
    await digitarNumero(el, doCrono('Duração de Obra'), '30');
    await digitarNumero(el, doCrono('Início de Clube'), '16');
    telas.cronograma = [doCrono('Duração de Obra').valor, doCrono('Início de Clube').valor, periodoDaObra() !== periodoAntes];
    await abrir(el, 'viabilidade', 'financeiro');
    await digitarNumero(el, juros(), '10,5');
    telas.financeiro = juros().valor;
    await abrir(el, 'custos', 'financeiro');
    await esperarAte(() => !!aliquota());
    await digitarNumero(el, aliquota(), '6');
    telas.imposto = aliquota().valor;
    await pausa(80);
    const antesDoClique = { escritas: patches(s).length, faixaParada: faixa() === faixaAntes };

    // Uma das gravações recebe 500, com clique duplo e uma edição no meio.
    let soltar = () => {};
    const porta = new Promise<void>((ok) => { soltar = ok; });
    s.segurar = (m, rota) => (m === 'PATCH' && rota === `/estudos/${A}` ? porta : undefined);
    s.recusar = (e) => (e.rota.endsWith('/cronograma') ? { erro: 'ERRO_INTERNO', mensagem: 'Erro interno do servidor' } : undefined);
    const avisosAntes = s.avisos.length;
    botaoSalvar(el).click();
    botaoSalvar(el).click();
    await assentar(el, 2);
    const gravando = estadoDoBotao(el);
    await digitarNumero(el, aliquota(), '5');
    soltar();
    await esperarAte(() => s.avisos.length > avisosAntes);
    await esperarAte(() => faixa() !== faixaAntes);
    await assentar(el);
    const falhaParcial = {
      gravando, corpos: corpos(0), avisos: s.avisos.slice(avisosAntes), botao: estadoDoBotao(el),
      editadoNoMeio: aliquota().valor, faixaMudou: faixa() !== faixaAntes,
    };
    await abrir(el, 'empreendimento', 'cronograma');
    await esperarAte(() => !!doCrono('Duração de Obra'));
    const depoisDaFalha = { obra: doCrono('Duração de Obra').valor, clube: doCrono('Início de Clube').valor };

    // O segundo clique grava o que sobrou.
    s.recusar = () => undefined;
    s.segurar = () => undefined;
    const marca = patches(s).length;
    const avisoSucesso = await clicarSalvar(el, s);
    const segundaVez = { aviso: avisoSucesso, corpos: corpos(marca), botao: estadoDoBotao(el), obra: doCrono('Duração de Obra').valor };

    // A data de início e o Pré-lançamento.
    const marcaParametros = patches(s).length;
    await emitir(el, dentro('viab-fluxo-cronograma', 'urbi-input-data'), 'urbi:input-data-change', { valor: '2027-03-01' });
    await emitir(el, dentro('viab-fluxo-cronograma', 'urbi-checkbox'), 'urbi:checkbox-change', { marcado: false });
    const parametrosAntes = { botao: estadoDoBotao(el), escritas: patches(s).length - marcaParametros };
    await clicarSalvar(el, s);
    const parametros = { antes: parametrosAntes, corpos: corpos(marcaParametros), botao: estadoDoBotao(el) };

    // Remover a fase que tinha mudança pendente, por aqui.
    await digitarNumero(el, doCrono('Início de Clube'), '18');
    const antesDeRemover = estadoDoBotao(el);
    const avisosRemocao = s.avisos.length;
    doCrono('Início de Clube').closest('tr').querySelector('urbi-botao').click();
    await esperarAte(() => s.avisos.length > avisosRemocao);
    await assentar(el);
    const removeuAqui = { antes: antesDeRemover, depois: estadoDoBotao(el), aviso: s.avisos.at(-1), haClube: !!doCrono('Início de Clube') };

    // Outra pessoa remove a Portaria enquanto há mudança nela.
    await digitarNumero(el, doCrono('Início de Portaria'), '21');
    s.estudos.get(A).fases = [];
    await abrir(el, 'custos', 'terreno');
    await abrir(el, 'empreendimento', 'cronograma');
    await esperarAte(() => estadoDoBotao(el) === 'desligado');
    const removeuOutro = { botao: estadoDoBotao(el), aviso: s.avisos.at(-1) };

    // Reler os anexos ao voltar a Informações: a falha avisa, e a lista lida antes fica.
    s.recusarLeitura = (rota) => (rota.includes('/documentos') ? { erro: 'ERRO_INTERNO', mensagem: 'Anexos fora do ar' } : undefined);
    await abrir(el, 'empreendimento', 'informacoes');
    await pausa(30);
    const anexosFalha = {
      aviso: (dentro('viab-empreendimento-info', 'urbi-banner.falha-leitura')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      lista: dentro('viab-empreendimento-info', '.projetos urbi-tabela')?.linhas?.[0]?.nome,
    };
    s.recusarLeitura = () => undefined;

    // Exportar por um botão de dentro da página também pergunta.
    await digitarNumero(el, coefMaximo(), '3');
    await abrir(el, 'resultados');
    await esperarAte(() => !!dentro('viab-fluxo-ver', 'urbi-botao[data-acao="dossie"]'));
    const exportar: Record<string, string[]> = {};
    for (const b of dentro('viab-fluxo-ver', 'urbi-botao[data-acao="dossie"]').parentElement.querySelectorAll('urbi-botao')) {
      if (b.textContent.includes('tudo')) continue;
      b.click();
      await assentar(el);
      exportar[b.textContent.trim()] = pergunta(el);
      if (pergunta(el).length) await responder(el, 'Cancelar');
    }
    await abrir(el, 'empreendimento', 'informacoes');
    await digitarNumero(el, coefMaximo(), '3,5');

    // Trocar de ESTUDO sem recarregar, com mudança pendente no primeiro.
    await abrir(el, 'empreendimento', 'informacoes');
    await emitir(el, matricula(), 'urbi:input-change', { valor: '45.299' });
    // Os anexos aparecem em "Projetos e links"; o stub da tabela não desenha as células, então lê-se o que ela recebeu.
    const anexos = () => dentro('viab-empreendimento-info', '.projetos urbi-tabela')?.linhas?.[0]?.nome;
    const anexosNoA = anexos();
    el.estudoId = B;
    await esperarAte(() => matricula()?.valor === '99.001');
    await esperarAte(() => anexos() === `Planta do estudo ${B}`);
    await assentar(el);
    const coefLido = () => dentro('viab-empreendimento-info', '.dado.coef-maximo .valor')?.textContent;
    const noB = { matricula: matricula()?.valor, coef: coefLido(), botao: estadoDoBotao(el), anexosNoA, anexos: anexos() };
    // Uma gravação de A que ainda viaja quando a pessoa já está em B.
    el.estudoId = A;
    await esperarAte(() => matricula()?.valor === '45.299');
    await assentar(el);
    const deVolta = { matricula: matricula()?.valor, botao: estadoDoBotao(el) };
    let soltarA = () => {};
    const portaA = new Promise<void>((ok) => { soltarA = ok; });
    s.segurar = (m) => (m === 'PATCH' ? portaA : undefined);
    const marcaA = patches(s).length;
    const avisosA = s.avisos.length;
    botaoSalvar(el).click();
    await pausa(20);
    el.estudoId = B;
    await esperarAte(() => matricula()?.valor === '99.001');
    await emitir(el, matricula(), 'urbi:input-change', { valor: '99.002' });
    soltarA();
    await esperarAte(() => s.avisos.length > avisosA);
    await assentar(el);
    const atrasada = { corpos: corpos(marcaA), matricula: matricula()?.valor, titulo: el.estudo.nome, botao: estadoDoBotao(el) };
    s.segurar = () => undefined;
    await emitir(el, matricula(), 'urbi:input-change', { valor: '99.001' });
    repintarAbas(el.shadowRoot);

    return {
      abrirSemMexer, escritasSemMexer, mudou, emCustos, voltou, desfez, telas, antesDoClique, falhaParcial, depoisDaFalha,
      segundaVez, parametros, anexosFalha, exportar, removeuAqui, removeuOutro, noB, deVolta, atrasada,
    };
  },
};

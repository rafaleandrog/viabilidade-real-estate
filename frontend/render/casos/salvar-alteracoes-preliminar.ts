// Caso de render: o "Salvar alterações" no estudo Preliminar, com Premissas (campo do
// estudo) e o catálogo de Produtos (registro próprio) pendentes ao mesmo tempo.
//
// O caso avançado é `salvar-alteracoes-avancado`; o apoio dos dois, `salvar-apoio.ts`.

import '../../tela-estudo.js';
import { cascaDe, esperarAte, lerFaixa, pausa } from './faixa-apoio.js';
import {
  abrir, achar, assentar, clicarSalvar, digitarNumero, estadoDoBotao, estudoPreliminar, montarTela, patches,
  pergunta, repintarAbas, responder, servidor, type Servidor,
} from './salvar-apoio.js';

const P = 4250;
let el: any;
let s: Servidor;

const premissas = () => achar(el.shadowRoot, 'viab-tela-premissas');
const construcao = () => [...premissas().shadowRoot.querySelectorAll('div.campo-unidade')]
  .find((c: any) => /onstrução/.test(c.querySelector('.cu-rotulo')?.textContent ?? ''))?.querySelector('viab-num') as any;
const preco = () => achar(premissas()?.shadowRoot, 'viab-num[sufixo="R$/m²"][rotulo-acessivel$="Torre A"]');

async function irPara(sub: string, campo: () => any): Promise<void> {
  await abrir(el, 'premissas', sub);
  await esperarAte(() => !!premissas() && !!campo());
}

export const caso = {
  nome: 'salvar-alteracoes-preliminar',
  exigir: [{ seletor: '.salvar-alteracoes', minimo: 1 }, { seletor: 'viab-tela-premissas', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.ativo', 'urbi-badge.cor', 'urbi-badge.interativo',
    'urbi-botao.ariaLabel', 'urbi-botao.desabilitado', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo',
    'urbi-grid.gap', 'urbi-grid.min', 'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-shell-page.subtitulo',
    'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({ [P]: estudoPreliminar(P, { origem_terreno: 'nucleo', area_terreno_nucleo: 4_800 }) });
    el = await montarTela(raiz, P, 'premissas');
    await esperarAte(() => (lerFaixa(cascaDe(el)).valores.resultado ?? '—') !== '—');
  },
  async medir() {
    const faixa = () => lerFaixa(cascaDe(el)).valores.resultado;
    const abrirSemMexer: Record<string, string> = {};
    for (const [aba, sub] of [
      ['premissas', 'areas'], ['premissas', 'produtos'], ['premissas', 'custos'], ['premissas', 'permutas'],
      ['proforma'], ['graficos'], ['apelo'],
    ]) {
      await abrir(el, aba, sub);
      await pausa(30);
      abrirSemMexer[`${aba}/${sub ?? ''}`] = estadoDoBotao(el);
    }
    const escritasSemMexer = patches(s).length;

    // Um campo do estudo e um do produto.
    const faixaAntes = faixa();
    await irPara('custos', construcao);
    await digitarNumero(el, construcao(), '4200');
    await irPara('produtos', preco);
    await digitarNumero(el, preco(), '11500');
    const precoDigitado = preco().valor;
    await irPara('custos', construcao);
    const digitado = {
      construcao: construcao().valor, preco: precoDigitado, botao: estadoDoBotao(el), escritas: patches(s).length,
      faixaParada: faixa() === faixaAntes,
    };

    // Proforma lê o digitado; voltar a Premissas o reencontra.
    await abrir(el, 'proforma');
    const proforma = achar(el.shadowRoot, 'viab-tela-proforma');
    const proformaSegue = Number(proforma.estudo.custo_construcao_m2) === 4200;
    const lerDois = async () => {
      await irPara('produtos', preco);
      const p = preco().valor;
      await irPara('custos', construcao);
      return { construcao: construcao().valor, preco: p };
    };
    const voltou = await lerDois();

    // O produto recebe 500; o estudo grava.
    s.recusar = (e) => (e.rota.includes('/produtos/') ? { erro: 'ERRO_INTERNO', mensagem: 'Erro interno do servidor' } : undefined);
    const avisoParcial = await clicarSalvar(el, s);
    const pendenteDepois = { ...(await lerDois()), botao: estadoDoBotao(el) };
    s.recusar = () => undefined;
    const avisoFinal = await clicarSalvar(el, s);
    const botaoFinal = estadoDoBotao(el);
    await esperarAte(() => faixa() !== faixaAntes);
    const faixaMudou = faixa() !== faixaAntes;

    // O terreno do módulo muda de área enquanto há mudança em outro campo.
    await irPara('custos', construcao);
    await digitarNumero(el, construcao(), '4300');
    s.estudos.get(P).dados.estudo.area_terreno_nucleo = 9_000;
    await el._carregar();
    await assentar(el);
    const areaNova = { construcao: construcao().valor, area: Number(el.estudo.area_terreno_nucleo) };
    await clicarSalvar(el, s);
    const corpoAreaNova = patches(s).at(-1)!.corpo;

    // Obrigatório apagado.
    const marca = patches(s).length;
    await digitarNumero(el, construcao(), '');
    const aviso = await clicarSalvar(el, s);
    const obrigatorio = { aviso, escritas: patches(s).length - marca, botao: estadoDoBotao(el) };

    // Exportar pela Proforma pergunta; remover o produto descarta a mudança dele.
    await abrir(el, 'proforma');
    await esperarAte(() => !!achar(el.shadowRoot, 'viab-tela-proforma'));
    const exportar: Record<string, string[]> = {};
    for (const b of achar(el.shadowRoot, 'viab-tela-proforma').shadowRoot.querySelectorAll('urbi-botao')) {
      const texto = b.textContent.trim();
      if (!/Exportar|Dossiê/.test(texto)) continue;
      b.click();
      await assentar(el);
      exportar[texto] = pergunta(el);
      if (pergunta(el).length) await responder(el, 'Cancelar');
    }
    await irPara('custos', construcao);
    await digitarNumero(el, construcao(), '4300');
    await irPara('produtos', preco);
    await digitarNumero(el, preco(), '11900');
    const antesDeRemover = estadoDoBotao(el);
    premissas().confirmRemoverProduto = premissas().produtos.find((p: any) => p.nome === 'Torre A');
    await assentar(el);
    const avisosRemocao = s.avisos.length;
    [...premissas().shadowRoot.querySelectorAll('urbi-modal urbi-botao')].find((b: any) => b.textContent.trim() === 'Remover').click();
    await esperarAte(() => s.avisos.length > avisosRemocao);
    await assentar(el);
    const removeu = { antes: antesDeRemover, depois: estadoDoBotao(el), aviso: s.avisos.at(-1)?.mensagem };
    await irPara('custos', construcao);
    repintarAbas(el.shadowRoot);

    return {
      abrirSemMexer, escritasSemMexer, digitado, voltou, proformaSegue, avisoParcial, pendenteDepois, avisoFinal, botaoFinal,
      faixaMudou, areaNova, corpoAreaNova, obrigatorio, exportar, removeu,
    };
  },
};

// Abrir Custos não grava nada em estudo que já tem linhas, e a tela mostra o mês e a
// duração que o cálculo usa (#1157). Quem edita, quem só lê, Incorporação e Loteamento.
import '../../tela-avancado.js';
import { calcularFluxo } from '../../fluxo-caixa-motor.js';
import { ESTUDO_AVANCADO } from '../../fixtures/estudo-avancado-respostas.js';
import { CRONO, DATA_INICIO, RECEITAS } from './dados.js';
import { assentar, celula, CONSTRUCAO_DA_API, LINHAS, montarCustos, pausa, servidorGravacao, texto } from './gravacao-apoio.js';

const tirDe = (custos: any[]) => calcularFluxo({
  dataInicio: DATA_INICIO, taxaDescontoAa: 12, cronograma: CRONO, linhasReceita: RECEITAS, linhasCusto: custos, curvas: [],
  areaTerreno: 4800, jurosTabelaAaEstudo: 0, ret: { modo: 'ret', pct: 4 } as any,
}).tir;

export const caso = {
  nome: 'custos-abrir',
  exigir: [{ seletor: 'viab-fluxo-custos', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-linha.justificar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio',
    'urbi-tabela.responsivo',
    'urbi-grafico-area.categorias',
    'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
    'urbi-grafico-area.series',
    'urbi-grafico-colunas.categorias',
    'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-colunas.series',
    'urbi-icone.classe',
    'urbi-select.label',
    'urbi-select.opcoes',
  ],
  async montar(raiz: HTMLElement) { servidorGravacao(); await montarCustos(raiz, 'obra'); },
  async medir(raiz: HTMLElement) {
    const semSeedCompleto = [...CONSTRUCAO_DA_API, LINHAS[0]];
    const escritas: Record<string, string[]> = {};
    const abrir = async (nome: string, custos: any[], mudancas: Record<string, any>, props: Record<string, any>) => {
      const s = servidorGravacao(custos, undefined, mudancas);
      const caixa = document.createElement('div');
      raiz.appendChild(caixa);
      // As cinco sub-abas montadas juntas, como a página de Custos as mantém.
      const telas = await Promise.all(['terreno', 'obra', 'diretos', 'indireto', 'financeiro'].map((g) => montarCustos(caixa, g, props)));
      await pausa(80);
      escritas[nome] = s.escritas().map((p) => `${p.metodo} ${p.rota} ${JSON.stringify(p.corpo)}`);
      return { s, caixa, telas };
    };
    for (const tipo of ['incorporacao', 'loteamento']) {
      const estudo = { ...ESTUDO_AVANCADO, tipo_empreendimento: tipo };
      (await abrir(`${tipo}, edita`, semSeedCompleto, estudo, { estudo })).caixa.remove();
      (await abrir(`${tipo}, só lê`, semSeedCompleto, estudo, { estudo, editavel: false })).caixa.remove();
      (await abrir(`${tipo}, só lê, sem linhas`, [], estudo, { estudo, editavel: false })).caixa.remove();
      (await abrir(`${tipo}, estudo novo`, [], estudo, { estudo })).caixa.remove();
    }
    const { s, telas } = await abrir('medida', semSeedCompleto, {}, {});
    const obra = telas[1];
    await assentar(obra);
    const naTela = async (id: number) => {
      const campo = async (col: string) => {
        const c = await celula(obra, id, col);
        const v = c.querySelector('viab-num, urbi-select') as any;
        return v ? v.valor : texto(c);
      };
      return { cronograma: await campo('cronograma'), inicio: await campo('inicio'), duracao: await campo('duracao') };
    };
    const api = [await naTela(20), await naTela(21)];
    const alinhada = await montarCustos((() => { servidorGravacao(); const d = document.createElement('div'); raiz.appendChild(d); return d; })(), 'obra');
    const c = await celula(alinhada, 2, 'cronograma');
    return {
      escritas, api, tirAntes: tirDe(semSeedCompleto), tirDepois: tirDe(s.custos),
      ancorada: { seletor: !!c.querySelector('urbi-select'), texto: texto(c), inicio: texto(await celula(alinhada, 2, 'inicio')), duracao: texto(await celula(alinhada, 2, 'duracao')) },
    };
  },
};

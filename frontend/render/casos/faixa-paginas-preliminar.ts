// Caso de render: a faixa de indicadores nas quatro páginas do estudo Preliminar,
// e o que a faz mudar.
//
// `viab-tela-estudo` de verdade, carregando pela API do caso. Depois de medir as
// páginas, a sonda:
//   1. digita outro custo em Premissas: a faixa NÃO muda (mostra o que está salvo),
//      embora Gráficos e a barra já usem o rascunho;
//   2. salva: a faixa muda sem recarregar a tela;
//   3. avisa um catálogo de Produtos novo, como Premissas faz ao gravar: ela muda;
//   4. avisa o catálogo vazio: "—" com o motivo, nunca zero;
//   5. com a leitura dos produtos falhando, sai da página e volta: "—" com o motivo.
//
// Apagar a faixa em `tela-preliminar.ts`, a escuta de `viab:produtos-alterados`, ou
// calcular a faixa sobre `estudo` em vez de `estudoSalvo` deixa este caso vermelho.

import '../../tela-estudo.js';
import { ESTUDO, PRODUTOS } from './dados.js';
import { botaoSalvar } from './salvar-apoio.js';
import { cascaDe, esperarAte, lerFaixa, medirPaginas, montarEstudo, pausa } from './faixa-apoio.js';

let el: any;
let produtosFalham = false;

export const caso = {
  nome: 'faixa-paginas-preliminar',
  exigir: [{ seletor: 'urbi-hospedeiro.faixa-indicadores urbi-kpi', minimo: 2 }],
  async montar(raiz: HTMLElement): Promise<void> {
    produtosFalham = false;
    const estudo = { ...ESTUDO, nome_exibicao: 'INC - Render Check', nivel_analise: 'preliminar', status: 'rascunho', _permissao: { podeEditar: true, funcao: 'editor' } };
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
      if ((opcoes.method ?? 'GET') !== 'GET') return { ...estudo, ...JSON.parse(opcoes.body ?? '{}') };
      if (rota === `/estudos/${ESTUDO.id}`) return structuredClone(estudo);
      if (rota.includes('/preliminar/produtos')) return produtosFalham ? { erro: 'FALHA', mensagem: 'falhou' } : { dados: structuredClone(PRODUTOS) };
      if (rota.endsWith('/config')) return { parametros: { aliquota_ret_pct: 4 } };
      if (rota.includes('/analise-mercado')) return { analise: null, regiao: null };
      return { dados: [] };
    };
    el = await montarEstudo(raiz, ESTUDO.id, 'premissas');
  },
  async medir() {
    const paginas = await medirPaginas(el, ['premissas', 'proforma', 'graficos', 'apelo']);
    const casca = cascaDe(el);
    const ler = () => lerFaixa(casca);
    const premissas = () => casca.shadowRoot.querySelector('viab-tela-premissas') as any;
    await esperarAte(() => premissas()?.form?.custo_construcao_m2 != null);
    const antes = ler();

    premissas()._set('custo_construcao_m2', 5_000);
    await pausa(60);
    const digitado = ler();
    const rascunhoChegou = Number(el.estudo.custo_construcao_m2) === 5_000;
    botaoSalvar(el).click();
    await esperarAte(() => ler().valores.resultado !== antes.valores.resultado);
    const salvo = ler();

    const avisar = (produtos: any[]) => premissas().dispatchEvent(new CustomEvent('viab:produtos-alterados', { detail: { produtos }, bubbles: true, composed: true }));
    avisar([{ ...PRODUTOS[0], preco_venda_m2: 13_000 }]);
    await esperarAte(() => ler().valores.resultado !== salvo.valores.resultado);
    const produtoNovo = ler();
    avisar([]);
    await esperarAte(() => ler().valores.resultado === '—');
    const catalogoVazio = ler();

    produtosFalham = true;
    el.aba = 'graficos';
    await esperarAte(() => /Não foi possível/.test(ler().dicas.resultado));
    const leituraFalhou = ler();
    produtosFalham = false;
    el.aba = 'proforma';
    await esperarAte(() => ler().valores.resultado !== '—');
    const recuperou = ler();
    el.aba = 'premissas';
    await pausa(60);
    const barra = casca.shadowRoot.querySelector('urbi-abas.etapas');
    barra.ativa = barra.ativa;
    return { paginas, antes, digitado, rascunhoChegou, salvo, produtoNovo, catalogoVazio, leituraFalhou, recuperou, mesmaCasca: cascaDe(el) === casca };
  },
};

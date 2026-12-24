// Caso de render: #1144 — em estudo só leitura, toda caixa de seleção de
// Tipologias e de Custos sai desabilitada, como os campos vizinhos.
//
// A prova é de FIAÇÃO e tem controle: a mesma medida com `editavel: true` não
// pode achar nenhuma desabilitada (senão "todas desabilitadas" seria vácuo).
// As colunas de Custos vivem dentro de `urbi-tabela`, que o stub não desenha:
// o caso chama o `render` de cada coluna da própria tela, como em
// `custos-permuta-fisica.ts`, para cada linha que abre uma variante de seletor.

import { render } from 'lit';
import '../../tela-empreendimento-tipologias.js';
import '../../tela-fluxo-custos.js';
import { forcarEstado } from './dados.js';

const TIPOLOGIAS = [
  { id: 11, nome: 'Studio', tipo_unidade: 'apartamento', quantidade: 10, area_privativa_m2: 30 },
];

function linha(id: number, grupo: string, categoria: string, extra: Record<string, unknown> = {}) {
  return {
    id, estudo_id: 1, grupo, categoria, subcategoria: null,
    orcamento_valor: 1000, orcamento_valor_canonico: null, orcamento_unidade: 'rs',
    cronograma_evento: 'customizado', fase_ancora_id: null, inicio_mes: 0, duracao_meses: 1,
    ordem: 0, distribuicao_modo: 'fixo', curva_id: null,
    permuta_tipologia_id: null, permuta_quantidade: 0,
    permuta_financeira_deduzir_imposto: false, permuta_financeira_deduzir_corretagem: false,
    ...extra,
  };
}

// Uma linha por variante de seletor; `colunas` diz quais colunas a variante tem
// de desenhar com `urbi-select`.
const VARIANTES = [
  { nome: 'preco', grupo: 'terreno', linha: linha(1, 'terreno', 'Preço'), colunas: ['categoria', 'subcategoria', 'distribuicao', 'cronograma'] },
  { nome: 'permuta-fisica', grupo: 'terreno', linha: linha(2, 'terreno', 'Preço', { subcategoria: 'Permuta física' }), colunas: ['categoria', 'subcategoria', 'orcamento'] },
  { nome: 'permuta-financeira', grupo: 'terreno', linha: linha(4, 'terreno', 'Preço', { subcategoria: 'Permuta financeira', orcamento_unidade: 'pct_vgv' }), colunas: ['categoria', 'subcategoria', 'distribuicao'] },
  { nome: 'generica', grupo: 'diretos', linha: linha(3, 'diretos', 'Marketing & Publicidade'), colunas: ['categoria', 'distribuicao', 'cronograma'] },
];

export interface MedidaSoLeitura {
  /** Caixas de Tipologias (Tipo) e de Custos, como `onde:desabilitado`. */
  leitura: { onde: string; desabilitado: boolean }[];
  edicao: { onde: string; desabilitado: boolean }[];
  /** Selos de unidade do Orçamento da linha genérica: quantos, quantos clicáveis, quantos em destaque e o rótulo do que se anuncia em uso. */
  selosLeitura: { total: number; clicaveis: number; destaque: number; emUso: string[] };
  selosEdicao: { total: number; clicaveis: number; destaque: number; emUso: string[] };
}

export const caso = {
  nome: 'selects-so-leitura',
  exigir: [
    { seletor: 'table.tip urbi-select', minimo: 1 },
    { seletor: 'urbi-card', minimo: 2 },
  ],
  // Medidas na primeira execução: o caso só lê atributo, não layout.
  aceitaNaoReproduzido: [
    'urbi-banner.variante',
    'urbi-botao.ariaLabel',
    'urbi-botao.desabilitado',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-card.titulo',
    'urbi-grid.min',
    'urbi-input.placeholder',
    'urbi-linha.justificar',
    'urbi-prosa.inline',
    'urbi-prosa.papel',
    'urbi-select.opcoes',
    'urbi-tabela.colunas',
    'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio',
    'urbi-tabela.responsivo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const tip = document.createElement('viab-empreendimento-tipologias') as any;
    const custos = document.createElement('viab-fluxo-custos') as any;
    forcarEstado(tip, {
      estudo: { tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado' },
      editavel: false, carregando: false, tipologiasSalvas: TIPOLOGIAS,
    });
    forcarEstado(custos, {
      estudo: { nivel_analise: 'avancado', tipo_empreendimento: 'incorporacao' },
      editavel: false, grupo: 'terreno', carregando: false, carregado: true,
      custosSalvos: VARIANTES.map((v) => v.linha), tipologiasCatalogo: TIPOLOGIAS,
      curvas: [], fasesCronograma: [], crono: [],
    });
    raiz.appendChild(tip);
    raiz.appendChild(custos);
    await tip.updateComplete;
    await custos.updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<MedidaSoLeitura> {
    const tip = raiz.querySelector('viab-empreendimento-tipologias')! as any;
    const tela = raiz.querySelector('viab-fluxo-custos')! as any;
    const medirCom = async (editavel: boolean) => {
      tip.editavel = editavel;
      tela.editavel = editavel;
      await tip.updateComplete;
      await tela.updateComplete;
      const achadas: { onde: string; desabilitado: boolean }[] = [];
      const colher = (onde: string, raizDom: ParentNode) => {
        raizDom.querySelectorAll('urbi-select, urbi-checkbox').forEach((el) => {
          achadas.push({ onde, desabilitado: el.hasAttribute('desabilitado') });
        });
      };
      colher('tipologias:tipo', tip.shadowRoot);
      for (const v of VARIANTES) {
        const colunas = tela._colunas({ id: v.grupo, titulo: '', subtitulo: '', eventoPadrao: 'planejamento' });
        for (const id of v.colunas) {
          const alvo = document.createElement('div');
          render(colunas.find((c: any) => c.id === id).render(v.linha), alvo);
          colher(`${v.nome}:${id}`, alvo);
        }
      }
      // O seletor de regime do imposto vive fora da tabela, só no grupo Financeiro.
      tela.grupo = 'financeiro';
      await tela.updateComplete;
      colher('financeiro:imposto', tela.shadowRoot.querySelector('.ret-box'));
      tela.grupo = 'terreno';
      await tela.updateComplete;
      return achadas;
    };
    const selos = async (editavel: boolean) => {
      tela.editavel = editavel;
      await tela.updateComplete;
      const v = VARIANTES.find((x) => x.nome === 'generica')!;
      const alvo = document.createElement('div');
      render(tela._colunas({ id: v.grupo, titulo: '', subtitulo: '', eventoPadrao: 'planejamento' })
        .find((c: any) => c.id === 'orcamento').render(v.linha), alvo);
      const lista = [...alvo.querySelectorAll('.orc-badges urbi-badge')];
      return {
        total: lista.length,
        clicaveis: lista.filter((b) => b.hasAttribute('interativo')).length,
        destaque: lista.filter((b) => b.getAttribute('cor') === 'info').length,
        emUso: lista.filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.textContent!.trim()),
      };
    };
    const leitura = await medirCom(false);
    const edicao = await medirCom(true);
    return { leitura, edicao, selosLeitura: await selos(false), selosEdicao: await selos(true) };
  },
};

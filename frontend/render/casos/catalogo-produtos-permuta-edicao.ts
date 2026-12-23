// Caso de render: a EDIÇÃO de unidades e de unidades permutadas no catálogo de
// Produtos (`frontend/tela-premissas.ts:_linhaProduto`).
//
// Mede FIAÇÃO: `dadosEdicaoUnidades` e `dadosEdicaoUnidadesPermutadas` são puras
// e testadas, mas o que vai para a API é o que o handler do template pôs no rascunho. Trocar
// o handler de Unidades por `{ unidades: valor }` (sem levar as permutadas) ou o de
// Permutadas por `{ unidades_permutadas: valor }` (sem o teto) deixa a suíte de
// lógica pura verde e derruba a `medir()` lida pelo teste.

import '../../tela-premissas.js';
import { gravarRascunho } from '../../rascunho-gravacao.js';
import { ESTUDO, forcarEstado } from './dados.js';

const PRODUTOS = [
  { id: 1, nome: 'Apto', ordem: 0, tipo: 'residencial', area_media_m2: 60, preco_venda_m2: 11_000, unidades: 40, unidades_permutadas: 4 },
];

export interface MedidaEdicaoPermuta {
  /** Pedidos de escrita antes de gravar: nenhum. */
  antesDeGravar: number;
  /** Permutadas mostradas logo depois de baixar as unidades. */
  permutadasNaTela: number | null;
  /** Corpos dos PATCH enviados ao gravar, na ordem. */
  patches: Array<Record<string, any>>;
}

export const caso = {
  nome: 'catalogo-produtos-permuta-edicao',
  exigir: [
    { seletor: 'table.prod tbody td.num viab-num.u-permutadas', minimo: 1 },
  ],
  aceitaNaoReproduzido: [
    'urbi-botao.ariaLabel',
    'urbi-card.titulo',
    'urbi-select.opcoes',
    'urbi-input.placeholder',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-botao.variante',
    'urbi-kpi.variante',
    'urbi-banner.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const patches: Array<Record<string, any>> = [];
    (globalThis as any).__patchesProdutos = patches;
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes?: any) => {
      if (rota.includes('/preliminar/produtos')) {
        if (opcoes?.method === 'PATCH') { patches.push(JSON.parse(opcoes.body)); return {}; }
        return { dados: PRODUTOS };
      }
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-premissas');
    forcarEstado(el, {
      estudo: { ...ESTUDO, tipo_empreendimento: 'incorporacao', area_pvt_r_fechada: 2400, area_pvt_nr_fechada: 400 },
      secao: 'produtos',
      editavel: true,
      benchmarks: [],
      produtos: PRODUTOS.map((p) => ({ ...p })),
      aliquotaRet: 4,
    });
    raiz.appendChild(el);
    await (el as any).updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<MedidaEdicaoPermuta> {
    const tela = raiz.querySelector('viab-tela-premissas')! as any;
    const linha = () => tela.shadowRoot!.querySelector('table.prod tbody tr') as HTMLElement;
    const digitar = async (seletor: string, valor: number | null) => {
      linha().querySelector(seletor)!.dispatchEvent(
        new CustomEvent('urbi:input-numero-change', { detail: { valor }, bubbles: true, composed: true }));
      await tela.updateComplete;
      await new Promise((r) => setTimeout(r, 0));
    };
    // `unidades` 40 → 3, abaixo das 4 permutadas: as permutadas descem junto.
    const patches = (globalThis as any).__patchesProdutos as Array<Record<string, any>>;
    const gravar = () => gravarRascunho(tela.rascunho, tela.estudo);
    await digitar('td.num viab-num:not(.u-permutadas)[casas-decimais="0"]', 3);
    const antesDeGravar = patches.length;
    const permutadasNaTela = (linha().querySelector('viab-num.u-permutadas') as any).valor;
    await gravar();
    // Sobe para 5 unidades e digita 99 permutadas: cortadas no teto.
    await digitar('td.num viab-num:not(.u-permutadas)[casas-decimais="0"]', 5);
    await digitar('viab-num.u-permutadas', 99);
    await gravar();
    return { antesDeGravar, permutadasNaTela, patches };
  },
};

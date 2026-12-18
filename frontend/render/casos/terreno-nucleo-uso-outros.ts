// Caso de render: o seletor de imóvel do estudo avisa quando o imóvel vinculado tem OUTROS estudos.
//
// A gleba 1 está vinculada a este estudo (id 1, em
// rascunho) e a mais dois: um aprovado e um em andamento. O aviso desconta o próprio estudo. Existe
// porque `usoPorOutrosEstudos` estar testada não prova que o seletor pede o dado nem que o desenha.

import '../../tela-premissas.js';
import { ESTUDO, forcarEstado } from './dados.js';
import { caso as base } from './terreno-nucleo-loteamento-sem-filtro.js';

export const caso = {
  nome: 'terreno-nucleo-uso-outros',
  exigir: [{ seletor: 'viab-terreno-nucleo', minimo: 1 }],
  // Lista MEDIDA: com a gleba já vinculada some o seletor (e o estado vazio) e aparece o botão Remover.
  aceitaNaoReproduzido: [
    ...base.aceitaNaoReproduzido.filter((p) => !/^urbi-(estado-vazio|select)\./.test(p)),
    'urbi-botao.icone', 'urbi-botao.pequeno',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => (
      String(rota).startsWith('/imoveis/uso')
        ? { dados: [
          { tipo_imovel: 'gleba', imovel_nucleo_id: 1, em_estudo: 2, aprovados: 1, estudos: [{ id: ESTUDO.id, nome: 'Render Check', status: 'rascunho' }] },
          // Mesmo id, outro tipo: não pode entrar na conta da gleba.
          { tipo_imovel: 'lote', imovel_nucleo_id: 1, em_estudo: 5, aprovados: 5, estudos: [] },
        ] }
        : { dados: [] }
    );
    (globalThis as any).urbiVerso.modulo = async (slug: string, rota: string) => {
      if (slug !== 'imobiliario') throw new Error(`módulo não declarado: ${slug}`);
      if (rota.startsWith('/imoveis/1')) return { id: 1, id_legivel: 'G1', area: '1000' };
      if (rota.startsWith('/glebas')) return { dados: [{ id: 1, id_legivel: 'G1' }], total: 1, pagina: 1, por_pagina: 50, paginas: 1 };
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-premissas');
    forcarEstado(el, {
      estudo: {
        ...ESTUDO, tipo_empreendimento: 'loteamento', origem_terreno: 'nucleo', status: 'rascunho',
        imoveis: [{ id: 9, estudo_id: ESTUDO.id, imovel_nucleo_id: 1, tipo_imovel: 'gleba' }],
      },
      secao: 'terreno', editavel: true, benchmarks: [], produtos: [],
    });
    raiz.appendChild(el);
    const terreno = async () => (el as any).shadowRoot?.querySelector('viab-terreno-nucleo') as any;
    for (let i = 0; i < 6; i++) {
      await (el as any).updateComplete;
      await new Promise((r) => setTimeout(r, 0));
      await (await terreno())?.updateComplete;
    }
  },
  async medir(raiz: HTMLElement): Promise<{ vinculados: number; aviso: string }> {
    const tela = raiz.querySelector('viab-tela-premissas') as any;
    const terreno = tela.shadowRoot!.querySelector('viab-terreno-nucleo') as any;
    await terreno.updateComplete;
    return {
      vinculados: terreno.shadowRoot!.querySelectorAll('.item').length,
      aviso: terreno.shadowRoot!.querySelector('.uso-outros')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    };
  },
};

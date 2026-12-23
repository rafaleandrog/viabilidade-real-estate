// Caso de render: aba Terrenos do Painel — parâmetros urbanísticos do lote (coeficientes e gabarito).
//
// Um registro gravado para o lote LOTE-NORMAL (id 3): a tabela tem que mostrar os coeficientes, o
// gabarito e o status do vínculo DELE, e só dele; clicar num lote abre o DETALHE dele, e é de lá
// que sai o modal com o registro certo; clicar numa gleba não oferece os parâmetros (só a localização: `painel-terrenos-cadastro`). Apagar a leitura em `_carregarTerrenos`, o cruzamento por id, o
// `statusVinculo` ou o `@urbi:tabela-click` deixa a suíte de função pura inteira verde e a tela sem o dado.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe, aceitaNaoReproduzidoJanela, montarCaso } from './painel-terrenos-regularizacao.js';

export const REGISTRO = {
  id: 55, imovel_nucleo_id: 3, parcelamento_id: 30, rua: 'Amsterdam', numero_lote: '4910', quadra: null, conjunto: null,
  area_m2: '300.00', coef_minimo: '1.00', coef_maximo: '3.50', gabarito_maximo: '12.00', uos: 'CSIIR 2', uso: 'Misto',
};

// Registro do LOTE-SEM-PARCELAMENTO (id 4) com carimbo de outra rua: vínculo "Lote mudou". O coeficiente é da
// identidade anterior, então a área máx. construída não pode multiplicá-lo pela área de hoje.
export const REGISTRO_MUDOU = { ...REGISTRO, id: 57, imovel_nucleo_id: 4, parcelamento_id: null, rua: 'Outra', numero_lote: '4915' };

// Registro cujo lote (id 999) não existe no módulo: tem que virar o aviso de órfãos, e só ele.
export const REGISTRO_ORFAO = { ...REGISTRO, id: 56, imovel_nucleo_id: 999, numero_lote: '777' };

export interface MedidaParametros {
  orfaos: boolean;
  aviso: string;
  carregada: boolean;
  coefMax: Record<string, string>;
  coefMin: Record<string, string>;
  gabarito: Record<string, string>;
  areaMax: Record<string, string>;
  vinculo: Record<string, string>;
  modalAntes: boolean;
  gleba: boolean;
  modalNoClique: boolean;
  modalLote: string;
  modalCoefMax: string;
  modalStatus: string;
  modalEditavel: boolean;
}

/** Texto do badge de uma célula `render` (o TemplateResult guarda as strings estáticas e os valores). */
function textoDoTemplate(t: any): string {
  return [...(t?.strings ?? []), ...(t?.values ?? [])].map((x: any) => (typeof x === 'string' ? x : '')).join('').replace(/\s+/g, ' ').trim();
}

export const assentar = async (el: any): Promise<void> => {
  for (let i = 0; i < 4; i++) { await el.updateComplete; await new Promise((r) => setTimeout(r, 0)); }
};

/** Clica na linha do terreno e devolve o painel de detalhe. */
export async function selecionarTerreno(el: any, idLegivel: string): Promise<HTMLElement> {
  const tabela = el.shadowRoot.querySelector('urbi-tabela') as any;
  const linha = (tabela.linhas as any[]).find((l) => l.id_legivel === idLegivel);
  tabela.dispatchEvent(new CustomEvent('urbi:tabela-click', { detail: { linha }, bubbles: true, composed: true }));
  await assentar(el);
  return el.shadowRoot.querySelector('#detalhe-terreno');
}

export const botaoDe = (raiz: ParentNode, texto: RegExp): any => (
  [...raiz.querySelectorAll('urbi-botao')].find((b) => texto.test(b.textContent ?? '')) ?? null
);

/** Seleciona o lote e abre a janela de parâmetros pelo botão do detalhe. `null` sem o botão. */
export async function abrirModalDoLote(el: any, idLegivel: string): Promise<any> {
  botaoDe(await selecionarTerreno(el, idLegivel), /(Editar|Ver) localização e parâmetros/)?.click();
  await assentar(el);
  return el.shadowRoot.querySelector('viab-lote-parametros');
}

/** As linhas "rótulo: valor" do detalhe. */
export function linhasDoDetalhe(detalhe: HTMLElement): Record<string, string> {
  const texto = (n: Element | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return Object.fromEntries([...detalhe.querySelectorAll('urbi-stack > urbi-linha')]
    .map((l) => [texto(l.children[0]), texto(l.children[1])]));
}

export async function medirParametros(raiz: HTMLElement): Promise<MedidaParametros> {
  const el = raiz.querySelector('viab-tela-dashboard') as any;
  const tabela = el.shadowRoot!.querySelector('urbi-tabela') as any;
  const colunas = tabela.colunas as any[];
  const linhas = tabela.linhas as any[];
  const col = (id: string) => colunas.find((c) => c.id === id);
  const porLinha = (f: (l: any) => string) => Object.fromEntries(linhas.map((l) => [l.id_legivel, f(l)]));
  const coefMax = porLinha((l) => String(col('coef_maximo').valor(l)));
  const vinculo = porLinha((l) => textoDoTemplate(col('vinculo').render(l)));
  const banners = [...el.shadowRoot!.querySelectorAll('urbi-banner')].map((b: any) => b.textContent?.replace(/\s+/g, ' ').trim());
  const aviso = banners.find((t: string) => /Cadastro dos terrenos indisponível/.test(t)) ?? '';
  const carregada = !!el.terrenosCarregados;
  const orfaos = banners.some((t: string) => /apontam para lote ou gleba que não existe mais/.test(t));

  const modalAntes = !!el.shadowRoot!.querySelector('viab-lote-parametros');
  // Coeficiente mínimo, gabarito e área máx. saem do detalhe, terreno a terreno.
  const coefMin: Record<string, string> = {}; const gabarito: Record<string, string> = {}; const areaMax: Record<string, string> = {};
  for (const l of linhas) {
    const d = linhasDoDetalhe(await selecionarTerreno(el, l.id_legivel));
    coefMin[l.id_legivel] = d['Coeficiente (mín. – máx.)']?.split(' – ')[0] ?? 'ausente';
    gabarito[l.id_legivel] = d['Gabarito máximo (pavimentos)'] ?? 'ausente';
    areaMax[l.id_legivel] = d['Área máx. construída'] ?? 'ausente';
  }
  const gleba = !!(await abrirModalDoLote(el, 'GLEBA-A'));
  await selecionarTerreno(el, 'LOTE-NORMAL');
  const modalNoClique = !!el.shadowRoot!.querySelector('viab-lote-parametros');
  const modal = await abrirModalDoLote(el, 'LOTE-NORMAL');
  return {
    orfaos, aviso, carregada, coefMax, coefMin, gabarito, areaMax, vinculo, modalAntes, gleba, modalNoClique,
    modalLote: modal?.lote?.id_legivel ?? '',
    modalCoefMax: String(modal?.registro?.coef_maximo ?? ''),
    modalStatus: modal?.status ?? '',
    modalEditavel: !!modal?.editavel,
  };
}

export const caso = {
  nome: 'painel-terrenos-parametros',
  exigir: [{ seletor: 'urbi-hospedeiro[slot="terrenos"]', minimo: 1 }],
  aceitaNaoReproduzido: [...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, ...aceitaNaoReproduzidoJanela, 'urbi-botao.icone', 'urbi-modal.title', 'urbi-banner.variante'],
  montar: montarCaso('ok', [REGISTRO, REGISTRO_ORFAO, REGISTRO_MUDOU]),
  medir: medirParametros,
};

import { motivoBloqueioTrocaModoArea, valorNoModoArea } from './cascata-modo-area.js';
import { LitElement, html, css, unsafeCSS, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { estiloConteudo } from './estilos.js';
import { iniciarCartoes, aoClicarCartao } from './cartao-recolhivel.js';
import { textoPrecoSugerido } from './sem-produtos.js';
import { fmtR$, fmtR$Kpi, fmtNum, fmtPct, fmtPctOuIndef, fmtPctEntrada, fmtM2 } from './viab-format.js';
import {
  urbiVerso, atualizarEstudo, listarBenchmarks, buscarConfig,
  listarProdutosPreliminar, criarProdutoPreliminar, atualizarProdutoPreliminar, removerProdutoPreliminar,
} from './viabilidade-api.js';
import { calcularProforma, eficienciaParaFaixa, precoSugeridoM2, vgvProduto, totalProdutos, tipoProdutoEfetivo, baseProdutosM2, produtosDoEstudo, permutaFisicaPorProdutosDoEstudo, type ProformaInput, type Proforma } from './proforma.js';
import { rotuloPermutaFinanceira } from './rotulos-permuta.js';
import { alocacaoAlv, areaMediaDaLinha, areaTotalDaLinha, pctAlvEfetivo, rotuloBaseProdutos, somaPctAlv, validarSomaPctAlv } from './produtos-alv.js';
import { validarProdutosParaSubmissao } from './produtos-submissao.js';
import { unidadesPermutadasDoProduto } from './permuta-produtos.js';
import { camposObrigatorios, validarObrigatorios } from './premissas-validacao.js';
import { converterUnidade, ctxConversaoPreliminar, trocaBadgePremissas, type ConvUnidade, type CtxConversao } from './premissas-conversao.js';
import { varianteFaixa } from './medidor-faixas.js';
import { calcularCascata, deficitsDaCascata, linhaCortada, CASCATA_LOTEAMENTO, CASCATA_INCORPORACAO, type EstadoLinha, type UnidadeMestre, type LinhaResolvida } from './areas-cascata.js';
// A mesma guarda de corrida que `viab-imagem-principal.ts` usa nos três pontos
// do seu `_carregar()`, e que `tela-graficos.ts` reusa (PR 580/#597). Reusada,
// e não recopiada: a cópia inline divergiria da função que o teste exercita.
import { respostaAindaVale } from './viab-imagem-principal.js';
import './tela-terreno-nucleo.js';
import './viab-num.js';
import './viab-imagem-principal.js';
import { CHAVES_NAO_ENVIADAS, campoMudou, dadosPropagaveis, premissasNaoSalvas, rebasearRascunho, retratoAposSalvar, retratoSalvo } from './premissas-rascunho.js';
import { COL, type TipoColuna, LARGURA, colgroup, estiloColunas, larguraMinima, tipoMoeda } from './larguras-coluna.js';

const COLUNAS_AREAS_LOT: TipoColuna[] = ['descricao', 'areaSeletor', 'areaCascata', 'calculado', 'calculado', 'calculado'];
const COLUNAS_AREAS_INC: TipoColuna[] = ['descricao', 'areaCascata', 'areaCascata', 'calculado', 'calculado', 'calculado'];

type T = 'num' | 'txt';
type Largura = 'p1' | 'p2' | 'p3';
interface Campo { k: string; label: string; t: T; sufixo?: string; w?: Largura; }

// #6: três larguras de campo. p2 (média) é o default; a classe define a largura
// fixa no grid (ver estilos `.grid > .pN`).
//  · p1 (menor): % (qualquer), R$/m² e coeficientes mín/máx.
//  · p2 (média): área (m²) e moeda (R$), além de numéricos sem sufixo (contagens).
//  · p3 (maior): texto livre e selects.
function larguraClasse(c: Campo): Largura {
  if (c.w) return c.w;
  if (c.t === 'txt') return 'p3';
  const s = c.sufixo ?? '';
  if (s.includes('%') || s === 'R$/m²') return 'p1';
  return 'p2';
}

// Campos por seção. `so` limita a um tipo ('loteamento' | 'incorporacao').
const CUSTOS: (Campo & { so?: string })[] = [
  { k: 'custo_terreno_m2', label: 'Custo do terreno', t: 'num', sufixo: 'R$/m²' },
  { k: 'custo_decoracao_m2', label: 'Decoração', t: 'num', sufixo: 'R$/m²', so: 'incorporacao' },
  { k: 'taxa_gestao_pct', label: 'Gestão da construção', t: 'num', sufixo: '%', so: 'incorporacao' },
  { k: 'incorporacao_registro_pct', label: 'Incorporação e registro', t: 'num', sufixo: '% VGV', so: 'incorporacao' },
  { k: 'manutencao_pct', label: 'Manutenção pós-obra', t: 'num', sufixo: '% VGV' },
  { k: 'contingencias_pct', label: 'Contingências', t: 'num', sufixo: '% VGV' },
  { k: 'stand_vendas_valor', label: 'Stand de vendas', t: 'num', sufixo: 'R$', so: 'loteamento' },
  { k: 'gestao_indiretos_pct', label: 'Gestão e outros custos indiretos', t: 'num', sufixo: '% VGV' },
];

// item 5: checkbox por custo — desmarcado, atenua o campo e zera o efeito no
// motor (mesmo padrão de `considerar_custo_terreno`, já existente).
const CHECKS_CUSTO: { k: string; label: string }[] = [
  { k: 'considerar_custo_terreno', label: 'Considerar custo de aquisição do terreno' },
  { k: 'considerar_gestao_indiretos', label: 'Considerar Gestão e outros custos indiretos' },
  { k: 'considerar_contingencias', label: 'Considerar Contingências' },
];
// Campo de CUSTOS → checkbox que o atenua (usado por `_input(c, dis, aten)`).
const CAMPO_PARA_CONSIDERAR: Record<string, string> = {
  custo_terreno_m2: 'considerar_custo_terreno',
  gestao_indiretos_pct: 'considerar_gestao_indiretos',
  contingencias_pct: 'considerar_contingencias',
};

// Custos com opção de UNIDADE (#3/#4): um seletor de unidade + um único campo de
// valor cuja chave/sufixo dependem da unidade escolhida. Só o campo da unidade
// ativa é exibido (o outro fica oculto — não some do schema).
export interface CustoUnidade {
  modoKey: string; rotulo: string; so?: string; padrao: string;
  // Fonte de verdade da quantidade econômica. Para custos é R$; para a
  // permuta física é m². Os campos históricos por unidade permanecem apenas
  // como compatibilidade até que todos os consumidores passem ao resolver (#260).
  campoCanonico: string;
  // `conv` (Parte 2): como o valor da unidade converte para a base ao trocar de
  // unidade (identidade / % de uma grandeza / por m² de uma grandeza).
  opcoes: { valor: string; rotulo: string; campo: string; sufixo: string; conv: ConvUnidade }[];
}

// #566: modo persistido que não existe mais em `cu.opcoes` (ex.: 'unidade',
// aposentada na Permuta física — um estudo salvo antes da migração `036`
// pode carregar essa string até ela rodar) cai no padrão do campo, nunca
// indexa `opcoes` fora do array. Pura e exportada — é o que `_custoUnidade`/
// `_trocarUnidade` chamam para resolver o modo efetivo; testada direto,
// sem precisar montar o componente.
export function modoEfetivo(cu: CustoUnidade, valorForm: unknown): string {
  const bruto = (valorForm as string | undefined) ?? cu.padrao;
  return cu.opcoes.some((o) => o.valor === bruto) ? bruto : cu.padrao;
}

export const CUSTOS_UNIDADE: CustoUnidade[] = [
  {
    // #5: infraestrutura do loteamento tem 3 unidades — % VGV, R$ (fixo) ou R$/m².
    modoKey: 'infra_modo', rotulo: 'Infraestrutura', so: 'loteamento', padrao: 'pct_vgv', campoCanonico: 'infra_valor_canonico',
    opcoes: [
      { valor: 'pct_vgv', rotulo: '% VGV', campo: 'infra_pct', sufixo: '% VGV', conv: { tipo: 'pct', link: 'vgv' } },
      { valor: 'valor_fixo', rotulo: 'R$', campo: 'infra_valor_fixo', sufixo: 'R$', conv: { tipo: 'identidade' } },
      { valor: 'valor_m2', rotulo: 'R$/m²', campo: 'custo_infra_m2', sufixo: 'R$/m²', conv: { tipo: 'por_area', link: 'areaVendavel' } },
    ],
  },
  {
    modoKey: 'construcao_modo', rotulo: 'Construção', so: 'incorporacao', padrao: 'valor_m2', campoCanonico: 'construcao_valor_canonico',
    opcoes: [
      { valor: 'valor_m2', rotulo: 'R$/m²', campo: 'custo_construcao_m2', sufixo: 'R$/m²', conv: { tipo: 'por_area', link: 'areaPrivativa' } },
      { valor: 'valor_total', rotulo: 'R$ (total)', campo: 'construcao_valor_total', sufixo: 'R$', conv: { tipo: 'identidade' } },
    ],
  },
  {
    modoKey: 'projetos_modo', rotulo: 'Projetos', padrao: 'pct_vgv', campoCanonico: 'projetos_valor_canonico',
    opcoes: [
      { valor: 'pct_vgv', rotulo: '% VGV', campo: 'projetos_pct', sufixo: '% VGV', conv: { tipo: 'pct', link: 'vgv' } },
      { valor: 'valor_fixo', rotulo: 'R$ (fixo)', campo: 'projetos_valor_fixo', sufixo: 'R$', conv: { tipo: 'identidade' } },
      // % do custo de obras (construção + decoração + gestão da obra; no
      // Loteamento, a infraestrutura). Divide `projetos_pct` com o `% VGV` —
      // o modo diz a base, e `proforma.ts` lê a coluna conforme o modo.
      { valor: 'pct_constr', rotulo: '% Construção', campo: 'projetos_pct', sufixo: '% construção', conv: { tipo: 'pct', link: 'custoObras' } },
    ],
  },
];

// Permuta física: campo único com unidade (a permuta reduz o VGV; entra por área
// em m² ou por % da área de venda). Loteamento usa uma só (produto único).
// Incorporação separa Residencial (campos legados `permuta_fisica_*`) e Não
// Residencial (`permuta_fisica_nr_*`) em dois campos (#10).
//
// #566: a terceira unidade — "Unidade" (seleção de produto do catálogo +
// quantidade, #317) — foi RETIRADA; só m² e % área de venda sobrevivem, como
// a planilha de bugs pediu. As colunas `permuta_fisica_produto_id`/
// `_quantidade` (e o par `_nr_`) continuam no schema, inertes (remover coluna
// é mudança de schema fora deste escopo) — a migração `036` converte estudo
// existente com `modo === 'unidade'` para `'area_m2'`, e `_custoUnidade`
// trata o valor aposentado que sobreviver com o mesmo fallback (padrão,
// lendo o canônico).
export const PERMUTA_UNIDADE: CustoUnidade = {
  modoKey: 'permuta_fisica_modo', rotulo: 'Permuta física', padrao: 'area_m2', campoCanonico: 'permuta_fisica_area_canonica',
  opcoes: [
    { valor: 'area_m2', rotulo: 'm²', campo: 'permuta_fisica_area_m2', sufixo: 'm²', conv: { tipo: 'identidade' } },
    { valor: 'pct_area_venda', rotulo: '% área venda', campo: 'permuta_fisica_pct', sufixo: '%', conv: { tipo: 'pct', link: 'areaVendavelR' } },
  ],
};
const PERMUTA_FIS_R: CustoUnidade = { ...PERMUTA_UNIDADE, rotulo: 'Permuta física residencial' };
export const PERMUTA_FIS_NR: CustoUnidade = {
  modoKey: 'permuta_fisica_nr_modo', rotulo: 'Permuta física não residencial', padrao: 'area_m2', campoCanonico: 'permuta_fisica_nr_area_canonica',
  opcoes: [
    { valor: 'area_m2', rotulo: 'm²', campo: 'permuta_fisica_nr_area_m2', sufixo: 'm²', conv: { tipo: 'identidade' } },
    { valor: 'pct_area_venda', rotulo: '% área venda', campo: 'permuta_fisica_nr_pct', sufixo: '%', conv: { tipo: 'pct', link: 'areaVendavelNR' } },
  ],
};

/** Percentual da ALV com duas casas ("33,33%") — `fmtPct` arredonda a 1 e esconderia 99,99%. */
const fmtPctAlv = (v: number): string => `${fmtNum(v, 2)}%`;

/**
 * Colunas do grid de Produtos, na ordem em que a tela as desenha (#570).
 *
 * Existe como função pura e exportada porque a AUSÊNCIA de uma coluna não é
 * provável pelo harness de render — ele só sabe exigir presença (`exigir`/
 * `minimo`), nunca contar nem negar. É o mesmo recurso que a #566 usou para
 * provar que a Permuta física parou de oferecer "Unidade": a prova mora no
 * array, testável direto.
 *
 * ⚠️ **Os dois tipos cadastram por % da base (#781 Loteamento, #784
 * Incorporação).** O usuário digita o `%` (da ALV no Loteamento; das áreas
 * privativas fechadas na Incorporação), as `Unidades` e o Tipo; `Área total` e
 * `Área média` são CALCULADAS a partir deles e da base — por isso as duas não
 * têm input. O `lot` só muda os RÓTULOS (a base do %, e "Área média do lote" no
 * Loteamento contra "Área média" na Incorporação).
 *
 * O `<colgroup>`, o `<thead>` e a linha de Total saem TODOS desta lista, então
 * a contagem de células nunca desalinha por esquecimento de um dos três.
 */
export interface ColunaProduto { chave: string; rotulo: string; classe: string; tipo: TipoColuna; num?: boolean }
export function colunasProduto(lot: boolean): ColunaProduto[] {
  return [
    { chave: 'nome', rotulo: 'Nome', classe: 'p-nome', tipo: 'nome' },
    { chave: 'tipo', rotulo: 'Tipo', classe: 'p-tipo', tipo: lot ? 'tipoProdutoLote' : 'tipoProduto' },
    { chave: 'pct', rotulo: `% da ${rotuloBaseProdutos(lot ? 'loteamento' : 'incorporacao')}`, classe: 'p-pct', tipo: 'percentual', num: true },
    { chave: 'unidades', rotulo: 'Unidades', classe: 'p-un', tipo: 'inteiro', num: true },
    { chave: 'unidadesPermutadas', rotulo: 'Unidades permutadas', classe: 'p-uperm', tipo: 'inteiroPermuta', num: true },
    { chave: 'areaTotal', rotulo: 'Área total', classe: 'p-atotal', tipo: 'm2Total', num: true },
    { chave: 'area', rotulo: lot ? 'Área média do lote' : 'Área média', classe: 'p-amedia', tipo: 'm2UnidadeCalculada', num: true },
    { chave: 'preco', rotulo: 'Preço de venda', classe: 'p-preco', tipo: 'precoM2', num: true },
    { chave: 'vgv', rotulo: 'VGV', classe: 'p-vgv', tipo: 'moedaTotal', num: true },
  ];
}

/**
 * O que gravar ao editar `unidades_permutadas`: nunca passa das `unidades` do
 * produto — o excedente é cortado no teto (`limitado` diz que houve corte, para a
 * tela avisar) em vez de virar erro da API. Os dois argumentos são obrigatórios
 * de propósito: o handler da tela tem de passá-los, e apagar a chamada não compila.
 */
export function dadosEdicaoUnidadesPermutadas(
  p: { unidades?: unknown },
  valor: number | null,
): { dados: Record<string, any>; teto: number; limitado: boolean } {
  const teto = Math.max(0, Number(p.unidades) || 0);
  const pedido = Math.max(0, Math.round(valor ?? 0));
  return { dados: { unidades_permutadas: Math.min(pedido, teto) }, teto, limitado: pedido > teto };
}

/**
 * O que gravar ao editar `unidades` de um produto: se a nova quantidade fica
 * abaixo do que já está permutado, as `unidades_permutadas` descem junto — a API
 * recusa o par inconsistente (permutadas > unidades), e a edição de `unidades`
 * não pode morrer por um valor que o usuário nem está olhando.
 */
export function dadosEdicaoUnidades(p: { unidades_permutadas?: unknown }, unidades: number | null): Record<string, any> {
  const permutadas = Number(p.unidades_permutadas) || 0;
  const novas = unidades ?? 0;
  return permutadas > novas ? { unidades, unidades_permutadas: Math.max(0, novas) } : { unidades };
}

/**
 * §Resolve as linhas da cascata de áreas da Incorporação — extraída de
 * `_renderTabelaAreasIncorporacao` (issue #698) para ser testável fora do
 * componente: `frontend/tela-premissas.test.ts` chama esta MESMA função
 * para provar que a base da % é a Área Potencial (`terreno × coeficiente
 * máximo`, `tetoAproveitamentoM2` de `calcularProforma`) e não a Área do
 * Terreno — sem essa extração, a única prova seria a função pura de
 * `areas-cascata.ts` testada isoladamente, e o call site do componente
 * poderia reverter para `ancora1` sem nenhum teste ficar vermelho (a classe
 * de defeito "o defeito mora na FIAÇÃO, não no cálculo" do `CLAUDE.md`).
 */
export function linhasCascataIncorporacao(
  estados: Record<string, EstadoLinha>,
  ancora1M2: number,
  entradaProforma: ProformaInput,
): LinhaResolvida[] {
  const areaPotencial = calcularProforma(entradaProforma).tetoAproveitamentoM2 ?? 0;
  return calcularCascata(CASCATA_INCORPORACAO, estados, ancora1M2, areaPotencial);
}

// Permuta financeira R e NR (#5): cada uma alterna entre % do VGV do tipo e um
// valor absoluto em R$. Renderizadas na seção Deduções.
//
// #740: Loteamento só tem UM campo de permuta financeira (o motor normaliza o
// catálogo inteiro no bucket residencial — mesma razão de `PERMUTA_UNIDADE`
// acima, para Permuta física) — então ele usa esta constante sem sufixo, no
// mesmo molde. `PERMUTA_FIN_R`/`PERMUTA_FIN_NR`, com os rótulos
// "residencial"/"não residencial", continuam exclusivas da Incorporação.
const PERMUTA_FIN_LOT: CustoUnidade = {
  modoKey: 'permuta_financeira_residencial_modo', rotulo: rotuloPermutaFinanceira(true), padrao: 'pct_vgv', campoCanonico: 'permuta_financeira_residencial_valor_canonico',
  opcoes: [
    { valor: 'pct_vgv', rotulo: '% VGV', campo: 'permuta_financeira_residencial_pct', sufixo: '% VGV', conv: { tipo: 'pct', link: 'vgvResidencial' } },
    { valor: 'valor_fixo', rotulo: 'R$', campo: 'permuta_financeira_residencial_valor', sufixo: 'R$', conv: { tipo: 'identidade' } },
  ],
};
const PERMUTA_FIN_R: CustoUnidade = {
  modoKey: 'permuta_financeira_residencial_modo', rotulo: 'Permuta financeira residencial', padrao: 'pct_vgv', campoCanonico: 'permuta_financeira_residencial_valor_canonico',
  opcoes: [
    { valor: 'pct_vgv', rotulo: '% VGV', campo: 'permuta_financeira_residencial_pct', sufixo: '% VGV', conv: { tipo: 'pct', link: 'vgvResidencial' } },
    { valor: 'valor_fixo', rotulo: 'R$', campo: 'permuta_financeira_residencial_valor', sufixo: 'R$', conv: { tipo: 'identidade' } },
  ],
};
const PERMUTA_FIN_NR: CustoUnidade = {
  modoKey: 'permuta_financeira_nao_residencial_modo', rotulo: 'Permuta financeira não residencial', padrao: 'pct_vgv', campoCanonico: 'permuta_financeira_nao_residencial_valor_canonico',
  opcoes: [
    { valor: 'pct_vgv', rotulo: '% VGV', campo: 'permuta_financeira_nao_residencial_pct', sufixo: '% VGV', conv: { tipo: 'pct', link: 'vgvNaoResidencial' } },
    { valor: 'valor_fixo', rotulo: 'R$', campo: 'permuta_financeira_nao_residencial_valor', sufixo: 'R$', conv: { tipo: 'identidade' } },
  ],
};

const IMPOSTOS: Campo[] = [
  { k: 'imposto_percentual', label: 'Imposto (se não RET)', t: 'num', sufixo: '%' },
];

// Permuta financeira R/NR saiu daqui (#5) para o padrão de campo com badge de
// unidade (ver PERMUTA_FIN_R/PERMUTA_FIN_NR).
const DEDUCOES: Campo[] = [
  { k: 'corretagem_percentual', label: 'Corretagem', t: 'num', sufixo: '%' },
  { k: 'marketing_percentual', label: 'Marketing', t: 'num', sufixo: '%' },
];

// Loteamento — Áreas = composição da área da gleba (deduções em % da gleba).
const AREAS_LOT: Campo[] = [
  { k: 'app_pct', label: 'APP', t: 'num', sufixo: '% gleba' },
  { k: 'faixas_nao_edificaveis_pct', label: 'Faixas não edificáveis', t: 'num', sufixo: '% gleba' },
  { k: 'sistema_viario_pct', label: 'Sistema viário', t: 'num', sufixo: '% gleba' },
  { k: 'elup_pct', label: 'ELUP', t: 'num', sufixo: '% gleba' },
  { k: 'epc_pct', label: 'EPC', t: 'num', sufixo: '% gleba' },
  { k: 'epu_pct', label: 'EPU', t: 'num', sufixo: '% gleba' },
  { k: 'areas_privativas_nao_vendaveis_pct', label: 'Priv. não vendáveis', t: 'num', sufixo: '% gleba' },
];
// Loteamento — Produtos = o lote (tamanho médio) e o preço de venda.
const PRODUTOS_LOT: Campo[] = [
  { k: 'area_media_lote_m2', label: 'Área média do lote', t: 'num', sufixo: 'm²' },
  { k: 'preco_venda_m2', label: 'Preço de venda', t: 'num', sufixo: 'R$/m²' },
];

// Coeficientes de aproveitamento (mín/máx): característica do terreno/zoneamento
// (só Incorporação). Renderizados dentro da seção Terreno (#9).
const TERRENO_COEF: Campo[] = [
  { k: 'coef_aproveitamento_basico', label: 'Coeficiente mínimo', t: 'num', w: 'p1' },
  { k: 'coef_aproveitamento_maximo', label: 'Coeficiente máximo', t: 'num', w: 'p1' },
];

// Incorporação — Áreas = as áreas privativas/comuns do produto. Desde a #564
// a tela renderiza estes 5 campos como tabela em cascata (`CASCATA_INCORPORACAO`,
// `_renderTabelaAreasIncorporacao`) — este array só sobrevive em TODOS_NUM,
// pro tipo numérico (mesmo papel que AREAS_LOT cumpre para o Loteamento).
const AREAS_INC: Campo[] = [
  { k: 'area_pvt_r_fechada', label: 'Área PVT R Fechada', t: 'num', sufixo: 'm²' },
  { k: 'area_pvt_nr_fechada', label: 'Área PVT NR Fechada', t: 'num', sufixo: 'm²' },
  { k: 'area_pvt_r_aberta', label: 'Área PVT R Aberta', t: 'num', sufixo: 'm²' },
  { k: 'area_pvt_nr_aberta', label: 'Área PVT NR Aberta', t: 'num', sufixo: 'm²' },
  { k: 'area_comum_total', label: 'Área comum total', t: 'num', sufixo: 'm²' },
];
// Incorporação — Produtos = unidades e preços por tipo (Residencial / Não res.).
const PRODUTOS_INC: Campo[] = [
  { k: 'num_unidades_residencial', label: 'Nº de unidades residenciais', t: 'num' },
  { k: 'num_unidades_nao_residencial', label: 'Nº de unidades não residenciais', t: 'num' },
  { k: 'preco_venda_m2_residencial', label: 'Preço venda residencial', t: 'num', sufixo: 'R$/m²' },
  { k: 'preco_venda_m2_nao_residencial', label: 'Preço venda não residencial', t: 'num', sufixo: 'R$/m²' },
];

// Tabela de áreas em cascata do Loteamento (2026-08-03) — mapa id da linha
// (motor genérico, `areas-cascata.ts`) → prefixo do campo no schema. `poligonal`
// não entra aqui: é a linha "Terreno" já renderizada acima (origem Núcleo/manual).
const CAMPO_POR_LINHA_LOT: Record<string, string> = {
  app: 'area_app', elup_epu: 'area_elup_epu', epc: 'area_epc',
  viario_publico: 'area_viario_publico', viario_privado: 'area_viario_privado',
  comuns_privadas: 'area_comuns_privadas', verdes: 'area_verdes',
};
// O motor usa nomes genéricos de âncora ('pct_ancora1'/'pct_ancora2'); o
// schema/UI usa os nomes de domínio do Loteamento ('pct_poligonal'/
// 'pct_parcelavel' — mesma tradução que proforma.ts faz para calcular).
const MODO_SCHEMA_PARA_MOTOR: Record<string, UnidadeMestre> = { m2: 'm2', pct_poligonal: 'pct_ancora1', pct_parcelavel: 'pct_ancora2' };
const MODO_MOTOR_PARA_SCHEMA: Record<UnidadeMestre, string> = { m2: 'm2', pct_ancora1: 'pct_poligonal', pct_ancora2: 'pct_parcelavel' };

// Tabela de áreas em cascata da Incorporação (#564) — mesmo mapa id→campo,
// sem badge de unidade: os pares `_modo` não existem para estes 5 campos
// (critério 2 da issue), a entrada é sempre m². `terreno` não entra aqui pela
// mesma razão do `poligonal` acima — é a linha "Terreno" já editada na seção
// de cima (Núcleo/manual).
const CAMPO_POR_LINHA_INC: Record<string, string> = {
  pvt_r_fechada: 'area_pvt_r_fechada', pvt_r_aberta: 'area_pvt_r_aberta',
  pvt_nr_fechada: 'area_pvt_nr_fechada', pvt_nr_aberta: 'area_pvt_nr_aberta',
  comum: 'area_comum_total',
};

// Todas as definições de campo-com-unidade (para coletar seus campos numéricos).
const CAMPOS_UNIDADE: CustoUnidade[] = [...CUSTOS_UNIDADE, PERMUTA_UNIDADE, PERMUTA_FIS_NR, PERMUTA_FIN_R, PERMUTA_FIN_NR];

// `CHAVES_NAO_ENVIADAS` e `campoMudou` moram em `premissas-rascunho.ts`, junto
// do retrato do servidor que a tela do estudo guarda — o predicado de "o que
// mudou" é um só para a faixa, o Salvar e o aviso de saída da página.
export { campoMudou };

const TODOS_NUM = new Set<string>([
  ...CUSTOS, ...IMPOSTOS, ...DEDUCOES, ...AREAS_LOT, ...AREAS_INC,
  ...PRODUTOS_LOT, ...PRODUTOS_INC, ...TERRENO_COEF,
].map((c) => c.k).concat(
  ['terreno_manual_area'],
  CAMPOS_UNIDADE.flatMap((cu) => cu.opcoes.map((o) => o.campo).filter(Boolean)),
  Object.values(CAMPO_POR_LINHA_LOT).map((campo) => `${campo}_valor`),
));

@customElement('viab-tela-premissas')
export class ViabTelaPremissas extends LitElement {
  @property({ attribute: false }) estudo: any = null;
  @property({ type: Boolean }) editavel = false;
  // Sub-aba (2026-08-03, reestruturação do Preliminar): qual grupo de seções
  // mostrar. Uma única instância deste componente atende as 3 sub-abas — o
  // pai (tela-preliminar.ts) reatribui o `slot` dinamicamente em vez de
  // instanciar 3 componentes (evitaria 3 fetches redundantes e 3 cópias
  // independentes de `form`/`_dirty` fora de sincronia entre si). O
  // formulário, o "dirty" e o Salvar continuam ÚNICOS e globais — salvar em
  // qualquer sub-aba salva as premissas inteiras, como já era antes da
  // divisão visual.
  @property({ type: String }) secao: 'terreno' | 'custos' | 'produtos' | 'permutas' = 'terreno';
  // Retrato do SERVIDOR do estudo, guardado pela tela do estudo. `estudo` é o
  // registro com o rascunho já aplicado (cada tecla volta por
  // `viab:premissas-change`), e trocar de página desmonta esta tela: sem o
  // retrato à parte, ela remontaria comparando o rascunho consigo mesmo e a
  // edição não salva voltaria com cara de salva (`premissas-rascunho.ts`).
  @property({ attribute: false }) estudoSalvo: Record<string, any> | null = null;

  @state() private form: Record<string, any> = {};
  @state() private salvando = false;
  @state() private _dirty = false;
  private _snapshot: Record<string, any> = {};
  @state() private benchmarks: any[] = [];
  @state() private aliquotaRet = 4;
  // #315: catálogo de Produtos — CRUD à parte do form (uma linha = uma
  // persistência otimista, como `tela-empreendimento-tipologias.ts`), não faz
  // parte do "Salvar premissas" único.
  @state() private produtos: any[] = [];
  // ⚠️ #711, rodada 5 (achado P1 do Codex): `produtos` começa `[]` ANTES do
  // fetch em `_init` terminar — janela síncrona em que `_ctxConversao()` já
  // calcula VGV como 0, só que é um 0 PROVISÓRIO (catálogo ainda não
  // chegou), não o "conhecido e zerado" que a relaxação da #711 precisa. Se
  // o clique da badge acontecesse nessa janela (ou o fetch falhasse, caindo
  // no `catch` de `_init` e nunca marcando isto), o canônico congelaria em 0
  // com base num dado que nem chegou — a mesma classe de bug das rodadas
  // 1-3, agora na camada de carregamento. Só vira `true` depois que
  // `listarProdutosPreliminar` resolve com sucesso; nunca no `catch`.
  @state() private _catalogoCarregado = false;
  // #781: o catálogo de Produtos foi LIDO com sucesso — independente dos benchmarks
  // e da config, que compartilham o `Promise.all` de `_init` e derrubam
  // `_catalogoCarregado` quando falham. O portão do salvar só precisa disto: com
  // `produtos = []` por falta de leitura, o catálogo "vazio" passaria a soma.
  @state() private _produtosLidos = false;
  @state() private confirmRemoverProduto: any | null = null;
  // Validação de obrigatórios (ao salvar): `erros` por campo + resumo em banner.
  @state() private erros: Record<string, string> = {};
  @state() private erroGeral = '';
  // Set de campos obrigatórios do render atual (recalculado no topo de render()).
  private _obrigCache = new Set<string>();

  static styles = [estiloConteudo, estiloColunas, css`
    .secao { margin-bottom: 20px; }
    .secao h4 {
      margin: 0 0 12px; font-size: var(--texto-rotulo, 0.75rem);
      text-transform: uppercase; letter-spacing: 0.05em;
      color: var(--cor-texto-sec);
    }
    /* #6: três larguras fixas de campo. flex-wrap distribui da esquerda pra
       direita e quebra conforme couber; max-width:100% evita overflow em telas
       estreitas. p2 é o default; p1 menor, p3 maior. */
    .grid { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; }
    .grid > * { width: 210px; max-width: 100%; box-sizing: border-box; }
    .grid > .p1 { width: 165px; }
    .grid > .p3 { width: 330px; }
    /* item 6: no máximo 3 campos por linha na faixa de Custos — grid explícito
       de 3 colunas (o flex-wrap de .grid empacotaria mais com campos p1).
       justify-items:start mantém a largura própria de cada campo; não mexe em
       '.grid > *' (compartilhada). Abaixo de 700px volta ao flex-wrap. Colunas
       'minmax(0, auto)', não 'auto': o mínimo de 'auto' é a largura fixa dos
       campos (330+330+210px no Loteamento) e a regra olha a JANELA, não o
       cartão — a 900px a 3ª coluna passava da borda. Com mínimo 0 a coluna
       encolhe e o campo acompanha (max-width:100%); com espaço, nada muda. */
    @media (min-width: 700px) {
      .grid.grid-3col { display: grid; grid-template-columns: repeat(3, minmax(0, auto)); justify-items: start; }
    }
    .subgrid { margin-top: 12px; }
    /* #10: cada grupo é uma faixa delimitada por uma linha horizontal no topo,
       com duas cores do design system intercaladas (A/B). Tokens theme-aware. */
    .grupo { margin-bottom: 0; padding: 16px 14px; border-top: 1px solid var(--cor-borda); }
    .grupo-a { background: var(--cor-superficie-sutil); }
    .grupo-b { background: var(--cor-superficie); }
    /* #579: track alargada de 180 para 230px — mesma folga, mesmo motivo de
       tela-resumo.ts: um KPI de 9 dígitos (VGV, Preço médio/unid.) não
       cabe em 180px, e urbi-kpi (shadow DOM) não declara prop de quebra.
       As TRÊS grades desta tela usam esta única regra — o Resumo
       (.kpis, sem modificador), o indicador de aproveitamento
       (.kpis.aproveitamento, #569) e o de área alocada
       (.kpis.area-alocada, #573): os modificadores só ajustam
       margin-top, a track é compartilhada, então o conserto cobre as
       três de uma vez. */
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }
    .kpis urbi-kpi { min-width: 0; }
    /* #7: nº e preço médio por unidade, Residencial / Não residencial. */
    .unid-tipo { display: flex; gap: 28px; flex-wrap: wrap; margin-top: 14px; }
    .ut-item { display: flex; flex-direction: column; gap: 2px; }
    .ut-rot {
      font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.4px;
      color: var(--cor-texto-sec); font-weight: 700;
    }
    .ut-val { font-size: 0.95rem; color: var(--cor-texto-forte); font-variant-numeric: tabular-nums; }
    .checks { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
    .form-acoes { display: flex; justify-content: flex-end; margin-top: 8px; }
    urbi-card + urbi-card { margin-top: 16px; }
    urbi-banner { margin-top: 12px; }
    /* Campo único com unidade: rótulo em cima; [tag de unidade][valor] embutidos. */
    .campo-unidade { display: flex; flex-direction: column; gap: 4px; }
    /* #4: mesmo rótulo de 2 linhas ancorado ao rodapé do viab-num, para o campo
       composto alinhar com os vizinhos da fileira. */
    .cu-rotulo {
      font-size: 0.75rem; text-transform: uppercase;
      color: var(--cor-texto-sec);
      font-weight: 700; letter-spacing: 0.4px;
      display: flex; align-items: flex-end;
      min-height: 2.4em; line-height: 1.2;
    }
    .cu-req { color: var(--cor-erro); margin-left: 2px; }
    .cu-linha { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    /* #5: badges de unidade (seleção mútua) à esquerda do valor. */
    .cu-badges { display: flex; gap: 4px; flex: 0 0 auto; }
    .cu-badges urbi-badge { cursor: pointer; }
    .cu-badge-dis { pointer-events: none; opacity: 0.5; }
    .cu-badge-bloq { opacity: 0.5; cursor: not-allowed; }
    .cu-valor { flex: 1 1 120px; min-width: 0; }

    /* Tabela de áreas em cascata (2026-08-03) — mesma convenção de linha
       negrito/fundo claro para as linhas COMPUTADAS (âncoras/subtotais),
       espelhando a imagem de referência padrao_areas.png. */
    .areas-wrap { overflow-x: auto; }
    /* Larguras por tipo de coluna em larguras-coluna.ts: a Descrição ocupa a
       sobra e, abaixo da largura mínima, a tabela rola no .areas-wrap (#621, #1165). */
    table.areas { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 0.85rem; table-layout: fixed; }
    ${larguraMinima('table.areas', COLUNAS_AREAS_INC)}
    ${larguraMinima('table.areas.lote', COLUNAS_AREAS_LOT)}
    table.areas th, table.areas td { padding: 6px 10px; border-bottom: 1px solid var(--cor-borda-sutil); text-align: left; }
    table.areas th { color: var(--cor-texto-sec); font-weight: 600; font-size: 0.75rem; text-transform: uppercase; }
    table.areas td.num, table.areas th.num { text-align: right; }
    table.areas tr.computada td { font-weight: 700; background: var(--cor-superficie-sutil); }
    /* #612 — a linha que o piso em zero cortou. O 0,00 m² dela é resultado de
       um corte, não de um cadastro em branco, e sem marca as duas leituras
       ficam idênticas na tabela. A cor é a de erro do design system (a mesma
       do banner logo abaixo), e o texto continua sobre o fundo normal da
       linha — o par cor-de-texto × fundo-da-tabela é o que as lentes de
       contraste do harness medem. */
    table.areas tr.deficit td { color: var(--cor-erro); }
    urbi-banner.aviso-area-negativa { display: block; margin-top: 12px; }
    .area-seletor { display: flex; gap: 6px; align-items: center; flex-wrap: nowrap; }
    .area-seletor urbi-badge { cursor: pointer; flex: 0 0 auto; }
    .area-valor { width: ${unsafeCSS(LARGURA.areaCascata - 20)}px; }
    .area-aviso-ancora { margin: 8px 0 0; color: var(--cor-texto-sec); font-size: 0.85rem; }
    /* Indicador de aproveitamento do coeficiente máximo (#569) — mesma faixa
       de KPIs do Resumo (.kpis), logo abaixo da cascata da Incorporação. */
    .kpis.aproveitamento { margin-top: 14px; }
    urbi-banner.aviso-aproveitamento { display: block; margin-top: 12px; }
    /* Indicador de área privativa alocada (#573) — mesmo padrão de faixa de
       KPIs do indicador de aproveitamento, logo abaixo da tabela de Produtos. */
    .kpis.area-alocada { margin-top: 14px; }
    urbi-banner.aviso-area-alocada { display: block; margin-top: 12px; }
    urbi-banner.aviso-permuta-produto { display: block; margin: 0 0 12px; }

    /* Catálogo de Produtos (#315) — mesmo padrão de tabela dinâmica de
       tela-empreendimento-tipologias.ts: colgroup de larguras fixas, edição
       inline por célula, linha de total, VGV calculado (não editável). */
    ${larguraMinima('table.prod', [...colunasProduto(false).map((c) => c.tipo), 'acoes'])}
    table.prod { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; table-layout: fixed; }
    table.prod th {
      text-align: left; font-weight: 600; padding: 8px 4px; font-size: var(--texto-rotulo, 0.75rem);
      color: var(--cor-texto-sec);
      border-bottom: 1px solid var(--cor-borda);
    }
    table.prod th.num, table.prod td.num { text-align: right; }
    table.prod td { padding: 6px 4px; border-bottom: 1px solid var(--cor-borda-sutil); font-size: var(--texto-corpo, 0.8125rem); }
    /* Larguras por tipo de coluna em larguras-coluna.ts; a rolagem horizontal
       fica no contêiner, nunca no documento (#781, #1165). */
    .prod-rolagem { overflow-x: auto; }
    /* Dez colunas: a tabela avança sobre o respiro da própria faixa. */
    @media (min-width: 600px) { .prod-rolagem { margin-inline: -14px; } }
    /* O respiro já é o do cartão aberto; um urbi-hospedeiro aqui somaria outro e estreitaria o Nome. */
    .detalhe-produtos { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    table.prod td.calc { color: var(--cor-texto-sec); }
    table.prod td.nome urbi-input { width: 100%; }
    table.prod td.tipo urbi-select { width: 100%; }
    table.prod td viab-num { width: 100%; }
    table.prod td.vgv-calc { font-weight: 600; color: var(--cor-texto-forte); }
    table.prod tr.total td { font-weight: 700; border-top: 2px solid var(--cor-borda); border-bottom: none; padding-top: 10px; }
    .prod-vazio { padding: 8px 0; }

    /* #1034: no celular, Áreas (900px mínimos) e Produtos (1060px) deixavam os
       campos a centenas de pixels à direita — quem abria a tela via só a coluna
       Descrição e nenhum campo para preencher. Abaixo de 600px cada linha vira
       um bloco: o nome em cima, o campo inteiro embaixo, e os números em duas
       colunas com o rótulo (data-rotulo, a mesma lista que desenha o cabeçalho)
       acima de cada valor. O rótulo visual não substitui o cabeçalho para leitor
       de tela — ver a regra do thead abaixo. É o mesmo template e a mesma fiação de eventos do
       desktop — só a disposição muda. O limite é 599px, e não 600px: em 600px
       (tablet em pé) a tabela continua, e os casos de render dessas tabelas
       medem justamente nessa largura. */
    @media (max-width: 599px) {
      table.areas, table.areas.lote, table.prod { min-width: 0; table-layout: auto; }
      /* O cabeçalho sai só VISUALMENTE: continua na árvore de acessibilidade, e
         com os papéis ARIA explícitos do template (table/rowgroup/row/
         columnheader/cell) cada célula segue associada à sua coluna mesmo com o
         display de bloco — sem os papéis, navegadores (o Safari do iOS, sobretudo)
         descartam a semântica de tabela quando o display muda. */
      table.areas thead, table.prod thead {
        position: absolute; width: 1px; height: 1px; overflow: hidden;
        clip-path: inset(50%); white-space: nowrap;
      }
      table.areas colgroup, table.prod colgroup { display: none; }
      table.areas, table.areas tbody, table.prod, table.prod tbody { display: block; }
      table.areas tr, table.prod tr {
        display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px 12px;
        padding: 10px 0; border-bottom: 1px solid var(--cor-borda-sutil);
      }
      table.areas td, table.prod td { display: block; padding: 0; border: 0; min-width: 0; text-align: left; }
      table.areas td.num, table.prod td.num { text-align: left; }
      table.areas td.area-rotulo, table.areas td.area-campo, table.prod td.nome, table.prod td.tipo { grid-column: 1 / -1; }
      /* Na meia linha, o preço com centavos e o VGV de nove dígitos seriam cortados (#1165). */
      table.prod td[data-rotulo="Preço de venda"], table.prod td[data-rotulo="VGV"] { grid-column: 1 / -1; }

      table.areas td[data-rotulo]::before, table.prod td[data-rotulo]::before {
        content: attr(data-rotulo); display: block; margin-bottom: 2px;
        font-size: 0.68rem; font-weight: 600; text-transform: uppercase; color: var(--cor-texto-sec);
      }
      table.areas td.num:empty::before, table.prod td[data-rotulo=""]::before { display: none; }
      .area-seletor { flex-wrap: wrap; }
      .area-valor { width: 100%; }
      table.prod tr.total { border-bottom: 0; }
      /* Célula vazia (campo de linha calculada, Tipo e Preço na linha de Total)
         sai só da vista, como o thead: fora da árvore de acessibilidade, as
         células seguintes mudariam de coluna para o leitor de tela (achado P2
         do Codex). */
      table.areas td:empty, table.prod td:empty {
        position: absolute; width: 1px; height: 1px; overflow: hidden;
        clip-path: inset(50%); white-space: nowrap;
      }
    }
    .acoes-topo { margin-top: 16px; }
  `];

  private _idCarregado: number | null = null;

  connectedCallback() {
    super.connectedCallback();
    this._init();
  }
  /** Cartões recolhíveis já iniciados (estado lembrado aplicado uma vez por elemento). */
  private _cartoesIniciados = new WeakMap<object, string>();

  updated(ch: Map<string, unknown>) {
    iniciarCartoes(this.renderRoot, this._cartoesIniciados);
    // O catálogo mudou (lido ou gravado): a casca do Preliminar o usa na faixa de
    // indicadores e no sinal de Premissas da barra de etapas. Leitura que falhou não
    // avisa: a lista vazia dela passaria por estudo sem produto.
    if (ch.has('produtos') && this._produtosLidos) {
      this.dispatchEvent(new CustomEvent('viab:produtos-alterados', {
        detail: { produtos: this.produtos }, bubbles: true, composed: true,
      }));
    }
    // Só recarrega (e refaz o fetch de benchmarks/config) quando muda o ESTUDO
    // de fato — não a cada tecla propagada de volta via viab:premissas-change (#6).
    if (ch.has('estudo') && this.estudo?.id !== this._idCarregado) this._init();
  }
  willUpdate(ch: Map<string, unknown>) {
    // O retrato do servidor mudou com o MESMO estudo e esta tela montada
    // (Núcleo gravou a área do terreno, troca de status): rebase do formulário
    // — ver `rebasearRascunho`. Na primeira atualização o valor anterior é
    // `undefined`, e o `_init` já usou o retrato.
    const anterior = ch.get('estudoSalvo') as Record<string, any> | null | undefined;
    if (ch.has('estudoSalvo') && anterior && this.estudoSalvo && this.estudoSalvo !== anterior
      && this.estudoSalvo.id === this._idCarregado) {
      const r = rebasearRascunho(this.form, this._snapshot, this.estudoSalvo);
      this.form = r.form;
      this._snapshot = r.snapshot;
      this._dirty = this._formDifereSnapshot();
    }
  }

  /**
   * #597 — mesma corrida que `tela-graficos.ts` teve (PR 580): navegar do
   * estudo A para o B dispara uma 2ª `_init()` antes de a 1ª responder, e não
   * há ordem garantida entre duas fetches HTTP. Sem guarda, a resposta de A
   * podia chegar por último e sobrescrever `produtos`/`benchmarks`/
   * `aliquotaRet` com o catálogo errado — silenciosamente, porque
   * `_idCarregado` já tinha sido marcado para B e nada disparava recarga.
   * Aqui o dano é maior que em `tela-graficos.ts`: a tela é editável, e um
   * Salvar em cima do estado misturado grava o catálogo errado.
   *
   * `form`/`_snapshot`/`_dirty`/`erros`/`erroGeral` são atribuídos ANTES do
   * `await` — síncronos, sempre do `estudo` corrente na hora da chamada, sem
   * corrida possível. `produtos` é LIMPO na troca de estudo (mesmo padrão de
   * `tela-graficos.ts`) para o catálogo de A não continuar na tela durante o
   * carregamento de B. O `id` é capturado antes das chamadas e conferido
   * depois (inclusive no `catch`), e a resposta que ficou para trás é
   * descartada em silêncio — quem atualiza a tela é a chamada mais nova.
   */
  private async _init() {
    if (!this.estudo) return;
    const id = this.estudo.id;
    this._idCarregado = id ?? null;
    this.form = { ...this.estudo };
    // O retrato é o do servidor, não o `estudo` corrente: remontada depois de
    // uma troca de página, a tela reencontra o rascunho como rascunho.
    this._snapshot = retratoSalvo(this.estudo, this.estudoSalvo);
    this._dirty = this._formDifereSnapshot();
    this.erros = {};
    this.erroGeral = '';
    this.produtos = [];
    this._catalogoCarregado = false;
    this._produtosLidos = false;
    try {
      // A ordem das chamadas (benchmarks, config, produtos) é a que os testes de
      // corrida (#597) enumeram — não a reordene.
      const [bm, cfg, prod] = await Promise.all([
        listarBenchmarks(this.estudo.tipo_empreendimento), buscarConfig(),
        listarProdutosPreliminar(this.estudo.id).then((r) => {
          if (respostaAindaVale(id, this.estudo?.id)) { this.produtos = r?.dados || []; this._produtosLidos = !!r && !r.erro; }
          return r;
        }),
      ]);
      if (!respostaAindaVale(id, this.estudo?.id)) return; // o estudo mudou enquanto isto estava em voo
      this.benchmarks = bm?.dados || [];
      this.aliquotaRet = Number(cfg?.parametros?.aliquota_ret_pct) || 4;
      this.produtos = prod?.dados || [];
      this._catalogoCarregado = true;
    } catch (e) {
      if (!respostaAindaVale(id, this.estudo?.id)) return;
      console.error(e);
      // ⚠️ Nunca marca `_catalogoCarregado` aqui: o VGV segue INDEFINIDO (não
      // 0) até um fetch bem-sucedido, mesmo que a sessão nunca volte a tentar.
    }
  }

  private _entradaProforma(): ProformaInput {
    return { ...this.form, aliquota_ret_pct: this.aliquotaRet, produtos: this.produtos } as ProformaInput;
  }

  private _set(k: string, v: any) {
    this.form = { ...this.form, [k]: v };
    this._dirty = this._formDifereSnapshot();
    // Ao editar, limpa o erro daquele campo (o resumo em banner persiste até o
    // próximo Salvar).
    if (this.erros[k]) { const { [k]: _omit, ...resto } = this.erros; this.erros = resto; }
    // Propaga em tempo real para a tela do estudo, que reflete em Proforma e
    // Gráficos instantaneamente (#6). Não persiste — persistência é no Salvar.
    this.dispatchEvent(new CustomEvent('viab:premissas-change', {
      detail: { dados: dadosPropagaveis(this.form) }, bubbles: true, composed: true,
    }));
  }


  private _campoMudou(k: string): boolean {
    return campoMudou(this.form, this._snapshot, k);
  }

  private _formDifereSnapshot(): boolean {
    return premissasNaoSalvas(this.form, this._snapshot);
  }

  private _num(k: string): number | null {
    const v = this.form[k];
    if (v === '' || v == null) return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  }

  // Grandezas de ligação para a conversão de unidades (Parte 2), do estado atual.
  // O VGV e as áreas não dependem dos campos de custo/permuta, então não há
  // circularidade.
  //
  // #570: a tradução Proforma → ctx mora em `ctxConversaoPreliminar`, e a tela
  // não monta mais o objeto à mão. As duas bases de área da permuta física
  // eram lidas AQUI dos campos legados enquanto o motor já usava o catálogo —
  // a badge "% área venda" convertia sobre uma base e o cálculo usava outra.
  private _ctxConversao(): CtxConversao {
    const ctx = ctxConversaoPreliminar(calcularProforma(this._entradaProforma()));
    // ⚠️ #711, rodadas 5 e 6: enquanto o catálogo de Produtos não terminou de
    // carregar (ou falhou), `calcularProforma` devolve VALORES PROVISÓRIOS
    // para toda grandeza que depende do catálogo — não só VGV (rodada 5):
    // `areaVendavelR`/`areaVendavelNR` também caem no fallback legado quando
    // `produtos` está `[]` (`semProdutos`, em `proforma.ts`), que durante o
    // carregamento é um FALSO "sem catálogo" — o estudo salvo pode ter um
    // catálogo real que só ainda não chegou. A rodada 5 apagou só as 3
    // chaves de VGV e a rodada 6 achou que as outras duas grandezas
    // catalog-derived ficaram de fora — a mesma classe de bug, achada de
    // novo por listar o que apagar em vez de listar o que É seguro.
    //
    // Inversão (armadilha 14 do CLAUDE.md): em vez de enumerar mais uma
    // chave contaminada a cada rodada, um ALLOWLIST do que é comprovadamente
    // síncrono — nunca depende de `produtos` — e por isso sempre confiável
    // mesmo durante o carregamento: `areaVendavel` (Loteamento vem da
    // cascata do terreno; Incorporação soma `area_pvt_*`, campos do form) e
    // `areaPrivativa` (mesma fonte). Qualquer chave nova que
    // `ctxConversaoPreliminar` vier a expor no futuro nasce EXCLUÍDA por
    // padrão, não incluída por engano.
    if (!this._catalogoCarregado) {
      return { areaVendavel: ctx.areaVendavel, areaPrivativa: ctx.areaPrivativa };
    }
    return ctx;
  }

  // Troca a unidade de um campo (Parte 2): converte o valor atual para a unidade
  // nova (equivalente), depois muda o modo. Se a base não estiver definida
  // (grandeza de ligação genuinamente AUSENTE do ctx — #711 deixou a ligação
  // CONHECIDA e igual a 0 de contar como indefinida, só para esta decisão de
  // troca de badge; ver `trocaBadgePremissas`) ou o valor estiver vazio, não
  // converte — mantém o valor atual do campo destino.
  private _trocarUnidade(cu: CustoUnidade, nova: CustoUnidade['opcoes'][number]) {
    const modoAtual = modoEfetivo(cu, this.form[cu.modoKey]);
    if (nova.valor === modoAtual) return;
    const atual = cu.opcoes.find((o) => o.valor === modoAtual) ?? cu.opcoes[0];
    // #515: a decisão saiu daqui para `trocaBadgePremissas`, pura e testável —
    // pelo mesmo motivo da #255 e da #442: enquanto morava dentro deste método
    // privado, nenhum teste a alcançava, e o defeito era exatamente uma ordem
    // errada entre duas linhas.
    //
    // O que mudou: o modo trocava SEMPRE, e o canônico só era gravado quando a
    // conversão dava certo. Em estudo legado SEM a grandeza de ligação (VGV
    // zerado, área vendável zerada), o modo mudava com o canônico nulo — e aí
    // `proforma.ts` passava a ler a coluna do modo novo, que nunca foi
    // preenchida. O custo mudava de valor por um clique de apresentação.
    const decisao = trocaBadgePremissas({
      valorAtual: this._num(atual.campo),
      valorDestino: this._num(nova.campo),
      canonicoPersistido: this._num(cu.campoCanonico),
      convAtual: atual.conv,
      convNova: nova.conv,
      ctx: this._ctxConversao(),
    });
    if (!decisao.trocar) return;
    // ⚠️ **O canônico vem ANTES do modo, e a ordem é observável.** `_set`
    // emite `viab:premissas-change`, então gravar o modo primeiro publica um
    // estado intermediário — modo novo com canônico ainda nulo — que é
    // precisamente o estado corrompido que a #515 conserta, e a Proforma-pai
    // recalcula em cima dele. Inverter estas duas linhas deixava a suíte verde
    // até o teste de ordem existir.
    if (decisao.canonico !== undefined) this._set(cu.campoCanonico, decisao.canonico);
    this._set(cu.modoKey, nova.valor);
  }

  // #664 (caminho B): com canônico presente, o valor exibido SAI do canônico ou não
  // sai — nunca cai no histórico da coluna por unidade.
  //
  // O defeito que isto corrige: quando a grandeza de LIGAÇÃO do destino está zerada
  // (VGV 0, área vendável 0), `converterUnidade` devolve `null` porque não há por
  // que dividir. O `?? this._num(op.campo)` que existia aqui então desenhava o
  // valor HISTÓRICO daquela unidade — digamos `30` — enquanto a Proforma seguia
  // aplicando o canônico, digamos R$ 1.000.000. A tela mostrava um número que o
  // motor não usa, que é a mesma classe de mentira da #442.
  //
  // Campo vazio é a resposta honesta: não há valor NAQUELA unidade enquanto a
  // ligação for zero. O cálculo nunca esteve errado — só a exibição.
  //
  // ⚠️ O ramo LEGADO (canônico ausente) não muda, e a diferença é o ponto: ali o
  // histórico é a única fonte que existe, e lê-lo não contradiz motor nenhum.
  // Escrever a coluna por unidade para "consertar" isto é proibido — § Fonte de
  // verdade da quantidade econômica, e a #442/#515 já registraram o porquê.
  private _valorUnidade(cu: CustoUnidade, op: CustoUnidade['opcoes'][number]): number | null {
    const canonico = this._num(cu.campoCanonico);
    if (canonico === null) return this._num(op.campo); // estudo legado, sem mutação implícita
    return converterUnidade({ tipo: 'identidade' }, op.conv, canonico, this._ctxConversao());
  }

  private _editarCustoUnidade(cu: CustoUnidade, op: CustoUnidade['opcoes'][number], valor: number | null) {
    this._set(op.campo, valor);
    if (valor === null) { this._set(cu.campoCanonico, null); return; }
    const canonico = converterUnidade(op.conv, { tipo: 'identidade' }, valor, this._ctxConversao());
    // #711, rodada 3 (achado do Codex): quando a conversão FALHA (ligação
    // ainda indefinida/zerada), o canônico antigo não pode ficar parado —
    // ele passaria a descrever um número que o usuário acabou de substituir.
    // Isso é sério sobretudo quando o canônico antigo é um ZERO plantado por
    // um clique de badge anterior (#711): sem limpar aqui, o valor digitado
    // (`op.campo`, já gravado acima) nunca teria como derrubar aquele 0 —
    // `proforma.ts` continuaria lendo o canônico congelado para sempre,
    // mesmo depois de a ligação existir. Limpar volta a linha para "legado":
    // a Proforma passa a ler `op.campo` dinamicamente, acompanhando a
    // ligação assim que ela existir — exatamente o que já acontece quando o
    // campo é esvaziado (`valor === null`, acima).
    this._set(cu.campoCanonico, canonico);
  }

  render() {
    if (!this.estudo) return nothing;
    // #88: no Avançado a aba Premissas não tem conteúdo — todo o formulário
    // estático (áreas/produtos/custos/impostos/deduções) é exclusivo do
    // Preliminar. O host (tela-avancado) já nem monta este componente para o
    // Avançado; este guard é a rede de segurança que garante "nenhum conteúdo".
    // Os campos seguem no schema: proforma.ts ainda os lê para os KPIs do Resumo.
    if (this.estudo.nivel_analise === 'avancado') return nothing;
    const lot = this.estudo.tipo_empreendimento === 'loteamento';
    // No Avançado o Terreno vive em Empreendimento → Informações (#53).
    const avancado = this.estudo.nivel_analise === 'avancado';
    // Loteamento e Incorporação usam a tabela em cascata (2026-08-03 / #564) —
    // AREAS_LOT/AREAS_INC só sobrevivem em TODOS_NUM, pro tipo numérico dos
    // campos que as duas tabelas editam.
    const custos = CUSTOS.filter((c) => !c.so || c.so === this.estudo.tipo_empreendimento);
    const dis = !this.editavel;
    // Categorias com a permuta física declarada POR PRODUTO (aba Produtos): os campos por área delas ficam desabilitados.
    const permutaProd = permutaFisicaPorProdutosDoEstudo(this._entradaProforma());
    this._obrigCache = camposObrigatorios(this.form, this.estudo.tipo_empreendimento);

    return html`
      ${this.secao === 'terreno' ? html`
        ${!avancado ? html`
          <urbi-card titulo="Imagem principal" data-recolhivel="premissas-imagem" data-padrao-fechado
          @click=${(e: Event) => aoClicarCartao(e, 'premissas-imagem')}>
          <urbi-hospedeiro slot="detalhe" @click=${(e: Event) => e.stopPropagation()}>
            <viab-imagem-principal .estudo=${this.estudo} .editavel=${this.editavel}></viab-imagem-principal>
          </urbi-hospedeiro>
        </urbi-card>` : nothing}

        <urbi-card titulo="Terreno & Áreas" data-recolhivel="premissas-terreno"
          @click=${(e: Event) => aoClicarCartao(e, 'premissas-terreno')}>
          <urbi-hospedeiro slot="detalhe" @click=${(e: Event) => e.stopPropagation()}>
          ${!avancado ? html`
            <div class="secao grupo grupo-a">
              <h4>Terreno</h4>
              ${this.estudo.origem_terreno === 'nucleo'
                ? html`<viab-terreno-nucleo
                    .estudo=${this.estudo}
                    .editavel=${this.editavel && this.estudo.status === 'rascunho'}
                  ></viab-terreno-nucleo>`
                : html`<div class="grid">
                    ${this._input({ k: 'terreno_manual_nome', label: 'Nome do terreno', t: 'txt' }, dis)}
                    ${this._input({ k: 'terreno_manual_area', label: 'Área do terreno', t: 'num', sufixo: 'm²' }, dis)}
                  </div>`}
              ${!lot
                ? html`<div class="grid subgrid">${TERRENO_COEF.map((c) => this._input(c, dis))}</div>`
                : nothing}
            </div>` : nothing}

          <div class="secao grupo grupo-b">
            <h4>Áreas</h4>
            ${lot ? this._renderTabelaAreasLoteamento(dis) : this._renderTabelaAreasIncorporacao(dis)}
            ${!lot ? this._renderAproveitamentoCoeficiente() : nothing}
          </div>

          ${this._renderRodapeForm()}
        </urbi-hospedeiro>
        </urbi-card>
      ` : nothing}

      ${this.secao === 'custos' ? html`
        <urbi-card titulo="Custos" data-recolhivel="premissas-custos"
          @click=${(e: Event) => aoClicarCartao(e, 'premissas-custos')}>
          <urbi-hospedeiro slot="detalhe" @click=${(e: Event) => e.stopPropagation()}>
          <div class="secao grupo grupo-a">
            <h4>Custos</h4>
            <div class="checks">
              ${CHECKS_CUSTO.map((chk) => html`
                <urbi-checkbox
                  label=${chk.label}
                  ?desabilitado=${dis}
                  ?marcado=${this.form[chk.k] !== false}
                  @urbi:checkbox-change=${(e: CustomEvent) => this._set(chk.k, e.detail.marcado)}
                ></urbi-checkbox>`)}
            </div>
            <div class="grid grid-3col">
              ${CUSTOS_UNIDADE
                .filter((cu) => !cu.so || cu.so === this.estudo.tipo_empreendimento)
                .map((cu) => this._custoUnidade(cu, dis))}
              ${custos.map((c) => this._input(c, dis, this.form[CAMPO_PARA_CONSIDERAR[c.k]] === false))}
            </div>
          </div>

          <div class="secao grupo grupo-b">
            <h4>Impostos</h4>
            <div class="checks">
              <urbi-checkbox
                label="Sujeito a RET (alíquota fixa ${this.aliquotaRet}%)"
                ?desabilitado=${dis}
                ?marcado=${!!this.form.sujeito_ret}
                @urbi:checkbox-change=${(e: CustomEvent) => this._set('sujeito_ret', e.detail.marcado)}
              ></urbi-checkbox>
            </div>
            <div class="grid">${IMPOSTOS.map((c) => {
              const bloqImposto = !!this.form.sujeito_ret;
              return this._input(c, dis || bloqImposto, bloqImposto);
            })}</div>
          </div>

          <div class="secao grupo grupo-a">
            <h4>Deduções</h4>
            <div class="grid">${DEDUCOES.map((c) => this._input(c, dis))}</div>
          </div>

          ${this._renderRodapeForm()}
        </urbi-hospedeiro>
        </urbi-card>
      ` : nothing}

      ${this.secao === 'produtos' ? html`
        <urbi-card titulo="Produtos" data-recolhivel="premissas-produtos"
          @click=${(e: Event) => aoClicarCartao(e, 'premissas-produtos')}>
          <div slot="detalhe" class="detalhe-produtos" @click=${(e: Event) => e.stopPropagation()}>
          <div class="secao grupo grupo-a">
            <h4>Produtos</h4>
            ${this._renderTabelaProdutos(dis, lot)}
          </div>
          ${this._renderAlocacaoAlv()}

          ${this._renderRodapeForm()}
        </div>
        </urbi-card>
        ${this.confirmRemoverProduto ? this._renderConfirmRemoverProduto() : nothing}

        ${this._renderResumo(lot)}
      ` : nothing}

      ${this.secao === 'permutas' ? html`
        <urbi-card titulo="Permutas" data-recolhivel="premissas-permutas"
          @click=${(e: Event) => aoClicarCartao(e, 'premissas-permutas')}>
          <urbi-hospedeiro slot="detalhe" @click=${(e: Event) => e.stopPropagation()}>
          <div class="secao grupo grupo-a">
            <h4>Permuta física</h4>
            ${this._renderAvisoPermutaPorProduto(permutaProd, lot)}
            <div class="grid">
              ${lot
                ? this._custoUnidade(PERMUTA_UNIDADE, dis || permutaProd.residencial.ativa)
                : html`${this._custoUnidade(PERMUTA_FIS_R, dis || permutaProd.residencial.ativa)}${this._custoUnidade(PERMUTA_FIS_NR, dis || permutaProd.nao_residencial.ativa)}`}
            </div>
          </div>

          <div class="secao grupo grupo-b">
            <h4>Permuta financeira</h4>
            <div class="grid">
              ${lot
                ? this._custoUnidade(PERMUTA_FIN_LOT, dis)
                : html`${this._custoUnidade(PERMUTA_FIN_R, dis)}${this._custoUnidade(PERMUTA_FIN_NR, dis)}`}
            </div>
          </div>

          ${this._renderRodapeForm()}
        </urbi-hospedeiro>
        </urbi-card>
      ` : nothing}
    `;
  }

  // Aviso da aba Permutas quando a permuta física de uma categoria vem do
  // catálogo: os campos por área dela ficam desabilitados (a Proforma os ignora)
  // e o texto diz onde editar. Nada é mostrado enquanto nenhum produto permuta.
  private _renderAvisoPermutaPorProduto(
    pp: ReturnType<typeof permutaFisicaPorProdutosDoEstudo>, lot: boolean,
  ): TemplateResult {
    const categorias = [
      { chave: 'residencial', rotulo: lot ? 'A permuta física' : 'A permuta física residencial', p: pp.residencial },
      { chave: 'nao_residencial', rotulo: 'A permuta física não residencial', p: pp.nao_residencial },
    ].filter((c) => c.p.ativa);
    if (categorias.length === 0) return html``;
    return html`${categorias.map((c) => html`
      <urbi-banner class="aviso-permuta-produto" variante="info">
        ${c.rotulo} vem do catálogo de produtos: ${fmtNum(c.p.unidades, 0)} unidade(s), ${fmtM2(c.p.areaM2)},
        valoradas pelo preço de cada produto. Para alterar, edite "Unidades permutadas" na aba Produtos;
        os campos abaixo ficam desabilitados e não entram no cálculo.
      </urbi-banner>`)}`;
  }

  // Rodapé de formulário (erro geral + banner de "não salvo" + botão Salvar)
  // — repetido em cada sub-aba porque o formulário/dirty/save são ÚNICOS e
  // globais (ver comentário na prop `secao`); salvar de qualquer sub-aba
  // salva as premissas inteiras.
  private _renderRodapeForm(): TemplateResult {
    return html`
      ${this.erroGeral ? html`<urbi-banner variante="erro">${this.erroGeral}</urbi-banner>` : nothing}
      ${this.editavel
        ? html`
            ${this._dirty ? html`<urbi-banner variante="alerta">
              As alterações não são salvas automaticamente — clique em “Salvar premissas” antes de sair desta página.
            </urbi-banner>` : nothing}
            <div class="form-acoes">
              <urbi-botao variante="primario" ?carregando=${this.salvando} @click=${this._salvar}>Salvar premissas</urbi-botao>
            </div>`
        : html`<p class="sec">Somente leitura neste status/função.</p>`}
    `;
  }

  // `aten` (bug #15): campo cujo dado não entra no cálculo naquele momento
  // (ex.: custo do terreno desligado, lado não escolhido da permuta) — fica cinza.
  private _input(c: Campo, dis: boolean, aten = false): TemplateResult {
    const w = larguraClasse(c);
    if (c.t === 'txt') {
      return html`<urbi-input
        class=${w}
        label=${c.label} ?desabilitado=${dis}
        .valor=${String(this.form[c.k] ?? '')}
        @urbi:input-change=${(e: CustomEvent) => this._set(c.k, e.detail.valor)}
      ></urbi-input>`;
    }
    return html`<viab-num
      class=${w}
      label=${c.label} sufixo=${c.sufixo ?? ''} ?desabilitado=${dis} ?atenuado=${aten}
      ?obrigatorio=${this._obrigCache.has(c.k)} erro=${this.erros[c.k] ?? ''}
      .valor=${this._num(c.k)}
      @urbi:input-numero-change=${(e: CustomEvent) => this._set(c.k, e.detail.valor)}
    ></viab-num>`;
  }

  // Campo ÚNICO com unidade (#5): rótulo em cima; abaixo, as BADGES interativas de
  // unidade (seleção mútua — só uma `?ativo` por vez) + o valor da unidade ativa,
  // como um só campo. Clicar numa badge troca `<modoKey>` → recalcula (a badge é o
  // gatilho; a regra unidade→cálculo mora aqui). O campo canônico é a fonte de
  // verdade; os campos históricos por unidade só dão compatibilidade a estudos
  // sem canônico e aos consumidores que a #260 ainda migrará.
  private _custoUnidade(cu: CustoUnidade, dis: boolean): TemplateResult {
    const modo = modoEfetivo(cu, this.form[cu.modoKey]);
    const op = cu.opcoes.find((o) => o.valor === modo) ?? cu.opcoes[0];
    // Obrigatório/erro seguem o campo da unidade ATIVA (ex.: Infraestrutura/Construção).
    const obrig = this._obrigCache.has(op.campo);
    const erro = this.erros[op.campo] ?? '';
    return html`
      <div class="campo-unidade p3">
        <label class="cu-rotulo">${cu.rotulo}${obrig ? html`<span class="cu-req" aria-hidden="true">*</span>` : nothing}</label>
        <div class="cu-linha">
          <div class="cu-badges" role="group" aria-label=${`Unidade de ${cu.rotulo}`}>
            ${cu.opcoes.map((o) => html`
              <urbi-badge
                cor="info" interativo ?ativo=${o.valor === modo}
                class=${dis ? 'cu-badge-dis' : ''}
                @click=${() => { if (!dis) this._trocarUnidade(cu, o); }}
              >${o.rotulo}</urbi-badge>`)}
          </div>
          <viab-num class="cu-valor" sufixo=${op.sufixo} ?desabilitado=${dis} erro=${erro}
            .valor=${this._valorUnidade(cu, op)}
            @urbi:input-numero-change=${(e: CustomEvent) => this._editarCustoUnidade(cu, op, e.detail.valor)}
          ></viab-num>
        </div>
      </div>
    `;
  }

  // ── Catálogo de Produtos (#315) — tabela add/remove, CRUD à parte do form ──

  // `lot` é OBRIGATÓRIO (sem default): é ele que decide os RÓTULOS das colunas
  // (a base do % — ALV ou áreas privativas fechadas — e "Comercial" no Tipo;
  // #781, #784), e um default silencioso mostraria a base errada num dos tipos
  // sem nada ficar vermelho. Apagar o argumento na chamada vira `TS2554`.
  private _renderTabelaProdutos(dis: boolean, lot: boolean): TemplateResult {
    if (this.produtos.length === 0) {
      return html`
        <div class="prod-vazio">
          <urbi-estado-vazio icone="fa-solid fa-boxes-stacked"
            mensagem="Nenhum produto cadastrado — adicione o primeiro."></urbi-estado-vazio>
        </div>
        ${!dis ? html`
          <div class="acoes-topo">
            <urbi-botao variante="secundario" icone="fa-solid fa-plus" @click=${this._adicionarProduto}>
              Adicionar Produto
            </urbi-botao>
          </div>` : nothing}
      `;
    }
    // Base (ALV / áreas privativas fechadas) e catálogo já com a área DERIVADA —
    // `produtosDoEstudo` é o mesmo caminho do motor, então a tela nunca mostra um
    // número que a Proforma não usa.
    const alv = baseProdutosM2(this._entradaProforma());
    const efetivos = produtosDoEstudo(this._entradaProforma());
    const { vgv, unidades } = totalProdutos(efetivos);
    // Uma lista só governa colgroup, cabeçalho, corpo e total — ver `colunasProduto`.
    // De um bilhão em diante o VGV pede mais espaço, que sai do Nome.
    const colunas = colunasProduto(lot).map((c) => (c.tipo === 'moedaTotal' ? { ...c, tipo: tipoMoeda('moedaTotal', [vgv]) } : c));
    const somaPct = somaPctAlv(this.produtos, alv);
    const areaTotal = this.produtos.reduce((t, x) => t + areaTotalDaLinha(x, alv), 0);
    const totalPorColuna = (chave: string, rotulo: string): TemplateResult => {
      switch (chave) {
        case 'nome': return html`<td role="cell" data-rotulo=${rotulo}>Total</td>`;
        case 'pct': return html`<td role="cell" class="num" data-rotulo=${rotulo}>${fmtPctAlv(somaPct)}</td>`;
        case 'unidades': return html`<td role="cell" class="num" data-rotulo=${rotulo}>${fmtNum(unidades, 0)}</td>`;
        case 'unidadesPermutadas': return html`<td role="cell" class="num" data-rotulo=${rotulo}>${fmtNum(this.produtos.reduce((t, x) => t + unidadesPermutadasDoProduto(x), 0), 0)}</td>`;
        case 'areaTotal': return html`<td role="cell" class="num" data-rotulo=${rotulo}>${fmtM2(areaTotal)}</td>`;
        case 'area': return html`<td role="cell" class="num" data-rotulo=${rotulo}>${unidades > 0 ? fmtM2(areaTotal / unidades) : '—'}</td>`;
        case 'vgv': return html`<td role="cell" class="num" data-rotulo=${rotulo}>${fmtR$(vgv)}</td>`;
        default: return html`<td role="cell" data-rotulo=${rotulo}></td>`;
      }
    };
    return html`
      <div class="prod-rolagem">
      <table class="prod" role="table">
        <colgroup>
          ${colunas.map((c) => html`<col class="${c.classe} ${COL[c.tipo]}">`)}
          ${dis ? nothing : html`<col class="p-acao ${COL.acoes}">`}
        </colgroup>
        <thead role="rowgroup">
          <tr role="row">
            ${colunas.map((c) => html`<th role="columnheader" class=${c.num ? 'num' : nothing}>${c.rotulo}</th>`)}
            ${dis ? nothing : html`<th role="columnheader"></th>`}
          </tr>
        </thead>
        <tbody role="rowgroup">
          ${this.produtos.map((p) => this._linhaProduto(p, dis, colunas, alv, lot))}
          <tr role="row" class="total">
            ${colunas.map((c) => totalPorColuna(c.chave, c.rotulo))}
            ${dis ? nothing : html`<td role="cell"></td>`}
          </tr>
        </tbody>
      </table>
      </div>
      ${!dis ? html`
        <div class="acoes-topo">
          <urbi-botao variante="secundario" icone="fa-solid fa-plus" @click=${this._adicionarProduto}>
            Adicionar Produto
          </urbi-botao>
        </div>` : nothing}
    `;
  }

  // `colunas` é OBRIGATÓRIO (sem default) de propósito: é a MESMA lista que já
  // desenhou o cabeçalho e a linha de Total, e cada célula sai dela — sem o
  // parâmetro, corpo e cabeçalho poderiam divergir em silêncio, a classe de
  // defeito que a auditoria da Rodada 9 cobrou. `alv` é a base do % (ALV ou áreas
  // privativas fechadas) e `lot` só decide o rótulo "Comercial" do Tipo — ambos
  // obrigatórios: sem a base a área derivada cairia em 0 sem erro nenhum.
  private _linhaProduto(p: any, dis: boolean, colunas: ColunaProduto[], alv: number, lot: boolean): TemplateResult {
    const areaMedia = areaMediaDaLinha(p, alv);
    const vgvLinha = vgvProduto({ ...p, area_media_m2: areaMedia });
    const numOuNulo = (v: any) => (v !== null && v !== undefined ? Number(v) : null);
    const celula = (chave: string, rotulo: string): TemplateResult => {
      // #1034 (achados P2 do Codex): no celular o cabeçalho da tabela sai e o
      // rótulo de cada célula é só visual (::before), então cada campo precisa
      // do próprio nome acessível — a coluna e o produto. O viab-num o recebe
      // por rotulo-acessivel; o urbi-input do nome e o urbi-select do tipo não
      // têm prop para isso no SDK, e vão num role="group" com aria-label — o
      // mesmo padrão do campo de área (_renderCampoAreaInc).
      const nomeAcessivel = p.nome ? `${rotulo} — ${p.nome}` : rotulo;
      switch (chave) {
        case 'nome': return html`
          <td role="cell" class="nome" data-rotulo=${rotulo} title=${p.nome || nothing}>
            <div role="group" aria-label=${nomeAcessivel}>
              <urbi-input ?desabilitado=${dis} .valor=${p.nome || ''} placeholder="Ex.: Lote"
                @urbi:input-change=${(e: CustomEvent) => this._salvarProduto(p, { nome: e.detail.valor })}
              ></urbi-input>
            </div>
          </td>`;
        case 'tipo': return html`
          <td role="cell" class="tipo" data-rotulo=${rotulo}>
            <div role="group" aria-label=${nomeAcessivel}>
            <urbi-select ?desabilitado=${dis}
              .valor=${tipoProdutoEfetivo(p)}
              .opcoes=${[
                { valor: 'residencial', rotulo: 'Residencial' },
                { valor: 'nao_residencial', rotulo: lot ? 'Comercial' : 'Não Residencial' },
              ]}
              @urbi:select-change=${(e: CustomEvent) => this._salvarProduto(p, { tipo: e.detail.valor })}
            ></urbi-select>
            </div>
          </td>`;
        case 'pct': return html`
          <td role="cell" class="num" data-rotulo=${rotulo}>
            <viab-num rotulo-acessivel=${nomeAcessivel} sufixo="%" ?desabilitado=${dis}
              .valor=${pctAlvEfetivo(p, alv)}
              @urbi:input-numero-change=${(e: CustomEvent) => this._salvarProduto(p, { pct_alv: e.detail.valor ?? 0 })}
            ></viab-num>
          </td>`;
        case 'areaTotal': return html`<td role="cell" class="num calc" data-rotulo=${rotulo}>${fmtM2(areaTotalDaLinha(p, alv))}</td>`;
        case 'area': return html`<td role="cell" class="num calc" data-rotulo=${rotulo}>${p.unidades > 0 ? fmtM2(areaMedia) : '—'}</td>`;
        case 'preco': return html`
          <td role="cell" class="num" data-rotulo=${rotulo}>
            <viab-num rotulo-acessivel=${nomeAcessivel} sufixo="R$/m²" ?desabilitado=${dis}
              .valor=${numOuNulo(p.preco_venda_m2)}
              @urbi:input-numero-change=${(e: CustomEvent) => this._salvarProduto(p, { preco_venda_m2: e.detail.valor })}
            ></viab-num>
          </td>`;
        case 'unidades': return html`
          <td role="cell" class="num" data-rotulo=${rotulo}>
            <viab-num rotulo-acessivel=${nomeAcessivel} casas-decimais="0" ?desabilitado=${dis}
              .valor=${numOuNulo(p.unidades)}
              @urbi:input-numero-change=${(e: CustomEvent) => this._salvarProduto(p, dadosEdicaoUnidades(p, e.detail.valor))}
            ></viab-num>
          </td>`;
        case 'unidadesPermutadas': return html`
          <td role="cell" class="num" data-rotulo=${rotulo}>
            <viab-num rotulo-acessivel=${nomeAcessivel} class="u-permutadas" casas-decimais="0" ?desabilitado=${dis}
              .valor=${numOuNulo(p.unidades_permutadas) ?? 0}
              @urbi:input-numero-change=${(e: CustomEvent) => this._editarUnidadesPermutadas(p, e.detail.valor)}
            ></viab-num>
          </td>`;
        case 'vgv': return html`<td role="cell" class="num vgv-calc" data-rotulo=${rotulo}>${fmtR$(vgvLinha)}</td>`;
        default: return html`<td role="cell" data-rotulo=${rotulo}></td>`;
      }
    };
    return html`
      <tr role="row">
        ${colunas.map((c) => celula(c.chave, c.rotulo))}
        ${dis ? nothing : html`
          <td role="cell" class="num">
            <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" .ariaLabel=${'Remover produto'} title="Remover produto"
              @click=${() => { this.confirmRemoverProduto = p; }}></urbi-botao>
          </td>`}
      </tr>
    `;
  }

  private get _ehLoteamento(): boolean {
    return this.estudo?.tipo_empreendimento === 'loteamento';
  }

  /** A base do % (ALV ou áreas privativas fechadas) como está SALVA (`_snapshot`), não a do formulário em edição. */
  private _basePersistida(): number {
    return baseProdutosM2({ ...this._snapshot, aliquota_ret_pct: this.aliquotaRet, produtos: this.produtos } as ProformaInput);
  }

  private _adicionarProduto = async () => {
    // O produto novo nasce com o restante do catálogo: enquanto ele não foi LIDO,
    // `produtos` é o placeholder `[]` e o restante sairia 100%.
    if (!this._produtosLidos) {
      urbiVerso.notificar('Aguarde o carregamento dos produtos para adicionar.', 'alerta');
      return;
    }
    try {
      // #781/#784: o produto novo já nasce com o que falta para fechar 100% da base.
      // Sobre a base PERSISTIDA: o produto é gravado na hora, e uma premissa de área
      // ainda não salva não pode decidir quanto do catálogo já está alocado.
      const restante = alocacaoAlv(this.produtos, this._basePersistida()).restante;
      const dados: Record<string, any> = {
        ordem: this.produtos.length,
        pct_alv: Math.max(0, Math.round(restante * 10000) / 10000),
      };
      const res = await criarProdutoPreliminar(this.estudo.id, dados);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao criar produto', 'erro'); return; }
      this.produtos = [...this.produtos, res];
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao criar produto', 'erro');
    }
  };

  // Permutadas nunca passam das unidades do produto: a API recusa o excedente, e
  // aqui ele é cortado no teto (com aviso) em vez de virar uma mensagem de erro.
  private _editarUnidadesPermutadas(p: any, valor: number | null): void {
    const { dados, teto, limitado } = dadosEdicaoUnidadesPermutadas(p, valor);
    if (limitado) urbiVerso.notificar(`Unidades permutadas limitadas às ${teto} unidades do produto.`, 'alerta');
    void this._salvarProduto(p, dados);
  }

  private async _salvarProduto(p: any, dados: Record<string, any>) {
    try {
      // #781/#784: produto LEGADO (sem `pct_alv`) tem o percentual
      // derivado da área antiga. Editar QUALQUER outro campo sem gravá-lo
      // deixaria o % derivado se mover junto (ex.: mais unidades → % maior, e a
      // área média fixa). Grava o efetivo agora, na primeira edição da linha.
      let enviar = dados;
      //
      // Só com base positiva: sem ela o percentual "não é expressível" e o
      // `pctAlvEfetivo` devolve 0 — gravar esse 0 destruiria a área legada da
      // linha para sempre (a linha deixa de ser legada e passa a valer 0% da
      // ALV, mesmo depois de a cascata ser preenchida).
      if (dados.pct_alv === undefined
        && (p.pct_alv === null || p.pct_alv === undefined || p.pct_alv === '')) {
        // A base PERSISTIDA (`_snapshot`), não a do formulário: o percentual é gravado
        // na hora, e uma premissa de área ainda não salva (ou barrada) deixaria o
        // produto com um % calculado sobre uma base que o estudo não tem.
        const alv = this._basePersistida();
        // Também só entre 0 e 100%: uma linha antiga fora disso (maior que a ALV, ou
        // com área/unidades negativas) não é expressível (a API recusa fora da faixa) e a edição de outro campo não pode morrer por isso.
        const efetivo = pctAlvEfetivo(p, alv);
        if (alv > 0 && efetivo >= 0 && efetivo <= 100) enviar = { ...dados, pct_alv: Math.round(efetivo * 10000) / 10000 };
      }
      const res = await atualizarProdutoPreliminar(this.estudo.id, p.id, enviar);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao salvar produto', 'erro'); return; }
      this.produtos = this.produtos.map((y) => (y.id === p.id ? { ...y, ...enviar } : y));
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar produto', 'erro');
    }
  }

  private _renderConfirmRemoverProduto(): TemplateResult {
    const c = this.confirmRemoverProduto!;
    return html`
      <urbi-modal title="Remover produto" maxWidth="420px" @urbi-modal:close=${() => this.confirmRemoverProduto = null}>
        <p>Remover o produto "${c?.nome || 'sem nome'}"?</p>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <urbi-botao variante="secundario" @click=${() => this.confirmRemoverProduto = null}>Cancelar</urbi-botao>
          <urbi-botao variante="perigo" @click=${this._confirmarRemoverProduto}>Remover</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  private _confirmarRemoverProduto = async () => {
    const c = this.confirmRemoverProduto!;
    this.confirmRemoverProduto = null;
    try {
      const res = await removerProdutoPreliminar(this.estudo.id, c.id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao remover produto', 'erro'); return; }
      this.produtos = this.produtos.filter((y) => y.id !== c.id);
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao remover produto', 'erro');
    }
  };

  /**
   * §Indicador de alocação da base dos produtos (aba Produtos) — #781 no
   * Loteamento (base = ALV), #784 na Incorporação (base = áreas privativas
   * FECHADAS, residencial + não residencial).
   *
   * Substitui o indicador de área da #573/#693: a área do catálogo é DERIVADA da
   * base, então comparar área com área é sempre 0 por construção. O que pode
   * divergir é a soma dos percentuais — e ela precisa ser 100%.
   *
   * ⚠️ A divergência BLOQUEIA (não é mais só informativa, como era na Incorporação
   * pela #693): `_salvar` recusa e `POST /estudos/:id/status` recusa a submissão.
   * Por isso a variante é `erro`, e o texto diz o que trava. Catálogo vazio não
   * bloqueia (estado de quem ainda não chegou aqui), então o aviso só aparece com
   * pelo menos um produto.
   */
  private _renderAlocacaoAlv(): TemplateResult {
    const alv = baseProdutosM2(this._entradaProforma());
    if (alv <= 0 && this.produtos.length === 0) return html``;
    const a = alocacaoAlv(this.produtos, alv);
    const rotulo = rotuloBaseProdutos(this.estudo?.tipo_empreendimento);
    // O estado de erro e os avisos de bloqueio espelham `validarSomaPctAlv`: só
    // valem com produto cadastrado E base positiva. Sem base a regra não se aplica,
    // e anunciar um bloqueio que não existe é o inverso do defeito de falhar aberto.
    const aplica = this.produtos.length > 0 && alv > 0;
    const variante = aplica && a.estado !== 'completa' ? 'erro' : '';
    const m2 = (pct: number) => fmtM2(alv * pct / 100);
    return html`
      <div class="kpis area-alocada">
        <urbi-kpi rotulo=${`Alocado da ${rotulo}`} .valor=${`${fmtPctAlv(a.soma)} (${m2(a.soma)})`}></urbi-kpi>
        <urbi-kpi rotulo=${this._ehLoteamento ? 'Área Líquida de Venda (ALV)' : 'Área privativa fechada'} .valor=${fmtM2(alv)}></urbi-kpi>
        <urbi-kpi rotulo="Restante" .valor=${`${fmtPctAlv(a.restante)} (${m2(a.restante)})`} variante=${variante}></urbi-kpi>
      </div>
      ${aplica && a.estado === 'falta' ? html`
        <urbi-banner class="aviso-area-alocada" variante="erro">
          Faltam ${fmtPctAlv(a.restante)} da ${rotulo} (${m2(a.restante)}) para alocar. Os produtos precisam
          somar 100% da ${rotulo} para salvar as premissas e submeter o estudo.
        </urbi-banner>` : nothing}
      ${aplica && a.estado === 'excesso' ? html`
        <urbi-banner class="aviso-area-alocada" variante="erro">
          Os produtos somam ${fmtPctAlv(a.soma)} da ${rotulo} — ${fmtPctAlv(Math.abs(a.restante))}
          (${m2(Math.abs(a.restante))}) acima do disponível. Os produtos precisam somar 100% da ${rotulo}
          para salvar as premissas e submeter o estudo.
        </urbi-banner>` : nothing}
      ${this._renderAvisoSubmissaoProdutos(this._basePersistida(), rotulo)}
    `;
  }

  /**
   * O que a SUBMISSÃO (e a aprovação) recusaria e o salvamento não: base zerada
   * com produto cadastrado por % e produto que não forma VGV (0 unidades, sem
   * preço, 0% da base). Sobre a base SALVA (`_basePersistida`), a mesma que o
   * servidor lê — uma área ainda não salva não muda o que a submissão vê.
   * A regra e o texto são os do portão (`validarProdutosParaSubmissao`, a mesma
   * função que `POST /estudos/:id/status` chama) — a soma ≠ 100% já tem os dois
   * banners acima, então ela não se repete aqui. Alerta, não erro: não trava o
   * salvamento, avisa o que trava a submissão.
   */
  private _renderAvisoSubmissaoProdutos(base: number, rotulo: string): TemplateResult {
    const r = validarProdutosParaSubmissao(this.produtos, base, rotulo);
    if (r.ok || r.codigo === 'SOMA_ALV_INVALIDA') return html``;
    return html`
      <urbi-banner class="aviso-submissao-produtos" variante="alerta">
        ${r.mensagem}
      </urbi-banner>`;
  }

  // Área do terreno (mesma regra de proforma.ts/premissas-conversao.ts): do
  // Núcleo (soma das glebas) quando a origem é Núcleo, senão a manual.
  private _areaTerreno(): number {
    return this.form.origem_terreno === 'nucleo'
      ? (this._num('area_terreno_nucleo') ?? 0)
      : (this._num('terreno_manual_area') ?? 0);
  }

  private _estadosCascataAreasLot(): Record<string, EstadoLinha> {
    const estados: Record<string, EstadoLinha> = {};
    for (const [linhaId, campo] of Object.entries(CAMPO_POR_LINHA_LOT)) {
      const modoSchema = this.form[`${campo}_modo`] ?? 'm2';
      estados[linhaId] = {
        modo: MODO_SCHEMA_PARA_MOTOR[modoSchema] ?? 'm2',
        valor: this._num(`${campo}_valor`) ?? 0,
      };
    }
    return estados;
  }

  // Troca o campo mestre de uma linha da cascata (2026-08-03): o m² já
  // resolvido da linha (`linha.m2`, correto seja qual for o modo atual) é a
  // fonte da conversão — não há "campo destino" separado para preservar
  // (diferente de `_trocarUnidade`/`CustoUnidade`), é a MESMA coluna
  // reinterpretada, então não existe drift de ida-e-volta a evitar.
  private _trocarModoArea(campo: string, novoModoSchema: string, linha: LinhaResolvida, ancora1: number, ancora2: number | null) {
    const modoAtual = this.form[`${campo}_modo`] ?? 'm2';
    if (novoModoSchema === modoAtual) return;
    // #904: com a âncora em 0 a troca apagava o valor digitado. Bloqueada; o
    // motivo aparece abaixo da tabela (`_renderTabelaAreasLoteamento`).
    if (motivoBloqueioTrocaModoArea(modoAtual, novoModoSchema, ancora1, ancora2)) return;
    const novoValor = valorNoModoArea(novoModoSchema, linha.m2, ancora1, ancora2);
    this._set(`${campo}_valor`, novoValor);
    this._set(`${campo}_modo`, novoModoSchema);
  }

  /**
   * §Tabela de áreas em cascata (2026-08-03, `padrao_areas.png`) — colunas
   * Descrição · (seletor sem título) · Área (m²) · ha · % Poligonal · %
   * Parcelável. A âncora 1 (Poligonal) é só exibida aqui — a edição dela é
   * a seção "Terreno" acima (origem Núcleo/manual, já existente).
   */
  private _renderTabelaAreasLoteamento(dis: boolean): TemplateResult {
    const ancora1 = this._areaTerreno();
    const linhas = calcularCascata(CASCATA_LOTEAMENTO, this._estadosCascataAreasLot(), ancora1);
    const ancora2 = linhas.find((l) => l.papel.tipo === 'computada' && l.papel.ehAncora2)?.m2 ?? null;
    return html`
      <div class="areas-wrap">
        <table class="areas lote" role="table">
          ${colgroup(COLUNAS_AREAS_LOT, false)}
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader">Descrição</th><th role="columnheader"></th>
              <th role="columnheader" class="num">Área (m²)</th><th role="columnheader" class="num">ha</th>
              <th role="columnheader" class="num">% Poligonal</th><th role="columnheader" class="num">% Parcelável</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            ${linhas.map((l) => html`
              <tr role="row" class="${l.papel.tipo !== 'editavel' ? 'computada' : ''}${linhaCortada(l) ? ' deficit' : ''}">
                <td role="cell" class="area-rotulo">${l.label}</td>
                <td role="cell" class="area-campo">${this._renderSeletorArea(l, dis, ancora1, ancora2)}</td>
                <td role="cell" class="num" data-rotulo="Área (m²)">${fmtNum(l.m2, 2)}</td>
                <td role="cell" class="num" data-rotulo="ha">${fmtNum(l.ha, 4)}</td>
                <td role="cell" class="num" data-rotulo="% Poligonal">${fmtPct(l.pctAncora1)}</td>
                <td role="cell" class="num" data-rotulo="% Parcelável">${l.pctAncora2 === null ? '' : fmtPct(l.pctAncora2)}</td>
              </tr>`)}
          </tbody>
        </table>
      </div>
      ${this._renderAvisoAncoraZero(ancora1, ancora2)}
      ${this._renderAvisoAreaNegativa(linhas)}
    `;
  }

  /** #904: o motivo do bloqueio da troca m² ↔ %, visível, quando uma âncora é 0. */
  private _renderAvisoAncoraZero(ancora1: number, ancora2: number | null): TemplateResult {
    const motivos = [
      motivoBloqueioTrocaModoArea('m2', 'pct_poligonal', ancora1, ancora2),
      motivoBloqueioTrocaModoArea('m2', 'pct_parcelavel', ancora1, ancora2),
    ].filter((m): m is string => m != null);
    if (motivos.length === 0) return html`${nothing}`;
    return html`<p class="area-aviso-ancora">${motivos[0]}</p>`;
  }

  /**
   * §Aviso do piso em zero da cascata (#612) — a metade "avisar" da decisão do
   * autor de 2026-08-28 ("Nunca pode ser negativo"). O piso mora no motor
   * (`calcularCascata`, `frontend/areas-cascata.ts`); aqui é onde o usuário
   * descobre que ele atuou, e é a MESMA tela em que se corrige (as deduções
   * estão logo acima) — critério 2 da issue.
   *
   * Sem este banner o conserto seria uma troca de um número errado por outro:
   * a ALV negativa some, mas em silêncio, e o usuário vê 0 m² de área vendável
   * sem nenhuma pista de que digitou deduções maiores que a gleba. É a mesma
   * razão pela qual a #563 capou o VGV da permuta E pôs um aviso ao lado.
   *
   * As DUAS cascatas chamam (rodada 1 de revisão do PR 620): as linhas de
   * `soma` da `CASCATA_INCORPORACAO` não descem de zero por subtração, mas o
   * piso genérico também corta um negativo DIGITADO numa linha editável — e a
   * Incorporação tem cinco. Sem o aviso aqui, a tabela mostraria 0 no lugar do
   * negativo digitado sem nenhuma pista, exatamente o silêncio que este banner
   * existe para impedir. O motor lê os mesmos campos pelo mesmo piso
   * (`areaM2`, `frontend/proforma.ts`) — tabela e cálculo nunca divergem.
   */
  private _renderAvisoAreaNegativa(linhas: LinhaResolvida[]): TemplateResult {
    const cortadas = deficitsDaCascata(linhas);
    if (cortadas.length === 0) return html``;
    return html`
      <urbi-banner class="aviso-area-negativa" variante="erro">
        Área negativa cortada em zero:
        ${cortadas.map((l) => `“${l.label}” chegaria a −${fmtM2(l.deficitM2)}`).join('; ')}.
        O cálculo usa 0 m² nessas linhas — a Proforma, os gráficos e os indicadores derivados dela
        também. Reveja as áreas acima: nenhuma dedução pode ser negativa, e a soma delas não pode
        ultrapassar a base da linha.
      </urbi-banner>
    `;
  }

  private _renderSeletorArea(l: LinhaResolvida, dis: boolean, ancora1: number, ancora2: number | null): TemplateResult {
    if (l.papel.tipo !== 'editavel') return html`${nothing}`;
    const campo = CAMPO_POR_LINHA_LOT[l.id];
    const modoAtual: string = this.form[`${campo}_modo`] ?? 'm2';
    const opcoes: { valor: string; rotulo: string }[] = [
      { valor: 'm2', rotulo: 'm²' },
      { valor: 'pct_poligonal', rotulo: '% Pol.' },
      ...(l.papel.permiteAncora2 ? [{ valor: 'pct_parcelavel', rotulo: '% Parc.' }] : []),
    ];
    const sufixo = modoAtual === 'm2' ? 'm²' : '%';
    return html`
      <div class="area-seletor" role="group" aria-label=${`Unidade de ${l.label}`}>
        ${opcoes.map((o) => {
          const motivo = motivoBloqueioTrocaModoArea(modoAtual, o.valor, ancora1, ancora2);
          const bloqueado = dis || motivo != null;
          // `cu-badge-bloq`, e não `cu-badge-dis`: este mantém o ponteiro, para
          // o `title` com o motivo aparecer no hover; o clique é barrado pela guarda.
          return html`
          <urbi-badge cor="info" interativo ?ativo=${o.valor === modoAtual}
            class=${dis ? 'cu-badge-dis' : motivo != null ? 'cu-badge-bloq' : ''} title=${motivo ?? nothing}
            @click=${() => { if (!bloqueado) this._trocarModoArea(campo, o.valor, l, ancora1, ancora2); }}
          >${o.rotulo}</urbi-badge>`;
        })}
        <viab-num class="area-valor" rotulo-acessivel=${l.label} sufixo=${sufixo} casas-decimais="2" ?desabilitado=${dis}
          .valor=${this._num(`${campo}_valor`)}
          @urbi:input-numero-change=${(e: CustomEvent) => this._set(`${campo}_valor`, e.detail.valor ?? 0)}
        ></viab-num>
      </div>
    `;
  }

  private _estadosCascataAreasInc(): Record<string, EstadoLinha> {
    const estados: Record<string, EstadoLinha> = {};
    // #564 critério 2: entrada só em m² — sem par `_modo` para reinterpretar.
    for (const [linhaId, campo] of Object.entries(CAMPO_POR_LINHA_INC)) {
      estados[linhaId] = { modo: 'm2', valor: this._num(campo) ?? 0 };
    }
    return estados;
  }

  /**
   * §Tabela de áreas em cascata da Incorporação (#564) — mesmo modelo visual
   * da Loteamento (`_renderTabelaAreasLoteamento`): colunas Descrição · Área
   * (m²) · ha · % Potencial · % Construída, linhas computadas em
   * negrito/fundo. Sem a coluna de seletor de unidade — `_renderCampoAreaInc`
   * é só um `viab-num` em m². A âncora 1 (Terreno) é só exibida aqui; a
   * edição dela é a seção "Terreno" acima (origem Núcleo/manual, já
   * existente).
   *
   * ⚠️ A base da coluna de % NÃO é a Área do Terreno — é a Área Potencial de
   * construção (`terreno × coeficiente máximo`, o mesmo
   * `tetoAproveitamentoM2` que o KPI "Teto do coeficiente máximo" já exibe
   * logo abaixo, `_renderAproveitamentoCoeficiente`). "% Terreno" não tinha
   * leitura útil: a cascata soma ÁREAS CONSTRUÍDAS, que ultrapassam 100% do
   * terreno em qualquer prédio de mais de um pavimento (ex.: 251% na Área
   * Privativa Residencial Fechada de um estudo real). "% do que pode ser
   * construído" tem leitura direta — decisão do autor. Sem coeficiente
   * preenchido a base sai 0 e `calcularCascata` mostra 0% (mesmo piso de
   * "âncora sem valor" que o Loteamento já usa com poligonal = 0).
   *
   * A resolução das linhas mora em `linhasCascataIncorporacao` (módulo,
   * exportada) — não inline aqui — de propósito: é a fiação real entre a
   * tela e o motor (qual base a % usa), e a única forma de um teste provar
   * que ela não regride para `ancora1` é chamar a MESMA função que o render
   * chama, não uma cópia da lógica no arquivo de teste (`frontend/tela-premissas.test.ts`).
   */
  private _renderTabelaAreasIncorporacao(dis: boolean): TemplateResult {
    const ancora1 = this._areaTerreno();
    const linhas = linhasCascataIncorporacao(this._estadosCascataAreasInc(), ancora1, this._entradaProforma());
    return html`
      <div class="areas-wrap">
        <table class="areas" role="table">
          ${colgroup(COLUNAS_AREAS_INC, false)}
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader">Descrição</th><th role="columnheader"></th>
              <th role="columnheader" class="num">Área (m²)</th><th role="columnheader" class="num">ha</th>
              <th role="columnheader" class="num">% Potencial</th><th role="columnheader" class="num">% Construída</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            ${linhas.map((l) => html`
              <tr role="row" class="${l.papel.tipo !== 'editavel' ? 'computada' : ''}${linhaCortada(l) ? ' deficit' : ''}">
                <td role="cell" class="area-rotulo">${l.label}</td>
                <td role="cell" class="area-campo">${this._renderCampoAreaInc(l, dis)}</td>
                <td role="cell" class="num" data-rotulo="Área (m²)">${fmtNum(l.m2, 2)}</td>
                <td role="cell" class="num" data-rotulo="ha">${fmtNum(l.ha, 4)}</td>
                <td role="cell" class="num" data-rotulo="% Potencial">${fmtPct(l.pctAncora1)}</td>
                <td role="cell" class="num" data-rotulo="% Construída">${l.pctAncora2 === null ? '' : fmtPct(l.pctAncora2)}</td>
              </tr>`)}
          </tbody>
        </table>
      </div>
      ${this._renderAvisoAreaNegativa(linhas)}
    `;
  }

  private _renderCampoAreaInc(l: LinhaResolvida, dis: boolean): TemplateResult {
    if (l.papel.tipo !== 'editavel') return html`${nothing}`;
    const campo = CAMPO_POR_LINHA_INC[l.id];
    // Nome acessível (achado da revisão do PR 576): mesmo papel do `role="group"
    // aria-label` de `_renderSeletorArea` (Loteamento) — sem a classe
    // `area-seletor`, que é layout de badges que esta linha não tem.
    return html`
      <div role="group" aria-label=${l.label}>
        <viab-num class="area-valor" rotulo-acessivel=${l.label} sufixo="m²" casas-decimais="2" ?desabilitado=${dis}
          .valor=${this._num(campo)}
          @urbi:input-numero-change=${(e: CustomEvent) => this._set(campo, e.detail.valor ?? 0)}
        ></viab-num>
      </div>
    `;
  }

  /**
   * §Indicador de aproveitamento do coeficiente máximo (#569, só Incorporação).
   * Teto DERIVADO — sem persistência nova, sem coluna de schema —
   * `areaTerreno × coef_aproveitamento_maximo` (calculado em
   * `proforma.ts:calcularProforma`, campo `tetoAproveitamentoM2`). A grandeza
   * "usada" é `p.areaPrivativa`: a MESMA soma das 4 parcelas PVT que a cascata
   * logo acima chama "Área Privativa Total" (`privativa_total` em
   * `CASCATA_INCORPORACAO`, `areas-cascata.ts`) — o teto fala de área privativa
   * de VENDA construível, e essa é a candidata natural (decisão registrada no
   * corpo do PR #569, não a Área Construída Total, que inclui área comum).
   *
   * Sem coeficiente preenchido (0/vazio), `tetoAproveitamentoM2` sai `null` do
   * motor e o indicador não desenha nada — critério 3 da #569, sem divisão por
   * zero e sem falso alarme.
   */
  private _renderAproveitamentoCoeficiente(): TemplateResult {
    const p = calcularProforma(this._entradaProforma());
    if (p.tetoAproveitamentoM2 === null) return html``;
    return html`
      <div class="kpis aproveitamento">
        <urbi-kpi rotulo="Área privativa usada" .valor=${fmtM2(p.areaPrivativa)}></urbi-kpi>
        <urbi-kpi rotulo="Teto do coeficiente máximo" .valor=${fmtM2(p.tetoAproveitamentoM2)}></urbi-kpi>
        <urbi-kpi rotulo="Aproveitamento do coeficiente"
          .valor=${p.pctAproveitamentoCoef === null ? '—' : fmtPct(p.pctAproveitamentoCoef)}
          variante=${p.aproveitamentoExcedido ? 'erro' : ''}
        ></urbi-kpi>
      </div>
      ${p.aproveitamentoExcedido ? html`
        <urbi-banner class="aviso-aproveitamento" variante="alerta">
          Área privativa usada (${fmtM2(p.areaPrivativa)}) ultrapassa o teto do coeficiente máximo
          (${fmtM2(p.tetoAproveitamentoM2)}) — reveja o Coeficiente máximo ou as áreas privativas
          acima.
        </urbi-banner>` : nothing}
    `;
  }

  private _benchmark(campo: string): any { return this.benchmarks.find((b) => b.campo === campo); }

  // #7: detalhe de nº e preço médio por unidade, Residencial / Não residencial
  // (no Loteamento, Residencial / Comercial — #781). Mesmas métricas do motor
  // exibidas na Proforma.
  private _unidadesTipo(p: Proforma, lot: boolean): TemplateResult {
    if (p.numUnidadesResidencial === 0 && p.numUnidadesNaoResidencial === 0) return html``;
    const pmR = p.numUnidadesResidencial > 0 ? `${fmtR$(p.precoMedioUnidadeResidencial)}/un` : '—';
    const pmNR = p.numUnidadesNaoResidencial > 0 ? `${fmtR$(p.precoMedioUnidadeNaoResidencial)}/un` : '—';
    return html`
      <div class="unid-tipo">
        <div class="ut-item"><span class="ut-rot">Residencial</span><span class="ut-val">${fmtNum(p.numUnidadesResidencial)} un · ${pmR}</span></div>
        <div class="ut-item"><span class="ut-rot">${lot ? 'Comercial' : 'Não residencial'}</span><span class="ut-val">${fmtNum(p.numUnidadesNaoResidencial)} un · ${pmNR}</span></div>
      </div>`;
  }

  private _renderResumo(lot: boolean): TemplateResult {
    const p = calcularProforma(this._entradaProforma());
    const kpis: { rot: string; val: string; variante: string }[] = [];
    // Texto colorido nos 3 níveis do velocímetro do benchmark (sem emoji; a bola
    // fica só nos badges da análise de sensibilidade, na Proforma).

    if (lot) {
      const ef = this._benchmark('eficiencia_aproveitamento');
      kpis.push(
        { rot: 'Área da gleba', val: `${fmtNum(p.areaTerreno)} m²`, variante: '' },
        { rot: 'Área vendável', val: `${fmtNum(p.areaVendavel)} m²`, variante: '' },
        // #611: `eficienciaPct` já vem `null` do motor sem área de gleba —
        // `fmtPctOuIndef` mostra "—", em vez do "0,0%" que anunciava um
        // benchmark estourado sobre grandeza que ninguém mediu. A COR segue
        // por `eficienciaParaFaixa`, que agora é equivalente ao campo cru.
        { rot: 'Vendável / gleba', val: fmtPctOuIndef(p.eficienciaPct), variante: varianteFaixa(ef, eficienciaParaFaixa(p)) },
        { rot: 'VGV', val: fmtR$Kpi(p.vgv), variante: '' },
        { rot: 'Nº de lotes', val: fmtNum(p.numUnidades), variante: '' },
        // #571: VGV ≤ 0 vem `null` do motor — "—", nunca "0,0%".
        { rot: 'Margem sobre VGV', val: fmtPctOuIndef(p.margemLiquidaPct), variante: '' },
      );
    } else {
      const co = this._benchmark('custo_obras_vgv');
      const ml = this._benchmark('margem_liquida');
      kpis.push(
        { rot: 'Área privativa total', val: `${fmtNum(p.areaPrivativa)} m²`, variante: '' },
        { rot: 'Área construída', val: `${fmtNum(p.areaConstruida)} m²`, variante: '' },
        { rot: 'Nº de unidades', val: fmtNum(p.numUnidades), variante: '' },
        { rot: 'Preço médio/unid.', val: fmtR$Kpi(p.precoMedioUnidade), variante: '' },
        // #571: idem — VGV ≤ 0 → "—", não "0,0%".
        { rot: 'Custo obras / VGV', val: fmtPctOuIndef(p.custoObrasVgvPct), variante: varianteFaixa(co, p.custoObrasVgvPct) },
        { rot: 'Margem sobre VGV', val: fmtPctOuIndef(p.margemLiquidaPct), variante: varianteFaixa(ml, p.margemLiquidaPct) },
      );
    }

    const piso = this._benchmark('resultado_final');
    let precoSug: number | null = null;
    if (piso && Number(piso.valor) > 0) precoSug = precoSugeridoM2(this._entradaProforma(), Number(piso.valor));
    const textoSug = textoPrecoSugerido({ catalogoCarregado: this._produtosLidos, semProdutos: p.semProdutos, precoSug });

    return html`
      <urbi-card titulo="Resumo" data-recolhivel="premissas-resumo" data-padrao-fechado
          @click=${(e: Event) => aoClicarCartao(e, 'premissas-resumo')}>
          <urbi-hospedeiro slot="detalhe" @click=${(e: Event) => e.stopPropagation()}>
        <div class="kpis">
          ${kpis.map((k) => html`
            <urbi-kpi rotulo=${k.rot} .valor=${k.val} variante=${k.variante}></urbi-kpi>
          `)}
        </div>
        ${this._unidadesTipo(p, lot)}
        ${piso
          ? html`<urbi-banner variante="info">
              Preço sugerido/m² para atingir o piso de resultado final (${fmtPctEntrada(Number(piso.valor))}):
              <strong>${textoSug ?? fmtR$(precoSug as number) + '/m²'}</strong>
            </urbi-banner>`
          : html`<p class="sec">Defina o benchmark “resultado_final” para calcular o preço sugerido/m².</p>`}
      </urbi-hospedeiro>
        </urbi-card>
    `;
  }

  private _salvar = async () => {
    // Bloqueia o salvamento se houver obrigatórios não preenchidos (≠ vazio e ≠ 0).
    const { erros, faltando } = validarObrigatorios(this.form, this.estudo.tipo_empreendimento);
    this.erros = erros;
    if (faltando.length > 0) {
      this.erroGeral = `Preencha os campos obrigatórios: ${faltando.join(', ')}.`;
      urbiVerso.notificar('Há campos obrigatórios não preenchidos.', 'erro');
      return;
    }
    // #781/#784: o Preliminar só salva com os produtos somando 100% da base (ALV no
    // Loteamento, áreas privativas fechadas na Incorporação). O portão fica DEPOIS
    // dos obrigatórios (o erro de campo tem prioridade) e vale em qualquer
    // sub-aba — o botão é o mesmo em todas.
    //
    // Catálogo ainda a caminho (ou a carga falhou): `produtos` é `[]`, e o
    // catálogo vazio é VÁLIDO para a soma — salvar agora deixaria passar uma
    // premissa que muda a base sem conferir os percentuais que já existem.
    if (!this._produtosLidos) {
      this.erroGeral = 'Aguarde o carregamento dos produtos para salvar as premissas.';
      urbiVerso.notificar(this.erroGeral, 'erro');
      return;
    }
    const rotuloBase = rotuloBaseProdutos(this.estudo.tipo_empreendimento);
    const soma = validarSomaPctAlv(this.produtos, baseProdutosM2(this._entradaProforma()), rotuloBase);
    if (!soma.ok) {
      this.erroGeral = `${soma.mensagem} Ajuste na sub-aba Produtos.`;
      urbiVerso.notificar(soma.mensagem ?? `Os produtos devem somar 100% da ${rotuloBase}.`, 'erro');
      return;
    }
    this.erroGeral = '';
    this.salvando = true;
    try {
      // ── Manda só o que MUDOU nesta tela. ────────────────────────────────
      //
      // Esta tela monta o formulário como cópia integral do registro
      // (`this.form = { ...this.estudo }`) e, até 2026-09-15, mandava o
      // registro quase inteiro a cada save — tudo menos uma denylist de 16
      // chaves de identidade. Enquanto o PATCH falhava (a coluna `decimal`
      // volta do Postgres como STRING e o shell recusava por `typeof`), o
      // estrago ficava escondido atrás do erro. Com o PATCH funcionando, esse
      // eco vira **sobrescrita silenciosa**: Premissas regravaria, a partir de
      // um retrato feito quando a aba carregou, campos cujo dono é outra tela —
      // `ret_pct`/`considerar_ret` (Custos → Financeiro, por
      // `PATCH /estudos/:id/avancado/parametros`), `area_terreno_nucleo`
      // (Terreno & Áreas), `nome` (cabeçalho do estudo), e num estudo Avançado
      // a aba Financeiro inteira, que o filtro de nível do backend não protege
      // (ele só vale em Preliminar).
      //
      // O retrato só é refeito quando a tela do estudo recebe do servidor um
      // registro novo (`willUpdate` → `rebasearRascunho`); o que outra tela
      // grava por outro endpoint não passa por ali, então ele envelhece durante
      // a sessão — é por isso que o conserto não é "recarregar antes de salvar".
      //
      // Mandar o diff resolve a classe inteira sem lista nomeada nenhuma: campo
      // que a tela não edita nunca muda em relação ao retrato, logo nunca viaja.
      // E `_campoMudou` é o mesmo predicado da faixa de "alterações não salvas",
      // de propósito.
      const dados: Record<string, any> = {};
      // Os mesmos campos, com o valor do FORMULÁRIO (não o convertido): é o
      // que a tela do estudo funde no retrato do servidor depois do save, e o
      // retrato tem de bater com `form` campo a campo — ver o ⚠️ logo abaixo.
      const salvos: Record<string, any> = {};
      for (const [k, v] of Object.entries(this.form)) {
        if (CHAVES_NAO_ENVIADAS.has(k)) continue;
        if (!this._campoMudou(k)) continue;
        salvos[k] = v;
        if (TODOS_NUM.has(k)) dados[k] = v === '' || v == null ? null : Number(v);
        else dados[k] = v;
      }
      // Nada mudou: o backend responderia 400 NENHUM_CAMPO, que a tela
      // mostraria como erro num save legítimo.
      if (Object.keys(dados).length === 0) {
        this._snapshot = { ...this.form };
        this._dirty = false;
        urbiVerso.notificar('Nenhuma alteração para salvar.', 'sucesso');
        return;
      }
      const res = await atualizarEstudo(this.estudo.id, dados);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao salvar', 'erro'); return; }
      // ⚠️ O retrato novo sai do `form` (os `salvos`), **não** da resposta do servidor, e a
      // distinção é armadilha: `atualizado` traz as colunas `decimal` como
      // STRING (`"4.00"`), enquanto `form` guarda o número que o usuário
      // digitou. Ressincronizar pela resposta faria todo campo numérico
      // aparecer como "mudou" no save seguinte — e o eco do registro inteiro,
      // que este PR acabou de matar, voltaria por essa porta.
      //
      // E é o formulário DO ENVIO, não o de agora: tecla digitada durante o
      // `await` entraria no retrato como salva, e o rebase do retrato novo do
      // servidor (`willUpdate`) a reverteria na tela. `retratoAposSalvar` parte
      // do retrato corrente — `_set` não o toca, então é o de antes do envio,
      // ou o do rebase se o servidor mudou no meio — e aplica só o que viajou.
      this._snapshot = retratoAposSalvar(this._snapshot, salvos);
      this._dirty = this._formDifereSnapshot();
      this.dispatchEvent(new CustomEvent('viab:premissas-salvas', {
        detail: { dados: salvos }, bubbles: true, composed: true,
      }));
      urbiVerso.notificar('Premissas salvas.', 'sucesso');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao salvar', 'erro');
    } finally {
      this.salvando = false;
    }
  };
}

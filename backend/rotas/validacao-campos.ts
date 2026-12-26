// Validação dos campos que o cliente manda para `estudos`, `mercado_regioes`,
// `terreno_situacoes` e `empresas`, antes do banco: o que não cabe na coluna volta como `400`
// com o nome do campo na tela, em vez de estourar na gravação.
//
// Tipo, opções, tamanho e precisão vêm do `schema.json` — não há segunda lista.
// Aqui moram só os NOMES: o do campo e o de cada opção, como a tela os escreve.
//
// `null`/`undefined` passa (é como a tela limpa um campo), salvo em coluna
// `obrigatorio`. Chave que não é coluna da tabela passa intocada.

import esquema from '../../schema.json';
import { numeroEstrito } from './coercao-numerica.js';

type Tabela = 'estudos' | 'mercado_regioes' | 'terreno_situacoes' | 'empresas';

interface Coluna {
  tipo: string;
  limite?: number;
  opcoes?: string[];
  precisao?: number;
  escala?: number;
  obrigatorio?: boolean;
}

const colunasDe = (tabela: Tabela): Record<string, Coluna> =>
  (esquema.tabelas as any)[tabela].colunas as Record<string, Coluna>;

const M2_OU_PCT = { m2: 'm²', pct_poligonal: '% Pol.', pct_parcelavel: '% Parc.' };
const PERMUTA_FISICA = { area_m2: 'm²', pct_area_venda: '% área venda' };
const PERMUTA_FINANCEIRA = { pct_vgv: '% VGV', valor_fixo: 'R$' };

/** Como a tela escreve cada opção. As chaves têm de ser as `opcoes` do schema (há teste). */
export const ROTULOS_DE_OPCAO: Record<Tabela, Record<string, Record<string, string>>> = {
  estudos: {
    tipo_empreendimento: { loteamento: 'Loteamento', incorporacao: 'Incorporação' },
    nivel_analise: { preliminar: 'Preliminar', avancado: 'Avançado' },
    status: { rascunho: 'Rascunho', em_analise: 'Em análise', aprovado: 'Aprovado', reprovado: 'Reprovado', arquivado: 'Arquivado' },
    origem_terreno: { manual: 'Inserir novo (manual)', nucleo: 'Buscar terreno (Núcleo)' },
    area_app_modo: { m2: 'm²', pct_poligonal: '% Pol.' },
    area_elup_epu_modo: M2_OU_PCT,
    area_epc_modo: M2_OU_PCT,
    area_viario_publico_modo: M2_OU_PCT,
    area_viario_privado_modo: M2_OU_PCT,
    area_comuns_privadas_modo: M2_OU_PCT,
    area_verdes_modo: M2_OU_PCT,
    permuta_financeira_residencial_modo: PERMUTA_FINANCEIRA,
    permuta_financeira_nao_residencial_modo: PERMUTA_FINANCEIRA,
    projetos_modo: { pct_vgv: '% VGV', valor_fixo: 'R$ (fixo)', pct_constr: '% Construção' },
    infra_modo: { pct_vgv: '% VGV', valor_fixo: 'R$', valor_m2: 'R$/m²' },
    construcao_modo: { valor_m2: 'R$/m²', valor_total: 'R$ (total)' },
    permuta_fisica_modo: PERMUTA_FISICA,
    permuta_fisica_nr_modo: PERMUTA_FISICA,
    indice_correcao: { nenhum: 'Nenhum', incc: 'INCC', ipca: 'IPCA', igpm: 'IGP-M', cdi: 'CDI', tr: 'TR', inpc: 'INPC' },
    regime_tributario: { ret: 'RET', lucro_presumido: 'Lucro presumido', lucro_real: 'Lucro real' },
    financiamento_sistema_amortizacao: { price: 'Price', sac: 'SAC' },
    investidor_retorno_tipo: { remunerado: 'Remunerado', pct_receita: '% da receita', pct_resultado: '% do resultado' },
  },
  mercado_regioes: {
    ultima_coleta_status: { ok: 'Coletado', sem_fonte_externa: 'Sem fonte externa', sem_ia: 'Sem IA', erro: 'Erro' },
  },
  terreno_situacoes: {
    tipo_imovel: { gleba: 'Gleba', lote: 'Lote' },
    situacao: { em_estudo: 'Em estudo', comprometido: 'Comprometido', usado: 'Usado' },
    origem: { automatica: 'Automática', manual: 'Marcada à mão' },
  },
  empresas: {},
};

/** Como a tela chama cada campo. Há teste: toda coluna das tabelas, fora a que só o servidor escreve e as aposentadas. */
export const ROTULOS_DE_CAMPO: Record<Tabela, Record<string, string>> = {
  estudos: {
    id_legivel: 'Identificador',
    nome: 'Nome do estudo',
    tipo_empreendimento: 'Tipo de empreendimento',
    uf: 'UF',
    regiao_mercado_id: 'Região monitorada',
    empresa_id: 'Empresa',
    sequencia: 'Sequência',
    nivel_analise: 'Nível de análise',
    status: 'Status',
    autor_id: 'Autor',
    notas: 'Notas',
    matricula: 'Matrícula',
    descricao: 'Descrição',
    origem_terreno: 'Origem do terreno',
    terreno_manual_nome: 'Nome do terreno',
    terreno_manual_cidade: 'Cidade do terreno',
    terreno_manual_area: 'Área do terreno',
    area_media_lote_m2: 'Área média do lote',
    preco_venda_m2: 'Preço de venda',
    preco_venda_m2_residencial: 'Preço venda residencial',
    preco_venda_m2_nao_residencial: 'Preço venda não residencial',
    num_unidades: 'Nº de unidades',
    num_unidades_residencial: 'Nº de unidades residenciais',
    num_unidades_nao_residencial: 'Nº de unidades não residenciais',
    coef_aproveitamento_basico: 'Coeficiente mínimo',
    coef_aproveitamento_maximo: 'Coeficiente máximo',
    gabarito_maximo: 'Gabarito máximo',
    app_pct: 'APP',
    faixas_nao_edificaveis_pct: 'Faixas não edificáveis',
    sistema_viario_pct: 'Sistema viário',
    elup_pct: 'ELUP',
    epc_pct: 'EPC',
    epu_pct: 'EPU',
    areas_privativas_nao_vendaveis_pct: 'Priv. não vendáveis',
    area_app_modo: 'Unidade de APP',
    area_app_valor: 'APP',
    area_elup_epu_modo: 'Unidade de Espaço Livre de Uso Público (ELUP/EPU)',
    area_elup_epu_valor: 'Espaço Livre de Uso Público (ELUP/EPU)',
    area_epc_modo: 'Unidade de EPC — Equipamento Público Comunitário',
    area_epc_valor: 'EPC — Equipamento Público Comunitário',
    area_viario_publico_modo: 'Unidade de Sistema viário público',
    area_viario_publico_valor: 'Sistema viário público',
    area_viario_privado_modo: 'Unidade de Sistema viário privado',
    area_viario_privado_valor: 'Sistema viário privado',
    area_comuns_privadas_modo: 'Unidade de Áreas comuns privadas (incl. portaria)',
    area_comuns_privadas_valor: 'Áreas comuns privadas (incl. portaria)',
    area_verdes_modo: 'Unidade de Áreas verdes',
    area_verdes_valor: 'Áreas verdes',
    area_pvt_r_aberta: 'Área Privativa Residencial Aberta',
    area_pvt_r_fechada: 'Área Privativa Residencial Fechada',
    area_pvt_nr_aberta: 'Área Privativa Não Residencial Aberta',
    area_pvt_nr_fechada: 'Área Privativa Não Residencial Fechada',
    area_comum_total: 'Área Comum Total',
    sujeito_ret: 'Sujeito a RET',
    imposto_percentual: 'Imposto (se não RET)',
    corretagem_percentual: 'Corretagem',
    corretagem_sobre_permuta_fisica: 'Corretagem sobre permuta física',
    marketing_percentual: 'Marketing',
    permuta_financeira_residencial_pct: 'Permuta financeira residencial (% VGV)',
    permuta_financeira_nao_residencial_pct: 'Permuta financeira não residencial (% VGV)',
    permuta_financeira_residencial_modo: 'Unidade de Permuta financeira residencial',
    permuta_financeira_residencial_valor: 'Permuta financeira residencial (R$)',
    permuta_financeira_residencial_valor_canonico: 'Permuta financeira residencial (R$)',
    permuta_financeira_nao_residencial_modo: 'Unidade de Permuta financeira não residencial',
    permuta_financeira_nao_residencial_valor: 'Permuta financeira não residencial (R$)',
    permuta_financeira_nao_residencial_valor_canonico: 'Permuta financeira não residencial (R$)',
    considerar_custo_terreno: 'Considerar custo de aquisição do terreno',
    custo_terreno_m2: 'Custo do terreno',
    projetos_modo: 'Unidade de Projetos',
    projetos_pct: 'Projetos (%)',
    projetos_valor_fixo: 'Projetos (R$)',
    projetos_valor_canonico: 'Projetos (R$)',
    infra_modo: 'Unidade de Infraestrutura',
    custo_infra_m2: 'Infraestrutura (R$/m²)',
    infra_valor_fixo: 'Infraestrutura (R$)',
    infra_valor_canonico: 'Infraestrutura (R$)',
    infra_pct: 'Infraestrutura (% VGV)',
    incorporacao_registro_pct: 'Incorporação e registro',
    construcao_modo: 'Unidade de Construção',
    custo_construcao_m2: 'Construção (R$/m²)',
    construcao_valor_total: 'Construção (R$)',
    construcao_valor_canonico: 'Construção (R$)',
    taxa_gestao_pct: 'Gestão da construção',
    custo_decoracao_m2: 'Decoração',
    manutencao_pct: 'Manutenção pós-obra',
    considerar_contingencias: 'Considerar Contingências',
    contingencias_pct: 'Contingências',
    stand_vendas_valor: 'Stand de vendas',
    considerar_gestao_indiretos: 'Considerar Gestão e outros custos indiretos',
    gestao_indiretos_pct: 'Gestão e outros custos indiretos',
    permuta_fisica_modo: 'Unidade de Permuta física',
    permuta_fisica_area_m2: 'Permuta física (m²)',
    permuta_fisica_area_canonica: 'Permuta física (m²)',
    permuta_fisica_pct: 'Permuta física (% área venda)',
    permuta_fisica_produto_id: 'Produto da permuta física',
    permuta_fisica_quantidade: 'Quantidade da permuta física',
    permuta_fisica_nr_modo: 'Unidade de Permuta física não residencial',
    permuta_fisica_nr_area_m2: 'Permuta física não residencial (m²)',
    permuta_fisica_nr_area_canonica: 'Permuta física não residencial (m²)',
    permuta_fisica_nr_pct: 'Permuta física não residencial (% área venda)',
    permuta_fisica_nr_produto_id: 'Produto da permuta física não residencial',
    permuta_fisica_nr_quantidade: 'Quantidade da permuta física não residencial',
    sensibilidade_variacao_positiva_pct: 'Variação do cenário Bull',
    sensibilidade_variacao_negativa_pct: 'Variação do cenário Bear',
    data_inicio_projeto: 'Data de início do projeto',
    taxa_desconto_aa: 'Taxa de desconto p/ VP',
    tem_pre_lancamento: 'Este empreendimento tem Pré-lançamento',
    juros_tabela_aa_padrao: 'Juros de tabela',
    considerar_ret: 'Regime do imposto',
    ret_pct: 'Alíquota do RET',
    estrutura_capital_proprio_pct: 'Capital próprio (estrutura de capital)',
    estrutura_financiamento_pct: 'Financiamento (estrutura de capital)',
    estrutura_investidores_pct: 'Investidores (estrutura de capital)',
    taxa_juros_valor_futuro_aa: 'Taxa de juros do valor futuro',
    tarifas_bancarias_pct: 'Tarifas bancárias',
    taxa_adm_carteira_pct: 'Taxa de administração da carteira',
    taxa_estruturacao_divida_pct: 'Taxa de estruturação da dívida',
    taxa_gerenciamento_obra_pct: 'Taxa de gerenciamento da obra',
    juros_financeiros_aa: 'Juros financeiros',
    juros_inicio_cobranca_mes: 'Mês de início da cobrança de juros',
    indice_correcao: 'Índice de correção',
    indice_correcao_taxa_aa: 'Taxa do índice de correção',
    regime_tributario: 'Regime tributário',
    aliquota_pis_pct: 'Alíquota do PIS',
    aliquota_cofins_pct: 'Alíquota da COFINS',
    aliquota_csll_pct: 'Alíquota da CSLL',
    aliquota_irpj_pct: 'Alíquota do IRPJ',
    aliquota_itbi_pct: 'Alíquota do ITBI',
    imposto_sobre_permuta_fisica: 'Imposto sobre permuta física',
    financiamento_obra_pct: 'Financiamento da obra',
    financiamento_juros_aa: 'Juros do financiamento',
    financiamento_sistema_amortizacao: 'Sistema de amortização do financiamento',
    financiamento_prazo_meses: 'Prazo do financiamento',
    financiamento_carencia_meses: 'Carência do financiamento',
    investidor_aporte_valor: 'Aporte do investidor',
    investidor_retorno_tipo: 'Tipo de retorno do investidor',
    investidor_juros_aa: 'Juros do investidor',
    investidor_carencia_meses: 'Carência do investidor',
    investidor_parcelas: 'Parcelas do investidor',
    area_terreno_nucleo: 'Área do terreno',
  },
  mercado_regioes: {
    nome: 'Nome',
    uf: 'UF',
    palavras_chave: 'Palavras-chave',
    ativa: 'Ativa',
    ordem: 'Ordem',
    ultima_coleta_em: 'Última coleta',
    ultima_coleta_status: 'Situação da última coleta',
    ultima_coleta_itens: 'Itens da última coleta',
    ultima_coleta_msg: 'Mensagem da última coleta',
  },
  terreno_situacoes: {
    tipo_imovel: 'Tipo do terreno',
    imovel_nucleo_id: 'Terreno',
    situacao: 'Situação',
    origem: 'Origem da situação',
    observacao: 'Observação',
    autor_id: 'Quem marcou',
    },
  empresas: {
    nome: 'Nome da Empresa',
    descricao: 'Descrição da Empresa',
    autor_id: 'Autor',
  },
};

const INT4_MAX = 2147483647;

// VARCHAR(n) conta caracteres; `length` conta unidades UTF-16.
const tamanho = (s: string): number => [...s].length;

const lista = (itens: string[]): string =>
  itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1]}`;

/** Confere UM valor contra a coluna. Devolve o valor a gravar, ou o que o campo aceita. */
function conferir(tabela: Tabela, campo: string, col: Coluna, valor: unknown): { valor: unknown } | { erro: string } {
  const nome = `O campo "${ROTULOS_DE_CAMPO[tabela][campo] ?? campo}"`;
  if (valor === null || valor === undefined) {
    return col.obrigatorio ? { erro: `${nome} não pode ficar vazio.` } : { valor };
  }
  if (col.opcoes) {
    if (typeof valor === 'string' && col.opcoes.includes(valor)) return { valor };
    const rotulos = ROTULOS_DE_OPCAO[tabela][campo] ?? {};
    return { erro: `${nome} aceita: ${lista(col.opcoes.map((o) => rotulos[o] ?? o))}.` };
  }
  switch (col.tipo) {
    case 'texto':
    case 'texto_longo': {
      if (campo === 'uf') {
        return typeof valor === 'string' && tamanho(valor) <= col.limite!
          ? { valor }
          : { erro: `${nome} aceita a sigla do estado, com até ${col.limite} letras (ex.: DF).` };
      }
      if (typeof valor !== 'string') return { erro: `${nome} aceita só texto.` };
      if (col.tipo === 'texto' && col.limite && tamanho(valor) > col.limite) {
        return { erro: `${nome} aceita até ${col.limite} caracteres.` };
      }
      return { valor };
    }
    case 'booleano':
      return typeof valor === 'boolean' ? { valor } : { erro: `${nome} aceita só sim (true) ou não (false).` };
    case 'inteiro':
    case 'referencia': {
      const n = numeroEstrito(valor);
      if (n === null || !Number.isInteger(n)) return { erro: `${nome} aceita só número inteiro.` };
      if (n > INT4_MAX || n < -INT4_MAX - 1) return { erro: `${nome} aceita número inteiro até ${INT4_MAX}.` };
      return { valor: n };
    }
    case 'decimal': {
      const n = numeroEstrito(valor);
      if (n === null) return { erro: `${nome} aceita só número.` };
      // NUMERIC(p,s): o banco arredonda para `s` casas e recusa o que passar da precisão.
      const escala = col.escala ?? 2;
      const inteiras = (col.precisao ?? 10) - escala;
      const teto = 10 ** inteiras - 10 ** -escala;
      // O banco arredonda o número escrito, metade para cima: a partir do teto mais meia casa, estoura.
      // `toFixed` não serve: arredonda o binário, e `999.995` viraria `999.99`.
      const primeiroQueEstoura = Number(`${'9'.repeat(inteiras)}.${'9'.repeat(escala)}5`);
      if (Math.abs(n) >= primeiroQueEstoura) {
        const texto = teto.toLocaleString('pt-BR', { minimumFractionDigits: escala, maximumFractionDigits: escala });
        return { erro: `${nome} aceita número até ${texto}.` };
      }
      return { valor: n };
    }
    default:
      // Tipo que este validador não conhece não vai ao banco sem conferência.
      return { erro: `${nome} não pode ser gravado por aqui.` };
  }
}

/**
 * Confere os campos de `dados` que são colunas da tabela e devolve um objeto
 * novo, com os números já convertidos. Junta TODOS os erros numa mensagem só.
 */
export function validarCampos(
  tabela: Tabela,
  dados: Record<string, unknown>,
): { dados: Record<string, any> } | { mensagem: string } {
  const colunas = colunasDe(tabela);
  const saida: Record<string, any> = {};
  const erros: string[] = [];
  for (const [campo, valor] of Object.entries(dados ?? {})) {
    if (!Object.hasOwn(colunas, campo)) { saida[campo] = valor; continue; }
    const r = conferir(tabela, campo, colunas[campo], valor);
    if ('erro' in r) erros.push(r.erro);
    else saida[campo] = r.valor;
  }
  return erros.length > 0 ? { mensagem: erros.join(' ') } : { dados: saida };
}

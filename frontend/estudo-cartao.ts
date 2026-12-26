// O cartão de um estudo na tela de Estudos: o que ele escreve, o que o menu "⋯"
// oferece e o total que acompanha o filtro.
//
// Tudo aqui é puro (dado → texto ou template). O estado, a carga e a execução das
// ações moram em `tela-dashboard.ts`.
//
// Geometria só com primitivos, sem CSS da tela: o `urbi-grid` de fora tem duas
// células (identidade | números) e o de dentro, quatro colunas iguais (VGV,
// Margem, ROI, status). Na lista estreita os números descem para baixo do nome:
// três colunas iguais à esquerda (VGV, Margem, ROI), e depois o status. Nada na
// linha tem largura que dependa do conteúdo — o status é uma célula, e o "⋯" e a
// seta aparecem sempre —, então toda coluna cai na mesma posição em todos os cartões. Botão que some em alguns cartões
// desalinharia as colunas deles.

import { html, type TemplateResult } from 'lit';
import { acoesDoEstudo, nomeDoEstudo } from './estudo-status.js';
import { minDaFileira } from './grade-fileira.js';
import type { ResumoListagem } from './tela-dashboard.js';
import { COR_STATUS, NIVEL_LABEL, STATUS_LABEL, TIPO_LABEL, formatarData } from './viab-shared.js';
import { fmtM2, fmtPct, fmtPctOuIndef, fmtR$, fmtR$Mi } from './viab-format.js';
import { areaDoTerreno, terrenoReal } from './terreno-estudo.js';
import { nomeDaEmpresa, nomeCurto, type Empresa } from './empresas.js';

/** O que `resumoListagem` devolve para um estudo. */
export type ResumoDoCartao = ResumoListagem | null | 'carregando';

/** Item do `urbi-menu-contexto` (a forma que o SDK declara em `ItemMenuContexto`). */
export interface ItemMenu {
  id: string;
  rotulo: string;
  icone?: string;
  desabilitado?: boolean;
  separador?: boolean;
}

export const DICA_CALCULANDO = 'Calculando os números do estudo.';
export const MOTIVO_FALHA = 'Não foi possível calcular os números deste estudo.';
export const MOTIVO_SEM_RECEITA = 'O estudo ainda não tem receita: não há VGV, Margem nem ROI.';
export const MOTIVO_SEM_CUSTO = 'O estudo ainda não tem custo: não há base para o ROI.';

const SEM_VALOR = '—';
const NBSP = '\u00a0';
/** "…" com a largura de uma área de 6 dígitos: o texto não muda de linha quando o número chega. */
const CALCULANDO_AREA = `…${NBSP.repeat(12)}`;

/** Prédio para Incorporação, mapa para Loteamento. */
export function iconeDoTipo(tipo: unknown): string {
  return tipo === 'loteamento' ? 'fa-regular fa-map' : 'fa-regular fa-building';
}

/** Um número do cartão: o texto e a dica com o valor exato, a definição ou o motivo do "—". */
export interface NumeroDoCartao { chave: 'vgv' | 'margem' | 'roi'; rotulo: string; valor: string; title: string }

/**
 * VGV, Margem e ROI do cartão. `falhou` separa "não deu para calcular" de "não há
 * receita": os dois saem "—", nunca zero, cada um com o seu motivo.
 *
 * VGV e Margem têm definições diferentes por nível, e a dica diz qual é
 * (ver `ROTULOS_COM_EXCECAO_DOCUMENTADA`, em `rotulos-indicador.ts`).
 */
export function numerosDoCartao(estudo: any, r: ResumoDoCartao, falhou: boolean): NumeroDoCartao[] {
  const numero = (chave: NumeroDoCartao['chave'], rotulo: string, texto: (x: ResumoListagem) => string,
    dica: (x: ResumoListagem) => string): NumeroDoCartao => {
    if (r === 'carregando') return { chave, rotulo, valor: '…', title: DICA_CALCULANDO };
    if (!r) return { chave, rotulo, valor: SEM_VALOR, title: falhou ? MOTIVO_FALHA : MOTIVO_SEM_RECEITA };
    return { chave, rotulo, valor: texto(r), title: dica(r) };
  };
  const avancado = estudo?.nivel_analise === 'avancado';
  return [
    numero('vgv', 'VGV', (x) => fmtR$Mi(x.vgv), (x) => `${fmtR$(x.vgv)}. ${avancado
      ? 'Receita Bruta — recebimento realizado no fluxo de caixa (Avançado)'
      : 'VGV nominal — soma dos preços das unidades (Preliminar)'}`),
    numero('margem', 'Margem', (x) => fmtPct(x.margemPct), () => (avancado
      ? 'Margem sobre Receita Bruta — "= Resultado" da Proforma, sem permutas e antes do funding (Avançado)'
      : 'Margem sobre VGV — resultado / VGV nominal (Preliminar)')),
    numero('roi', 'ROI', (x) => fmtPctOuIndef(x.roiPct), (x) => (x.roiPct === null
      ? MOTIVO_SEM_CUSTO : 'Resultado sobre o custo total do estudo')),
  ];
}

/** A área com o número colado à unidade: a segunda linha só quebra entre um dado e outro. */
const area = (v: number) => fmtM2(v).replaceAll(' ', NBSP);

/**
 * Os pedaços da segunda linha, cada um com a dica por extenso. A Empresa só aparece no estudo alocado:
 * quem não está em nenhuma se acha pelo filtro. `empresas` nula = os nomes ainda não foram lidos.
 */
export function detalhesDoCartao(estudo: any, r: ResumoDoCartao, empresas: readonly Empresa[] | null = null): { chave: string; texto: string; title: string }[] {
  const nivel = estudo?.nivel_analise === 'avancado' ? 'avancado' : 'preliminar';
  const terreno = areaDoTerreno(estudo);
  const real = terrenoReal(estudo);
  const venda = r === 'carregando' ? CALCULANDO_AREA : r && r.areaLiquidaVenda > 0 ? area(r.areaLiquidaVenda) : SEM_VALOR;
  const empresa = estudo?.empresa_id == null ? null : nomeDaEmpresa(estudo.empresa_id, empresas);
  return [
    { chave: 'tipo', texto: TIPO_LABEL[estudo?.tipo_empreendimento] || SEM_VALOR, title: 'Tipo de empreendimento' },
    { chave: 'nivel', texto: NIVEL_LABEL[nivel], title: 'Nível de análise' },
    { chave: 'autor', texto: estudo?.autor_nome || SEM_VALOR, title: 'Criador do estudo' },
    { chave: 'terreno', texto: `Terreno${NBSP}${real ? 'real' : 'digitado'}${NBSP}${terreno > 0 ? area(terreno) : SEM_VALOR}`,
      title: real ? 'Área do terreno, somada dos imóveis vinculados do módulo imobiliário' : 'Área do terreno, digitada no estudo' },
    { chave: 'venda', texto: `Venda${NBSP}${venda}`, title: 'Área líquida de venda' },
    { chave: 'atualizacao', texto: formatarData(estudo?.atualizado_em || estudo?.criado_em), title: 'Data da última atualização' },
    ...(empresa === null ? [] : [{ chave: 'empresa', texto: `Empresa${NBSP}${nomeCurto(empresa)}`, title: `Empresa em que o estudo está: ${empresa}` }]),
  ];
}

/**
 * Os itens do menu "⋯", pela régua do servidor (`acoesDoEstudo`): as transições de
 * status que a função permite, Duplicar e Remover. "Abrir" vem sempre, também para
 * quem só lê — é o que garante um menu em todo cartão. Remover recusado aparece
 * desabilitado, com o motivo escrito: item de menu não tem dica.
 */
export function menuDoEstudo(estudo: any, mudandoStatus: boolean): ItemMenu[] {
  const acoes = acoesDoEstudo(String(estudo?.status), estudo?._funcao);
  const itens: ItemMenu[] = [{ id: 'abrir', rotulo: 'Abrir', icone: 'fa-solid fa-arrow-right' }];
  if (acoes.transicoes.length > 0 || acoes.duplicar) itens.push({ id: 'sep-acoes', rotulo: '', separador: true });
  for (const t of acoes.transicoes) {
    itens.push({ id: `status:${t.para}`, rotulo: t.rotulo, icone: t.icone, desabilitado: mudandoStatus });
  }
  if (acoes.duplicar) itens.push({ id: 'duplicar', rotulo: 'Duplicar', icone: 'fa-solid fa-copy' });
  if (acoes.remover !== 'nao') {
    itens.push({ id: 'sep-remover', rotulo: '', separador: true });
    itens.push({
      id: 'remover', icone: 'fa-solid fa-trash', desabilitado: acoes.remover === 'desabilitado',
      rotulo: acoes.motivoRemover ? `Remover (${acoes.motivoRemover})` : 'Remover',
    });
  }
  return itens;
}

/**
 * "6 estudos · R$ 599,9 mi de VGV", dos estudos que o filtro mostra. Enquanto falta
 * algum cálculo não há soma: um total parcial pareceria o total. Estudo sem VGV
 * (falha ou sem receita) fica fora da soma, e o texto diz quantos.
 */
export function totalDoFiltro(resumos: readonly ResumoDoCartao[]): { texto: string; title: string } {
  const n = resumos.length;
  const estudos = n === 1 ? '1 estudo' : `${n} estudos`;
  if (n === 0) return { texto: estudos, title: '' };
  if (resumos.includes('carregando')) return { texto: `${estudos} · calculando o VGV…`, title: DICA_CALCULANDO };
  const prontos = resumos.filter((r): r is ResumoListagem => r !== null && r !== 'carregando');
  const fora = n - prontos.length;
  if (prontos.length === 0) return { texto: `${estudos} · sem VGV calculado`, title: '' };
  const vgv = prontos.reduce((s, r) => s + r.vgv, 0);
  return {
    texto: `${estudos} · ${fmtR$Mi(vgv)} de VGV${fora > 0 ? ` (${fora} fora da soma, sem VGV)` : ''}`,
    title: fmtR$(vgv),
  };
}

/**
 * Quantos estudos da lista ficaram sem número por falha: a dica do "—" não existe no toque.
 * Só a falha de leitura se resolve tentando de novo; a de cálculo se repete com os mesmos dados.
 */
export function avisoDeFalha(deLeitura: number, deCalculo: number, motivo = ''): string {
  const quem = (n: number) => (n === 1 ? 'Os números de 1 estudo não puderam' : `Os números de ${n} estudos não puderam`);
  return [
    deLeitura > 0 ? `${quem(deLeitura)} ser lidos agora e aparecem como “—”.${motivo ? ` ${motivo.replace(/[.!?…]*$/, '.')}` : ''}` : '',
    deCalculo > 0 ? `${quem(deCalculo)} ser calculados com os dados informados e aparecem como “—”. Confira os dados ${deCalculo === 1 ? 'desse estudo' : 'desses estudos'}.` : '',
  ].filter(Boolean).join(' ');
}

export interface AcoesDoCartao { abrir: () => void; menu: (gatilho: HTMLElement) => void }

/** Largura mínima de cada metade do cartão (identidade e números) para ficarem lado a lado. */
const MEIO_CARTAO = 470;

/**
 * Abaixo desta largura da lista os números descem para baixo do nome: duas metades,
 * o espaço de 12 px entre elas e o respiro com a borda do `urbi-card` (34 px).
 */
export const LARGURA_LADO_A_LADO = 2 * MEIO_CARTAO + 12 + 34;

/**
 * O cartão. O clique em qualquer ponto abre o estudo (`urbi:card-click`); no
 * teclado, quem abre é a seta, que é um botão de verdade: Enter e Espaço são
 * nativos e o foco é visível. O cartão não é botão, então não há botão dentro de
 * botão. Os dois botões param o clique para o cartão não agir junto.
 *
 * `empilhado` é a lista estreita: VGV, Margem e ROI ficam numa fileira só, à
 * esquerda, na linha vertical da foto; o status e os botões vêm ao lado ou, no
 * celular, embaixo.
 */
export function cartaoEstudo(estudo: any, r: ResumoDoCartao, falhou: boolean, acoes: AcoesDoCartao, empilhado: boolean,
  empresas: readonly Empresa[] | null = null): TemplateResult {
  const nome = nomeDoEstudo(estudo);
  const parar = (fn: (e: Event) => void) => (e: Event) => { e.stopPropagation(); fn(e); };
  const lado = empilhado ? 'inicio' : 'fim';
  const numeros = numerosDoCartao(estudo, r, falhou).map((n) => html`
    <div data-numero=${n.chave} title=${n.title}>
      <urbi-linha justificar=${lado}><urbi-prosa><strong>${n.valor}</strong></urbi-prosa></urbi-linha>
      <urbi-linha justificar=${lado}><urbi-prosa papel="fraco">${n.rotulo}</urbi-prosa></urbi-linha>
    </div>`);
  const status = html`
    <urbi-linha expandir justificar=${lado} data-numero="status">
      <urbi-badge cor=${COR_STATUS[estudo.status] ?? 'padrao'}>${STATUS_LABEL[estudo.status] || estudo.status}</urbi-badge>
    </urbi-linha>`;
  const botoes = html`
    <urbi-linha gap="0">
      <urbi-botao class="cartao-menu" variante="fantasma" pequeno icone="fa-solid fa-ellipsis"
        title="Mais ações" .ariaLabel=${`Mais ações de ${nome}`}
        @click=${parar((e) => acoes.menu(e.currentTarget as HTMLElement))}></urbi-botao>
      <urbi-botao class="cartao-abrir" variante="fantasma" pequeno icone="fa-solid fa-arrow-right"
        title="Abrir estudo" .ariaLabel=${`Abrir ${nome}`}
        @click=${parar(acoes.abrir)}></urbi-botao>
    </urbi-linha>`;
  return html`
    <urbi-card clicavel role="listitem" data-estudo=${estudo.id} @urbi:card-click=${acoes.abrir}>
      <urbi-grid min=${empilhado ? '100%' : minDaFileira(`${MEIO_CARTAO}px`, 2)} gap="12px">
        <urbi-linha expandir gap="16px">
          <urbi-avatar tamanho="40" nome=${nome} foto=${estudo.imagem_principal_url || ''}
            icone=${estudo.imagem_principal_url ? '' : iconeDoTipo(estudo.tipo_empreendimento)}></urbi-avatar>
          <div expandir>
            <urbi-prosa truncar data-campo="nome" title=${nome}><strong>${nome}</strong></urbi-prosa>
            <urbi-prosa papel="dica" data-campo="detalhes">${detalhesDoCartao(estudo, r, empresas).map((d, i) => html`${i ? `${NBSP}· ` : ''}<span data-detalhe=${d.chave} title=${d.title}>${d.texto}</span>`)}</urbi-prosa>
          </div>
        </urbi-linha>
        ${empilhado ? html`
          <urbi-grid min=${minDaFileira('300px', 2)} gap="12px">
            <urbi-grid min=${minDaFileira('80px', 3)} gap="8px">${numeros}</urbi-grid>
            <urbi-linha expandir gap="12px">${status}${botoes}</urbi-linha>
          </urbi-grid>` : html`
          <urbi-linha expandir gap="12px">
            <urbi-grid expandir min=${minDaFileira('80px', 4)} gap="8px">${numeros}${status}</urbi-grid>
            ${botoes}
          </urbi-linha>`}
      </urbi-grid>
    </urbi-card>`;
}

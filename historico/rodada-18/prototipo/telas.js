// Protótipo da Rodada 18 (fase 0): as 13 telas da "Proposta — padrão único",
// mais a janela de operação do Funding, montadas SÓ com primitivos urbi-* do
// shell real e com as props que o SDK fixado declara
// (node_modules/@urbiverso/sdk/dist/index.d.ts). Nenhum `style=`, nenhuma folha
// de estilo própria: a aparência é a dos primitivos e do tema da instância.
//
// Fora do pacote do app. Quem empacota e serve é `capturar.mjs`, na mesma pasta.
// Os dados são de exemplo, os mesmos números do mock-up aprovado
// (historico/rodada-18/proposta/), para a comparação lado a lado ser direta.
//
// A única peça que não é primitivo é `viab-grafico-stack-capital`, o componente
// que o app JÁ usa hoje para a torre do Funding, importado sem mudança.
//
// Alternativas das cinco escolhas, por consulta na URL:
//   lista=tabela        Estudos em urbi-tabela (padrão: urbi-lista)
//   painel=cartao       painel ao vivo como urbi-card com detalhe (padrão: urbi-3-colunas)
//   painel=recolhido    o urbi-3-colunas com a coluna da direita recolhida
//   absorcao=grafico    absorção e pagamento em urbi-grafico-colunas empilhado (padrão: urbi-kpi)
//   etapas=botoes       barra de etapas com formato-desktop="botoes" (padrão: "abas")
//   contagem=dot        só o dot na etapa pendente (padrão: contagem no rótulo)
//   linhas=cartao       Funding: uma operação por urbi-card com detalhe (padrão: urbi-lista)
//   esquema=claro       esquema claro do tema (padrão: escuro)

import { html, render, nothing } from 'lit';
import '../../../frontend/grafico-stack-capital.ts';

const q = new URLSearchParams(location.search);
const op = (nome, padrao) => q.get(nome) ?? padrao;

// Tema e esquema como a página-base da instância os grava, antes do shell subir.
document.documentElement.dataset.theme = 'urbiverso';
document.documentElement.dataset.esquema = op('esquema', 'escuro') === 'claro' ? 'claro' : 'escuro';

const PRIMITIVOS = ['urbi-tela-cheia', 'urbi-shell-page', 'urbi-abas', 'urbi-3-colunas', 'urbi-hospedeiro', 'urbi-stack', 'urbi-linha',
  'urbi-grid', 'urbi-card', 'urbi-kpi', 'urbi-tabela', 'urbi-lista', 'urbi-badge', 'urbi-banner', 'urbi-botao',
  'urbi-botao-voltar', 'urbi-input', 'urbi-select', 'urbi-checkbox', 'urbi-toggle', 'urbi-slider', 'urbi-prosa',
  'urbi-grafico-area', 'urbi-grafico-colunas', 'urbi-grafico-linha', 'urbi-grafico-pizza', 'urbi-grafico-medidor',
  'urbi-modal', 'urbi-moldura', 'urbi-icone', 'urbi-estado-vazio'];

// ── dados de exemplo (os do mock-up) ─────────────────────────────────────────

const MESES = Array.from({ length: 36 }, (_, i) => {
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${nomes[i % 12]}/${27 + Math.floor(i / 12)}`;
});
// Fluxo mensal em R$ milhões, desenhado para lembrar o mock-up: aporte do
// terreno no mês 1, obra negativa, recebimentos e o repasse no fim.
const MENSAL = [-12.4, -0.6, -0.5, -0.6, -0.8, -0.4, 0.3, 0.6, 0.3, -0.4, -1.1, -1.8, -2.4, -2.7, -2.6, -2.4,
  -2.0, -1.6, -1.0, -0.3, 0.4, 0.9, 1.3, 1.9, 2.3, 2.6, 2.4, 2.8, 3.1, 4.2, 13.8, 6.0, 3.0, 2.2, 1.6, 0.9];
const ACUMULADO = MENSAL.reduce((a, v) => { a.push(+(((a.at(-1) ?? 0) + v)).toFixed(2)); return a; }, []);
const PESSIMISTA = ACUMULADO.map((v, i) => +(v * (i < 24 ? 1.04 : 0.86) - (i > 28 ? 2.5 : 0)).toFixed(2));
const CURVA_S = [1.2, 2.1, 3.4, 5.0, 6.6, 7.7, 8.4, 8.6, 8.3, 7.7, 6.9, 6.0, 5.0, 4.1, 3.3, 2.6, 2.0, 1.6, 1.3, 1.0, 0.8, 0.6, 0.5, 0.4];

const ETAPAS = [
  { id: 'resumo', label: 'Resumo', estado: 'concluida' },
  { id: 'empreendimento', label: 'Empreendimento', estado: 'concluida' },
  { id: 'custos', label: 'Custos', estado: 'concluida' },
  { id: 'viabilidade', label: 'Viabilidade', estado: 'pendente', n: 1 },
  { id: 'funding', label: 'Funding', estado: 'concluida' },
  { id: 'resultados', label: 'Resultados', estado: 'concluida' },
  { id: 'cenarios', label: 'Cenários', estado: 'afazer' },
  { id: 'mercado', label: 'Análise de mercado', estado: 'pendente', n: 1 },
];

// ── peças comuns ─────────────────────────────────────────────────────────────

const dica = (t) => html`<urbi-prosa papel="dica">${t}</urbi-prosa>`;
const secao = (t) => html`<urbi-prosa papel="secao">${t}</urbi-prosa>`;
const termo = (rotulo, valor) => html`<urbi-linha justificar="entre"><urbi-prosa papel="secundario" inline>${rotulo}</urbi-prosa><urbi-prosa inline>${valor}</urbi-prosa></urbi-linha>`;
/** Nome de uma linha (operação, grupo, custo): corpo; o detalhe vai em dica. */
const nome = (t) => html`<urbi-prosa>${t}</urbi-prosa>`;
const kpis = (itens) => html`<urbi-grid min="140px">${itens.map(([rotulo, valor, variante]) =>
  html`<urbi-kpi rotulo=${rotulo} .valor=${valor} formato="texto" variante=${variante ?? ''}></urbi-kpi>`)}</urbi-grid>`;

/** Barra de etapas do estudo: urbi-abas, um ícone por estado, dot no pendente. */
function abasEtapas() {
  const porDot = op('contagem', 'rotulo') === 'dot';
  return ETAPAS.map((e, i) => ({
    id: e.id,
    label: e.n && !porDot ? `${e.label} · ${e.n}` : e.label,
    icone: e.estado === 'concluida' ? 'fa-solid fa-circle-check' : e.estado === 'pendente' ? 'fa-solid fa-circle-exclamation' : `fa-solid fa-${i + 1}`,
    dot: e.estado === 'pendente' ? 'aviso' : undefined,
  }));
}

/** Painel "Resultado ao vivo": o mesmo conteúdo nas duas montagens. */
function conteudoAoVivo() {
  return html`
    ${dica('Margem de caixa 22,6%')}
    <urbi-grafico-area .categorias=${MESES} .series=${[{ rotulo: 'Fluxo acumulado (R$ mi)', valores: ACUMULADO }]}
      altura="90px" legenda="nunca"></urbi-grafico-area>
    ${termo('VGV potencial', 'R$ 120,0 mi')}
    ${termo('TIR', '18,4% a.a.')}
    ${termo('VPL', 'R$ 21,7 mi')}
    ${termo('Payback', 'mês 31')}
    ${termo('Exposição máxima', 'R$ 18,8 mi')}
    <urbi-banner variante="alerta">2 pendências: taxa de desconto sem valor e 12 unidades sem alocar.</urbi-banner>
    <urbi-botao variante="primario" bloco>Ver resultados</urbi-botao>`;
}

/** Rodapé de passo: anterior à esquerda, seguinte à direita. */
const rodape = (anterior, seguinte) => html`
  <urbi-linha justificar="entre">
    <urbi-botao variante="secundario" icone="fa-solid fa-chevron-left">${anterior}</urbi-botao>
    <urbi-botao variante="primario">${seguinte}</urbi-botao>
  </urbi-linha>`;

/**
 * Casca de toda página do estudo Avançado: cabeçalho do shell-page, barra de
 * etapas e, nas páginas de preenchimento, o painel "Resultado ao vivo".
 * `centro` é o conteúdo da etapa; `subabas` é a barra interna, quando houver.
 */
function paginaEstudo(ativa, centro, { painel = false } = {}) {
  const formato = op('etapas', 'abas') === 'botoes' ? 'botoes' : 'abas';
  const modoPainel = op('painel', 'colunas');
  let corpo;
  if (painel && modoPainel !== 'cartao') {
    corpo = html`
      <urbi-3-colunas slot=${ativa} colapsavel-direita ?colapsada-direita=${modoPainel === 'recolhido'}
        largura-esquerda="0px" largura-direita="320px" label-centro="Página" label-direita="Resultado ao vivo">
        <urbi-hospedeiro slot="centro">${centro}</urbi-hospedeiro>
        <urbi-hospedeiro slot="direita">
          ${secao('Resultado ao vivo')}
          ${conteudoAoVivo()}
        </urbi-hospedeiro>
      </urbi-3-colunas>`;
  } else if (painel) {
    corpo = html`
      <urbi-hospedeiro slot=${ativa}>
        <urbi-card titulo="Resultado ao vivo · margem de caixa 22,6% · TIR 18,4% a.a.">
          ${dica('Abra para ver VGV, VPL, payback, exposição e as pendências.')}
          <urbi-stack slot="detalhe">${conteudoAoVivo()}</urbi-stack>
        </urbi-card>
        ${centro}
      </urbi-hospedeiro>`;
  } else {
    corpo = html`<urbi-hospedeiro slot=${ativa}>${centro}</urbi-hospedeiro>`;
  }
  return html`
    <urbi-shell-page titulo="Residencial Parque das Águas" subtitulo="Estudos · Incorporação · Avançado" dashboard>
      <urbi-botao-voltar slot="voltar" texto="Estudos" href="#"></urbi-botao-voltar>
      <urbi-badge slot="header-extra" cor="info">Em análise</urbi-badge>
      <urbi-linha slot="actions" quebrar>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-download">Exportar</urbi-botao>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-copy">Duplicar</urbi-botao>
        <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel="Mais ações"></urbi-botao>
      </urbi-linha>
      <urbi-abas .abas=${abasEtapas()} ativa=${ativa} formato-desktop=${formato}>${corpo}</urbi-abas>
    </urbi-shell-page>`;
}

/** Sub-abas de uma etapa (Terreno, Obras…), como já é hoje. */
const subabas = (lista, ativa, conteudo) => html`
  <urbi-abas .abas=${lista.map(([id, label]) => ({ id, label }))} ativa=${ativa}>
    <urbi-stack slot=${ativa}>${conteudo}</urbi-stack>
  </urbi-abas>`;

/** Painel de controle (lista de estudos e as abas gerais). */
function paginaPainel(ativa, titulo, acao, conteudo) {
  const abas = [['estudos', 'Estudos'], ['terrenos', 'Terrenos'], ['benchmark', 'Benchmark'], ['curvas', 'Curvas'], ['regioes', 'Regiões monitoradas']];
  return html`
    <urbi-shell-page titulo=${titulo} dashboard>
      ${acao ? html`<urbi-botao slot="actions" variante="primario" pequeno icone=${acao[1]}>${acao[0]}</urbi-botao>` : nothing}
      <urbi-abas .abas=${abas.map(([id, label]) => ({ id, label }))} ativa=${ativa}>
        <urbi-hospedeiro slot=${ativa}>${conteudo}</urbi-hospedeiro>
      </urbi-abas>
    </urbi-shell-page>`;
}

// ── telas do Painel ──────────────────────────────────────────────────────────

const ESTUDOS = [
  ['Residencial Parque das Águas', 'Incorporação · Avançado · Rafael G.', 'R$ 120,0 mi', '22,6%', '29,2%', 'Em análise', 'info', 'fa-solid fa-building'],
  ['Loteamento Jardim do Cerrado', 'Loteamento · Avançado · Marina S.', 'R$ 86,4 mi', '31,2%', '45,3%', 'Aprovado', 'sucesso', 'fa-solid fa-map'],
  ['Edifício Mirante Norte', 'Incorporação · Preliminar · Rafael G.', 'R$ 74,8 mi', '17,9%', '21,8%', 'Rascunho', 'padrao', 'fa-solid fa-building'],
  ['Reserva das Palmeiras', 'Loteamento · Preliminar · Bruno T.', 'R$ 112,3 mi', '27,4%', '37,7%', 'Em análise', 'info', 'fa-solid fa-map'],
  ['Torre Aurora', 'Incorporação · Avançado · Marina S.', 'R$ 164,5 mi', '24,8%', '33,0%', 'Aprovado', 'sucesso', 'fa-solid fa-building'],
  ['Vila Sete Lagoas', 'Loteamento · Preliminar · Bruno T.', 'R$ 41,9 mi', '12,3%', '14,0%', 'Arquivado', 'padrao', 'fa-solid fa-map'],
];

function telaEstudos() {
  const filtros = html`
    <urbi-linha quebrar>
      <urbi-input expandir placeholder="Buscar estudo" icone="fa-solid fa-magnifying-glass"></urbi-input>
      <urbi-botao variante="secundario" icone="fa-solid fa-filter">Tipo</urbi-botao>
      <urbi-botao variante="secundario" icone="fa-solid fa-filter">Status</urbi-botao>
      <urbi-prosa papel="dica" inline>6 estudos · R$ 599,9 mi de VGV</urbi-prosa>
    </urbi-linha>`;
  if (op('lista', 'lista') === 'tabela') {
    const colunas = [
      { id: 'nome', label: 'Estudo', render: (l) => html`<urbi-stack><urbi-prosa inline>${l[0]}</urbi-prosa><urbi-prosa papel="dica" inline>${l[1]}</urbi-prosa></urbi-stack>` },
      { id: 'vgv', label: 'VGV', alinhamento: 'direita', valor: (l) => l[2] },
      { id: 'margem', label: 'Margem', alinhamento: 'direita', valor: (l) => l[3] },
      { id: 'roi', label: 'ROI', alinhamento: 'direita', valor: (l) => l[4] },
      { id: 'status', label: 'Status', render: (l) => html`<urbi-badge cor=${l[6]}>${l[5]}</urbi-badge>` },
    ];
    return paginaPainel('estudos', 'Estudos', ['Novo estudo', 'fa-solid fa-plus'], html`${filtros}
      <urbi-tabela .colunas=${colunas} .linhas=${ESTUDOS} clicavel responsivo="multiline"></urbi-tabela>`);
  }
  // Duas linhas por estudo: identidade e status em cima, os três números
  // embaixo. Numa linha só, em 390 px o nome ficava espremido numa coluna de
  // ~50 px (rodada 1 da revisão).
  const item = (l) => html`
    <urbi-stack>
      <urbi-linha>
        <urbi-icone classe=${l[7]}></urbi-icone>
        <urbi-stack expandir>
          ${nome(l[0])}
          <urbi-prosa papel="dica">${l[1]}</urbi-prosa>
        </urbi-stack>
        <urbi-badge cor=${l[6]}>${l[5]}</urbi-badge>
      </urbi-linha>
      <urbi-grid min="120px">
        <urbi-kpi rotulo="VGV" .valor=${l[2]} formato="texto"></urbi-kpi>
        <urbi-kpi rotulo="Margem" .valor=${l[3]} formato="texto"></urbi-kpi>
        <urbi-kpi rotulo="ROI" .valor=${l[4]} formato="texto"></urbi-kpi>
      </urbi-grid>
    </urbi-stack>`;
  return paginaPainel('estudos', 'Estudos', ['Novo estudo', 'fa-solid fa-plus'], html`${filtros}
    <urbi-lista .itens=${ESTUDOS} .render_item=${item} clicavel separador></urbi-lista>`);
}

function telaTerrenos() {
  const linhas = [
    ['GL-0412 · Setor Norte', 'Gleba', '182.000 m²', '0,2', '1,0', '—', '182.000 m²', 'Jardim do Cerrado'],
    ['LT-1180 · Av. das Águas', 'Lote', '4.200 m²', '1,0', '4,5', '36 m', '18.900 m²', 'Parque das Águas'],
    ['LT-0933 · Rua Mirante', 'Lote', '2.650 m²', '1,0', '3,5', '27 m', '9.275 m²', 'Mirante Norte'],
    ['GL-0507 · Estrada do Lago', 'Gleba', '240.500 m²', '0,2', '0,8', '—', '192.400 m²', 'Reserva das Palmeiras'],
    ['LT-2041 · Quadra 208', 'Lote', '3.100 m²', '1,0', '6,0', '54 m', '18.600 m²', ''],
  ];
  const colunas = [
    { id: 'i', label: 'Imóvel', valor: (l) => l[0] },
    { id: 't', label: 'Tipo', render: (l) => html`<urbi-badge cor=${l[1] === 'Gleba' ? 'info' : 'padrao'}>${l[1]}</urbi-badge>` },
    { id: 'a', label: 'Área', alinhamento: 'direita', valor: (l) => l[2] },
    { id: 'cmin', label: 'Coef. mín.', alinhamento: 'direita', valor: (l) => l[3] },
    { id: 'cmax', label: 'Coef. máx.', alinhamento: 'direita', valor: (l) => l[4] },
    { id: 'g', label: 'Gabarito máx.', alinhamento: 'direita', valor: (l) => l[5] },
    { id: 'amc', label: 'Área máx. construída', alinhamento: 'direita', valor: (l) => l[6] },
    { id: 'v', label: 'Vínculo', render: (l) => l[7] ? html`<urbi-badge cor="sucesso">${l[7]}</urbi-badge>` : html`<urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus">Criar estudo</urbi-botao>` },
  ];
  return html`
    <urbi-shell-page titulo="Terrenos" dashboard>
      <urbi-botao slot="actions" variante="secundario" pequeno icone="fa-solid fa-map-location-dot">Abrir no Núcleo</urbi-botao>
      <urbi-abas .abas=${[['estudos', 'Estudos'], ['terrenos', 'Terrenos'], ['benchmark', 'Benchmark'], ['curvas', 'Curvas'], ['regioes', 'Regiões monitoradas']].map(([id, label]) => ({ id, label }))} ativa="terrenos">
        <urbi-3-colunas slot="terrenos" largura-esquerda="0px" largura-direita="340px" label-centro="Terrenos" label-direita="Detalhe">
          <urbi-hospedeiro slot="centro">
            <urbi-linha quebrar>
              <urbi-input expandir placeholder="Buscar terreno" icone="fa-solid fa-magnifying-glass"></urbi-input>
              <urbi-botao variante="secundario" icone="fa-solid fa-filter">Tipo</urbi-botao>
              <urbi-botao variante="secundario" icone="fa-solid fa-filter">Status</urbi-botao>
            </urbi-linha>
            <urbi-card titulo="Terrenos (via Núcleo)">
              <urbi-tabela .colunas=${colunas} .linhas=${linhas} clicavel responsivo="multiline"></urbi-tabela>
            </urbi-card>
          </urbi-hospedeiro>
          <urbi-hospedeiro slot="direita">
            ${secao('LT-2041 · Quadra 208')}
            <urbi-estado-vazio icone="fa-solid fa-map" mensagem="Croqui do lote" submensagem="Sem primitivo de mapa no contrato: imagem do Núcleo, se a plataforma a der"></urbi-estado-vazio>
            ${termo('Área', '3.100 m²')}
            ${termo('Coeficiente (mín. – máx.)', '1,0 – 6,0')}
            ${termo('Gabarito máximo', '54 m')}
            ${termo('Área máx. construída', '18.600 m²')}
            <urbi-banner variante="info">Este imóvel ainda não tem estudo.</urbi-banner>
            <urbi-botao variante="primario" bloco icone="fa-solid fa-plus">Criar estudo Preliminar</urbi-botao>
            <urbi-botao variante="secundario" bloco>Criar estudo Avançado</urbi-botao>
          </urbi-hospedeiro>
        </urbi-3-colunas>
      </urbi-abas>
    </urbi-shell-page>`;
}

function telaBenchmark() {
  const opcoesRegra = [{ valor: 'atingir', rotulo: 'atingir ou superar' }, { valor: 'nao_exceder', rotulo: 'não exceder' }];
  const indicador = ([nome, meta, regra, valor, min, max]) => html`
    <urbi-card titulo=${nome}>
      <urbi-grafico-medidor rotulo="Faixa e meta" .min=${min} .max=${max} .valor=${valor} formato="porcentagem"
        .faixas=${regra === 'atingir'
          ? [{ ate: meta * 0.6, cor: 'var(--cor-erro)' }, { ate: meta, cor: 'var(--cor-alerta)' }, { ate: max, cor: 'var(--cor-sucesso)' }]
          : [{ ate: meta * 0.6, cor: 'var(--cor-sucesso)' }, { ate: meta, cor: 'var(--cor-alerta)' }, { ate: max, cor: 'var(--cor-erro)' }]}>
      </urbi-grafico-medidor>
      <urbi-linha quebrar>
        <urbi-input label="Valor (%)" valor=${String(meta)}></urbi-input>
        <urbi-select label="Regra" valor=${regra} .opcoes=${opcoesRegra}></urbi-select>
      </urbi-linha>
    </urbi-card>`;
  const sens = ([nome, mais, menos]) => html`
    ${secao(nome)}
    <urbi-linha quebrar>
      <urbi-input label="Var + (%)" valor=${mais}></urbi-input>
      <urbi-input label="Var − (%)" valor=${menos}></urbi-input>
    </urbi-linha>`;
  return html`
    <urbi-shell-page titulo="Benchmark" dashboard>
      <urbi-botao slot="actions" variante="primario" pequeno icone="fa-solid fa-plus">Novo indicador</urbi-botao>
      <urbi-abas .abas=${[['estudos', 'Estudos'], ['terrenos', 'Terrenos'], ['benchmark', 'Benchmark'], ['curvas', 'Curvas'], ['regioes', 'Regiões monitoradas']].map(([id, label]) => ({ id, label }))} ativa="benchmark">
        <urbi-3-colunas slot="benchmark" largura-esquerda="0px" largura-direita="340px" label-centro="Benchmark" label-direita="Sensibilidade">
          <urbi-hospedeiro slot="centro">
            <urbi-abas .abas=${[{ id: 'inc', label: 'Incorporação' }, { id: 'lot', label: 'Loteamento' }]} ativa="inc" formato-desktop="botoes">
              <urbi-stack slot="inc">
                ${secao('Indicador de Benchmark')}
                <urbi-grid min="260px">
                  ${[['Resultado final', 25, 'atingir', 22.6, 0, 40], ['Margem líquida', 18, 'atingir', 22.6, 0, 40],
                     ['ROI', 30, 'atingir', 29.2, 0, 60], ['Custo obras / VGV', 35, 'nao_exceder', 32.4, 0, 60]].map(indicador)}
                </urbi-grid>
              </urbi-stack>
            </urbi-abas>
          </urbi-hospedeiro>
          <urbi-hospedeiro slot="direita">
            ${secao('Indicador de Sensibilidade')}
            ${[['Preço de venda', '+10', '−10'], ['Custo de obras', '+12', '−8'], ['Velocidade de vendas', '+15', '−15'], ['Permuta física', '+5', '−5']].map(sens)}
          </urbi-hospedeiro>
        </urbi-3-colunas>
      </urbi-abas>
    </urbi-shell-page>`;
}

function telaCurvas() {
  const curvas = [['Linear 24m', '24 meses'], ['Curva S 24m', '24 meses'], ['Antecipada 18m', '18 meses'],
    ['Postergada 12m', '12 meses'], ['Curva S 36m', '36 meses'], ['Linear 12m', '12 meses']];
  let acum = 0;
  const linhas = CURVA_S.slice(0, 6).map((v, i) => { acum += v; return [String(i + 1), `${v.toFixed(1).replace('.', ',')}%`, `${acum.toFixed(1).replace('.', ',')}%`]; });
  let a2 = 0;
  const acumulada = CURVA_S.map((v) => +(a2 += v).toFixed(1));
  return html`
    <urbi-shell-page titulo="Curvas" dashboard>
      <urbi-botao slot="actions" variante="primario" pequeno icone="fa-solid fa-plus">Nova curva</urbi-botao>
      <urbi-abas .abas=${[['estudos', 'Estudos'], ['terrenos', 'Terrenos'], ['benchmark', 'Benchmark'], ['curvas', 'Curvas'], ['regioes', 'Regiões monitoradas']].map(([id, label]) => ({ id, label }))} ativa="curvas">
        <urbi-3-colunas slot="curvas" largura-esquerda="380px" largura-direita="0px" label-esquerda="Curvas" label-centro="Curva">
          <urbi-hospedeiro slot="esquerda">
            ${secao('Curvas de distribuição')}
            <urbi-lista .itens=${curvas} clicavel separador .itemAtivo=${(_c, i) => i === 1}
              .render_item=${(c) => html`<urbi-linha justificar="entre"><urbi-prosa inline>${c[0]}</urbi-prosa><urbi-prosa papel="dica" inline>${c[1]}</urbi-prosa></urbi-linha>`}></urbi-lista>
          </urbi-hospedeiro>
          <urbi-hospedeiro slot="centro">
            ${secao('Curva S 24m')}
            <urbi-linha>
              <urbi-input expandir label="Nome da curva" valor="Curva S 24m"></urbi-input>
              <urbi-input label="Meses" valor="24"></urbi-input>
            </urbi-linha>
            <urbi-grafico-area .categorias=${MESES.slice(0, 24)} .series=${[{ rotulo: 'Acumulado (%)', valores: acumulada }]}
              formato="porcentagem" legenda="nunca"></urbi-grafico-area>
            <urbi-tabela .colunas=${[{ id: 'm', label: 'Mês', valor: (l) => l[0] }, { id: 'p', label: '% do total', alinhamento: 'direita', valor: (l) => l[1] }, { id: 'a', label: 'Acumulado', alinhamento: 'direita', valor: (l) => l[2] }]}
              .linhas=${linhas}></urbi-tabela>
          </urbi-hospedeiro>
        </urbi-3-colunas>
      </urbi-abas>
    </urbi-shell-page>`;
}

function telaRegioes() {
  const regioes = [['Águas Claras', 'apartamento, lançamento, 2 quartos', 'hoje, 06:10', 'Ativa'],
    ['Ceilândia', 'loteamento, lote, condomínio', 'hoje, 06:10', 'Ativa'],
    ['Noroeste', 'alto padrão, cobertura', 'ontem, 06:12', 'Ativa'],
    ['Planaltina', 'lote, chácara', 'há 12 dias', 'Pausada']];
  const serie = [3, 5, 4, 6, 8, 5, 7, 9, 6, 8];
  return paginaPainel('regioes', 'Regiões monitoradas', ['Nova região', 'fa-solid fa-plus'], html`
    ${kpis([['Regiões monitoradas', '4'], ['Na coleta diária', '3', 'sucesso'], ['Última coleta', 'hoje, 06:10'], ['Itens coletados (30 dias)', '128']])}
    <urbi-grid min="260px">
      ${regioes.map(([nome, termos, ultima, estado]) => html`
        <urbi-card expandir titulo=${nome}>
          <urbi-linha justificar="entre">${dica(termos)}<urbi-badge cor=${estado === 'Ativa' ? 'sucesso' : 'padrao'}>${estado}</urbi-badge></urbi-linha>
          <urbi-grafico-linha .categorias=${serie.map((_, i) => `d${i + 1}`)} .series=${[{ rotulo: 'Itens por coleta', valores: serie }]} altura="80px" legenda="nunca"></urbi-grafico-linha>
          ${termo('Última coleta', ultima)}
        </urbi-card>`)}
    </urbi-grid>`);
}

// ── telas do estudo ──────────────────────────────────────────────────────────

function telaResumo() {
  const faltas = [
    ['Concluída', 'sucesso', 'Resumo', 'Leitura do estudo, sem campos a preencher'],
    ['Concluída', 'sucesso', 'Empreendimento', 'Informações, cronograma e tipologias conferidos'],
    ['Concluída', 'sucesso', 'Custos', 'Cinco grupos lançados · imposto declarado'],
    ['Pendente', 'alerta', 'Viabilidade', 'Financeiro — falta a taxa de desconto p/ VP (usando 12% a.a.)'],
    ['Concluída', 'sucesso', 'Funding', 'Três operações e financiamento à produção'],
    ['Concluída', 'sucesso', 'Resultados', 'Reconciliação sem erros'],
    ['A fazer', 'padrao', 'Cenários', 'Nenhum cenário salvo ainda'],
    ['Pendente', 'alerta', 'Análise de mercado', '12 unidades do catálogo ainda sem alocar · sem fontes de apelo'],
  ];
  const benchmark = [['Resultado final', 22.6, 25, 'atingir'], ['Margem líquida', 22.6, 18, 'atingir'], ['ROI', 29.2, 30, 'atingir'], ['Custo obras / VGV', 32.4, 35, 'nao']];
  const centro = html`
    ${kpis([['VGV potencial', 'R$ 120,0 mi'], ['Resultado · margem 22,6%', 'R$ 27,1 mi', 'sucesso'], ['TIR do projeto', '18,4% a.a.'], ['Exposição máxima', 'R$ 18,8 mi']])}
    <urbi-grid min="140px">
      <urbi-kpi rotulo="Terreno · 20% do custo" valor="R$ 18,6 mi" formato="texto"></urbi-kpi>
      <urbi-kpi rotulo="Obra · 18 meses · jun/29" valor="R$ 52,4 mi" formato="texto"></urbi-kpi>
      <urbi-kpi rotulo="Vendas · R$ 8.108/m²" valor="188 unidades" formato="texto"></urbi-kpi>
      <urbi-kpi rotulo="Funding · 4 fontes" valor="R$ 46,5 mi" formato="texto"></urbi-kpi>
    </urbi-grid>
    <urbi-grid min="420px">
      <urbi-stack>
        <urbi-card titulo="Imagem principal">
          <urbi-estado-vazio icone="fa-solid fa-building" mensagem="viab-imagem-principal" submensagem="O componente que o app já tem; a imagem sai do cabeçalho e vem para cá"></urbi-estado-vazio>
        </urbi-card>
        <urbi-card titulo="Fluxo de Caixa Acumulado">
          <urbi-grafico-area .categorias=${MESES} .series=${[{ rotulo: 'R$ mi', valores: ACUMULADO }]} legenda="nunca"></urbi-grafico-area>
        </urbi-card>
        <urbi-card titulo="Fluxo de Caixa Mensal">
          <urbi-grafico-colunas .categorias=${MESES} .series=${[{ rotulo: 'R$ mi', valores: MENSAL }]} legenda="nunca"></urbi-grafico-colunas>
        </urbi-card>
      </urbi-stack>
      <urbi-stack>
        <urbi-card titulo="O que falta em cada etapa · 2 pendências">
          <urbi-lista .itens=${faltas} separador clicavel .render_item=${([estado, cor, etapa, texto]) => html`
            <urbi-linha alinhar="inicio">
              <urbi-badge cor=${cor}>${estado}</urbi-badge>
              <urbi-stack expandir>${nome(etapa)}${dica(texto)}</urbi-stack>
            </urbi-linha>`}></urbi-lista>
        </urbi-card>
        <urbi-card titulo="Composição dos custos · R$ 92,9 mi">
          <urbi-grafico-pizza .categorias=${['Obras', 'Terreno', 'Diretos', 'Indiretos', 'Financeiro']}
            .series=${[{ rotulo: '% do custo', valores: [56, 20, 11, 7, 6] }]} formato="porcentagem"></urbi-grafico-pizza>
        </urbi-card>
        <urbi-card titulo="Indicadores vs. benchmark">
          <urbi-grid min="140px">
            ${benchmark.map(([nome, valor, meta, regra]) => html`
              <urbi-grafico-medidor rotulo=${`${nome} · meta ${meta}%`} .min=${0} .max=${meta * 1.6} .valor=${valor} formato="porcentagem"
                .faixas=${regra === 'atingir' ? [{ ate: meta, cor: 'var(--cor-alerta)' }, { ate: meta * 1.6, cor: 'var(--cor-sucesso)' }]
                  : [{ ate: meta, cor: 'var(--cor-sucesso)' }, { ate: meta * 1.6, cor: 'var(--cor-erro)' }]}></urbi-grafico-medidor>`)}
          </urbi-grid>
        </urbi-card>
      </urbi-stack>
    </urbi-grid>`;
  return paginaEstudo('resumo', centro);
}

function telaEmpreendimento() {
  const fases = [['Planejamento', 'Data de início', '6'], ['Pré-lançamento', 'Fim do Planejamento', '3'], ['Lançamento', 'Fim do Pré-lançamento', '3'],
    ['Obra', 'Fim do Lançamento', '18'], ['Pós-obras', 'Fim da Obra', '6']];
  const ancoras = ['Data de início', 'Fim do Planejamento', 'Fim do Pré-lançamento', 'Fim do Lançamento', 'Fim da Obra'].map((v) => ({ valor: v, rotulo: v }));
  const centro = subabas([['informacoes', 'Informações'], ['cronograma', 'Cronograma'], ['tipologias', 'Tipologias'], ['dataroom', 'Data room']], 'cronograma', html`
    <urbi-card titulo="Cronograma do empreendimento">
      <urbi-linha quebrar alinhar="fim">
        <urbi-input label="Data de início do projeto" valor="01/2027"></urbi-input>
        <urbi-checkbox label="Este empreendimento tem Pré-lançamento" marcado></urbi-checkbox>
      </urbi-linha>
      <urbi-estado-vazio icone="fa-solid fa-bars-progress" mensagem="Gantt do cronograma (componente do app, sem mudança)" submensagem="Planejamento 6 m · Pré-lançamento 3 m · Lançamento 3 m · Obra 18 m · Pós-obras 6 m"></urbi-estado-vazio>
      ${fases.map(([nome, inicio, dur]) => html`
        <urbi-grid min="200px">
          <urbi-prosa>${nome}</urbi-prosa>
          <urbi-select label="Início" valor=${inicio} .opcoes=${ancoras}></urbi-select>
          <urbi-input label="Duração (meses)" valor=${dur}></urbi-input>
        </urbi-grid>`)}
    </urbi-card>
    ${rodape('Informações', 'Salvar e seguir para Tipologias')}`);
  return paginaEstudo('empreendimento', centro, { painel: true });
}

function telaCustos() {
  const unidades = ['R$', 'R$/m² privativo', '% da construção', '% da obra'].map((v) => ({ valor: v, rotulo: v }));
  const linhas = [['Construção', 'Torre única, 18 pavimentos', '3.150,00', 'R$/m² privativo', 'Obra · 18 m · Curva S 24m', 'R$ 46,6 mi'],
    ['Outorga', 'ODIR', '1.800.000,00', 'R$', 'Lançamento · 3 m · Linear', 'R$ 1,8 mi'],
    ['Decoração', 'Áreas comuns', '2,0', '% da construção', 'Obra · 6 m · Postergada 12m', 'R$ 0,9 mi'],
    ['Gestão da obra', 'Gerenciadora', '4,0', '% da construção', 'Obra · 18 m · Linear', 'R$ 1,9 mi'],
    ['Contingência', '—', '2,5', '% da obra', 'Obra · 18 m · Linear', 'R$ 1,2 mi']];
  const avanco = CURVA_S.reduce((a, v) => { a.push(+(((a.at(-1) ?? 0) + v)).toFixed(1)); return a; }, []);
  const centro = subabas([['terreno', 'Terreno'], ['obras', 'Obras'], ['diretos', 'Diretos'], ['indiretos', 'Indiretos'], ['financeiro', 'Financeiro']], 'obras', html`
    <urbi-card titulo="Orçamento de Obras">
      <urbi-linha justificar="fim"><urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus">Adicionar custo</urbi-botao></urbi-linha>
      <urbi-tabela .linhas=${linhas} responsivo="multiline" .colunas=${[
        { id: 'n', label: 'Custo', render: (l) => html`<urbi-stack>${nome(l[0])}${dica(l[1])}</urbi-stack>` },
        { id: 'o', label: 'Orçamento', render: (l) => html`<urbi-input valor=${l[2]}></urbi-input>` },
        { id: 'u', label: 'Unidade', render: (l) => html`<urbi-select valor=${l[3]} .opcoes=${unidades}></urbi-select>` },
        { id: 'j', label: 'Janela · curva', valor: (l) => l[4] },
        { id: 't', label: 'Total', alinhamento: 'direita', valor: (l) => l[5] },
      ]}></urbi-tabela>
    </urbi-card>
    <urbi-grid min="300px">
      <urbi-card titulo="Consolidado — Obras">
        ${termo('Total do grupo', 'R$ 52,4 mi')}
        ${termo('% do custo total', '56,4%')}
        ${termo('Custo obras / VGV', '32,4%')}
        ${termo('R$/m² privativo', '3.540,54')}
      </urbi-card>
      <urbi-card titulo="Avanço da obra">
        <urbi-grafico-area .categorias=${MESES.slice(6, 30)} .series=${[{ rotulo: 'Avanço acumulado (%)', valores: avanco }]} formato="porcentagem" altura="160px" legenda="nunca"></urbi-grafico-area>
      </urbi-card>
    </urbi-grid>`);
  return paginaEstudo('custos', centro, { painel: true });
}

// O que o fluxo de pagamento não distribui (sinal, obra, repasse) é o
// restante, como no mock-up (o segmento de 12% da Torre A).
const comRestante = (pares) => {
  const soma = pares.reduce((t, [, v]) => t + v, 0);
  return soma < 100 ? [...pares, ['Restante', 100 - soma]] : pares;
};

function telaViabilidade() {
  const grafico = op('absorcao', 'kpi') === 'grafico';
  const grupo = (titulo, resumo, tipologias, total, absorcao, pagamento) => {
    const colunas = [
      { id: 't', label: 'Tipologia', valor: (l) => l[0] }, { id: 'u', label: 'Unidades', alinhamento: 'direita', valor: (l) => l[1] },
      { id: 'a', label: 'Área privativa', alinhamento: 'direita', valor: (l) => l[2] }, { id: 'p', label: 'Preço / m²', alinhamento: 'direita', valor: (l) => l[3] },
      { id: 'pu', label: 'Preço unitário', alinhamento: 'direita', valor: (l) => l[4] }, { id: 'v', label: 'VGV', alinhamento: 'direita', valor: (l) => l[5] }];
    const leitura = (titulo2, pares) => grafico
      ? html`<urbi-grafico-colunas titulo=${titulo2} empilhado .categorias=${['Distribuição']} altura="160px" legenda="sempre"
          formato="porcentagem" .series=${comRestante(pares).filter(([, v]) => v > 0).map(([rotulo, v]) => ({ rotulo, valores: [v] }))}></urbi-grafico-colunas>`
      : html`${secao(titulo2)}${kpis(comRestante(pares).map(([r, v]) => [r, `${v}%`]))}`;
    return html`
      <urbi-card titulo=${titulo} data-aberto>
        ${dica(resumo)}
        <urbi-tabela .colunas=${colunas} .linhas=${[...tipologias, total]} responsivo="multiline"></urbi-tabela>
        <urbi-stack slot="detalhe">
          <urbi-grid min="300px">
            <urbi-stack>
              ${leitura('Absorção de vendas deste grupo', absorcao)}
              <urbi-grid min="120px">${absorcao.map(([r, v]) => html`<urbi-input label=${r} valor=${`${v}%`}></urbi-input>`)}</urbi-grid>
            </urbi-stack>
            <urbi-stack>
              ${leitura('Fluxo de pagamento deste grupo', pagamento.filter(([r]) => r !== 'Nº parcelas'))}
              <urbi-grid min="120px">${pagamento.map(([r, v]) => html`<urbi-input label=${r} valor=${r === 'Nº parcelas' ? String(v) : `${v}%`}></urbi-input>`)}</urbi-grid>
            </urbi-stack>
          </urbi-grid>
        </urbi-stack>
      </urbi-card>`;
  };
  const centro = subabas([['receitas', 'Receitas'], ['financeiro', 'Financeiro']], 'receitas', html`
    <urbi-banner variante="alerta">Falta informar a taxa de desconto p/ VP na sub-aba Financeiro — o VPL está usando 12% a.a.</urbi-banner>
    <urbi-linha justificar="entre" quebrar>
      ${dica('2 grupos · cada grupo tem a sua absorção de vendas e o seu fluxo de pagamento')}
      <urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus">Novo grupo</urbi-botao>
    </urbi-linha>
    ${grupo('Grupo Torre A — residencial', '176 unidades · VGV R$ 110.697.600,00',
      [['Apartamento 2Q · 62 m²', '96', '5.952 m²', '8.100,00', '502.200,00', '48.211.200,00'],
       ['Apartamento 3Q · 88 m²', '72', '6.336 m²', '8.050,00', '708.400,00', '51.004.800,00'],
       ['Cobertura · 156 m²', '8', '1.248 m²', '9.200,00', '1.435.200,00', '11.481.600,00']],
      ['Total do grupo', '176', '13.536 m²', '8.178,01', '', '110.697.600,00'],
      [['Pré-lançamento', 10], ['Lançamento', 25], ['Durante a obra', 45], ['Pós-chaves', 20]],
      [['Sinal', 10], ['Nº parcelas', 18], ['Ao longo da obra', 30], ['Repasse', 48]])}
    ${grupo('Grupo Lojas — comercial', '12 unidades · VGV R$ 9.302.400,00',
      [['Loja · 105 m²', '12', '1.264 m²', '7.360,00', '775.200,00', '9.302.400,00']],
      ['Total do grupo', '12', '1.264 m²', '7.360,00', '', '9.302.400,00'],
      [['Pré-lançamento', 0], ['Lançamento', 15], ['Durante a obra', 45], ['Pós-chaves', 40]],
      [['Sinal', 20], ['Nº parcelas', 18], ['Ao longo da obra', 30], ['Repasse', 40]])}
    ${rodape('Custos', 'Salvar e seguir para Funding')}`);
  return paginaEstudo('viabilidade', centro, { painel: true });
}

const OPERACOES = [
  { cor: 'var(--cor-categoria-1)', nome: 'Capital de giro — Banco A', tipo: 'Dívida', inicio: 'Lançamento', valor: 'R$ 12,0 mi', taxa: '1,10% a.m.', extraR: 'Prazo', extraV: '24 meses',
    params: [['Tipo', 'Dívida'], ['Início (âncora)', 'Lançamento'], ['Valor', 'R$ 12.000.000,00'], ['Taxa / retorno', '1,10% a.m.'], ['Custo total', 'R$ 2.312.400,00'], ['Prazo', '24 meses'], ['LTV', '10,0%']] },
  { cor: 'var(--cor-categoria-4)', nome: 'Investidor âncora', tipo: 'Equity', inicio: 'Planejamento', valor: 'R$ 8,0 mi', taxa: '30% do resultado', extraR: 'MOIC', extraV: '2,01×',
    params: [['Tipo', 'Equity'], ['Início (âncora)', 'Planejamento'], ['Valor', 'R$ 8.000.000,00'], ['Retorno', '30% do resultado'], ['Retorno pago', 'R$ 8.080.000,00'], ['MOIC', '2,01×'], ['TIR da operação', '31,5%']] },
  { cor: 'var(--cor-categoria-3)', nome: 'Antecipação da carteira', tipo: 'Antecipação de recebíveis', inicio: 'Mês 26', valor: 'R$ 6,4 mi', taxa: '1,35% a.m.', extraR: 'Deságio', extraV: 'R$ 0,9 mi',
    params: [['Tipo', 'Antecipação de recebíveis'], ['Início (âncora)', 'Mês 26'], ['Valor', 'R$ 6.400.000,00'], ['Taxa', '1,35% a.m.'], ['Percentual cedido', '40%'], ['Deságio', 'R$ 900.000,00'], ['Valor de face', 'R$ 7.300.000,00']] },
];

function linhaOperacao(o, { aberta = false, comoCartao = false } = {}) {
  const resumo = html`
    <urbi-stack>
      ${nome(o.nome)}${dica(`${o.tipo} · início em ${o.inicio}`)}
      <urbi-grid min="140px">
        <urbi-kpi rotulo="Valor" .valor=${o.valor} formato="texto"></urbi-kpi>
        <urbi-kpi rotulo="Taxa / retorno" .valor=${o.taxa} formato="texto"></urbi-kpi>
        <urbi-kpi rotulo=${o.extraR} .valor=${o.extraV} formato="texto"></urbi-kpi>
      </urbi-grid>
    </urbi-stack>`;
  const detalhe = html`
    <urbi-grid min="300px">
      <urbi-stack>${secao('Parâmetros')}${o.params.map(([r, v]) => termo(r, v))}</urbi-stack>
      <urbi-stack>
        <urbi-grafico-colunas titulo="Prévia — entradas e pagamentos da operação" .categorias=${MESES}
          .series=${[{ rotulo: 'Entradas', valores: MESES.map((_, i) => (i === 6 || i === 7 ? 6 : 0)) }, { rotulo: 'Pagamentos', valores: MESES.map((_, i) => (i > 8 && i < 31 ? -0.6 : 0)) }]}
          altura="160px"></urbi-grafico-colunas>
        <urbi-linha justificar="fim" quebrar>
          <urbi-botao variante="secundario" pequeno icone="fa-solid fa-arrow-up">Subir</urbi-botao>
          <urbi-botao variante="secundario" pequeno icone="fa-solid fa-arrow-down">Descer</urbi-botao>
          <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash">Excluir</urbi-botao>
          <urbi-botao variante="primario" pequeno icone="fa-solid fa-pen">Editar</urbi-botao>
        </urbi-linha>
      </urbi-stack>
    </urbi-grid>`;
  if (comoCartao) return html`<urbi-card titulo=${o.nome} ?data-aberto=${aberta}>${resumo}<urbi-stack slot="detalhe">${detalhe}</urbi-stack></urbi-card>`;
  return html`<urbi-stack>${resumo}${aberta ? detalhe : nothing}</urbi-stack>`;
}

function telaFunding({ janela = false } = {}) {
  const comoCartao = op('linhas', 'lista') === 'cartao';
  const financiamento = html`
    <urbi-stack>
      <urbi-linha justificar="entre">
        ${nome('Financiamento à produção')}
        <urbi-linha><urbi-toggle checked .ariaLabel=${'Financiamento à produção ligado'}></urbi-toggle><urbi-prosa inline>Ligado</urbi-prosa></urbi-linha>
      </urbi-linha>
      ${dica('Janela e principal vêm do Cronograma e da base financiável')}
      <urbi-grid min="140px">
        <urbi-kpi rotulo="Principal" valor="R$ 20,1 mi" formato="texto"></urbi-kpi>
        <urbi-kpi rotulo="Taxa" valor="0,95% a.m." formato="texto"></urbi-kpi>
        <urbi-kpi rotulo="Liberação" valor="Obra" formato="texto"></urbi-kpi>
      </urbi-grid>
    </urbi-stack>`;
  const camadas = [
    { id: 'rec', tipo: 'antecipacao_recebiveis', nome: 'Antecipação da carteira', valor: 6_400_000, pct: 13.8, nivel: 'recebíveis', cor: 'var(--cor-categoria-3)' },
    { id: 'div', tipo: 'divida', nome: 'Capital de giro — Banco A', valor: 12_000_000, pct: 25.8, nivel: 'dívida', cor: 'var(--cor-categoria-1)' },
    { id: 'fin', tipo: 'financiamento_producao', nome: 'Financiamento à produção', valor: 20_100_000, pct: 43.2, nivel: 'sênior · base', cor: 'var(--cor-categoria-2)' },
    { id: 'eq', tipo: 'equity', nome: 'Investidor âncora', valor: 8_000_000, pct: 17.2, nivel: 'equity', cor: 'var(--cor-categoria-4)' },
  ];
  const sequencia = [['1', 'Investidor âncora', 'Equity', 'Planejamento', 'R$ 8,0 mi', '17,2%'], ['2', 'Capital de giro — Banco A', 'Dívida', 'Lançamento', 'R$ 12,0 mi', '25,8%'],
    ['3', 'Financiamento à produção', 'Fin. produção', 'Obra', 'R$ 20,1 mi', '43,2%'], ['4', 'Antecipação da carteira', 'Recebíveis', 'Mês 26', 'R$ 6,4 mi', '13,8%']];
  const colSeq = ['#', 'Operação', 'Tipo', 'Início', 'Valor', '% do capital'].map((label, i) => ({ id: `c${i}`, label, valor: (l) => l[i], alinhamento: i >= 4 ? 'direita' : 'esquerda' }));
  const centro = html`
    ${kpis([['Capital total · 4 fontes', 'R$ 46,5 mi'], ['Dívida / total', '69,0%'], ['TIR alavancada · sem funding 18,4%', '26,3%', 'sucesso'], ['Exposição após funding · antes R$ 18,8 mi', 'R$ 2,1 mi', 'sucesso']])}
    <urbi-card titulo="Operações de funding">
      <urbi-linha justificar="fim"><urbi-botao variante="primario" pequeno icone="fa-solid fa-plus">Nova operação</urbi-botao></urbi-linha>
      ${comoCartao
        ? html`<urbi-stack>${OPERACOES.map((o, i) => linhaOperacao(o, { comoCartao: true, aberta: i === 0 }))}<urbi-card titulo="Financiamento à produção">${financiamento}</urbi-card></urbi-stack>`
        : html`<urbi-lista .itens=${[...OPERACOES, 'fin']} separador clicavel .itemAtivo=${(_o, i) => i === 0}
            .indicador=${(o) => (o === 'fin' ? 'var(--cor-categoria-2)' : o.cor)}
            .render_item=${(o, i) => (o === 'fin' ? financiamento : linhaOperacao(o, { aberta: i === 0 }))}></urbi-lista>`}
    </urbi-card>
    <urbi-card titulo="Estrutura de capital">
      <viab-grafico-stack-capital .camadas=${camadas}></viab-grafico-stack-capital>
      ${secao('Sequência de entrada')}
      <urbi-tabela .colunas=${colSeq} .linhas=${sequencia} responsivo="multiline"></urbi-tabela>
    </urbi-card>
    ${rodape('Viabilidade', 'Seguir para Resultados')}`;
  const pagina = paginaEstudo('funding', centro, { painel: true });
  if (!janela) return pagina;
  const etapasJanela = [{ id: 'tipo', label: 'Tipo', icone: 'fa-solid fa-circle-check' }, { id: 'valor', label: 'Valor e início', icone: 'fa-solid fa-2' },
    { id: 'custo', label: 'Custo e prazo', icone: 'fa-solid fa-3' }, { id: 'revisao', label: 'Revisão', icone: 'fa-solid fa-4' }];
  const ancoras = ['Planejamento', 'Lançamento', 'Obra', 'Pós-obras'].map((v) => ({ valor: v, rotulo: v }));
  return html`${pagina}
    <urbi-modal title="Nova operação — Dívida" maxWidth="980px" .closeOnBackdrop=${false}>
      <urbi-stack>
        <urbi-abas .abas=${etapasJanela} ativa="valor" formato-desktop="botoes">
          <urbi-stack slot="valor">
            <urbi-grid min="300px">
              <urbi-stack>
                <urbi-linha quebrar>
                  <urbi-input expandir label="Nome da operação" valor="Capital de giro — Banco A"></urbi-input>
                  <urbi-select expandir label="Início (âncora)" valor="Lançamento" .opcoes=${ancoras}></urbi-select>
                </urbi-linha>
                <urbi-linha quebrar>
                  <urbi-input expandir label="Valor (R$)" valor="12.000.000,00"></urbi-input>
                  <urbi-input expandir label="Liberação em" valor="2 parcelas"></urbi-input>
                </urbi-linha>
                <urbi-banner variante="info">O tipo não pode ser trocado depois de criada a operação.</urbi-banner>
              </urbi-stack>
              <urbi-card titulo="Resumo ao vivo">
                ${termo('Valor', 'R$ 12,0 mi')}${termo('Entra em', 'mês 7')}${termo('Custo total', 'R$ 2,3 mi')}${termo('Exposição após', 'R$ 6,8 mi')}
                <urbi-grafico-area .categorias=${MESES} .series=${[{ rotulo: 'Acumulado (R$ mi)', valores: ACUMULADO }]} altura="90px" legenda="nunca"></urbi-grafico-area>
              </urbi-card>
            </urbi-grid>
          </urbi-stack>
        </urbi-abas>
        <urbi-linha justificar="entre">
          <urbi-botao variante="secundario">Voltar</urbi-botao>
          <urbi-linha><urbi-botao variante="fantasma">Cancelar</urbi-botao><urbi-botao variante="primario">Continuar</urbi-botao></urbi-linha>
        </urbi-linha>
      </urbi-stack>
    </urbi-modal>`;
}

function telaResultados() {
  const proforma = [['VGV', '120.000.000', '100,0%', '8.108'], ['(−) Terreno', '(18.600.000)', '15,5%', '1.257'], ['(−) Obras', '(52.400.000)', '43,7%', '3.541'],
    ['(−) Custos diretos', '(9.800.000)', '8,2%', '662'], ['(−) Custos indiretos', '(6.300.000)', '5,3%', '426'], ['(−) Financeiro e impostos', '(5.800.000)', '4,8%', '392'],
    ['Resultado', '27.100.000', '22,6%', '1.831']];
  const col = ['Linha', 'R$', '% VGV', 'R$/m²'].map((label, i) => ({ id: `c${i}`, label, valor: (l) => l[i], alinhamento: i ? 'direita' : 'esquerda' }));
  const centro = subabas([['fluxo', 'Fluxo de Caixa'], ['proforma', 'Proforma'], ['analise', 'Análise Financeira']], 'proforma', html`
    <urbi-banner variante="info">Os indicadores abaixo leem o Fluxo de Caixa depois das despesas financeiras e do funding.</urbi-banner>
    ${kpis([['Resultado · após funding', 'R$ 27,1 mi', 'sucesso'], ['TIR · após funding', '26,3% a.a.', 'sucesso'], ['VPL · a 12% a.a.', 'R$ 19,4 mi'], ['Payback · set/27', 'mês 9'], ['Exposição máxima · após funding', 'R$ 2,1 mi']])}
    <urbi-card titulo="Proforma">
      <urbi-linha justificar="fim">
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-file-csv">CSV</urbi-botao>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-file-pdf">PDF</urbi-botao>
      </urbi-linha>
      <urbi-tabela .colunas=${col} .linhas=${proforma} responsivo="multiline"></urbi-tabela>
    </urbi-card>
    <urbi-card titulo="Fluxo de Caixa mensal" data-aberto>
      ${dica('Abra para ver o gráfico.')}
      <urbi-grafico-colunas slot="detalhe" .categorias=${MESES} .series=${[{ rotulo: 'R$ mi', valores: MENSAL }]} legenda="nunca"></urbi-grafico-colunas>
    </urbi-card>
    <urbi-card titulo="Fluxo de Caixa Acumulado" data-aberto>
      ${dica('Abra para ver o gráfico.')}
      <urbi-grafico-area slot="detalhe" .categorias=${MESES} .series=${[{ rotulo: 'R$ mi', valores: ACUMULADO }]} legenda="nunca"></urbi-grafico-area>
    </urbi-card>
    <urbi-card titulo="Reconciliação">
      ${dica('Sem divergências. Abra para ver as conferências.')}
      <urbi-stack slot="detalhe">${termo('VGV da Proforma × receitas do Fluxo', 'iguais')}${termo('Custos da Proforma × saídas do Fluxo', 'iguais')}</urbi-stack>
    </urbi-card>`);
  return paginaEstudo('resultados', centro);
}

function telaCenarios() {
  const kpiVar = (rotulo, valor, delta, variante) => html`<urbi-kpi rotulo=${`${rotulo} · ${delta} vs. real`} .valor=${valor} formato="texto" variante=${variante}></urbi-kpi>`;
  const salvos = [['Real', '0%', '0%', '0%', 'R$ 27,1 mi', '22,6%', '18,4%', 'mês 31'], ['Otimista', '+10%', '−8%', '+15%', 'R$ 41,8 mi', '31,7%', '27,9%', 'mês 27'],
    ['Pessimista', '−8%', '+6%', '−15%', 'R$ 14,6 mi', '13,2%', '10,9%', 'mês 34']];
  const col = ['Cenário', 'Preço venda', 'Custo obra', 'Velocidade', 'Resultado', 'Margem', 'TIR', 'Payback'].map((label, i) => ({ id: `c${i}`, label, valor: (l) => l[i], alinhamento: i ? 'direita' : 'esquerda' }));
  const centro = html`
    <urbi-grid min="320px">
      <urbi-card titulo="Parâmetros do cenário">
        <urbi-input label="Nome do cenário" valor="Pessimista"></urbi-input>
        <urbi-slider label="Preço de venda" .valor=${-8} .min=${-30} .max=${30} sufixo="%"></urbi-slider>
        <urbi-slider label="Custo de obra" .valor=${6} .min=${-30} .max=${30} sufixo="%"></urbi-slider>
        <urbi-slider label="Velocidade de vendas" .valor=${-15} .min=${-50} .max=${50} sufixo="%"></urbi-slider>
        <urbi-linha quebrar>
          <urbi-botao variante="primario">Salvar cenário</urbi-botao>
          <urbi-botao variante="secundario">Otimista</urbi-botao>
          <urbi-botao variante="secundario">Pessimista</urbi-botao>
        </urbi-linha>
      </urbi-card>
      <urbi-grid min="140px">
        ${kpiVar('VGV', 'R$ 110,4 mi', '−8,0%', 'erro')}
        ${kpiVar('Resultado', 'R$ 14,6 mi', '−46,1%', 'erro')}
        ${kpiVar('Margem', '13,2%', '−9,4 p.p.', 'erro')}
        ${kpiVar('TIR', '10,9%', '−7,5 p.p.', 'erro')}
        ${kpiVar('VPL', 'R$ 6,2 mi', '−71,4%', 'erro')}
        ${kpiVar('Exposição máx.', 'R$ 23,5 mi', '+25,0%', 'erro')}
      </urbi-grid>
    </urbi-grid>
    <urbi-card titulo="Fluxo acumulado — cenário real × cenário simulado (R$ milhões)">
      <urbi-grafico-linha .categorias=${MESES} .series=${[{ rotulo: 'Cenário real', valores: ACUMULADO }, { rotulo: 'Pessimista (simulado)', valores: PESSIMISTA }]} altura="320px"></urbi-grafico-linha>
    </urbi-card>
    <urbi-card titulo="Cenários salvos">
      <urbi-tabela .colunas=${col} .linhas=${salvos} responsivo="multiline"></urbi-tabela>
    </urbi-card>`;
  return paginaEstudo('cenarios', centro);
}

function telaMercado() {
  const fatores = [['Localização', 86], ['Demanda', 74], ['Concorrência', 62], ['Produto', 88]];
  const fontes = [['Anúncios da região — dezembro', 'Anúncios', 'anuncios-dez.pdf'], ['População do bairro', 'População', 'Só texto'], ['Estudo de mercado da consultoria', 'Mercado', 'estudo-mercado.pdf']];
  const coletado = [['Lançamento 2 e 3 quartos — Av. das Águas', 'Anúncio', 'R$ 7.900', 'hoje, 06:10'], ['Apartamento 88 m² pronto — Quadra 107', 'Anúncio', 'R$ 7.450', 'hoje, 06:10'],
    ['Novo empreendimento anunciado na região', 'Notícia', '—', 'ontem, 06:12'], ['Cobertura duplex 160 m²', 'Anúncio', 'R$ 9.980', 'há 3 dias']];
  const c3 = (labels, chaveBadge) => labels.map((label, i) => ({ id: `c${i}`, label, render: i === chaveBadge ? (l) => html`<urbi-badge cor="info">${l[i]}</urbi-badge>` : undefined, valor: (l) => l[i] }));
  const centro = html`
    <urbi-prosa>O projeto está a <b>R$ 8.108/m²</b>, <b>6,1% acima</b> da mediana da região, com apelo comercial de <b>78 pontos</b>. A concorrência é o ponto de atenção.</urbi-prosa>
    <urbi-grid min="420px">
      <urbi-card titulo="Projeto × mercado">
        <urbi-grid min="260px">        <urbi-grafico-medidor rotulo="Preço/m² do projeto na faixa da região" .min=${6150} .max=${9980} .valor=${8108} formato="moeda"
            .faixas=${[{ ate: 7640, cor: 'var(--cor-sucesso)' }, { ate: 8800, cor: 'var(--cor-alerta)' }, { ate: 9980, cor: 'var(--cor-erro)' }]}></urbi-grafico-medidor></urbi-grid>
        ${termo('Preço/m² do projeto', 'R$ 8.108')}${termo('Mediana da região', 'R$ 7.640')}${termo('Faixa alta da região', 'R$ 9.980')}${termo('Faixa baixa da região', 'R$ 6.150')}
      </urbi-card>
      <urbi-card titulo="Sinais de risco">
        <urbi-banner variante="alerta">Preço do projeto 6,1% acima da mediana coletada na região.</urbi-banner>
        <urbi-banner variante="alerta">Três lançamentos concorrentes anunciados no mesmo raio nos últimos 60 dias.</urbi-banner>
        <urbi-banner variante="sucesso">Velocidade de vendas assumida está dentro da faixa observada.</urbi-banner>
      </urbi-card>
    </urbi-grid>
    <urbi-grid min="420px">
      <urbi-card titulo="Apelo comercial">
        <urbi-linha justificar="fim"><urbi-botao variante="secundario" pequeno icone="fa-solid fa-rotate">Recalcular</urbi-botao></urbi-linha>
        <urbi-grid min="260px">        <urbi-grafico-medidor rotulo="Score geral" .min=${0} .max=${100} .valor=${78}
            .faixas=${[{ ate: 50, cor: 'var(--cor-erro)' }, { ate: 70, cor: 'var(--cor-alerta)' }, { ate: 100, cor: 'var(--cor-sucesso)' }]}></urbi-grafico-medidor></urbi-grid>
        ${kpis(fatores.map(([f, v]) => [f, String(v), v < 70 ? 'alerta' : '']))}
      </urbi-card>
      <urbi-card titulo="Fontes do apelo">
        <urbi-linha justificar="fim"><urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus">Adicionar fonte</urbi-botao></urbi-linha>
        <urbi-tabela .colunas=${c3(['Fonte', 'Tipo', 'Arquivo'], 1)} .linhas=${fontes} responsivo="multiline"></urbi-tabela>
      </urbi-card>
    </urbi-grid>
    <urbi-card titulo="Indicadores macro">
      ${kpis([['Taxa Selic', '— % a.a.'], ['INCC 12 meses', '— %'], ['IPCA 12 meses', '— %'], ['Financiamento PF', '— % a.a.']])}
      ${dica('Fonte da coleta.')}
    </urbi-card>
    <urbi-card titulo="Coletado sobre a região">
      <urbi-linha justificar="fim"><urbi-botao variante="secundario" pequeno>Coletar agora</urbi-botao></urbi-linha>
      <urbi-tabela .colunas=${c3(['Item', 'Tipo', 'Preço/m²', 'Coleta'], 1)} .linhas=${coletado} responsivo="multiline"></urbi-tabela>
    </urbi-card>`;
  return paginaEstudo('mercado', centro);
}

// ── montagem ─────────────────────────────────────────────────────────────────

const TELAS = {
  estudos: telaEstudos, terrenos: telaTerrenos, benchmark: telaBenchmark, curvas: telaCurvas, regioes: telaRegioes,
  resumo: telaResumo, empreendimento: telaEmpreendimento, custos: telaCustos, viabilidade: telaViabilidade,
  funding: () => telaFunding(), 'funding-janela': () => telaFunding({ janela: true }),
  resultados: telaResultados, cenarios: telaCenarios, mercado: telaMercado,
};

try {
  // O bundle do shell registra os primitivos reais. Ele também tenta subir a
  // interface da instância e falha sem sessão — esperado e ignorado.
  await import(/* @vite-ignore */ new URL('./shell.js', import.meta.url).href).catch((e) => console.warn('shell:', e?.message));
  const faltando = PRIMITIVOS.filter((t) => !customElements.get(t));
  if (faltando.length) throw new Error('primitivos do shell não registrados: ' + faltando.join(', '));
  const tela = document.body.dataset.tela;
  if (!TELAS[tela]) throw new Error(`tela desconhecida: ${tela}`);
  // O shell pode ter montado a própria interface no body: o protótipo ocupa o
  // lugar dela, como o app ocupa o painel na instância.
  const raiz = document.createElement('urbi-tela-cheia');
  document.body.replaceChildren(raiz);
  render(TELAS[tela](), raiz);
  // Blocos que a captura mostra abertos (no mock-up eles aparecem com
  // "Recolher"): o mesmo estado que a seta do próprio urbi-card liga.
  await new Promise((r) => requestAnimationFrame(r));
  const abertos = [...document.querySelectorAll('urbi-card[data-aberto]')];
  for (const card of abertos) card._expandido = true;
  await Promise.all(abertos.map((c) => c.updateComplete));
  const fechados = abertos.filter((c) => !c.shadowRoot?.querySelector('slot[name="detalhe"]'));
  if (fechados.length) throw new Error(`${fechados.length} bloco(s) urbi-card não abriram: o estado interno _expandido mudou no shell`);
  window.__pronto = true;
} catch (e) {
  window.__erro = String(e?.message ?? e);
  throw e;
}

// Smoke visual do app inteiro, no celular E no desktop, nos esquemas escuro e
// claro — ferramenta MANUAL, fora do CI. Nasceu como smoke de celular (#1037);
// desde a Rodada 18 (fase 1) mede também as larguras de desktop e os dois
// esquemas do tema, e o nome da pasta ficou.
//
// Por que existe: o harness de render (`scripts/render-check.mjs`) monta um
// componente por vez com STUBS dos primitivos `urbi-*`. O defeito mais grave da
// rodada de celular (o conteúdo do Avançado medindo 4.708px numa tela de 390px)
// só aparecia com a cadeia completa `viab-tela-estudo → urbi-shell-page →
// viab-tela-avancado → urbi-abas → …` e com os primitivos REAIS, que mudam de
// forma em ≤900px. Este script reproduz essa medição.
//
// O que ele faz:
//   1. baixa o bundle público do shell (JS e CSS) da instância informada, para
//      `scripts/celular/.shell/` (fora do git) — é de lá que vêm os primitivos;
//   2. sobe o backend do app (`backend/rotas.js`, do `pnpm build`) sobre um
//      `req.dados` em memória, e serve o frontend (`frontend/index.js`);
//   3. cria pela API um Preliminar de Incorporação, um de Loteamento e um
//      Avançado derivado, com quatro operações de Funding, uma permuta física e
//      itens no Data room (o framework de arquivos é simulado em memória);
//   4. abre cada rota num Chromium, em cada largura e em cada esquema, e marca
//      todo elemento que passa da borda: "rola" (há um ancestral com rolagem
//      lateral) ou "CORTADO" (inalcançável). O veredito vale em TODAS as
//      larguras, desktop inclusive. Sai com código 1 se houver CORTADO.
//
// Por que fica fora do CI: a fonte dos primitivos é o bundle servido por uma
// instância, com nome de arquivo com hash e sem versão fixada — não é uma
// referência reproduzível. Rode-o à mão antes de mexer em layout.
//
// Uso:
//   pnpm build
//   node scripts/celular/rodar.mjs https://<sua-instancia> [--larguras 1360,900,390,360]
//     [--tema escuro|claro|escuro,claro] [--rotas /,/detalhe/{av}/mercado] [--fotos <pasta>]
//     [--so <trecho da rota>] [--altura 900] [--rolado] [--roteiro <arquivo.mjs>]
//
// `--larguras`: padrão 1360,900,390,360. Até 480px o contexto é de celular
// (toque, viewport móvel, 844px de altura); acima, de desktop (900px de altura,
// ou a de `--altura`).
// `--rolado`: com `--fotos`, cada rota sai em duas fotos do tamanho da janela, uma no
// topo (`-topo`) e outra depois de rolar 1.000px (`-rolado`), em vez da foto da tela
// inteira. É o par que mostra se a faixa de indicadores ficou no lugar.
// `--roteiro`: conduz a página passo a passo em vez de medir as rotas; os que existem estão
// em `scripts/celular/roteiros/`.
// `--tema`: padrão os dois esquemas. Aplica no `<html>` o que a página-base da
// instância aplica: `data-theme="urbiverso"` (o tema da plataforma) e
// `data-esquema="escuro"|"claro"`. É `data-esquema`, e não `data-theme`, que
// troca o esquema de cor na instância (medido na fase 0 da Rodada 18).
// `--fotos <pasta>`: grava `<largura>-<esquema><rota>.png` com a tela INTEIRA —
// o app rola por dentro dos primitivos, então a foto da janela mostraria só o
// topo; a janela é esticada até o fundo do conteúdo antes da foto (teto 8000px).
//
// Limitações declaradas: dados sintéticos (inclusive o módulo imobiliário, simulado
// em `pagina.html` com glebas e lotes de exemplo); sem o chrome da instância (barra e
// menu do shell), só o `urbi-shell-page`; sem teclado virtual; só o tema da
// plataforma (os outros temas da instância não são aplicados).
// Fontes externas (Font Awesome, Google Fonts) podem não carregar — os ícones
// somem, a geometria não muda de forma relevante.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { criarDados } from './dados-mem.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../..');
const SHELL = join(AQUI, '.shell');
const PORTA = Number(process.env.PORTA_SMOKE || 5174);

const args = process.argv.slice(2);
const instancia = args.find((a) => /^https?:\/\//.test(a));
const opcao = (nome) => { const i = args.indexOf(nome); return i === -1 ? null : args[i + 1]; };
const larguras = (opcao('--larguras') ?? '1360,900,390,360').split(',').map(Number);
const temas = (opcao('--tema') ?? 'escuro,claro').split(',');
const alturaDesktop = Number(opcao('--altura') ?? 900);
if (!Number.isInteger(alturaDesktop) || alturaDesktop < 400) { console.error(`--altura inválido: ${opcao('--altura')}`); process.exit(2); }
if (!instancia) {
  console.error('uso: node scripts/celular/rodar.mjs https://<instancia> [--larguras 1360,900,390,360] [--tema escuro,claro] [--rotas /,/detalhe/1/...] [--fotos <pasta>] [--so <trecho da rota>] [--altura 900] [--rolado] [--roteiro <arquivo.mjs>]');
  process.exit(2);
}
if (larguras.some((l) => !Number.isInteger(l) || l < 200)) { console.error(`--larguras inválido: ${opcao('--larguras')}`); process.exit(2); }
if (!temas.length || temas.some((t) => t !== 'escuro' && t !== 'claro')) { console.error(`--tema aceita escuro, claro ou escuro,claro (veio: ${opcao('--tema')})`); process.exit(2); }
for (const arq of ['backend/rotas.js', 'frontend/index.js']) {
  if (!existsSync(join(RAIZ, arq))) { console.error(`falta ${arq} — rode \`pnpm build\` antes.`); process.exit(2); }
}

// ── 1. shell ────────────────────────────────────────────────────────────────
async function baixarShell() {
  mkdirSync(SHELL, { recursive: true });
  const html = await (await fetch(instancia)).text();
  const js = /<script[^>]*src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
  const css = /<link[^>]*href="(\/assets\/[^"]+\.css)"/.exec(html)?.[1];
  if (!js || !css) throw new Error('não achei /assets/*.js e *.css na página da instância');
  for (const [orig, destino] of [[js, 'shell.js'], [css, 'shell.css']]) {
    const r = await fetch(new URL(orig, instancia));
    if (!r.ok) throw new Error(`${orig}: HTTP ${r.status}`);
    writeFileSync(join(SHELL, destino), Buffer.from(await r.arrayBuffer()));
  }
  // A página-base da instância: o reset de html/body e os temas gravados no
  // banco vêm em <style> dentro do index.html, não no CSS do bundle (o mesmo
  // passo de `historico/rodada-18/prototipo/capturar.mjs`).
  const estilos = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  writeFileSync(join(SHELL, 'pagina.css'), estilos);
  // O bundle principal carrega pedaços por import dinâmico relativo
  // (`./tela-....js`); eles não são necessários para registrar os primitivos.
  console.log(`shell: ${js}`);
}

// ── 2. servidor ─────────────────────────────────────────────────────────────
const TIPO_NO_MODULO = { 101: 'gleba', 102: 'gleba', 201: 'lote', 202: 'lote', 203: 'lote' };

async function subirServidor() {
  const { rotas } = await import(join(RAIZ, 'backend/rotas.js'));
  const dados = criarDados();
  const parametros = { async obter(s) { return ({ aliquota_ret_pct: 4, prazo_arquivamento_dias: 30 })[s] ?? null; } };
  // O framework de arquivos, simulado em memória: o envio, os metadados e o endereço. Todo
  // arquivo devolve a mesma imagem de exemplo.
  const arquivos = new Map();
  const guardar = (nome, mime) => { const id = arquivos.size + 1; arquivos.set(id, { id, nome, mime, tamanho: 1024 }); return id; };
  const reqArquivos = {
    lerMetadados: async (id) => arquivos.get(Number(id)) ?? null,
    url: async (id) => `/arquivo-smoke/${id}?token=smoke`,
  };
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.post('/api/dados/viabilidade/estudo_documentos/__upload', express.raw({ type: () => true, limit: '30mb' }), (req, res) => {
    const texto = req.body.toString('utf8');
    const nome = /filename="([^"]+)"/.exec(texto)?.[1];
    if (!nome) return res.status(400).json({ erro: 'smoke: envio sem arquivo' });
    return res.json({ upload_id: guardar(nome, /Content-Type: (\S+)/i.exec(texto)?.[1] ?? '') });
  });
  app.get('/arquivo-smoke/:id', (_q, r) => r.type('image/svg+xml').send(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#456"/><path d="M20 80V40h30v40M60 80V20h40v60M110 80V50h30v30" fill="#9ab"/></svg>'));
  app.use('/api/viabilidade', (req, _res, next) => {
    req.dados = dados;
    req.parametros = parametros;
    req.arquivos = reqArquivos;
    req.contexto = { usuario: { id: 1, nome: 'Smoke', email: 'smoke@local', tipo: 'admin' }, nivel: 'admin', nivelApp: 'admin', roles: ['admin'] };
    // Eventos e notificações não fazem parte do que o smoke mede.
    req.eventos = new Proxy({}, { get: () => async () => {} });
    // O módulo imobiliário, só no que o backend consulta: um imóvel (cadastro do terreno) e a busca por id (vínculo).
    // Os ids são os da lista simulada em `pagina.html`; o cabeçalho deixa um roteiro tirar o módulo do ar.
    req.modulos = req.get('x-smoke-modulo') === 'fora' ? {} : { imobiliario: { buscarPorChave: async (tabela, _chave, itens) => ({
      achados: new Map(itens.filter((i) => tabela === 'imoveis' ? TIPO_NO_MODULO[i.id] : `${TIPO_NO_MODULO[i.id]}s` === tabela).map((i) => [String(i.id), { id: i.id }])),
    }), chamar: async (_metodo, caminho) => {
      const id = Number(/^\/imoveis\/(\d+)$/.exec(caminho)?.[1]);
      const tipo = TIPO_NO_MODULO[id];
      if (!tipo) throw Object.assign(new Error('Imóvel não encontrado'), { status: 404, codigo: 'NAO_ENCONTRADO' });
      return { id, tipo, removido_em: null };
    } } };
    next();
  }, rotas);
  // Os ícones que os primitivos pedem vêm da instância, só leitura: sem eles a foto sai com
  // buraco no lugar do ícone. Falha não entra no cache nem derruba o smoke.
  const icones = new Map();
  app.get('/api/shell/icones/*', async (req, res) => {
    const caminho = req.originalUrl;
    try {
      // `..` no caminho não pode virar outra rota da instância.
      if (!new URL(caminho, instancia).pathname.startsWith('/api/shell/icones/')) return res.status(404).end();
      if (!icones.has(caminho)) {
        const r = await fetch(new URL(caminho, instancia));
        const corpo = await r.text();
        if (!r.ok) return res.status(r.status).type('application/json').send(corpo);
        icones.set(caminho, corpo);
      }
      return res.type('application/json').send(icones.get(caminho));
    } catch (e) {
      return res.status(502).json({ erro: `ícone ${caminho}: ${e.message}` });
    }
  });
  app.get('/api/shell/apps/viabilidade/roles/usuarios', (_q, r) => r.json([]));
  app.use('/api', (req, res) => res.status(404).json({ erro: 'smoke: rota fora do app — ' + req.path }));
  app.get('/', (_q, r) => r.sendFile(join(AQUI, 'pagina.html')));
  app.use('/.shell', express.static(SHELL));
  app.use('/frontend', express.static(join(RAIZ, 'frontend')));
  return new Promise((ok) => { const s = app.listen(PORTA, '127.0.0.1', () => ok(Object.assign(s, { dados, guardar }))); });
}

// ── 3. dados ────────────────────────────────────────────────────────────────
async function semear() {
  const base = `http://localhost:${PORTA}/api/viabilidade`;
  const j = async (metodo, caminho, corpo) => {
    const r = await fetch(base + caminho, { method: metodo, headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    const t = await r.json();
    if (!r.ok) throw new Error(`${metodo} ${caminho}: ${JSON.stringify(t).slice(0, 200)}`);
    return t;
  };
  const inc = await j('POST', '/estudos', { nome: 'Residencial Jardim das Acácias Torre Norte', tipo_empreendimento: 'incorporacao', nivel_analise: 'preliminar' });
  await j('PATCH', `/estudos/${inc.id}`, {
    uf: 'DF', terreno_manual_nome: 'Lote 12 Quadra 305', terreno_manual_area: 5400,
    coef_aproveitamento_basico: 2, coef_aproveitamento_maximo: 3.5, preco_venda_m2: 12500,
    imposto_percentual: 4, corretagem_percentual: 5, marketing_percentual: 2,
    custo_construcao_m2: 4800, construcao_modo: 'valor_m2', custo_terreno_m2: 2500, considerar_custo_terreno: true,
    projetos_pct: 3, contingencias_pct: 5, considerar_contingencias: true,
    area_pvt_r_fechada: 9800, area_comum_total: 3200,
  });
  for (const p of [
    { nome: 'Apartamento 2 quartos com suíte e varanda gourmet', tipo: 'residencial', pct_alv: 60, area_media_m2: 72, preco_venda_m2: 12500, unidades: 80 },
    { nome: 'Apartamento 3 quartos', tipo: 'residencial', pct_alv: 30, area_media_m2: 98, preco_venda_m2: 13200, unidades: 30 },
    { nome: 'Loja térrea', tipo: 'nao_residencial', pct_alv: 10, area_media_m2: 55, preco_venda_m2: 15000, unidades: 6 },
  ]) await j('POST', `/estudos/${inc.id}/preliminar/produtos`, p);
  const lot = await j('POST', '/estudos', { nome: 'Loteamento Vale Verde Etapa 2', tipo_empreendimento: 'loteamento', nivel_analise: 'preliminar' });
  await j('PATCH', `/estudos/${lot.id}`, {
    uf: 'GO', terreno_manual_nome: 'Gleba Fazenda Boa Vista', terreno_manual_area: 250000,
    app_pct: 10, sistema_viario_pct: 20, elup_pct: 5, epc_pct: 5, preco_venda_m2: 650,
    custo_infra_m2: 120, imposto_percentual: 6.73, corretagem_percentual: 5,
  });
  for (const p of [
    { nome: 'Lote residencial padrão', tipo: 'residencial', pct_alv: 85, area_media_m2: 300, preco_venda_m2: 650, unidades: 400 },
    { nome: 'Lote comercial', tipo: 'nao_residencial', pct_alv: 15, area_media_m2: 600, preco_venda_m2: 900, unidades: 30 },
  ]) await j('POST', `/estudos/${lot.id}/preliminar/produtos`, p);
  const av = (await j('POST', `/estudos/${inc.id}/derivar-avancado`, {})).estudo;
  for (const op of [
    { tipo: 'divida', nome: 'CCB para capital de giro', valor: 15_000_000, cronograma_evento: 'customizado', inicio_mes: 2, taxa_anual: 18, periodo_amortizacao_meses: 30, periodo_carencia_meses: 12, taxa_estruturacao_pct: 2 },
    { tipo: 'equity', nome: 'Investidor Família Souza', valor: 8_000_000, cronograma_evento: 'customizado', inicio_mes: 4, modo_retorno: 'permuta_financeira', pct_retorno: 9 },
    { tipo: 'financiamento_producao', nome: 'Plano Empresário', valor: 40_000_000, taxa_anual: 12.5, exposicao_minima: 20, percentual_financiavel: 80, amortizar_com_caixa_disponivel: true },
    { tipo: 'antecipacao_recebiveis', nome: 'Cessão de recebíveis', inicio_mes: 40, pct_carteira_cedida: 30, taxa_anual: 18 },
  ]) await j('POST', `/estudos/${av.id}/avancado/funding`, op);
  // Três cenários salvos, um deles com prejuízo: sem eles a tabela de cenários da aba
  // Cenários só teria o real e a simulação, e a coluna de ações não seria medida.
  for (const [ordem, c] of [
    ['Otimista', 10, -8, 15], ['Pessimista', -8, 6, -15], ['Estresse de preço e obra', -45, 30, -50],
  ].entries()) {
    await j('POST', `/estudos/${av.id}/avancado/cenarios`, {
      nome: c[0], preco_venda_pct: c[1], custo_obra_pct: c[2], velocidade_vendas_pct: c[3], ordem,
    });
  }
  // Permuta física (Terreno › Preço › Permuta física) de 3 unidades da primeira
  // tipologia: sem ela, o rodapé de permuta da aba Receitas e a tabela "Permuta
  // física" do Fluxo de Caixa nunca eram medidos — e a tabela saía cortada a 360px.
  {
    const tips = await j('GET', `/estudos/${av.id}/avancado/tipologias`);
    const t0 = (tips.dados ?? tips)[0];
    await j('POST', `/estudos/${av.id}/avancado/custos`, {
      grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física', permuta_tipologia_id: t0.id, permuta_quantidade: 3,
    });
  }
  // Curvas: além da Curva S padrão, uma de nome longo, com 36 meses, em uso num estudo — sem ela a
  // aba /curvas só mediria uma curva curta, e o "em uso em N estudos" sempre em zero.
  {
    const curva = await j('POST', '/avancado/curvas', {
      nome: 'Curva de desembolso da obra com mobilização e desmobilização',
      valores: Array.from({ length: 36 }, (_, i) => ({ mes: i + 1, pct: i === 35 ? 30 : 2 })),
    });
    await j('POST', `/estudos/${av.id}/avancado/custos`, {
      grupo: 'obra', categoria: 'Construção', orcamento_valor: 1_000_000, orcamento_unidade: 'rs', distribuicao_modo: 'fixo', curva_id: curva.id,
    });
  }
  // Benchmarks: semeia os padrão e grava os limites de quatro indicadores, senão a
  // aba Benchmark não desenharia medidor nenhum. `margem_bruta` fica sem limites de
  // propósito: é o cartão que mostra só os números.
  await j('POST', '/benchmarks/semear', {});
  for (const b of (await j('GET', '/benchmarks')).dados) {
    const limites = {
      resultado_final: [0, 15, 25, 40], margem_liquida: [0, 12, 20, 40],
      roi: [18, 25, 32, 40], custo_obras_vgv: [0, 35, 45, 60],
    }[b.campo];
    if (!limites) continue;
    const [medidor_min, medidor_faixa1_ate, medidor_faixa2_ate, medidor_max] = limites;
    await j('PATCH', `/benchmarks/${b.id}`, { medidor_min, medidor_faixa1_ate, medidor_faixa2_ate, medidor_max });
  }
  // Empresas: uma de nome longo com o Avançado dentro, para a aba, o cartão e o cabeçalho do estudo serem
  // medidos com nome que não cabe; e uma vazia.
  const empresa = await j('POST', '/empresas', { nome: 'Incorporadora Parque das Águas Claras Participações e Empreendimentos S.A.', descricao: 'Estudos da zona norte com o sócio local, incluindo os que dependem de desapropriação' });
  await j('POST', '/empresas', { nome: 'Loteadora Sul' });
  await j('PUT', `/estudos/${av.id}/empresa`, { empresa_id: empresa.id });
  // Regiões monitoradas: sem uma linha, /regioes mostra só o estado vazio, e
  // os KPIs e os cartões nunca seriam medidos. A coleta busca numa fonte externa, que aqui não
  // existe, então o resultado dela entra direto no banco em memória.
  for (const [i, r] of [
    { nome: 'Plano Piloto e Sudoeste', uf: 'DF', palavras_chave: 'apartamento lançamento Sudoeste Noroeste Asa Norte' },
    { nome: 'Goiânia Setor Marista', uf: 'GO', palavras_chave: '' },
  ].entries()) {
    const reg = await j('POST', '/mercado/regioes', { ...r, ativa: true, ordem: i });
    await servidor.dados.atualizar('mercado_regioes', reg.id, i === 0
      ? { ultima_coleta_em: '2026-12-21T09:10:00.000Z', ultima_coleta_status: 'ok', ultima_coleta_itens: 42, ultima_coleta_msg: 'Coleta diária concluída com 42 anúncios de três portais' }
      : { ultima_coleta_status: 'sem_fonte_externa', ultima_coleta_itens: 0, ultima_coleta_msg: 'Nenhuma fonte externa configurada para esta região' });
  }
  // Análise de mercado do Avançado, com o Apelo dentro (Rodada 18, fase 12): sem
  // retrato, Apelo e fontes a página só mostraria os estados vazios, e a tabela
  // de fontes, a de coletas e os cartões do Apelo nunca seriam medidos. Entram
  // direto no banco em memória, como as coletas: quem os grava é a IA e a rotina.
  {
    const regs = (await servidor.dados.listar('mercado_regioes', {})).dados;
    const reg0 = regs.find((r) => r.nome.startsWith('Plano Piloto')) ?? regs[0];
    await j('PATCH', `/estudos/${av.id}`, { regiao_mercado_id: reg0.id });
    await servidor.dados.criar('analise_mercado', {
      estudo_id: av.id, abrangencia: 'municipio', localidade: 'Brasília/DF', preco_medio_m2: 14200, custo_obra_m2: 5200, vso_pct: 4.5,
      ipca_pct: 4.5, selic_pct: 13.75, riscos: [
        { eixo: 'concorrencia', severidade: 'media', titulo: 'Concorrentes no mesmo raio', descricao: 'Três lançamentos anunciados nos últimos 60 dias.', origem: 'Coleta diária' },
        { eixo: 'demanda', severidade: 'baixa', titulo: 'Velocidade dentro da faixa', descricao: 'A velocidade assumida está dentro da faixa observada.' }],
      resultado: { indicadores: {
        preco_medio_m2: { origem: 'Coleta da região', confianca: 'media', observacao: 'Média dos anúncios ativos.' },
        ipca_pct: { origem: 'IBGE', confianca: 'alta', observacao: '' },
        selic_pct: { origem: 'Banco Central', confianca: 'alta', observacao: '' } } },
      gerado_em: '2026-12-10T10:00:00Z', data_referencia: '2026-12',
    });
    const apelo = await servidor.dados.criar('apelo_comercial', {
      estudo_id: av.id, score_geral: 4.2,
      resultado: { fatores: ['Localização', 'Infraestrutura', 'Vetor de crescimento', 'Concorrência', 'Demanda', 'Segurança jurídica']
        .map((nome, i) => ({ nome, nota_consolidada: [4.6, 4.4, 4.1, 3.1, 4.0, 4.9][i] })) },
    });
    for (const d of [
      { tipo_dado: 'anuncios', nome_arquivo: 'anuncios-da-regiao-dezembro.pdf' },
      { tipo_dado: 'populacao', texto_adicional: 'População do bairro: 38 mil habitantes' },
      { tipo_dado: 'mercado', nome_arquivo: 'estudo-de-mercado-da-consultoria.pdf' },
    ]) await servidor.dados.criar('apelo_comercial_documentos', { apelo_id: apelo.id, ...d });
    for (const c of [
      { tipo: 'anuncio', titulo: 'Lançamento 2 e 3 quartos na Av. das Águas', url: 'https://exemplo.test/a', data_coleta: '2026-12-10', preco_m2: '12800.00' },
      { tipo: 'anuncio', titulo: 'Apartamento 88 m² pronto na Quadra 107', url: 'https://exemplo.test/b', data_coleta: '2026-12-10', preco_m2: '15900.00' },
      { tipo: 'anuncio', titulo: 'Cobertura com 3 suítes', url: 'https://exemplo.test/c', data_coleta: '2026-12-08', preco_m2: '18450.00' },
      { tipo: 'noticia', titulo: 'Novo empreendimento anunciado na região', url: '', data_coleta: '2026-12-09' },
    ]) await servidor.dados.criar('mercado_coletas', { regiao_id: reg0.id, resumo: '', ...c });
    // Regiões monitoradas: as datas fixas acima saem da janela de 30 dias com o
    // tempo; estas andam com o dia, para o KPI e a curva do cartão serem medidos.
    for (let n = 0; n < 12; n++) {
      await servidor.dados.criar('mercado_coletas', { regiao_id: reg0.id, resumo: '', tipo: 'noticia',
        titulo: `Item recente ${n}`, url: '', data_coleta: new Date(Date.now() - (n % 8) * 3 * 86_400_000).toISOString().slice(0, 10) });
    }
  }
  // Data room do Avançado: um documento anterior às seções (sem seção nem nome), a imagem
  // principal, um arquivo de cada tipo, um link e um arquivo que venceu.
  {
    const docs = `/estudos/${av.id}/empreendimento/documentos`;
    const pdf = 'application/pdf';
    const ooxml = 'application/vnd.openxmlformats-officedocument';
    await servidor.dados.criar('estudo_documentos', { estudo_id: av.id, categoria: 'planta', nome_arquivo: 'planta-tipo-torre-norte.pdf', documento: servidor.guardar('planta.pdf', pdf), ordem: 0 });
    const enviar = (secao, nome, arquivo, mime, extra = {}) => j('POST', docs, { secao, nome, nome_arquivo: arquivo, upload_id: servidor.guardar(arquivo, mime), ...extra });
    await enviar('projeto', 'Perspectiva da fachada', 'fachada.png', 'image/png', { categoria: 'imagem_principal' });
    await enviar('projeto', 'Apresentação do projeto ao comitê de investimento', 'apresentacao.pptx', `${ooxml}.presentationml.presentation`);
    await enviar('terreno', 'Levantamento topográfico', 'topografia.pdf', pdf);
    await enviar('juridico', 'Minuta do contrato de permuta', 'minuta.docx', `${ooxml}.wordprocessingml.document`);
    await j('POST', docs, { secao: 'juridico', nome: 'Processo de licenciamento', link: 'https://exemplo.test/processo/12345' });
    await enviar('financeiro', 'Fluxo de caixa do investidor', 'fluxo.xlsx', `${ooxml}.spreadsheetml.sheet`);
    await servidor.dados.criar('estudo_documentos', { estudo_id: av.id, secao: 'financeiro', nome: 'Balanço do exercício anterior', nome_arquivo: 'balanco.pdf', documento: null, ordem: 9 });
  }
  // Terrenos: o vínculo entra direto no banco em memória, porque `POST /imoveis` confere o
  // imóvel no módulo, que o smoke só simula no navegador (`pagina.html`). Sem ele, o detalhe
  // do terreno nunca mostraria a lista de estudos.
  for (const [estudo_id, imovel_nucleo_id, tipo_imovel] of [[lot.id, 101, 'gleba'], [inc.id, 201, 'lote'], [av.id, 201, 'lote']]) {
    await servidor.dados.criar('estudo_imoveis', { estudo_id, imovel_nucleo_id, tipo_imovel });
  }
  await servidor.dados.criar('lote_parametros', {
    imovel_nucleo_id: 201, parcelamento_id: 1, rua: 'EQSW 304/504', numero_lote: '12', quadra: '305', conjunto: null, area_m2: '5400.00',
    coef_minimo: '1.00', coef_maximo: '6.00', gabarito_maximo: '18.00', uos: 'CSIIR 2', uso: 'Misto',
    cidade: 'Brasília', uf: 'DF', localizacao: 'Setor Sudoeste, ao lado do Parque da Cidade',
  });
  await servidor.dados.criar('lote_parametros', { imovel_nucleo_id: 101, cidade: 'Goiânia', uf: 'GO', localizacao: 'Rodovia GO-020, km 12' });
  return { inc: inc.id, lot: lot.id, av: av.id, emp: empresa.id };
}

const LEITURA_FUNDING = /\/avancado\/funding$/;
const LEITURA_ESTUDO = /\/estudos\/\d+$/;
const LISTA_ESTUDOS = /\/api\/viabilidade\/estudos$/;
const LEITURA_PARAMETROS = /\/avancado\/parametros$/;
const LEITURAS_RESUMO = /\/avancado\/(receitas|custos|cronograma|tipologias|funding|parametros)$/;

/** Roda no navegador: os dois gráficos e o quadro de benchmark do Resumo, com os primitivos reais. */
function medirResumo() {
  const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-RESUMO') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
  const sr = achar(document)?.shadowRoot;
  const graficos = [...(sr?.querySelectorAll('.graf > svg') ?? [])].map((g) => g.getBoundingClientRect()).filter((r) => r.width > 0);
  if (graficos.length === 0) return null;
  const itens = [...sr.querySelectorAll('.item-benchmark')].map((i) => Math.round(i.getBoundingClientRect().top));
  return { graficos: graficos.map((r) => [Math.round(r.left), Math.round(r.width), Math.round(r.height)]), linhasBenchmark: new Set(itens).size, itens: itens.length };
}

/** Roda no navegador: a menor distância entre o texto de uma etapa e o nome da seguinte, em Pendências. */
function medirPendencias() {
  const textos = [];
  const andar = (no, dentro) => { for (const el of no.querySelectorAll('*')) { const d = dentro || el.tagName === 'VIAB-TELA-RESUMO'; if (d && el.matches('.linha-etapa')) textos.push([...el.querySelectorAll('urbi-prosa')].map((p) => p.getBoundingClientRect())); if (el.shadowRoot) andar(el.shadowRoot, d); } };
  andar(document, false);
  return { linhas: textos.length, vao: Math.round(Math.min(...textos.slice(1).map((t, i) => t[0].top - textos[i].at(-1).bottom))) };
}

/** Roda no navegador: o que não cabe nas tabelas visíveis do Funding, com o primitivo real. */
function medirTabelasFunding(tela) {
  const erros = [];
  const bordas = {};
  for (const t of tela.shadowRoot.querySelectorAll('urbi-tabela')) {
    if (!t.getClientRects().length) continue;
    const nome = t.classList[0];
    for (const el of t.shadowRoot.querySelectorAll('*')) {
      const e = getComputedStyle(el);
      if (/^(TD|TH)$/.test(el.tagName) || /auto|scroll|hidden/.test(e.overflowX)) {
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) erros.push(`${nome}: "${el.textContent.trim().slice(0, 40)}" não cabe (${el.scrollWidth} > ${el.clientWidth})`);
      }
    }
    bordas[nome] = [...t.shadowRoot.querySelectorAll('thead th')].map((c) => Math.round(c.getBoundingClientRect().left));
  }
  if (!Object.values(bordas).every((x) => x.length)) erros.push(`tabela sem cabeçalho medido: ${JSON.stringify(bordas)}`);
  return erros;
}

function rotasPadrao({ inc, lot, av, emp }) {
  const pre = (id) => ['premissas/terreno', 'premissas/custos', 'premissas/permutas', 'premissas/produtos',
    'proforma/proforma', 'proforma/cenarios', 'graficos', 'apelo'].map((s) => `/detalhe/${id}/${s}`);
  const ava = ['resumo', 'resumo/indicadores', 'resumo/pendencias', 'resumo/proforma/vazio', 'resumo/indicadores/vazio',
    'resumo/pendencias/vazio', 'resumo/proforma/prejuizo', 'resumo/indicadores/prejuizo', 'resumo/pendencias/zero',
    'resumo/proforma/terreno-real', 'resumo/indicadores/terreno-real', 'resumo/pendencias/terreno-real',
    'empreendimento/informacoes', 'empreendimento/cronograma', 'empreendimento/tipologias',
    'empreendimento/data-room', 'empreendimento/data-room/arquivo', 'empreendimento/data-room/link',
    'empreendimento/data-room/leitor', 'empreendimento/data-room/vazio', 'obra/terreno', 'obra/obra', 'obra/diretos', 'obra/indireto', 'obra/financeiro',
    'viabilidade/receitas', 'viabilidade/financeiro', 'funding/operacoes', 'funding/operacoes/vazio',
    'funding/operacoes/nove-digitos', 'funding/linha-operacao', 'funding/linha-financiamento', 'funding/janela',
    'funding/financiamento-producao', 'funding/financiamento-producao/desligado', 'funding/estrutura', 'funding/estrutura/vazio', 'resultados', 'resultados/anual', 'resultados/sem-funding',
    'resultados/prejuizo', 'resultados/vazio', 'fluxo/proforma', 'fluxo/analise-financeira', 'cenarios', 'cenarios/simulado', 'cenarios/fluxo', 'mercado']
    .map((s) => `/detalhe/${av}/${s}`);
  return ['/', '/empresas', `/empresas/${emp}`, '/terrenos', '/terrenos/detalhe', '/benchmarks', '/curvas', '/regioes', ...pre(inc), ...pre(lot), ...ava];
}

// ── 4. sonda ────────────────────────────────────────────────────────────────
async function carregarChromium() {
  try { return (await import('playwright')).chromium; } catch { /* segue */ }
  if (process.env.PLAYWRIGHT_MODULO) return (await import(process.env.PLAYWRIGHT_MODULO)).chromium;
  const global = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return (await import(join(global, 'playwright', 'index.mjs'))).chromium;
}

/**
 * Espera a rota terminar de carregar: rede ociosa e nenhum indicador de
 * carregamento (`urbi-loading`, `urbi-spinner`) à vista em nenhuma shadow root.
 * Um tempo fixo mediria estados intermediários e daria ✓ sem olhar a rota.
 */
async function esperarConteudo(pag, rota) {
  await pag.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  try {
    await pag.waitForFunction(() => {
      const carregando = (no) => {
        for (const el of no.querySelectorAll('*')) {
          if ((el.tagName === 'URBI-LOADING' || el.tagName === 'URBI-SPINNER') && el.getClientRects().length) return true;
          if (el.shadowRoot && carregando(el.shadowRoot)) return true;
        }
        return false;
      };
      return !carregando(document);
    }, null, { timeout: 30_000, polling: 250 });
  } catch {
    throw new Error(`${rota}: a rota não terminou de carregar em 30 s`);
  }
  // Uma folga curta para o Lit assentar o último render depois do carregamento.
  await pag.waitForTimeout(500);
}

/**
 * Roda no navegador: o fundo do conteúdo, para a foto da tela inteira. O fundo
 * é o do conteúdo de verdade — texto, imagem, gráfico, campo —, procurado em
 * todas as shadow roots; caixas de layout esticam até a janela e diriam sempre
 * "a janela inteira".
 */
function fundoDoConteudo() {
  const FOLHAS = new Set(['IMG', 'SVG', 'CANVAS', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON']);
  let fundo = 0;
  const visitar = (raiz) => {
    for (const el of raiz.querySelectorAll('*')) {
      const temTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (temTexto || FOLHAS.has(el.tagName.toUpperCase())) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) fundo = Math.max(fundo, r.bottom);
      }
      if (el.shadowRoot) visitar(el.shadowRoot);
    }
  };
  visitar(document);
  return Math.ceil(fundo + 24);
}

/** Roda no navegador: o que passa da borda, e se é alcançável por rolagem. */
function sonda(largura) {
  const cortados = [];
  const visitar = (raiz, caminho) => {
    for (const el of raiz.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      // As duas bordas: um elemento alinhado à direita, posicionado ou
      // transformado pode sair pela esquerda com o lado direito dentro da tela.
      const fora = r.right > largura + 1 || r.left < -1;
      // Nó com `visibility: hidden` não é visto nem cortado.
      if (r.width > 0 && fora && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden') {
        // Texto cortado com reticências e o inteiro na dica é desenho, não defeito.
        let a = el; let rola = !!el.closest('urbi-prosa[truncar][title]:not([title=""])');
        while (a) {
          a = a.parentElement || a.getRootNode?.().host || null;
          if (!a || a === document.documentElement) break;
          const cs = getComputedStyle(a);
          if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth + 1) { rola = true; break; }
        }
        if (!rola) cortados.push(`${caminho} > ${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''} (${r.left < -1 ? Math.round(r.left) + 'px à esquerda' : Math.round(r.right) + 'px'})`);
      }
      if (el.shadowRoot) visitar(el.shadowRoot, `${caminho} > ${el.tagName.toLowerCase()}`);
    }
  };
  visitar(document, '');
  // Só os mais externos: filho de um nó já cortado é o mesmo defeito.
  return cortados.filter((c, i) => !cortados.slice(0, i).some((p) => c.startsWith(p.split(' (')[0] + ' >')));
}

/** Roda no navegador: o vão entre os blocos da aba Cenários, os dois cartões do alto e quanto a tabela rola. */
function medirCenarios() {
  const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-CENARIOS') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
  const sr = achar(document).shadowRoot;
  const cx = (el) => el.getBoundingClientRect();
  const blocos = [...sr.querySelector('.topo').parentElement.children].map(cx).filter((r) => r.height > 0);
  const [controles, grafico] = [...sr.querySelectorAll('.topo > urbi-card')];
  const fim = Math.max(...[...controles.querySelectorAll('urbi-slider, urbi-botao, urbi-input')].map((e) => cx(e).bottom));
  const sliders = [...controles.querySelectorAll('urbi-slider')].map(cx);
  const tabela = sr.querySelector('urbi-tabela.cen');
  let rola = 0;
  for (const el of [tabela, ...tabela.shadowRoot.querySelectorAll('*')]) if (/auto|scroll/.test(getComputedStyle(el).overflowX)) rola = Math.max(rola, el.scrollWidth - el.clientWidth);
  return {
    vaos: blocos.slice(1).map((r, i) => Math.round(r.top - blocos[i].bottom)),
    topos: [controles, grafico].map((e) => Math.round(cx(e).top)), alturas: [controles, grafico].map((e) => Math.round(cx(e).height)),
    entreControles: Math.round(sliders[1].top - sliders[0].bottom), sobraNoCartao: Math.round(cx(controles).bottom - fim), tabelaRola: rola,
  };
}

/** Roda no navegador: cor dos endereços, alinhamento das ações e lugar de "Adicionar" no Data room. */
function medirDataRoom() {
  const achar = (no, tag) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === tag) return el; if (el.shadowRoot) { const f = achar(el.shadowRoot, tag); if (f) return f; } } return null; };
  const sr = achar(document, 'VIAB-DATA-ROOM').shadowRoot;
  const corDe = (valor) => { const n = document.createElement('i'); n.style.color = valor; sr.appendChild(n); const c = getComputedStyle(n).color; n.remove(); return c; };
  const nas = (sel) => [...sr.querySelectorAll('urbi-tabela')].flatMap((t) => [...t.shadowRoot.querySelectorAll(sel)]);
  const distintos = (l) => [...new Set(l)].sort((a, b) => a - b);
  const xDe = (icone) => distintos(nas(`urbi-botao[icone="${icone}"]`).map((b) => Math.round(b.getBoundingClientRect().right)));
  const enderecos = [...nas('a[target]'), ...nas('urbi-botao[variante=texto]')];
  const cores = [...new Set(enderecos.map((e) => getComputedStyle(e.shadowRoot?.querySelector('button') ?? e).color))];
  const medida = {
    link: corDe('var(--cor-link)'), cores, lapis: xDe('fa-solid fa-pen'), lixeira: xDe('fa-solid fa-trash'),
    // Distância entre o meio do título e o meio do botão "Adicionar", por cartão.
    adicionar: distintos([...sr.querySelectorAll('urbi-card')].flatMap((c) => {
      const b = [...c.querySelectorAll('urbi-botao[icone="fa-solid fa-plus"]')][0];
      if (!b) return [];
      const titulo = [...c.shadowRoot.querySelectorAll('*')].find((n) => !n.children.length && n.textContent.trim() === c.titulo);
      const meio = (n) => { const r = n.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
      return [Math.round(Math.abs(meio(b) - meio(titulo)))];
    })),
  };
  const erros = [];
  if (!enderecos.length || cores.length !== 1 || cores[0] !== medida.link) erros.push('"Abrir" e "Baixar" fora da cor de link do tema');
  if (medida.lapis.length !== 1 || medida.lixeira.length !== 1) erros.push('lápis ou lixeira mudam de posição entre as linhas');
  if (!medida.adicionar.length || medida.adicionar.at(-1) > 4) erros.push('"Adicionar" fora da linha do título');
  return { medida, erros };
}

/**
 * Roda no navegador: a faixa de indicadores do estudo, com os primitivos reais.
 * Desce 1.000px em tudo o que rola na vertical e diz se a faixa saiu do lugar.
 * `rolagens` são os elementos altos (metade da janela ou mais) que rolam um dentro
 * do outro: mais de um é rolagem dupla. A tabela do Fluxo de Caixa fica de fora: ela
 * rola por dentro para manter o cabeçalho e a coluna Linha à vista.
 */
async function medirFaixa() {
  const todos = [];
  const andar = (no) => { for (const el of no.querySelectorAll('*')) { todos.push(el); if (el.shadowRoot) andar(el.shadowRoot); } };
  andar(document);
  const tela = todos.find((el) => el.tagName === 'VIAB-TELA-AVANCADO' || el.tagName === 'VIAB-TELA-PRELIMINAR');
  if (!tela) return null;
  const faixa = tela.shadowRoot.querySelector('.faixa-indicadores');
  const barra = tela.shadowRoot.querySelector('urbi-abas.etapas');
  if (!faixa || !barra) return { tem: false };
  const cartoes = [...faixa.querySelectorAll('urbi-kpi')].map((el) => {
    const r = el.getBoundingClientRect();
    return { l: Math.round(r.width), a: Math.round(r.height), topo: Math.round(r.top), esq: r.left, dir: r.right, base: r.bottom, partido: el.scrollWidth > el.clientWidth + 1 };
  });
  const f = faixa.getBoundingClientRect(); const b = barra.getBoundingClientRect();
  const pai = (n) => n.assignedSlot ?? n.parentElement ?? n.getRootNode?.().host ?? null;
  const rola = (el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0;
  const altos = todos.filter((el) => !el.classList.contains('fx-wrap') && rola(el) && el.clientHeight >= innerHeight / 2);
  const nome = (el) => (el.getRootNode().host?.tagName.toLowerCase() ?? '') + ' ' + el.tagName.toLowerCase() + '.' + el.className;
  let rolagens = [];
  for (const el of altos) {
    const cadeia = [nome(el)];
    // Uma janela modal flutua sobre a página: a cadeia para no elemento fixo.
    for (let y = el, x = pai(el); x && getComputedStyle(y).position !== 'fixed'; y = x, x = pai(x)) if (altos.includes(x)) cadeia.push(nome(x));
    if (cadeia.length > rolagens.length) rolagens = cadeia;
  }
  const antes = { faixa: f.top, barra: b.top, base: f.bottom };
  // A borda do conteúdo: cartões, tabelas e KPIs da página, os que estão na tela.
  let bordas = [Infinity, -Infinity];
  const medirBordas = (no) => { for (const el of no.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (/^URBI-(CARD|KPI|TABELA)$/.test(el.tagName) && r.width > 0) bordas = [Math.min(bordas[0], r.left), Math.max(bordas[1], r.right)];
    if (el.shadowRoot) medirBordas(el.shadowRoot);
  } };
  for (const corpo of barra.querySelectorAll(':scope > [slot]')) medirBordas(corpo);
  const geometria = cartoes.length < 2 ? null : {
    vao: cartoes[1].esq - cartoes[0].dir, respiro: b.top - Math.max(...cartoes.map((c) => c.base)), conteudo: bordas,
    faixa: [Math.min(...cartoes.map((c) => c.esq)), Math.max(...cartoes.map((c) => c.dir))],
  };
  // A tabela dos meses tem de caber inteira na área que rola: senão o cabeçalho e a
  // barra horizontal dela não ficam juntos na tela.
  const tabela = Math.max(0, ...todos.filter((el) => el.classList.contains('fx-wrap')).map((el) => el.offsetHeight));
  const area = altos.length ? Math.min(...altos.map((el) => el.clientHeight)) : 0;
  const mexidos = todos.filter(rola).map((el) => { const de = el.scrollTop; el.scrollTop = 1000; return [el, de, el.scrollTop - de]; });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const andou = Math.round(faixa.getBoundingClientRect().top - antes.faixa);
  for (const [el, de] of mexidos) el.scrollTop = de;
  return { tem: true, nivel: tela.tagName === 'VIAB-TELA-AVANCADO' ? 'avancado' : 'preliminar', cartoes, rolagens, andou,
    rolou: Math.max(0, ...mexidos.map((m) => m[2])), topo: Math.round(antes.faixa), altura: Math.round(f.height), barra: Math.round(antes.barra),
    antesDaBarra: antes.base <= antes.barra + 1, geometria, tabela, area };
}

const servidor = await subirServidor();
let falhas = 0;
try {
  await baixarShell();
  const ids = await semear();
  const soTrecho = opcao('--so');
  // `--rotas` aceita {inc}, {lot}, {av} e {emp}: os ids saem da semeadura, que o chamador não conhece antes.
  const rotas = (opcao('--rotas')?.split(',')?.map((r) => r.replace(/\{(inc|lot|av|emp)\}/g, (_, k) => ids[k]))) ?? rotasPadrao(ids).filter((r) => !soTrecho || r.includes(soTrecho));
  const chromium = await carregarChromium();
  const nav = await chromium.launch();
  const fotos = opcao('--fotos');
  // --roteiro <arquivo.mjs>: em vez de medir as rotas, conduz a página passo a passo (digitar, clicar,
  // esperar o aviso) e fotografa. Lança se algo não for como o roteiro espera.
  const roteiro = opcao('--roteiro');
  if (roteiro) {
    const { default: conduzir } = await import(resolve(roteiro));
    for (const tema of temas) for (const largura of larguras) {
      const celular = largura <= 480;
      const ctx = await nav.newContext({ viewport: { width: largura, height: celular ? 844 : alturaDesktop }, isMobile: celular, hasTouch: celular, deviceScaleFactor: 2 });
      const pag = await ctx.newPage();
      const excecoes = [];
      pag.on('pageerror', (e) => excecoes.push(e.message));
      const nome = `${largura}px ${tema}`;
      await conduzir({
        pag, ids, nome, dados: servidor.dados,
        cortados: () => pag.evaluate(sonda, largura),
        abrir: async (rota, { recarregar = true } = {}) => {
          if (recarregar) {
            await pag.goto('about:blank');
            await pag.goto(`http://localhost:${PORTA}/?tema=${tema}#${rota}`);
            await pag.waitForFunction(() => window.__pronto || window.__erro, null, { timeout: 30_000 });
          } else await pag.evaluate((r) => window.urbiVerso.navegarSub(r), rota);
          await esperarConteudo(pag, rota);
        },
        // `de`: outra janela, como a do PDF que a página abre.
        foto: async (passo, de = pag) => {
          if (!fotos) return;
          mkdirSync(fotos, { recursive: true });
          await de.screenshot({ path: join(fotos, `${largura}-${tema}-${passo}.png`) });
        },
      });
      if (excecoes.length) throw new Error(`${nome}: exceção na página: ${excecoes.join('; ')}`);
      console.log(`✓ roteiro ${nome}`);
      await ctx.close();
    }
  } else for (const tema of temas) for (const largura of larguras) {
    const celular = largura <= 480;
    const altura = celular ? 844 : alturaDesktop;
    const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, isMobile: celular, hasTouch: celular, deviceScaleFactor: 1 });
    const pag = await ctx.newPage();
    // Erro de execução na página e falha do backend do app invalidam a medida:
    // a rota mediria um estado de erro ou vazio e sairia com ✓.
    const problemas = [];
    pag.on('pageerror', (e) => problemas.push(`exceção na página: ${e.message}`));
    pag.on('response', (r) => {
      if (r.url().includes('/api/viabilidade/') && r.status() >= 500) problemas.push(`HTTP ${r.status()} em ${new URL(r.url()).pathname}`);
    });
    for (const rota of rotas) {
      problemas.length = 0;
      await pag.goto('about:blank');
      // Estados do Funding que o estudo semeado não tem. A leitura das operações é
      // trocada na resposta, sem gravar nada: `vazio` tira as operações e desliga o
      // Financiamento à produção, `desligado` só o desliga, e `nove-digitos` multiplica
      // os valores para medir a largura das tabelas.
      await pag.unroute(LEITURA_FUNDING);
      const estadoFunding = /\/funding\/[\w-]+\/(vazio|desligado|nove-digitos)$/.exec(rota)?.[1]
        ?? (/\/resultados\/sem-funding$/.test(rota) ? 'vazio' : undefined);
      if (estadoFunding) {
        await pag.route(LEITURA_FUNDING, async (r) => {
          if (r.request().method() !== 'GET') return r.continue();
          const resposta = await r.fetch();
          const corpo = await resposta.json();
          const fap = (o) => o.tipo === 'financiamento_producao';
          if (estadoFunding === 'vazio') corpo.dados = corpo.dados.filter(fap);
          if (estadoFunding === 'nove-digitos') corpo.dados = corpo.dados.map((o) => (o.valor ? { ...o, valor: Number(o.valor) * 10 + 0.55 } : o));
          else corpo.dados = corpo.dados.map((o) => (fap(o) ? { ...o, ativo: false } : o));
          return r.fulfill({ response: resposta, json: corpo });
        });
      }
      // Estados do Resumo e de Resultados que o estudo semeado não tem, do mesmo jeito: `vazio` tira tudo o que foi
      // preenchido, e `prejuizo` triplica os custos.
      await pag.unroute(LEITURAS_RESUMO);
      const estadoResumo = /\/(?:resumo\/[\w-]+|resultados)\/(vazio|prejuizo|zero|terreno-real)$/.exec(rota)?.[1];
      // `terreno-real`: o terreno vem do cadastro (o vínculo já está semeado), com a área em texto como o
      // banco a entrega, sem área digitada, e custa por m² de terreno.
      await pag.unroute(LEITURA_ESTUDO);
      if (estadoResumo === 'terreno-real') {
        await pag.route(LEITURA_ESTUDO, async (r) => {
          if (r.request().method() !== 'GET') return r.continue();
          const resposta = await r.fetch();
          return r.fulfill({ response: resposta, json: { ...await resposta.json(), origem_terreno: 'nucleo', area_terreno_nucleo: '5400.00', terreno_manual_area: null, terreno_manual_nome: null } });
        });
        await pag.route(LEITURAS_RESUMO, async (r) => {
          if (r.request().method() !== 'GET' || !/\/custos$/.test(r.request().url())) return r.continue();
          const resposta = await r.fetch();
          const corpo = await resposta.json();
          const preco = corpo.dados.find((c) => c.grupo === 'terreno' && c.categoria === 'Preço' && c.subcategoria !== 'Permuta física');
          if (!preco) throw new Error('o estudo semeado não tem preço de terreno');
          Object.assign(preco, { orcamento_valor: '2500.00', orcamento_unidade: 'rs_m2_terreno' });
          return r.fulfill({ response: resposta, json: corpo });
        });
      }
      if (estadoResumo === 'vazio' || estadoResumo === 'prejuizo') {
        await pag.route(LEITURAS_RESUMO, async (r) => {
          if (r.request().method() !== 'GET') return r.continue();
          const resposta = await r.fetch();
          const corpo = await resposta.json();
          if (estadoResumo === 'vazio') { if (Array.isArray(corpo.dados)) corpo.dados = []; else corpo.data_inicio_projeto = null; }
          else if (/\/custos$/.test(r.request().url())) corpo.dados = corpo.dados.map((c) => ({ ...c, orcamento_valor: Number(c.orcamento_valor || 0) * 3 }));
          return r.fulfill({ response: resposta, json: corpo });
        });
      }
      // A página da Empresa só soma estudo aprovado, e a semeadura não aprova nenhum: aprovado trava a edição
      // que as outras rotas medem. Na resposta, os três estudos semeados passam a ser da Empresa, e um só segue rascunho.
      await pag.unroute(LISTA_ESTUDOS);
      await pag.unroute(LEITURA_PARAMETROS);
      if (/^\/empresas\/\d+$/.test(rota)) {
        await pag.route(LISTA_ESTUDOS, async (r) => {
          const resposta = await r.fetch();
          const corpo = await resposta.json();
          corpo.dados = corpo.dados.map((e) => ({ ...e, empresa_id: ids.emp, status: Number(e.id) === Number(ids.lot) ? 'rascunho' : 'aprovado' }));
          return r.fulfill({ response: resposta, json: corpo });
        });
        await pag.route(LEITURA_PARAMETROS, async (r) => {
          const resposta = await r.fetch();
          const corpo = await resposta.json();
          return r.fulfill({ response: resposta, json: { ...corpo, data_inicio_projeto: corpo.data_inicio_projeto ?? 'jan/2027' } });
        });
      }
      await pag.goto(`http://localhost:${PORTA}/?tema=${tema}#${rota}`);
      await pag.waitForFunction(() => window.__pronto || window.__erro, null, { timeout: 30_000 });
      const erro = await pag.evaluate(() => window.__erro);
      if (erro) throw new Error(erro);
      await esperarConteudo(pag, rota);
      // `zero`: todas as etapas concluídas, um estado que a semeadura não alcança (o Data room e a
      // análise de mercado sempre pedem algo). Troca o que a tela já calculou, na barra e no Resumo.
      if (estadoResumo === 'zero') {
        await pag.evaluate(async () => {
          const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-AVANCADO') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
          const av = achar(document);
          for (const s of Object.values(av._situacoesMemo.valor)) Object.assign(s, { estado: 'concluida', pendencias: [] });
          av._situacoesMemo.valor = { ...av._situacoesMemo.valor };
          av.requestUpdate();
          await av.updateComplete;
          await new Promise((r) => setTimeout(r, 300));
        });
      }
      if (/\/resumo\/pendencias/.test(rota)) {
        const p = await pag.evaluate(medirPendencias);
        if (p.linhas !== 8 || p.vao < 24) problemas.push(`linhas de Pendências coladas: ${JSON.stringify(p)}`);
      }
      const resumo = await pag.evaluate(medirResumo);
      if (resumo && /\/resumo\/indicadores/.test(rota)) {
        const [a, b] = resumo.graficos;
        if (!b || String(a) !== String(b) || a[2] < 360) problemas.push(`gráficos do Resumo fora do pedido: ${JSON.stringify(resumo.graficos)}`);
        if (resumo.itens !== 4 || (largura >= 1360 && resumo.linhasBenchmark !== 1)) problemas.push(`benchmark do Resumo em ${resumo.linhasBenchmark} linhas`);
      }
      // A operação escolhida não vem da URL (estado próprio de viab-funding):
      // `funding/linha-operacao` escolhe a segunda pelo TECLADO (dois Tab a partir de "Nova
      // operação", porque a primeira é o Financiamento à produção, e Enter) e `funding/linha-financiamento` escolhe a do Financiamento à
      // produção pelo MOUSE, numa célula fora do nome. Só aqui o botão é o de verdade.
      const linhaFunding = /\/funding\/linha-(operacao|financiamento)$/.exec(rota)?.[1];
      if (linhaFunding) {
        const tela = pag.locator('viab-funding');
        if (linhaFunding === 'operacao') {
          await tela.locator('urbi-botao.nova-operacao button').focus();
          await pag.keyboard.press('Tab');
          await pag.keyboard.press('Tab');
          const noNome = await tela.locator('urbi-tabela.tabela-operacoes urbi-botao.escolher').nth(1)
            .evaluate((b) => b.shadowRoot?.activeElement?.tagName === 'BUTTON');
          if (!noNome) throw new Error(`Tab depois de "Nova operação" não chegou à segunda operação em ${rota}`);
          await pag.keyboard.press('Enter');
        } else {
          await tela.locator('urbi-tabela.tabela-operacoes').getByText('% do custo').first().click();
        }
        await pag.waitForTimeout(400);
        const cartoes = await tela.locator('.cartao-operacao').count();
        if (cartoes !== 1) throw new Error(`${cartoes} cartão(ões) da operação escolhida em ${rota}`);
      }
      // A tabela do Funding cabe na tela de 1360 sem rolar, sem cortar célula nem título.
      if (/\/funding\//.test(rota) && !celular && largura >= 1360) {
        const erros = await pag.locator('viab-funding').evaluate(medirTabelasFunding);
        if (erros.length) { falhas += erros.length; for (const e of erros) console.log(`    ERRADO ${largura}px ${tema} ${rota}: ${e}`); }
      }
      // `funding/janela` abre a janela de edição da primeira operação, pelo mesmo
      // caminho do botão "Editar" da linha.
      if (/\/funding\/janela$/.test(rota)) {
        const aberta = await pag.evaluate(async () => {
          const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-FUNDING') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
          const tela = achar(document);
          const op = tela?.operacoes?.find((o) => o.tipo !== 'financiamento_producao');
          if (!op) return 'sem operação para editar';
          tela._abrirJanela('editar', op);
          await tela.updateComplete;
          await new Promise((r) => setTimeout(r, 800));
          const jan = tela.shadowRoot.querySelector('viab-funding-janela');
          return jan?.shadowRoot?.querySelector('urbi-modal') ? '' : 'a janela não abriu';
        });
        if (aberta) throw new Error(`${aberta} em ${rota}`);
      }
      // `cenarios/simulado` move os três controles (preço −8%, obra +6%, vendas −15%): a
      // linha "Simulação atual" ganha a diferença contra o real, e o gráfico, a segunda curva.
      if (/\/cenarios\/simulado$/.test(rota)) {
        const erroSimulado = await pag.evaluate(async () => {
          const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-CENARIOS') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
          const tela = achar(document);
          if (!tela) return 'a aba Cenários não está na página';
          [...tela.shadowRoot.querySelectorAll('urbi-slider')].forEach((s, i) => s.dispatchEvent(new CustomEvent('urbi:slider-input', { detail: { valor: [-8, 6, -15][i] } })));
          await new Promise((r) => setTimeout(r, 600));
          const selos = tela.shadowRoot.querySelector('urbi-tabela.cen').shadowRoot.querySelectorAll('urbi-badge[data-dif]');
          return selos.length ? '' : 'a simulação não mostrou a diferença contra o real';
        });
        if (erroSimulado) throw new Error(`${erroSimulado} em ${rota}`);
      }
      if (/\/cenarios\/fluxo$/.test(rota)) {
        const erroFluxo = await pag.evaluate(async () => {
          const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-CENARIOS') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
          const tela = achar(document);
          const botao = tela?.shadowRoot.querySelector('urbi-botao.fluxo-alternar');
          if (!botao) return 'o botão que mostra o fluxo não está na página';
          botao.click();
          await new Promise((r) => setTimeout(r, 600));
          if (!tela.shadowRoot.querySelectorAll('table.fx tbody tr').length) return 'o cartão do fluxo não abriu';
          const abaixo = tela.shadowRoot.querySelector('.fluxo-blocos .aviso-saldo') ?? tela.shadowRoot.querySelector('.fluxo-blocos .controles');
          const vao = abaixo.getBoundingClientRect().top - botao.getBoundingClientRect().bottom;
          return vao >= 15 ? '' : `os controles da tabela estão a ${Math.round(vao)}px do botão que recolhe o fluxo`;
        });
        if (erroFluxo) throw new Error(`${erroFluxo} em ${rota}`);
      }
      // Resultados: a tabela do fluxo (ou o estado vazio) tem de estar na página, em reais inteiros;
      // `anual` troca as colunas pelo botão da tela, e o endereço antigo da Análise Financeira abre o mesmo.
      const resultados = /\/(?:resultados(?:\/([\w-]+))?|fluxo\/analise-financeira)$/.exec(rota);
      if (resultados && rota.includes('/detalhe/')) {
        const erroResultados = await pag.evaluate(async (estado) => {
          const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-FLUXO-VER') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
          const sr = achar(document)?.shadowRoot;
          if (!sr) return 'o Fluxo de Caixa não está na página';
          if (estado === 'vazio') return sr.querySelector('urbi-estado-vazio') && !sr.querySelector('table.fx') ? '' : 'o estudo vazio devia mostrar só o estado vazio';
          const colunas = () => sr.querySelectorAll('table.fx thead th').length;
          const mensal = colunas();
          if (!mensal) return 'a tabela do fluxo não está na página';
          if (estado === 'anual') {
            [...sr.querySelectorAll('.controles urbi-badge')].find((b) => b.textContent.trim() === 'Anual')?.click();
            await new Promise((r) => setTimeout(r, 600));
            if (colunas() >= mensal) return 'a visão Anual não reagrupou as colunas';
          }
          const centavos = [...sr.querySelectorAll('table.fx td.num:not(.c6)')].find((c) => c.textContent.includes(','));
          if (centavos) return `a célula "${centavos.textContent.trim()}" tem centavos`;
          const kpis = sr.querySelectorAll('.fileira-kpis urbi-kpi').length;
          const esperados = estado === 'sem-funding' ? 4 : 6; // Resultado e Exposição só entram com funding: sem ele, repetiriam a faixa
          if (kpis !== esperados) return `${kpis} cartões, e não ${esperados}`;
          const vao = sr.querySelector('.controles').getBoundingClientRect().top - sr.querySelector('.fileira-kpis').getBoundingClientRect().bottom;
          return vao >= 15 ? '' : `os controles da tabela estão a ${Math.round(vao)}px dos cartões`;
        }, resultados[1]);
        if (erroResultados) throw new Error(`${erroResultados} em ${rota}`);
      }
      if (/\/cenarios(\/(simulado|fluxo))?$/.test(rota) && !rota.includes('/proforma/')) {
        const m = await pag.evaluate(medirCenarios);
        console.log(`  ${largura}px ${tema} cenários: ${JSON.stringify(m)}`);
        if (new Set(m.vaos).size !== 1) problemas.push(`vãos diferentes entre os blocos: ${m.vaos.join(', ')}`);
        if (largura > 900 && (m.topos[0] !== m.topos[1] || m.alturas[0] !== m.alturas[1])) problemas.push('controles e gráfico com topo ou altura diferente');
        if (largura >= 1360 && m.tabelaRola > 0) problemas.push(`a tabela de cenários rola ${m.tabelaRola}px`);
      }
      // O que só o primitivo real mostra no Data room: a cor de "Abrir" e "Baixar", a coluna
      // de cada ação entre as linhas e "Adicionar" na linha do título.
      if (/\/empreendimento\/data-room$/.test(rota)) {
        const d = await pag.evaluate(medirDataRoom);
        console.log(`  ${largura}px ${tema} data room: ${JSON.stringify(d.medida)}`);
        if (d.erros.length) { falhas += d.erros.length; for (const e of d.erros) console.log(`    ERRADO ${e}`); }
      }
      // `data-room/arquivo` e `data-room/link` abrem a janela pelo botão "Adicionar" do
      // Jurídico; `leitor` mostra o que vê quem não edita, e `vazio`, o estudo sem documento.
      const estadoDataRoom = /\/empreendimento\/data-room\/(arquivo|link|leitor|vazio)$/.exec(rota)?.[1];
      if (estadoDataRoom) {
        const erroDataRoom = await pag.evaluate(async (estado) => {
          const achar = (no, tag) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === tag) return el; if (el.shadowRoot) { const f = achar(el.shadowRoot, tag); if (f) return f; } } return null; };
          const folga = () => new Promise((r) => setTimeout(r, 600));
          const painel = achar(document, 'VIAB-DATA-ROOM');
          if (!painel) return 'o Data room não está na página';
          const adicionar = () => [...painel.shadowRoot.querySelectorAll('urbi-card > [slot=acoes] > urbi-botao')];
          if (estado === 'leitor') {
            const tela = achar(document, 'VIAB-TELA-AVANCADO');
            const leitor = async () => { Object.assign(tela, { podeEditar: false, podeAprovar: false }); await folga(); };
            // Vai a leitor, volta a editor com a página aberta e termina como leitor, que é a foto.
            await leitor();
            if (adicionar().length) return 'quem só lê vê o botão Adicionar';
            for (const c of painel.shadowRoot.querySelectorAll('urbi-card')) c.requestUpdate();
            await folga();
            tela.podeEditar = true;
            await folga();
            if (!adicionar().length || adicionar().some((b) => b.getBoundingClientRect().height === 0)) return 'quem passou a editar não vê o botão Adicionar';
            return leitor().then(() => '');
          }
          if (estado === 'vazio') {
            painel.docsEmpreendimento = []; painel.docsApelo = [];
            await folga();
            return painel.shadowRoot.querySelectorAll('p.vazio').length === 5 ? '' : 'as cinco seções deviam estar vazias';
          }
          adicionar()[1]?.click();
          await folga();
          const janela = painel.shadowRoot.querySelector('viab-data-room-janela');
          if (!janela) return 'a janela não abriu';
          if (estado === 'link') {
            janela.shadowRoot.querySelector('urbi-select').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: 'link' }, bubbles: true, composed: true }));
            await folga();
            return janela.shadowRoot.querySelector('urbi-input[label=Endereço]') ? '' : 'a janela não mostrou o endereço';
          }
          return janela.shadowRoot.querySelector('urbi-seletor-arquivo') ? '' : 'a janela não mostrou o arquivo';
        }, estadoDataRoom);
        if (erroDataRoom) throw new Error(`${erroDataRoom} em ${rota}`);
      }
      // Rodada 18, fase 14.1: `/terrenos/detalhe` seleciona o primeiro lote da tabela
      // (o detalhe não tem endereço próprio) e a sonda mede os quatro blocos dele,
      // com a lista de estudos preenchida pelo vínculo da semeadura.
      if (rota === '/terrenos/detalhe') {
        const blocos = await pag.evaluate(async () => {
          const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-DASHBOARD') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
          const tela = achar(document);
          const tabela = tela?.shadowRoot?.querySelector('urbi-2x1 urbi-tabela');
          const linha = tabela?.linhas?.find((l) => l._tipo === 'lote');
          if (!linha) return { cartoes: 0, estudos: 0 };
          tabela.dispatchEvent(new CustomEvent('urbi:tabela-click', { detail: { linha }, bubbles: true, composed: true }));
          await new Promise((r) => setTimeout(r, 1200));
          const det = tela.shadowRoot.querySelector('#detalhe-terreno');
          return { cartoes: det.querySelectorAll('urbi-card').length, estudos: det.querySelector('urbi-lista')?.itens?.length ?? 0 };
        });
        if (blocos.cartoes !== 4 || !blocos.estudos) throw new Error(`o detalhe do terreno devia ter 4 blocos e ao menos um estudo: ${JSON.stringify(blocos)}`);
      }
      // Rodada 18, fase 4: toda página do Avançado tem a barra de etapas, e a
      // lista lateral de páginas não volta — conferido com os primitivos reais.
      const navAvancado = await pag.evaluate(() => {
        const achar = (no) => { for (const el of no.querySelectorAll('*')) { if (el.tagName === 'VIAB-TELA-AVANCADO') return el; if (el.shadowRoot) { const f = achar(el.shadowRoot); if (f) return f; } } return null; };
        const av = achar(document);
        if (!av) return null;
        const barra = av.shadowRoot.querySelector('urbi-abas.etapas');
        return { barra: !!barra && barra.getBoundingClientRect().height > 0, lateral: av.shadowRoot.querySelectorAll('urbi-nav').length };
      });
      if (navAvancado && !navAvancado.barra) problemas.push('a barra de etapas não aparece');
      if (navAvancado && navAvancado.lateral) problemas.push('a lista lateral de páginas voltou');
      // A faixa de indicadores está em toda página do estudo, entre o cabeçalho e a
      // barra. Acima de 900 px ela fica parada; até 900 px rola com a página (R10).
      const faixa = await pag.evaluate(medirFaixa);
      if (faixa) {
        if (!faixa.tem) problemas.push('a faixa de indicadores não aparece');
        else {
          const { cartoes } = faixa;
          if (cartoes.length !== (faixa.nivel === 'avancado' ? 4 : 2)) problemas.push(`a faixa tem ${cartoes.length} cartões`);
          if (cartoes.some((c) => Math.abs(c.l - cartoes[0].l) > 1 || Math.abs(c.a - cartoes[0].a) > 1)) problemas.push(`cartões da faixa com tamanhos diferentes: ${JSON.stringify(cartoes)}`);
          if (!faixa.antesDaBarra) problemas.push('a faixa não fica acima da barra de etapas');
          const g = faixa.geometria;
          if (g && Math.abs(g.respiro - g.vao) > 1) problemas.push(`respiro de ${g.respiro}px até a barra e vão de ${g.vao}px entre os cartões`);
          if (g && g.conteudo.every(Number.isFinite) && g.conteudo.some((v, i) => Math.abs(v - g.faixa[i]) > 1)) problemas.push(`a faixa vai de ${g.faixa.join(' a ')} e o conteúdo, de ${g.conteudo.join(' a ')}`);
          if (largura > 900 && faixa.area && faixa.tabela > faixa.area) problemas.push(`a tabela tem ${faixa.tabela}px numa área de ${faixa.area}px`);
          if (faixa.rolagens.length > 1) problemas.push(`rolagem dupla: ${faixa.rolagens.join(' dentro de ')}`);
          if (largura > 900 && faixa.andou !== 0) problemas.push(`a faixa andou ${faixa.andou}px ao rolar`);
          if (largura <= 900 && faixa.rolou > 0 && faixa.andou === 0) problemas.push('a faixa não rolou com a página');
        }
      }
      if (problemas.length) throw new Error(`${rota} (${largura}px, ${tema}): ${problemas.join('; ')}`);
      const cortados = await pag.evaluate(sonda, largura);
      // --fotos <pasta>: salva a captura de cada rota, para conferir a olho. A
      // medida acima é feita na janela de verdade; só a foto usa a janela alta.
      let aviso = '';
      const arquivo = (sufixo = '') => join(fotos, `${largura}-${tema}${rota.replace(/[^a-z0-9]+/gi, '_')}${sufixo}.png`);
      if (fotos) mkdirSync(fotos, { recursive: true });
      if (fotos && args.includes('--rolado')) {
        await pag.screenshot({ path: arquivo('-topo') });
        await pag.evaluate(() => {
          const andar = (no) => { for (const el of no.querySelectorAll('*')) {
            if (/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) el.scrollTop = 1000;
            if (el.shadowRoot) andar(el.shadowRoot);
          } };
          andar(document);
        });
        await pag.waitForTimeout(200);
        await pag.screenshot({ path: arquivo('-rolado') });
      } else if (fotos) {
        // A janela aberta é fixa na tela: esticada, ela iria parar milhares de px abaixo.
        const TETO = /\/(funding\/janela|data-room\/(arquivo|link))$/.test(rota) ? altura : 8000;
        await pag.setViewportSize({ width: largura, height: TETO });
        await pag.waitForTimeout(300);
        const fundo = Math.max(await pag.evaluate(fundoDoConteudo), altura);
        if (fundo > TETO) aviso = ` (foto para em ${TETO}px; a tela tem ${fundo}px)`;
        await pag.screenshot({
          path: arquivo(),
          clip: { x: 0, y: 0, width: largura, height: Math.min(fundo, TETO) },
        });
        await pag.setViewportSize({ width: largura, height: altura });
      }
      if (cortados.length) {
        falhas += cortados.length;
        console.log(`✗ ${largura}px ${tema} ${rota}${aviso}`);
        for (const c of cortados.slice(0, 8)) console.log(`    CORTADO ${c.split(' > ').slice(-4).join(' > ')}`);
      } else {
        console.log(`✓ ${largura}px ${tema} ${rota}${aviso}`);
      }
    }
    await ctx.close();
  }
  await nav.close();
} finally {
  servidor.close();
}
if (opcao('--roteiro')) console.log('\nRoteiro concluído.');
else console.log(falhas ? `\n${falhas} defeito(s): conteúdo cortado sem rolagem, ou o que está marcado ERRADO.` : '\nNenhum conteúdo cortado sem rolagem.');
process.exit(falhas ? 1 : 0);

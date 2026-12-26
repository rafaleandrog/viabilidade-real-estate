// Wrapper da API do app `viabilidade` sobre o global window.urbiVerso.
// Espelha o padrão de okr-api.ts. urbiVerso.api(path) já resolve /api + auth.
//
// ⚠️ O CAMINHO É RELATIVO, SEMPRE — nunca escreva o `/viabilidade` você mesmo.
// O shell injeta o `/<appId>` sozinho; repetir o slug à mão era um compat que
// FOI REMOVIDO (obsolescência `api-slug-manual`, data-piso 2026-08-30), e hoje
// o resolver do shell LANÇA antes de a requisição sair. Este arquivo já teve
// uma constante `APP = '/viabilidade'` interpolada em 72 caminhos, e ela
// derrubou a app inteira quando a data-piso venceu: toda tela caiu, e a lista
// de estudos vazia (o `catch` de `tela-dashboard.ts` engole a exceção) passou
// a impressão de que os dados tinham sido apagados — não tinham.
//
// QUEM DEFENDE ISTO, e é importante não confundir as duas coisas:
//
//   · `frontend/api-caminho-relativo.test.ts` é a defesa REAL. Ele exercita
//     todas as funções exportadas daqui, reproduz a recusa do resolver do
//     shell e afere as URLs que efetivamente chegam ao `api()` — inclusive as
//     de ramos com query, e inclusive quando a função engole o próprio erro.
//   · O compilador defende só UM caso: escrever `${APP}` sem declarar `APP`
//     vira `TS2304`. Ele NÃO impede redeclarar a constante nem escrever o
//     prefixo à mão numa string — `api(url: string)` aceita qualquer string, e
//     o TypeScript não inspeciona o conteúdo de um literal.
//
// A distinção está escrita porque a primeira versão deste comentário afirmava
// que "repor a constante é erro de compilação". Era falso, e uma frase falsa e
// plausível é pior que nenhuma: ela desincentiva a conferência.
//
// As duas exceções legítimas:
//   · `api('/shell/apps/...')`       — `shell` é namespace cross-app, sem injeção;
//   · `fetch('/api/dados/viabilidade/...')` — fetch nativo, caminho absoluto.
//
// A fonte das duas é o código do resolver no monorepo, NÃO o bundle do SDK que esta
// app fixa: `SEGMENTOS_CROSS_APP` não aparece em lugar nenhum do bundle.

import type { SecaoDataRoom } from './documento-regras.js';
import { conferirResposta, erroDoEnvio, traduzirErro, type TipoPedido } from './erro-api.js';

// Sem `api`: pedido ao servidor sai por `chamar`, abaixo, e o compilador recusa o resto.
interface UrbiVersoApp {
  usuario(): { id: number; nome: string; email: string; tipo: string; avatar_url: string };
  /** `carregado: false` = o nível ainda não chegou; a chegada e a mudança vêm em `urbi:contexto-app`, no `window`. */
  contexto(): { nivel: string | null; roles: string[]; carregado?: boolean };
  navegar(rota: string): void;
  notificar(mensagem: string, tipo?: 'info' | 'sucesso' | 'erro' | 'alerta'): void;
  subRota(): string;
  href(sub: string): string;
  navegarSub(sub: string): void;
  escutarRota(cb: (subRota: string) => void): () => void;
  // Diálogo sim/não do shell (SDK `OpcoesConfirmar`). Piso: sdk_min 86 e
  // shell_min 0.56.18, que o manifesto já atende.
  confirmar(opcoes: string | {
    mensagem?: string; titulo?: string; rotuloConfirmar?: string; rotuloCancelar?: string; perigo?: boolean;
  }): Promise<boolean>;
}

declare global {
  // eslint-disable-next-line no-var
  var urbiVerso: UrbiVersoApp;
}

export const urbiVerso = globalThis.urbiVerso;

/**
 * O ponto único de saída: todo pedido ao servidor passa por aqui (ou por `enviarArquivo`), e é aqui que
 * a falha do navegador vira frase em português, uma vez só (`erro-api.ts`). Quem trava é `erro-api.test.ts`.
 */
async function chamar(caminho: string, opcoes?: RequestInit): Promise<any> {
  const metodo = (opcoes?.method ?? 'GET').toUpperCase();
  const tipo: TipoPedido = metodo === 'GET' || metodo === 'HEAD' ? 'leitura' : 'escrita';
  let pedido: Promise<any>;
  try {
    pedido = (urbiVerso as unknown as { api(c: string, o?: RequestInit): Promise<any> }).api(caminho, opcoes);
  } catch (e) {
    // Falhou antes de o pedido sair: é defeito, nunca queda de internet, e nada chegou ao servidor.
    throw traduzirErro(e, 'leitura', { saiu: false });
  }
  try {
    return conferirResposta(await pedido);
  } catch (e) {
    // Pedido cancelado pela própria tela: segue como veio.
    throw opcoes?.signal?.aborted ? e : traduzirErro(e, tipo);
  }
}

/** Upload provisório da API de dados. É `fetch` nativo (caminho absoluto), com o erro na mesma forma do `api()`. */
async function enviarArquivo(caminho: string, file: File): Promise<{ upload_id: number }> {
  const fd = new FormData();
  fd.append('file', file);
  try {
    const res = await fetch(caminho, { method: 'POST', body: fd, credentials: 'same-origin' });
    const corpo = await res.json().catch((e) => { if (res.ok === false) return null; throw e; });
    if (res.ok === false || corpo?.erro) throw erroDoEnvio(res.status, corpo);
    return conferirResposta(corpo);
  } catch (e) {
    throw traduzirErro(e, 'envio');
  }
}

// #860: toda remoção de DENTRO de um estudo é `PATCH …/remover`, nunca DELETE. O shell
// só deixa `admin` usar DELETE em rota de app (SDK, permissoes.md § Contrato uniforme
// método→nível), e o editor precisa remover o que cria. DELETE fica só nos cadastros
// globais (benchmarks, curvas, regiões), que são do admin de qualquer jeito. A trava é
// `frontend/remover-por-patch.test.ts`.
// ── Estudos ──
export function listarEstudos(filtros: { tipo_empreendimento?: string; status?: string } = {}): Promise<any> {
  const qs = new URLSearchParams();
  if (filtros.tipo_empreendimento) qs.set('tipo_empreendimento', filtros.tipo_empreendimento);
  if (filtros.status) qs.set('status', filtros.status);
  const sufixo = qs.toString() ? `?${qs}` : '';
  return chamar(`/estudos${sufixo}`);
}

export function criarEstudo(dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos`, { method: 'POST', body: JSON.stringify(dados) });
}

export function buscarEstudo(id: number): Promise<any> {
  return chamar(`/estudos/${id}`);
}

// `signal` (opcional) liga o PATCH a um AbortController — permite cancelar uma
// requisição pendente quando outra mais nova a substitui, evitando que a resposta
// antiga chegue depois e sobrescreva o valor atual do campo (#87). Chamadas sem
// o argumento seguem idênticas (signal = undefined ⇒ fetch sem aborto).
export function atualizarEstudo(id: number, dados: Record<string, any>, signal?: AbortSignal): Promise<any> {
  return chamar(`/estudos/${id}`, { method: 'PATCH', body: JSON.stringify(dados), signal });
}

export function removerEstudo(id: number): Promise<any> {
  return chamar(`/estudos/${id}/remover`, { method: 'PATCH' });
}

export function duplicarEstudo(id: number): Promise<any> {
  return chamar(`/estudos/${id}/duplicar`, { method: 'POST' });
}

/** Cria um estudo Avançado novo a partir de um Preliminar. Responde `{ estudo, relatorio }`. */
export function derivarAvancado(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/derivar-avancado`, { method: 'POST' });
}

export function transicaoStatus(id: number, status: string): Promise<any> {
  return chamar(`/estudos/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
}

// ── Membros ──
export function listarMembros(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/membros`);
}
export function adicionarMembro(estudoId: number, usuarioId: number, funcao: string): Promise<any> {
  return chamar(`/estudos/${estudoId}/membros`, {
    method: 'POST', body: JSON.stringify({ usuario_id: usuarioId, funcao }),
  });
}
export function alterarFuncaoMembro(estudoId: number, usuarioId: number, funcao: string): Promise<any> {
  return chamar(`/estudos/${estudoId}/membros/${usuarioId}`, {
    method: 'PATCH', body: JSON.stringify({ funcao }),
  });
}
export function removerMembro(estudoId: number, usuarioId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/membros/${usuarioId}/remover`, { method: 'PATCH' });
}

// ── Imóveis ──
export function listarImoveis(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/imoveis`);
}
export function vincularImovel(estudoId: number, imovelNucleoId: number, tipoImovel?: string): Promise<any> {
  return chamar(`/estudos/${estudoId}/imoveis`, {
    method: 'POST', body: JSON.stringify({ imovel_nucleo_id: imovelNucleoId, tipo_imovel: tipoImovel }),
  });
}
export function desvincularImovel(estudoId: number, vinculoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/imoveis/${vinculoId}/remover`, { method: 'PATCH' });
}

// ── Benchmarks ──
export function listarBenchmarks(tipo?: string): Promise<any> {
  const sufixo = tipo ? `?tipo_empreendimento=${tipo}` : '';
  return chamar(`/benchmarks${sufixo}`);
}
export function criarBenchmark(dados: Record<string, any>): Promise<any> {
  return chamar(`/benchmarks`, { method: 'POST', body: JSON.stringify(dados) });
}
export function atualizarBenchmark(id: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/benchmarks/${id}`, { method: 'PATCH', body: JSON.stringify(dados) });
}
export function removerBenchmark(id: number): Promise<any> {
  return chamar(`/benchmarks/${id}`, { method: 'DELETE' });
}
/** Semeia os indicadores padrão que faltam; com `campos`, só esses (#971). */
export function semearBenchmarks(campos?: string[]): Promise<any> {
  return chamar(`/benchmarks/semear`, campos
    ? { method: 'POST', body: JSON.stringify({ campos }) }
    : { method: 'POST' });
}

// ── Config ──
export function buscarConfig(): Promise<any> {
  return chamar(`/config`);
}

// ── Avançado: parâmetros globais e cronograma ──
export function buscarParametrosAvancado(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/parametros`);
}
export function atualizarParametrosAvancado(estudoId: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/parametros`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function buscarCronogramaAvancado(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/cronograma`);
}
/**
 * #252: salva vários eventos numa única chamada — uma reancoragem só. O
 * endpoint de UM evento (`PATCH .../cronograma/:evento`) foi removido junto
 * com esta função: a UI passou a usar só o lote (mesmo com 1 evento só), e
 * "UI e API andam sempre juntas" — endpoint sem tela que o chame é dívida.
 */
export function atualizarCronogramaLote(estudoId: number, eventos: Record<string, Record<string, any>>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/cronograma`, {
    method: 'PATCH', body: JSON.stringify({ eventos }),
  });
}

// ── Avançado: curvas de distribuição (globais) ──
/** `comUso` pede `estudos_em_uso` em cada curva (só a aba Curvas do Painel mostra o número). */
export function listarCurvas(comUso = false): Promise<any> {
  return chamar(`/avancado/curvas${comUso ? '?com_uso=1' : ''}`);
}
export function criarCurva(dados: Record<string, any>): Promise<any> {
  return chamar(`/avancado/curvas`, { method: 'POST', body: JSON.stringify(dados) });
}
export function atualizarCurva(id: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/avancado/curvas/${id}`, { method: 'PATCH', body: JSON.stringify(dados) });
}
export function removerCurva(id: number): Promise<any> {
  return chamar(`/avancado/curvas/${id}`, { method: 'DELETE' });
}
export function semearCurvas(): Promise<any> {
  return chamar(`/avancado/curvas/semear`, { method: 'POST' });
}

// ── Avançado: receitas no formato do motor (fases + alocações joinadas) ──
// Usado por tela-fluxo-ver / gráficos / exportar (cada fase = uma linha de receita).
export function listarReceitasAvancado(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/receitas`);
}

// ── Preliminar: catálogo de Produtos (#315) ──
export function listarProdutosPreliminar(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/preliminar/produtos`);
}
export function criarProdutoPreliminar(estudoId: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/preliminar/produtos`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarProdutoPreliminar(estudoId: number, pid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/preliminar/produtos/${pid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerProdutoPreliminar(estudoId: number, pid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/preliminar/produtos/${pid}/remover`, { method: 'PATCH' });
}

// ── Avançado: catálogo de Tipologias (nível estudo — Lote 6 · #19) ──
export function listarTipologiasCatalogo(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/tipologias`);
}
export function criarTipologia(estudoId: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/tipologias`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarTipologia(estudoId: number, tid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/tipologias/${tid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerTipologia(estudoId: number, tid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/tipologias/${tid}/remover`, { method: 'PATCH' });
}

// ── Avançado: Fases (Absorção/Fluxo por fase — Lote 6 · #21) ──
// `tipo` separa as fases do Cronograma (`cronograma`, marcadores do gantt) das
// fases de Receitas (`receita`, donas de Absorção/Fluxo de Pagamento/Alocações)
// — #168: antes as duas telas faziam CRUD na mesma lista sem discriminador.
export function listarFasesAvancado(estudoId: number, tipo?: 'cronograma' | 'receita'): Promise<any> {
  const sufixo = tipo ? `?tipo=${tipo}` : '';
  return chamar(`/estudos/${estudoId}/avancado/fases${sufixo}`);
}
export function criarFaseAvancado(estudoId: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/fases`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarFaseAvancado(estudoId: number, fid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/fases/${fid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerFaseAvancado(estudoId: number, fid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/fases/${fid}/remover`, { method: 'PATCH' });
}

// ── Avançado: Alocações de venda (tipologia → fase — Lote 6 · #19) ──
export function criarAlocacao(estudoId: number, fid: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/fases/${fid}/alocacoes`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarAlocacao(estudoId: number, fid: number, aid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/fases/${fid}/alocacoes/${aid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerAlocacao(estudoId: number, fid: number, aid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/fases/${fid}/alocacoes/${aid}/remover`, { method: 'PATCH' });
}

// ── Avançado: linhas de custo ──
export function listarCustosAvancado(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/custos`);
}
export function criarCustoAvancado(estudoId: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/custos`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarCustoAvancado(estudoId: number, cid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/custos/${cid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerCustoAvancado(estudoId: number, cid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/custos/${cid}/remover`, { method: 'PATCH' });
}

// ── Avançado: Funding — operações (#355, substitui o Capital Stack) ──
export function listarFundingOperacoes(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/funding`);
}
export function criarFundingOperacao(estudoId: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/funding`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarFundingOperacao(estudoId: number, oid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/funding/${oid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerFundingOperacao(estudoId: number, oid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/funding/${oid}/remover`, { method: 'PATCH' });
}

// ── Avançado: Cenários salvos (Etapa 8 · #56) ──
// Cada cenário guarda um par de deltas percentuais (preço de venda, custo de
// obra); o motor reaplica-os (aplicarCenario) ao recalcular o fluxo.
export function listarCenarios(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/cenarios`);
}
export function criarCenario(estudoId: number, dados: Record<string, any> = {}): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/cenarios`, {
    method: 'POST', body: JSON.stringify(dados),
  });
}
export function atualizarCenario(estudoId: number, cid: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/cenarios/${cid}`, {
    method: 'PATCH', body: JSON.stringify(dados),
  });
}
export function removerCenario(estudoId: number, cid: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/avancado/cenarios/${cid}/remover`, { method: 'PATCH' });
}

// ── Módulo imobiliário (glebas/lotes/imóveis/parcelamentos) ──
// A tela lê o módulo pelas rotas do próprio app (`/terrenos/*`), que buscam no módulo pelo
// servidor (`backend/rotas/terrenos-imobiliario.ts`) e devolvem o corpo dele. Loteamento usa
// glebas; Incorporação usa lotes. Só leitura.
//
// Resposta de erro sempre LANÇA: os consumidores leem `dados ?? []`, e um `{ erro: true }`
// resolvido viraria lista vazia — "nenhum lote" no lugar de "sem permissão".
async function terrenos(caminho: string): Promise<any> {
  const r = await chamar(`/terrenos${caminho}`);
  if (r?.erro) throw new Error(r.mensagem || 'Módulo imobiliário indisponível');
  return r;
}
export function listarGlebasNucleo(busca = '', pagina = 1, porPagina = 100): Promise<any> {
  const qs = new URLSearchParams({ por_pagina: String(porPagina), pagina: String(pagina) });
  if (busca) qs.set('busca', busca);
  return terrenos(`/glebas?${qs}`);
}
export function listarLotesNucleo(busca = '', pagina = 1, porPagina = 100): Promise<any> {
  const qs = new URLSearchParams({ por_pagina: String(porPagina), pagina: String(pagina) });
  if (busca) qs.set('busca', busca);
  return terrenos(`/lotes?${qs}`);
}
// Parcelamentos — usado para descobrir quais parcelamentos ficam FORA do
// seletor de lotes da Incorporação e da aba Terrenos do Painel (esta só pelo
// critério de regularização): os de regularização fundiária
// (`regularizacao=true`) e os vinculados a setor habitacional
// (`setor_habitacional_id` preenchido) — os dois critérios da #746. Não há
// filtro server-side por essas colunas no Núcleo hoje (camposFiltro de `lotes`
// não faz join até `parcelamentos`), daí resolver o conjunto de ids aqui e
// filtrar no cliente.
export function listarParcelamentosNucleo(pagina = 1, porPagina = 200): Promise<any> {
  const qs = new URLSearchParams({ por_pagina: String(porPagina), pagina: String(pagina) });
  return terrenos(`/parcelamentos?${qs}`);
}
export function buscarImovelNucleo(id: number): Promise<any> {
  return terrenos(`/imoveis/${id}`);
}

// ── Cadastro do terreno no app (aba Terrenos do Painel) ──
// Cidade, UF e localização (lote e gleba) e os parâmetros urbanísticos (lote), guardados no schema do app e
// ligados ao imóvel do módulo imobiliário pelo id dele (único). Nada é escrito no módulo.
/** Todos os cadastros; com `imoveis`, só os desses ids (até 200 por chamada; a lista vai separada por vírgula). */
export function listarLoteParametros(imoveis?: number[]): Promise<any> {
  return chamar(imoveis ? `/lote-parametros?imoveis=${imoveis}` : `/lote-parametros`);
}
export function salvarLoteParametros(imovelId: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/lote-parametros/${imovelId}`, { method: 'PUT', body: JSON.stringify(dados) });
}
export function importarLoteParametros(itens: Record<string, any>[]): Promise<any> {
  return chamar(`/lote-parametros/importar`, { method: 'POST', body: JSON.stringify({ itens }) });
}

// ── Situação do terreno (`frontend/terrenos-situacao.ts`) ──
export function listarSituacoesTerrenos(): Promise<any> {
  return chamar(`/imoveis/situacao`);
}
export function marcarSituacaoTerreno(tipo: string, imovelId: number, dados: { situacao: string; observacao: string }): Promise<any> {
  return chamar(`/imoveis/situacao/${tipo}/${imovelId}`, { method: 'PUT', body: JSON.stringify(dados) });
}
export function voltarSituacaoAoAutomatico(tipo: string, imovelId: number): Promise<any> {
  return chamar(`/imoveis/situacao/${tipo}/${imovelId}/remover`, { method: 'PATCH' });
}

// ── Apelo Comercial (IA) ──
export function buscarApelo(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/apelo-comercial`);
}

// ── Análise de Mercado (#199) ──
// Snapshot de MERCADO do estudo. `{ analise: null }` é resposta normal: o
// estudo existe e nunca rodou a análise. Quem preenche é a rota de IA (#200).
export function buscarAnaliseMercado(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/analise-mercado`);
}
// Roda a análise de IA (#200). Sob demanda — nunca por carga de tela. `projeto`
// leva os números já derivados na tela, que entram só como contexto do prompt.
export function rodarAnaliseMercado(estudoId: number, projeto: Record<string, any>): Promise<any> {
  return chamar(`/estudos/${estudoId}/analise-mercado`, {
    method: 'POST', body: JSON.stringify({ projeto }),
  });
}
/** "Coletar agora" (#1120): a coleta da rotina diária, só para a região do estudo. */
export function coletarMercadoAgora(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/analise-mercado/coletar`, { method: 'POST' });
}
export function definirRegiaoMercado(estudoId: number, regiaoId: number | null): Promise<any> {
  return chamar(`/estudos/${estudoId}/analise-mercado/regiao`, {
    method: 'PATCH', body: JSON.stringify({ regiao_mercado_id: regiaoId }),
  });
}

// ── Regiões monitoradas (#200) — registro global, coletadas diariamente ──
export function listarRegioesMercado(): Promise<any> {
  return chamar(`/mercado/regioes`);
}
export function lerColetasRecentesMercado(): Promise<any> {
  return chamar(`/mercado/coletas-recentes`);
}
export function criarRegiaoMercado(dados: Record<string, any>): Promise<any> {
  return chamar(`/mercado/regioes`, { method: 'POST', body: JSON.stringify(dados) });
}
export function atualizarRegiaoMercado(id: number, dados: Record<string, any>): Promise<any> {
  return chamar(`/mercado/regioes/${id}`, { method: 'PATCH', body: JSON.stringify(dados) });
}
export function removerRegiaoMercado(id: number): Promise<any> {
  return chamar(`/mercado/regioes/${id}`, { method: 'DELETE' });
}
export function listarColetasMercado(regiaoId: number): Promise<any> {
  return chamar(`/mercado/regioes/${regiaoId}/coletas`);
}
export function uploadDocumentoApelo(file: File): Promise<{ upload_id: number }> {
  return enviarArquivo('/api/dados/viabilidade/apelo_comercial_documentos/__upload?coluna=documento', file);
}
export function anexarDocumentoApelo(estudoId: number, dados: { upload_id?: number; tipo_dado?: string; texto_adicional?: string; nome_arquivo?: string }): Promise<any> {
  return chamar(`/estudos/${estudoId}/apelo-comercial/documentos`, { method: 'POST', body: JSON.stringify(dados) });
}
export function removerDocumentoApelo(estudoId: number, docId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/apelo-comercial/documentos/${docId}/remover`, { method: 'PATCH' });
}
export function analisarApelo(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/apelo-comercial`, { method: 'POST' });
}

// ── Documentos do estudo: itens do Data room (arquivo ou link) e imagem principal ──
export function listarDocumentosEmpreendimento(estudoId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/empreendimento/documentos`);
}
export function uploadDocumentoEmpreendimento(file: File): Promise<{ upload_id: number }> {
  return enviarArquivo('/api/dados/viabilidade/estudo_documentos/__upload?coluna=documento', file);
}
/** Cria um item do Data room: arquivo (`upload_id`) ou link, um dos dois. */
export function anexarDocumentoEmpreendimento(estudoId: number, dados: {
  secao: SecaoDataRoom; nome: string; upload_id?: number; link?: string; categoria?: string; nome_arquivo?: string;
}): Promise<any> {
  return chamar(`/estudos/${estudoId}/empreendimento/documentos`, { method: 'POST', body: JSON.stringify(dados) });
}
export function editarDocumentoEmpreendimento(estudoId: number, docId: number, dados: {
  nome?: string; secao?: SecaoDataRoom; imagem_principal?: boolean;
}): Promise<any> {
  return chamar(`/estudos/${estudoId}/empreendimento/documentos/${docId}`, { method: 'PATCH', body: JSON.stringify(dados) });
}
export function removerDocumentoEmpreendimento(estudoId: number, docId: number): Promise<any> {
  return chamar(`/estudos/${estudoId}/empreendimento/documentos/${docId}/remover`, { method: 'PATCH' });
}

// ── Usuários (para gestão de membros) ──
export async function listarUsuarios(): Promise<any[]> {
  const res = await chamar('/shell/apps/viabilidade/roles/usuarios');
  const usuarios = Array.isArray(res) ? res : (res?.usuarios || []);
  return [...usuarios].sort((a, b) =>
    (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR', { sensitivity: 'base' }));
}

// ── Empresas: o agrupamento de estudos do consolidado ──
export function listarEmpresas(): Promise<any> {
  return chamar(`/empresas`);
}
export function criarEmpresa(dados: { nome: string; descricao?: string }): Promise<any> {
  return chamar(`/empresas`, { method: 'POST', body: JSON.stringify(dados) });
}
export function atualizarEmpresa(id: number, dados: { nome?: string; descricao?: string }): Promise<any> {
  return chamar(`/empresas/${id}`, { method: 'PATCH', body: JSON.stringify(dados) });
}
/** Exclui a Empresa e devolve quantos estudos ficaram sem ela. PATCH: `DELETE` a plataforma só deixa para admin. */
export function removerEmpresa(id: number): Promise<any> {
  return chamar(`/empresas/${id}/remover`, { method: 'PATCH' });
}
/** Aloca o estudo na Empresa; `null` tira o estudo da Empresa em que ele está. */
export function alocarEstudoEmpresa(estudoId: number, empresaId: number | null): Promise<any> {
  return chamar(`/estudos/${estudoId}/empresa`, { method: 'PUT', body: JSON.stringify({ empresa_id: empresaId }) });
}

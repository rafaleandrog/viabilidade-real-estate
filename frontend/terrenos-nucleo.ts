// Aba Terrenos do Painel: glebas, todas; lotes, todos que NÃO são de regularização fundiária.
//
// Um lote não carrega o tipo do parcelamento — herda via `parcelamento_id` →
// `parcelamentos.regularizacao` (booleano do módulo imobiliário). O módulo não filtra lote
// por essa coluna no servidor, então a lista inteira é trazida e o corte acontece aqui.
// Lote sem parcelamento não é regularização: entra.
//
// FAIL-CLOSED: sem o conjunto de parcelamentos de regularização (flag de leitura de
// `parcelamentos` ausente, erro de rede) NENHUM lote passa. Sem saber quais são de
// regularização, mostrar todos exibiria justamente os lotes que a regra manda esconder.

import { normalizarTexto } from './lote-parametros.js';

/** `regularizacao` vem como booleano; aceita também `1` e `'true'` por tolerância de serialização. */
function ehRegularizacao(p: any): boolean {
  const v = p?.regularizacao;
  return v === true || v === 1 || v === 'true';
}

/** Ids dos parcelamentos marcados como regularização fundiária. */
export function idsParcelamentosRegularizacao(parcelamentos: any[]): Set<number> {
  const ids = new Set<number>();
  for (const p of parcelamentos) {
    if (ehRegularizacao(p) && p?.id != null) ids.add(Number(p.id));
  }
  return ids;
}

/**
 * Lote só entra se o parcelamento dele NÃO for de regularização; `null` (conjunto não resolvido)
 * não deixa passar nenhum. Lote sem `parcelamento_id` entra.
 */
export function loteForaDaRegularizacao(lote: any, idsRegularizacao: Set<number> | null): boolean {
  if (!idsRegularizacao) return false;
  if (lote?.parcelamento_id == null) return true;
  return !idsRegularizacao.has(Number(lote.parcelamento_id));
}

const TETO_PAGINAS = 500; // guarda contra laço infinito se o Núcleo ignorar `pagina`.

/**
 * Pagina em laço — o Núcleo não tem "trazer tudo" (`node_modules/@urbiverso/sdk/docs/nucleo.md`
 * § Paginação). Com `paginas` na resposta, ele manda: um teto de servidor menor que `porPagina`
 * (o `por_pagina` acima do máximo é clampeado sem erro) devolve páginas curtas e NÃO encerra a
 * coleta. Sem `paginas`, cai na regra "página incompleta termina"; página vazia sempre termina.
 */
export async function coletarPaginas(
  buscar: (pagina: number) => Promise<any>,
  porPagina: number,
): Promise<any[]> {
  const todos: any[] = [];
  for (let pagina = 1; pagina <= TETO_PAGINAS; pagina++) {
    const res = await buscar(pagina);
    // Resposta de erro (`{ erro: true }`) ou sem lista não é página vazia: tratá-la assim encerraria a
    // coleta "com sucesso". Numa varredura de parcelamentos isso viraria conjunto de regularização vazio e
    // mostraria lotes que a regra fail-closed manda esconder.
    if (res?.erro || !Array.isArray(res?.dados)) {
      throw new Error(res?.mensagem || 'resposta inesperada do Núcleo');
    }
    const dados: any[] = res.dados;
    todos.push(...dados);
    if (dados.length === 0) return todos;
    const totalPaginas = Number(res?.paginas);
    if (totalPaginas > 0 ? pagina >= totalPaginas : dados.length < porPagina) return todos;
  }
  // Chegou ao teto sem ver a última página: lista parcial NÃO é devolvida. Truncar a varredura de
  // parcelamentos faria lotes de parcelamento de regularização (que ficou de fora) aparecerem.
  throw new Error(`a listagem passou de ${TETO_PAGINAS} páginas e foi recusada por estar incompleta`);
}

/**
 * Linhas da aba Terrenos pelo tipo ('' = todos) e pela busca, sem acento nem caixa: nome, rua, número, quadra e
 * conjunto do módulo, e cidade, UF e localização do cadastro do app (`cadastros`, por id do imóvel).
 */
export function filtrarTerrenos(terrenos: any[], tipo: string, busca: string, cadastros: Map<number, any>): any[] {
  const termo = normalizarTexto(busca);
  const doApp = (t: any): unknown[] => { const c = cadastros.get(Number(t.id)); return [c?.cidade, c?.uf, c?.localizacao]; };
  return terrenos.filter((t) => (!tipo || t._tipo === tipo) && (!termo
    || normalizarTexto([t.id_legivel || `#${t.id}`, t.nome, t.rua, t.numero_lote, t.quadra, t.conjunto, ...doApp(t)]
      .filter((v) => v != null).join(' ')).includes(termo)));
}

/**
 * Estudos vinculados a este terreno: os que têm, em `imoveis`, o id do imóvel com o mesmo tipo. O terreno
 * digitado à mão no estudo (nome e área) não é vínculo, mesmo que o nome coincida.
 */
export function estudosDoTerreno(estudos: any[], terreno: { id: number; _tipo: string }): any[] {
  return estudos.filter((e) => (e.imoveis ?? []).some((v: any) => Number(v.imovel_nucleo_id) === Number(terreno.id)
    && (v.tipo_imovel == null || v.tipo_imovel === terreno._tipo)));
}

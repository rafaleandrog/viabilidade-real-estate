// `req.dados` em memória, com os verbos que o backend do app usa (buscar,
// listar, varrerTudo, criar, atualizar, atualizarSe, atualizarVarios, existe,
// remover, deletar, criarOuAtualizar, transaction). Só para o smoke de celular (`rodar.mjs`):
// não reproduz SQL, RLS, tipos de coluna nem paginação real — o suficiente para
// o app montar as telas com dados coerentes. Não use como referência do
// contrato de `req.dados`; a fonte é o bundle do SDK (`docs/banco-de-dados.md`).

export function criarDados() {
  const db = new Map();
  let proximoId = 1;
  const tabela = (t) => { if (!db.has(t)) db.set(t, []); return db.get(t); };

  // DSL de filtros: igualdade, array vira IN, e os operadores `[nulo]`,
  // `[neq]`, `[gte]`, `[lte]`, `[gt]`, `[lt]`.
  const casa = (linha, filtros) => {
    if (!filtros) return true;
    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor === undefined) continue;
      const m = /^(\w+)\[(\w+)\]$/.exec(chave);
      const coluna = m ? m[1] : chave;
      const op = m ? m[2] : 'eq';
      const v = linha[coluna];
      if (op === 'nulo') { if ((v == null) !== (String(valor) === 'true')) return false; continue; }
      if (op === 'neq') { if (String(v) === String(valor)) return false; continue; }
      if (op === 'gte') { if (!(v >= valor)) return false; continue; }
      if (op === 'lte') { if (!(v <= valor)) return false; continue; }
      if (op === 'gt') { if (!(v > valor)) return false; continue; }
      if (op === 'lt') { if (!(v < valor)) return false; continue; }
      if (Array.isArray(valor)) { if (!valor.map(String).includes(String(v))) return false; continue; }
      if (String(v) !== String(valor)) return false;
    }
    return true;
  };
  const vivas = (t, o = {}) => tabela(t).filter((l) => (o.removidos ? true : !l.removido_em) && casa(l, o.filtros));
  const porId = (t, id) => tabela(t).find((l) => String(l.id) === String(id));

  const api = {
    async buscar(t, id) { const l = porId(t, id); return l && !l.removido_em ? { ...l } : null; },
    async listar(t, o = {}) {
      const todas = vivas(t, o);
      const porPagina = o.por_pagina ?? 50;
      const pagina = o.pagina ?? 1;
      return {
        dados: todas.slice((pagina - 1) * porPagina, pagina * porPagina).map((l) => ({ ...l })),
        total: todas.length, pagina, paginas: Math.ceil(todas.length / porPagina),
      };
    },
    async varrerTudo(t, o = {}) { return vivas(t, o).sort((a, b) => a.id - b.id).map((l) => ({ ...l })); },
    async criar(t, valores) {
      const agora = new Date().toISOString();
      const l = { id: proximoId++, criado_em: agora, atualizado_em: agora, removido_em: null, ...valores };
      tabela(t).push(l);
      return { ...l };
    },
    async atualizar(t, id, valores) {
      const l = porId(t, id); if (!l) return null;
      Object.assign(l, valores, { atualizado_em: new Date().toISOString() });
      return { ...l };
    },
    async atualizarSe(t, id, valores, condicoes) {
      const l = porId(t, id); if (!l || !casa(l, condicoes)) return null;
      Object.assign(l, valores);
      return { ...l };
    },
    async atualizarVarios(t, o, valores) { const ls = vivas(t, o); ls.forEach((l) => Object.assign(l, valores)); return ls.length; },
    async existe(t, filtros) { return vivas(t, { filtros }).length > 0; },
    async remover(t, id, por) {
      const l = porId(t, id); if (!l) return null;
      l.removido_em = new Date().toISOString(); l.removido_por_id = por;
      return { ...l };
    },
    async deletar(t, id) {
      const ls = tabela(t); const i = ls.findIndex((l) => String(l.id) === String(id));
      return i < 0 ? null : ls.splice(i, 1)[0];
    },
    async criarOuAtualizar(t, chave, valores) {
      const l = tabela(t).find((x) => chave.every((c) => String(x[c]) === String(valores[c])));
      return l ? api.atualizar(t, l.id, { ...valores, removido_em: null }) : api.criar(t, valores);
    },
    async transaction(fn) { return fn(api); },
  };
  return api;
}

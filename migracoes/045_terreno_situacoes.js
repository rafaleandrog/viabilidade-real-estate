// 045_terreno_situacoes.js — a situação dos terrenos já citados por estudos.
//
// A tabela `terreno_situacoes` nasce do `schema.json`; aqui só entram as linhas dos vínculos que já
// existem em `estudo_imoveis`. A regra é a de `backend/terreno-situacao.ts`, copiada porque a
// migração não importa código do app (um teste compara as duas):
//   - `comprometido`: há estudo aprovado que cita o terreno;
//   - `em_estudo`: há estudo em rascunho ou em análise;
//   - reprovado, arquivado e excluído não contam. Terreno sem linha é livre.
//
// Idempotente: terreno que já tem linha, manual ou automática, não é tocado. Instalação virgem não
// executa esta função, e não há o que criar nela.

export default async function ({ dados }) {
  const estudos = new Map((await dados.varrerTudo('estudos')).map((e) => [Number(e.id), e]));
  const chave = (tipo, id) => `${tipo}:${id}`;
  const existentes = new Set((await dados.varrerTudo('terreno_situacoes'))
    .map((s) => chave(s.tipo_imovel, Number(s.imovel_nucleo_id))));

  const novas = new Map();
  for (const v of await dados.varrerTudo('estudo_imoveis')) {
    const estudo = estudos.get(Number(v.estudo_id));
    const id = Number(v.imovel_nucleo_id);
    if (!estudo || !Number.isInteger(id)) continue;
    const situacao = estudo.status === 'aprovado' ? 'comprometido'
      : estudo.status === 'rascunho' || estudo.status === 'em_analise' ? 'em_estudo' : null;
    if (!situacao) continue;
    // Vínculo antigo sem tipo: o que o empreendimento exige.
    const tipo = v.tipo_imovel ?? (estudo.tipo_empreendimento === 'loteamento' ? 'gleba' : 'lote');
    const k = chave(tipo, id);
    if (existentes.has(k) || novas.get(k)?.situacao === 'comprometido') continue;
    novas.set(k, { tipo_imovel: tipo, imovel_nucleo_id: id, situacao, origem: 'automatica' });
  }
  for (const linha of novas.values()) await dados.criar('terreno_situacoes', linha);
}

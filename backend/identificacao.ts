import type { Request } from 'express';

// Geração do identificador interno do estudo (id_legivel §6.1): sigla, nome, UF e
// sequência, em slug. A sequência é numérica e incrementa por tipo_empreendimento.
// Ele não é o nome do estudo: o que as telas e exportações mostram é o `nome`
// (`nomeDoEstudo`, em `frontend/estudo-status.ts`).

const SIGLAS: Record<string, string> = {
  loteamento: 'LOT',
  incorporacao: 'INC',
};

/** Normaliza um texto para slug sem espaços/acentos/caracteres especiais. */
function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove diacríticos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export interface Identificacao {
  id_legivel: string;
  nome_exibicao: string;
  sequencia: number;
}

/** Limite da coluna `estudos.id_legivel` no schema.json. */
export const LIMITE_ID_LEGIVEL = 100;

/** Sigla do tipo de empreendimento (LOT/INC), com o mesmo fallback de sempre. */
export function siglaDoTipo(tipo_empreendimento: string): string {
  return SIGLAS[tipo_empreendimento] ?? tipo_empreendimento.slice(0, 3).toUpperCase();
}

/**
 * Calcula a próxima sequência para o tipo e monta o id_legivel.
 * `nome_exibicao` repete o `nome`: a coluna segue no schema e nenhuma tela a lê.
 * Considera estudos removidos (soft-delete) para não reusar sequência/id.
 */
export async function gerarIdentificacao(
  req: Request,
  params: { nome: string; tipo_empreendimento: string; uf?: string | null },
): Promise<Identificacao> {
  const { nome, tipo_empreendimento } = params;
  const uf = (params.uf ?? '').trim();
  const sigla = siglaDoTipo(tipo_empreendimento);

  const anteriores = await req.dados!.listar('estudos', {
    filtros: { tipo_empreendimento },
    ordenar: 'sequencia',
    ordem: 'desc',
    por_pagina: 1,
    removidos: 'incluir',
  });
  let sequencia = 1;
  if (anteriores.dados.length > 0 && anteriores.dados[0].sequencia != null) {
    sequencia = Number(anteriores.dados[0].sequencia) + 1;
  }
  const seqPad = String(sequencia).padStart(3, '0');

  // Só o trecho do nome é cortado: a sequência, que torna o identificador único, fica inteira.
  const montar = (doNome: string) => [slug(sigla), doNome, slug(uf), seqPad].filter((p) => p !== '').join('_');
  const doNome = slug(nome);
  const excesso = Math.max(0, montar(doNome).length - LIMITE_ID_LEGIVEL);
  const id_legivel = montar(doNome.slice(0, doNome.length - excesso));

  return { id_legivel, nome_exibicao: nome, sequencia };
}

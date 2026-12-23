import { Router, type Request, type Response } from 'express';
import { idDeRota } from './coercao-numerica.js';

export const rotasTerrenosImobiliario: ReturnType<typeof Router> = Router();

// Leitura de glebas, lotes, parcelamentos e imóveis do módulo imobiliário para as telas do
// app. A tela não chama o módulo direto: chama estas rotas, e elas buscam no módulo por
// `req.modulos.imobiliario.chamar`, com os gates do shell (nível na app, permissão declarada
// no manifesto e liberação do administrador). O corpo devolvido é o do módulo, sem mudança.

export type HelperImobiliario = {
  chamar(metodo: 'GET', caminho: string, opcoes?: { query?: Record<string, string> }): Promise<any>;
};

// Só estes parâmetros atravessam para o módulo.
const PARAMETROS = ['por_pagina', 'pagina', 'busca'] as const;

function erro(res: Response, http: number, codigo: string, mensagem: string) {
  res.status(http).json({ erro: true, codigo, mensagem });
}

async function repassar(req: Request, res: Response, caminho: string, comQuery: boolean): Promise<void> {
  const helper = req.modulos?.imobiliario as HelperImobiliario | undefined;
  if (!helper) {
    erro(res, 502, 'MODULO_INDISPONIVEL', 'Módulo imobiliário indisponível');
    return;
  }
  const query: Record<string, string> = {};
  if (comQuery) {
    for (const p of PARAMETROS) {
      const v = req.query[p];
      if (typeof v === 'string' && v !== '') query[p] = v;
    }
  }
  try {
    res.json(await helper.chamar('GET', caminho, { query }));
  } catch (e: any) {
    // O helper lança em resposta fora de 2xx, com `status` e `codigo`. A recusa do módulo
    // (403 sem permissão, 404) chega à tela como veio; falha dele vira 502.
    const status = Number(e?.status);
    if (Number.isInteger(status) && status >= 400 && status < 500) {
      erro(res, status, String(e?.codigo ?? 'MODULO_RECUSOU'), e?.message || 'O módulo imobiliário recusou a leitura');
      return;
    }
    console.error(`Erro ao ler o módulo imobiliário (${caminho}):`, e);
    erro(res, 502, 'MODULO_FALHOU', 'O módulo imobiliário não respondeu');
  }
}

export type LeituraImovel =
  | { ok: true; tipo: string }
  | { ok: false; http: number; codigo: string; mensagem: string };

/**
 * Confere no módulo que o imóvel existe e não foi removido, e de que tipo é. Falha fechada: sem helper, com
 * recusa ou com falha do módulo, quem chama não grava.
 */
export async function lerImovelNoModulo(helper: HelperImobiliario | undefined, id: number): Promise<LeituraImovel> {
  if (!helper) return { ok: false, http: 502, codigo: 'MODULO_INDISPONIVEL', mensagem: 'Módulo imobiliário indisponível; nada foi gravado' };
  const ausente: LeituraImovel = { ok: false, http: 404, codigo: 'IMOVEL_NAO_ENCONTRADO', mensagem: 'Este imóvel não existe mais no módulo imobiliário; nada foi gravado' };
  try {
    const imovel = await helper.chamar('GET', `/imoveis/${id}`);
    if (!imovel || Number(imovel.id) !== id) {
      return { ok: false, http: 502, codigo: 'MODULO_FALHOU', mensagem: 'O módulo imobiliário não respondeu; nada foi gravado' };
    }
    return imovel.removido_em ? ausente : { ok: true, tipo: String(imovel.tipo ?? '') };
  } catch (e: any) {
    const status = Number(e?.status);
    if (status === 404) return ausente;
    if (Number.isInteger(status) && status >= 400 && status < 500) {
      return { ok: false, http: status, codigo: String(e?.codigo ?? 'MODULO_RECUSOU'), mensagem: `${e?.message || 'O módulo imobiliário recusou a leitura'}; nada foi gravado` };
    }
    console.error(`Erro ao conferir o imóvel ${id} no módulo imobiliário:`, e);
    return { ok: false, http: 502, codigo: 'MODULO_FALHOU', mensagem: 'O módulo imobiliário não respondeu; nada foi gravado' };
  }
}

// GET /terrenos/glebas?busca=&pagina=&por_pagina=
rotasTerrenosImobiliario.get('/terrenos/glebas', (req: Request, res: Response) => repassar(req, res, '/glebas', true));

// GET /terrenos/lotes?busca=&pagina=&por_pagina=
rotasTerrenosImobiliario.get('/terrenos/lotes', (req: Request, res: Response) => repassar(req, res, '/lotes', true));

// GET /terrenos/parcelamentos?busca=&pagina=&por_pagina=
rotasTerrenosImobiliario.get('/terrenos/parcelamentos', (req: Request, res: Response) => repassar(req, res, '/parcelamentos', true));

// GET /terrenos/imoveis/:id — a área autoritativa do imóvel (gleba ou lote)
rotasTerrenosImobiliario.get('/terrenos/imoveis/:id', async (req: Request, res: Response) => {
  const id = idDeRota(req.params.id);
  if (isNaN(id)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
  await repassar(req, res, `/imoveis/${id}`, false);
});

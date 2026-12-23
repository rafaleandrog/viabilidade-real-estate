import { Router, type Request, type Response } from 'express';
import { idDeRota } from './coercao-numerica.js';

export const rotasTerrenosImobiliario: ReturnType<typeof Router> = Router();

// Leitura de glebas, lotes, parcelamentos e imóveis do módulo imobiliário para as telas do
// app. A tela não chama o módulo direto: chama estas rotas, e elas buscam no módulo por
// `req.modulos.imobiliario.chamar`, com os gates do shell (nível na app, permissão declarada
// no manifesto e liberação do administrador). O corpo devolvido é o do módulo, sem mudança.

type HelperImobiliario = {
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

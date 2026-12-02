import { Router, type Request, type Response } from 'express';
import { idDeRota } from './coercao-numerica.js';

export const rotasModuloImobiliario: ReturnType<typeof Router> = Router();

// Consulta ao módulo imobiliário (glebas, lotes, parcelamentos, imóvel por id) por DENTRO do
// servidor: `req.modulos.imobiliario.chamar`. A tela chama estas rotas da app, e não o mount
// `/api/viabilidade/modulos/imobiliario/…` (fechado a quem chama de fora). Só leitura.
// O corpo do módulo volta intacto, então o formato que a tela já consumia não muda.

type HelperChamar = {
  chamar(metodo: 'GET', caminho: string, opcoes?: { query?: Record<string, string> }): Promise<any>;
};

// Só estes parâmetros de query chegam ao módulo; o resto é descartado.
const QUERY_PERMITIDA = ['por_pagina', 'pagina', 'busca'] as const;

export function queryParaModulo(q: Request['query']): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const k of QUERY_PERMITIDA) {
    const v = q[k];
    if (typeof v === 'string' && v !== '') saida[k] = v;
  }
  return saida;
}

async function repassar(req: Request, res: Response, caminho: string, comQuery: boolean) {
  const helper = (req as any).modulos?.imobiliario as HelperChamar | undefined;
  if (!helper) {
    res.status(503).json({ erro: true, codigo: 'MODULO_INDISPONIVEL', mensagem: 'O módulo imobiliário não está disponível nesta instância.' });
    return;
  }
  try {
    const corpo = await helper.chamar('GET', caminho, comQuery ? { query: queryParaModulo(req.query) } : undefined);
    res.json(corpo);
  } catch (e: any) {
    const status = Number.isInteger(e?.status) && e.status >= 400 && e.status < 600 ? e.status : 500;
    res.status(status).json({ erro: true, codigo: e?.codigo ?? 'ERRO_MODULO', mensagem: e?.message ?? 'Falha ao consultar o módulo imobiliário.' });
  }
}

rotasModuloImobiliario.get('/imobiliario/glebas', (req, res) => repassar(req, res, '/glebas', true));
rotasModuloImobiliario.get('/imobiliario/lotes', (req, res) => repassar(req, res, '/lotes', true));
rotasModuloImobiliario.get('/imobiliario/parcelamentos', (req, res) => repassar(req, res, '/parcelamentos', true));
rotasModuloImobiliario.get('/imobiliario/imoveis/:id', (req, res) => {
  const id = idDeRota(req.params.id);
  if (Number.isNaN(id)) {
    res.status(400).json({ erro: true, codigo: 'ID_INVALIDO', mensagem: 'Id de imóvel inválido.' });
    return;
  }
  return repassar(req, res, `/imoveis/${id}`, false);
});

// Lê os imóveis vinculados a um estudo: cada um no módulo imobiliário, e o cadastro de todos no app.
// Nunca lança: o que não veio aparece na situação de cada imóvel.

import { indexarParametros } from './lote-parametros.js';
import { imovelDoTerreno, type ImovelDoTerreno } from './terreno-estudo.js';
import { buscarImovelNucleo, listarLoteParametros } from './viabilidade-api.js';

/** Máximo de imóveis por chamada do cadastro (`MAX_IMOVEIS_LEITURA`, no backend). */
const CADASTROS_POR_CHAMADA = 200;
const LEITURAS_POR_VEZ = 6;

/** Os cadastros por id do imóvel, ou `null` se alguma parte não veio: metade não passa por "sem cadastro". */
async function lerCadastros(ids: number[]): Promise<Map<number, any> | null> {
  const linhas: any[] = [];
  try {
    // A lista vazia é recusada pela rota, e aqui não gera chamada.
    for (let i = 0; i < ids.length; i += CADASTROS_POR_CHAMADA) {
      const r = await listarLoteParametros(ids.slice(i, i + CADASTROS_POR_CHAMADA));
      if (r?.erro || !Array.isArray(r?.dados)) return null;
      linhas.push(...r.dados);
    }
  } catch { return null; }
  return indexarParametros(linhas);
}

export async function lerImoveisDoTerreno(vinculos: any[]): Promise<ImovelDoTerreno[]> {
  const cadastros = lerCadastros([...new Set(vinculos.map((v) => Number(v.imovel_nucleo_id)))]);
  const lidos: { imovel: any; sumiu: boolean }[] = [];
  for (let i = 0; i < vinculos.length; i += LEITURAS_POR_VEZ) {
    lidos.push(...await Promise.all(vinculos.slice(i, i + LEITURAS_POR_VEZ).map(async (v) => {
      try {
        const imovel = await buscarImovelNucleo(Number(v.imovel_nucleo_id));
        return { imovel: imovel?.id != null ? imovel : null, sumiu: false };
      } catch (e: any) {
        return { imovel: null, sumiu: e?.status === 404 && e?.codigo !== 'ROTA_NAO_ENCONTRADA' };
      }
    })));
  }
  const mapa = await cadastros;
  return vinculos.map((v, i) => imovelDoTerreno(
    v, lidos[i].imovel, mapa ? mapa.get(Number(v.imovel_nucleo_id)) ?? null : undefined, lidos[i].sumiu,
  ));
}

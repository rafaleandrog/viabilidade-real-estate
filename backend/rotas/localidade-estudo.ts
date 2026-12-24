import { cidadeUf, terrenoReal } from '../../frontend/terreno-estudo.js';
import { cadastrosDosImoveis, type DadosParametros } from './lote-parametros.js';

// A localidade de um estudo para a Análise de mercado e o Apelo: a região monitorada; sem ela, onde fica
// o terreno; sem isso, a UF do estudo. A do terreno real é lida do cadastro pelo vínculo, nunca gravada.

/** Limite de `analise_mercado.localidade`. */
const LIMITE = 120;

type Dados = DadosParametros & { varrerTudo(tabela: string, opcoes: Record<string, any>): Promise<any[]> };

async function localDoTerreno(dados: Dados, estudo: any): Promise<string> {
  if (!terrenoReal(estudo)) {
    const cidade = String(estudo?.terreno_manual_cidade ?? '').trim();
    return cidade && cidadeUf({ cidade, uf: estudo.uf });
  }
  const vinculos = await dados.varrerTudo('estudo_imoveis', { filtros: { estudo_id: Number(estudo.id) } });
  const cadastros = await cadastrosDosImoveis(dados, vinculos.map((v) => Number(v.imovel_nucleo_id)));
  const locais = vinculos.map((v) => cadastros.get(Number(v.imovel_nucleo_id)))
    .map((c) => [String(c?.localizacao ?? '').trim(), cidadeUf(c)].filter(Boolean).join(', ')).filter(Boolean);
  return [...new Set(locais)].join('; ');
}

export async function localidadeDoEstudo(dados: unknown, estudo: any, regiao: any): Promise<string> {
  if (regiao) return cidadeUf({ cidade: regiao.nome, uf: regiao.uf }).slice(0, LIMITE);
  return ((await localDoTerreno(dados as Dados, estudo)) || String(estudo?.uf ?? '').trim()).slice(0, LIMITE);
}

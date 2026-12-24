import { createHash } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { coagirNumericosDeclarados, numeroEstrito } from './coercao-numerica.js';
import { lerImovelNoModulo, type HelperImobiliario } from './terrenos-imobiliario.js';

export const rotasLoteParametros: ReturnType<typeof Router> = Router();

// Cadastro do TERRENO no app, guardado no schema do app e ligado ao imóvel do módulo imobiliário SEM
// escrever nada no módulo. Vale para lote e gleba:
//   - localização (cidade, UF e bairro, setor ou endereço): lote e gleba;
//   - parâmetros urbanísticos (coeficiente mínimo e máximo, gabarito máximo, UOS, uso): só lote.
//
// O vínculo é o `imovel_nucleo_id` — o `id` do imóvel no módulo (o mesmo de `GET /imoveis/:id`) —,
// ÚNICO na tabela (`unicos` do schema). Lote e gleba são subtipos de `imoveis` e dividem a numeração,
// então o id sozinho identifica o terreno. Com os parâmetros vai um CARIMBO do lote no momento do cadastro
// (parcelamento, rua, número, quadra, conjunto, área): a tela o compara com o lote de hoje e acusa
// quando o vínculo deixou de ser confiável (lote removido, outra identificação, outro parcelamento).
// O carimbo é dos PARÂMETROS: gravar só a localização não o cria nem o altera.
//
// Leitura: qualquer usuário com acesso à app. Escrita: nível de app escrita+ (editor, aprovador).

const TEXTOS: Record<string, number> = {
  rua: 150, numero_lote: 30, quadra: 60, conjunto: 60, uos: 40, uso: 40, origem: 200,
  cidade: 100, uf: 2, localizacao: 200,
};
/** Localização do terreno: os únicos campos que valem também para gleba. */
export const CAMPOS_LOCALIZACAO = ['cidade', 'uf', 'localizacao'] as const;
const ehLocalizacao = (c: string): boolean => (CAMPOS_LOCALIZACAO as readonly string[]).includes(c);
export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const NUMEROS = ['parcelamento_id', 'area_m2', 'coef_minimo', 'coef_maximo', 'gabarito_maximo'] as const;
// Tetos das colunas do schema (DECIMAL(6,2), DECIMAL(8,2), DECIMAL(12,2), inteiro de 32 bits).
const TETOS: Record<string, number> = {
  coef_minimo: 9999.99, coef_maximo: 9999.99, gabarito_maximo: 999999.99, area_m2: 9999999999.99,
  parcelamento_id: 2147483647,
};
/** Campos de CARIMBO: identificam o lote no módulo no momento do cadastro. */
export const CAMPOS_CARIMBO = ['parcelamento_id', 'rua', 'numero_lote', 'quadra', 'conjunto', 'area_m2'] as const;
/**
 * Sem estes dois o vínculo não pode ser conferido depois: são obrigatórios ao CRIAR o registro.
 * `parcelamento_id` NÃO é: lote sem parcelamento existe (a aba Terrenos o lista) e seu carimbo grava
 * `null`, que a conferência trata como um valor — lote que ganha ou perde parcelamento depois muda de identidade.
 */
export const CARIMBO_OBRIGATORIO = ['numero_lote', 'area_m2'] as const;
/** Campos que o cliente pode gravar — o resto do corpo é ignorado. */
export const CAMPOS_EDITAVEIS = [
  ...CAMPOS_CARIMBO, 'coef_minimo', 'coef_maximo', 'gabarito_maximo', 'uos', 'uso', 'origem',
  ...CAMPOS_LOCALIZACAO,
];

export interface Falha { http: number; codigo: string; mensagem: string; }
const falha = (codigo: string, mensagem: string): { falha: Falha } => ({ falha: { http: 400, codigo, mensagem } });

/**
 * Valida e normaliza um corpo de gravação. Texto vazio vira `null` (campo limpo); número passa pelo
 * parser único da app (`coercao-numerica.ts`). Chave ausente não entra no resultado: gravar só toca
 * o que veio. Regra de negócio: `coef_minimo` não passa de `coef_maximo` (valendo só com os dois).
 */
export function validarParametros(corpo: any): { dados: Record<string, any> } | { falha: Falha } {
  if (corpo === null || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return falha('CORPO_INVALIDO', 'Corpo da requisição deve ser um objeto');
  }
  const dados: Record<string, any> = {};
  for (const campo of CAMPOS_EDITAVEIS) {
    if (corpo[campo] === undefined) continue;
    let v = corpo[campo];
    if (typeof v === 'string') { v = v.trim(); if (v === '') v = null; }
    if (v !== null && campo in TEXTOS) {
      if (typeof v !== 'string') return falha('CAMPO_INVALIDO', `Campo "${campo}" deve ser texto`);
      if (v.length > TEXTOS[campo]) return falha('CAMPO_INVALIDO', `Campo "${campo}" aceita até ${TEXTOS[campo]} caracteres`);
      if (campo === 'uf') {
        v = v.toUpperCase();
        if (!UFS.includes(v)) return falha('CAMPO_INVALIDO', 'Campo "uf" deve ser a sigla de um estado');
      }
    }
    dados[campo] = v;
  }
  const coagido = coagirNumericosDeclarados('lote_parametros', dados);
  if ('falha' in coagido) return falha('CAMPO_INVALIDO', coagido.falha.mensagem);
  for (const campo of NUMEROS) {
    const n = coagido.dados[campo];
    if (typeof n !== 'number') continue;
    if (n < 0) return falha('CAMPO_INVALIDO', `Campo "${campo}" não pode ser negativo`);
    if (n > TETOS[campo]) return falha('CAMPO_INVALIDO', `Campo "${campo}" não pode passar de ${TETOS[campo]}`);
  }
  const { coef_minimo: min, coef_maximo: max } = coagido.dados;
  if (typeof min === 'number' && typeof max === 'number' && min > max) {
    return falha('CAMPO_INVALIDO', 'O coeficiente mínimo não pode ser maior que o máximo');
  }
  return { dados: coagido.dados };
}

/** `decimal` volta do banco como string (`"3.50"`). */
function paraNumeroLinha(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Subconjunto de `req.dados` usado aqui — permite exercitar a lógica sem servidor nem banco. */
export interface DadosParametros {
  listar(tabela: string, opcoes: Record<string, any>): Promise<{ dados: any[]; total?: number }>;
  criar(tabela: string, dados: Record<string, any>): Promise<any>;
  atualizarSe(tabela: string, id: number, dados: Record<string, any>, condicoes: Record<string, any>): Promise<Record<string, any> | null>;
}

const POR_PAGINA = 200;
const TETO_PAGINAS = 500;

/** Todos os registros. NUNCA devolve lista truncada: bateu o teto sem terminar, LANÇA. */
export async function listarTodosParametros(dados: DadosParametros): Promise<any[]> {
  const todos: any[] = [];
  for (let pagina = 1; pagina <= TETO_PAGINAS; pagina++) {
    // `ordenar: 'id'` torna a paginação por offset estável (o default do shell é `criado_em DESC`, que não é total).
    const r = await dados.listar('lote_parametros', { por_pagina: POR_PAGINA, pagina, ordenar: 'id', ordem: 'asc' });
    todos.push(...r.dados);
    if (r.dados.length < POR_PAGINA) return todos;
    if (typeof r.total === 'number' && todos.length >= r.total) return todos;
  }
  throw new Error(`lote_parametros passou de ${TETO_PAGINAS * POR_PAGINA} registros: lista incompleta recusada`);
}

/** Igualdade de um campo gravado: numéricos em valor (o banco devolve decimal como texto), o resto em texto. */
function valorIgual(campo: string, a: any, b: any): boolean {
  if (['area_m2', 'parcelamento_id', 'coef_minimo', 'coef_maximo', 'gabarito_maximo'].includes(campo)) {
    const x = paraNumeroLinha(a); const y = paraNumeroLinha(b);
    if (x == null || y == null) return x === y;
    return Math.round(x * 100) === Math.round(y * 100);
  }
  return String(a ?? '').trim() === String(b ?? '').trim();
}

/**
 * Identidade do lote num resumo de tamanho FIXO (SHA-256 em hexadecimal, 64 caracteres), mantido pelo servidor a
 * cada escrita do carimbo. É o que o lock otimista compara: o DSL de filtros do `atualizarSe` parte o valor
 * por vírgula, então rua, quadra ou conjunto com vírgula não poderiam entrar na condição como colunas, e um
 * texto codificado estouraria o limite da coluna no pior caso. O resumo cobre todos os campos, qualquer que
 * seja o conteúdo.
 */
export function chaveCarimbo(linha: any): string {
  const canonico = CAMPOS_CARIMBO.map((c) => {
    const v = linha?.[c];
    if (v === null || v === undefined || v === '') return '';
    if (c === 'area_m2') { const n = paraNumeroLinha(v); return n == null ? '' : n.toFixed(2); }
    if (c === 'parcelamento_id') { const n = paraNumeroLinha(v); return n == null ? '' : String(n); }
    return JSON.stringify(String(v).trim());
  }).join('|');
  return createHash('sha256').update(canonico).digest('hex');
}

/**
 * Resumo do CONTEÚDO editável do registro (coeficientes, gabarito, UOS, uso, origem e localização), de tamanho fixo. Os
 * textos livres podem ter vírgula e não entram no DSL do `atualizarSe` como colunas; o resumo os cobre.
 */
export function chaveConteudo(linha: any): string {
  const canonico = ['coef_minimo', 'coef_maximo', 'gabarito_maximo', 'uos', 'uso', 'origem', ...CAMPOS_LOCALIZACAO].map((c) => {
    const v = linha?.[c];
    if (v === null || v === undefined || v === '') return '';
    if (c.startsWith('coef') || c === 'gabarito_maximo') { const n = paraNumeroLinha(v); return n == null ? '' : n.toFixed(2); }
    return JSON.stringify(String(v).trim());
  }).join('|');
  return createHash('sha256').update(canonico).digest('hex');
}

/** O registro tem carimbo? Registro que nasceu só com a localização não tem: não há vínculo de parâmetros a conferir. */
export function temCarimbo(linha: any): boolean {
  return CAMPOS_CARIMBO.some((c) => linha?.[c] !== null && linha?.[c] !== undefined && linha?.[c] !== '');
}

/**
 * Condições do lock otimista (`atualizarSe`): a linha só é gravada se ainda tiver os valores contra os quais a
 * validação rodou. Nulo vira `[nulo]` (o DSL trata `null` como "sem filtro" e lança). Só entram colunas sem
 * texto livre: coeficientes e `carimbo_chave`.
 */
export function condicoesDaLinha(atual: any, colunas: readonly string[]): Record<string, any> {
  const cond: Record<string, any> = {};
  for (const c of colunas) {
    const v = atual[c];
    if (v === null || v === undefined || v === '') cond[`${c}[nulo]`] = 'true';
    else cond[c] = String(v);
  }
  return cond;
}

export type ResultadoGravacao =
  | { http: 200 | 201; registro: any }
  | { http: 400; codigo: 'CARIMBO_OBRIGATORIO' | 'INVARIANTE'; mensagem: string };

/** A linha mudou entre a leitura e a escrita: o chamador relê e tenta de novo. */
const PERDEU = Symbol('perdeu-a-corrida');

/**
 * Upsert por `imovel_nucleo_id` (único no schema). Ao CRIAR exige o carimbo mínimo; ao atualizar, o
 * carimbo só muda se vier no corpo. Dois primeiros PUTs simultâneos passam ambos pela busca vazia e o
 * segundo `criar` bate no único: em vez de 500, relê o vencedor e atualiza por cima dele.
 */
export async function gravarParametros(
  dados: DadosParametros, imovelId: number, campos: Record<string, any>,
  opcoes: { preservarCarimbo?: boolean; carimboEsperado?: Record<string, any>; base?: Record<string, any>; esperaAusente?: boolean } = {},
): Promise<ResultadoGravacao> {
  const buscar = async () => (await dados.listar('lote_parametros', {
    filtros: { imovel_nucleo_id: imovelId }, por_pagina: 1,
  })).dados[0];
  // Só localização: não depende da identidade do lote, então não exige, não confere e não regrava o carimbo.
  const soLocalizacao = Object.keys(campos).length > 0 && Object.keys(campos).every(ehLocalizacao);
  const carimboFaltando = (linha: any): ResultadoGravacao | null => {
    const faltando = CARIMBO_OBRIGATORIO.filter((c) => linha[c] == null);
    return faltando.length === 0 ? null : {
      http: 400, codigo: 'CARIMBO_OBRIGATORIO',
      mensagem: `Para cadastrar o lote informe também: ${faltando.join(', ')} (o carimbo que permite conferir o vínculo)`,
    };
  };
  const sobre = async (atual: any, camposOriginais: Record<string, any>): Promise<ResultadoGravacao | typeof PERDEU> => {
    // Importação: o carimbo de um registro que JÁ existe não é regravado, e quem decide que ele existe é o
    // servidor (o Painel pode ter carregado antes de outro editor criar ou reconfirmar o registro).
    if (opcoes.base) {
      // Precondição do modal: o registro que a pessoa VIU ao abrir. Se outra pessoa mexeu depois, o formulário
      // inteiro (que é o que o PUT manda) sobrescreveria a edição dela ou valeria para outro vínculo.
      const mudou = Object.keys(opcoes.base).filter((c) => !valorIgual(c, opcoes.base![c], atual[c]));
      if (mudou.length > 0) {
        return { http: 400, codigo: 'INVARIANTE', mensagem: `Este terreno foi alterado por outra pessoa desde que você abriu a edição (${mudou.join(', ')}): recarregue a aba e confira antes de salvar` };
      }
    }
    // Registro só com localização ainda não tem carimbo a preservar: a importação grava o do lote, como num cadastro.
    const preservar = opcoes.preservarCarimbo === true && temCarimbo(atual);
    if (preservar) {
      // Precondição: o carimbo que o cliente VIU (o do registro em cache, ou o do lote para um cadastro novo)
      // tem de ser o que está gravado. Se outra pessoa reconfirmou o vínculo no intervalo, os valores da
      // planilha foram casados com a identidade antiga e não podem ser aplicados à nova.
      const visto = opcoes.carimboEsperado
        ?? Object.fromEntries(CAMPOS_CARIMBO.filter((c) => c in camposOriginais).map((c) => [c, camposOriginais[c]]));
      const mudou = Object.keys(visto).filter((c) => !valorIgual(c, visto[c], atual[c]));
      if (mudou.length > 0) {
        return { http: 400, codigo: 'INVARIANTE', mensagem: `O vínculo do lote mudou desde que a planilha foi conferida (${mudou.join(', ')}): recarregue a aba e reimporte` };
      }
    }
    const campos = preservar
      ? Object.fromEntries(Object.entries(camposOriginais).filter(([c]) => !(CAMPOS_CARIMBO as readonly string[]).includes(c)))
      : camposOriginais;
    if (Object.keys(campos).length === 0) return { http: 200, registro: atual };
    // Os invariantes valem para a LINHA que fica gravada, não só para o corpo: um PUT com só um dos dois
    // coeficientes, ou que zera um campo do carimbo, passaria na validação do corpo e deixaria a linha inconsistente.
    const mesclada = { ...atual, ...campos };
    const a = paraNumeroLinha(mesclada.coef_minimo); const b = paraNumeroLinha(mesclada.coef_maximo);
    if (a != null && b != null && a > b) {
      return { http: 400, codigo: 'INVARIANTE', mensagem: 'O coeficiente mínimo não pode ser maior que o máximo (conferido contra o valor já gravado)' };
    }
    // Primeiros parâmetros de um registro que só tinha localização: o carimbo mínimo é exigido como no cadastro.
    const semCarimbo = !soLocalizacao && !temCarimbo(atual) ? carimboFaltando(mesclada) : null;
    if (semCarimbo) return semCarimbo;
    const zerados = CARIMBO_OBRIGATORIO.filter((c) => c in campos && campos[c] == null);
    if (zerados.length > 0) {
      return { http: 400, codigo: 'INVARIANTE', mensagem: `O carimbo do lote não pode ser apagado: ${zerados.join(', ')}` };
    }
    // Leitura, conferência e escrita são um comando só: se outra pessoa mexeu nos coeficientes (ou, na
    // importação, no carimbo) depois da leitura, a escrita não acontece e a linha é relida.
    const cond = condicoesDaLinha(atual, ['coef_minimo', 'coef_maximo', 'gabarito_maximo', 'conteudo_chave', 'carimbo_chave']);
    // As chaves novas vão junto da escrita, para o próximo lock enxergar a troca de identidade ou de conteúdo.
    const gravar = {
      ...campos, conteudo_chave: chaveConteudo(mesclada),
      ...(soLocalizacao ? {} : { carimbo_chave: chaveCarimbo(mesclada) }),
    };
    const gravado = await dados.atualizarSe('lote_parametros', atual.id, gravar, cond);
    return gravado ? { http: 200, registro: gravado } : PERDEU;
  };
  const comRelitura = async (primeiro: any, campos: Record<string, any>): Promise<ResultadoGravacao> => {
    let atual = primeiro;
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const r = await sobre(atual, campos);
      if (r !== PERDEU) return r;
      const anterior = chaveCarimbo(atual);
      atual = await buscar();
      if (!atual) throw new Error('registro de lote_parametros sumiu durante a gravação');
      // Os valores digitados valiam para a identidade que a pessoa viu. Se o carimbo trocou no intervalo
      // (alguém reconfirmou o vínculo), reaplicá-los sobre a identidade nova pularia o bloqueio "Lote mudou";
      // só uma escrita que traz o próprio carimbo (reconfirmar) escolhe a identidade e pode seguir.
      const trouxeCarimbo = CAMPOS_CARIMBO.some((c) => c in campos);
      if (!soLocalizacao && !trouxeCarimbo && chaveCarimbo(atual) !== anterior) {
        return { http: 400, codigo: 'INVARIANTE', mensagem: 'O vínculo do lote mudou enquanto você salvava: recarregue a aba e confira o lote antes de salvar de novo' };
      }
    }
    return { http: 400, codigo: 'INVARIANTE', mensagem: 'O registro do terreno foi alterado por outra pessoa durante a gravação: recarregue e tente de novo' };
  };

  // O modal abriu sem registro: se agora existe (outra pessoa cadastrou), o formulário inteiro o sobrescreveria.
  const jaExiste: ResultadoGravacao = { http: 400, codigo: 'INVARIANTE', mensagem: 'Este terreno já foi cadastrado por outra pessoa desde que você abriu a edição: recarregue a aba e confira antes de salvar' };
  const existente = await buscar();
  if (existente) return opcoes.esperaAusente ? jaExiste : comRelitura(existente, campos);
  const incompleto = soLocalizacao ? null : carimboFaltando(campos);
  if (incompleto) return incompleto;
  try {
    return { http: 201, registro: await dados.criar('lote_parametros', {
      imovel_nucleo_id: imovelId, ...campos, conteudo_chave: chaveConteudo(campos),
      ...(soLocalizacao ? {} : { carimbo_chave: chaveCarimbo(campos) }),
    }) };
  } catch (e) {
    const vencedor = await buscar();
    if (!vencedor) throw e;
    return opcoes.esperaAusente ? jaExiste : comRelitura(vencedor, campos);
  }
}

function erro(res: Response, http: number, codigo: string, mensagem: string) {
  res.status(http).json({ erro: true, codigo, mensagem });
}

function podeEscrever(req: Request): boolean {
  const nivel = req.contexto?.nivelApp;
  return nivel === 'escrita' || nivel === 'admin';
}

// A chave do vínculo passa pelo parser ÚNICO da app (`numeroEstrito`): `Number()` cru aceitaria "0x10"
// (lote 16), "1e3" (lote 1000) e `true` (lote 1) como id.
function idImovel(v: unknown): number | null {
  const n = numeroEstrito(v);
  return n !== null && Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}

/** Máximo de imóveis por leitura em `?imoveis=`. */
export const MAX_IMOVEIS_LEITURA = 200;

/** Os cadastros destes imóveis, por id do imóvel. Imóvel sem cadastro não entra no mapa. */
export async function cadastrosDosImoveis(dados: DadosParametros, ids: readonly number[]): Promise<Map<number, any>> {
  const unicos = [...new Set(ids)];
  const mapa = new Map<number, any>();
  // Lista vazia é filtro que não vira condição: o `listar` devolveria a tabela inteira.
  for (let i = 0; i < unicos.length; i += MAX_IMOVEIS_LEITURA) {
    const r = await dados.listar('lote_parametros', {
      filtros: { imovel_nucleo_id: unicos.slice(i, i + MAX_IMOVEIS_LEITURA) }, por_pagina: MAX_IMOVEIS_LEITURA,
    });
    for (const linha of r.dados) mapa.set(Number(linha.imovel_nucleo_id), linha);
  }
  return mapa;
}

/** `?imoveis=3,7` → ids. `null` = lista inválida (vazia, id que não é inteiro positivo, ou acima do máximo). */
export function idsDaConsulta(v: unknown): number[] | null {
  if (typeof v !== 'string') return null;
  const ids = v.split(',').map((p) => idImovel(p.trim()));
  if (ids.length > MAX_IMOVEIS_LEITURA || ids.some((id) => id === null)) return null;
  return ids as number[];
}

// GET /lote-parametros — todos os cadastros (a aba Terrenos cruza com a lista do módulo);
// `?imoveis=3,7` devolve só os desses imóveis.
rotasLoteParametros.get('/lote-parametros', async (req: Request, res: Response) => {
  try {
    const banco = req.dados! as unknown as DadosParametros;
    if (req.query.imoveis !== undefined) {
      const ids = idsDaConsulta(req.query.imoveis);
      if (ids === null) { erro(res, 400, 'IMOVEIS_INVALIDOS', `imoveis deve ser uma lista de até ${MAX_IMOVEIS_LEITURA} números, separados por vírgula`); return; }
      const achados = [...(await cadastrosDosImoveis(banco, ids)).values()];
      res.json({ dados: achados, total: achados.length });
      return;
    }
    const dados = await listarTodosParametros(banco);
    res.json({ dados, total: dados.length });
  } catch (e: any) {
    console.error('Erro em GET /lote-parametros:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// PUT /lote-parametros/:imovelId — grava (cria ou atualiza) o cadastro do terreno, lote ou gleba. Só toca os
// campos que vieram. O imóvel é conferido no módulo antes de gravar: sem resposta dele, nada é gravado.
rotasLoteParametros.put('/lote-parametros/:imovelId', async (req: Request, res: Response) => {
  try {
    if (!podeEscrever(req)) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para editar o cadastro do terreno'); return; }
    const imovelId = idImovel(req.params.imovelId);
    if (imovelId === null) { erro(res, 400, 'ID_INVALIDO', 'imovelId deve ser um inteiro positivo'); return; }
    const v = validarParametros(req.body);
    if ('falha' in v) { erro(res, v.falha.http, v.falha.codigo, v.falha.mensagem); return; }
    const base = req.body?.base;
    if (base !== undefined && (base === null || typeof base !== 'object' || Array.isArray(base))) {
      erro(res, 400, 'CORPO_INVALIDO', 'base deve ser um objeto'); return;
    }
    const imovel = await lerImovelNoModulo(req.modulos?.imobiliario as HelperImobiliario | undefined, imovelId);
    if (!imovel.ok) { erro(res, imovel.http, imovel.codigo, imovel.mensagem); return; }
    if (imovel.tipo !== 'lote' && imovel.tipo !== 'gleba') {
      erro(res, 422, 'TIPO_IMOVEL_INVALIDO', 'Só lote e gleba têm cadastro de terreno'); return;
    }
    if (imovel.tipo === 'gleba' && Object.keys(v.dados).some((c) => !ehLocalizacao(c))) {
      erro(res, 422, 'CAMPO_SO_DE_LOTE', 'Gleba aceita só cidade, UF e localização'); return;
    }
    const r = await gravarParametros(req.dados! as unknown as DadosParametros, imovelId, v.dados, {
      esperaAusente: req.body?.ausente === true,
      base: base ? Object.fromEntries(CAMPOS_EDITAVEIS.filter((c) => c in base).map((c) => [c, base[c]])) : undefined,
    });
    if (r.http === 400) { erro(res, 400, r.codigo, r.mensagem); return; }
    res.status(r.http).json(r.registro);
  } catch (e: any) {
    console.error('Erro em PUT /lote-parametros/:imovelId:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

export const MAX_ITENS_IMPORTACAO = 300;

/**
 * Quais destes ids são de gleba, que não tem parâmetro de lote. Uma chamada só ao módulo. Com ele fora do
 * ar a importação segue como sempre foi: o estudo não lê parâmetro de gleba, então nada entra na conta.
 */
async function glebasEntre(helper: HelperGlebas | undefined, itens: any[]): Promise<Set<number>> {
  const ids = [...new Set(itens.map((i) => idImovel(i?.imovel_nucleo_id)).filter((id) => id !== null))];
  if (!helper || ids.length === 0) return new Set();
  try {
    const { achados } = await helper.buscarPorChave('glebas', ['id'], ids.map((id) => ({ id })));
    return new Set([...achados.values()].map((g) => Number(g.id)));
  } catch (e) {
    console.warn('Importação de parâmetros sem conferir gleba no módulo imobiliário:', e);
    return new Set();
  }
}

type HelperGlebas = {
  buscarPorChave(tabela: string, camposChave: readonly string[], valores: ReadonlyArray<Record<string, any>>):
    Promise<{ achados: Map<string, Record<string, any>> }>;
};

/**
 * Importação em lote. Cada item é independente (um erro não derruba os outros): a resposta traz um
 * resultado por `imovel_nucleo_id`. Um mesmo id repetido no lote é recusado nas repetições, para a
 * última linha não vencer a primeira em silêncio.
 */
export async function importarParametros(
  dados: DadosParametros, itens: any[], glebas: ReadonlySet<number> = new Set(),
): Promise<{ resultados: Array<{ imovel_nucleo_id: any; ok: boolean; criado?: boolean; erro?: string }> }> {
  const vistos = new Set<number>();
  const resultados: Array<{ imovel_nucleo_id: any; ok: boolean; criado?: boolean; erro?: string }> = [];
  for (const item of itens) {
    const id = idImovel(item?.imovel_nucleo_id);
    if (id === null) { resultados.push({ imovel_nucleo_id: item?.imovel_nucleo_id, ok: false, erro: 'imovel_nucleo_id inválido' }); continue; }
    if (vistos.has(id)) { resultados.push({ imovel_nucleo_id: id, ok: false, erro: 'lote repetido na importação' }); continue; }
    vistos.add(id);
    if (glebas.has(id)) { resultados.push({ imovel_nucleo_id: id, ok: false, erro: 'gleba não tem parâmetro de lote' }); continue; }
    // A importação é de parâmetros: localização no item é ignorada.
    const v = validarParametros(item && typeof item === 'object'
      ? Object.fromEntries(Object.entries(item).filter(([c]) => !ehLocalizacao(c))) : item);
    if ('falha' in v) { resultados.push({ imovel_nucleo_id: id, ok: false, erro: v.falha.mensagem }); continue; }
    const esperado = item?.carimbo_esperado;
    if (esperado !== undefined && (esperado === null || typeof esperado !== 'object' || Array.isArray(esperado))) {
      resultados.push({ imovel_nucleo_id: id, ok: false, erro: 'carimbo_esperado deve ser um objeto' }); continue;
    }
    try {
      const r = await gravarParametros(dados, id, v.dados, {
        preservarCarimbo: true,
        carimboEsperado: esperado ? Object.fromEntries(CAMPOS_CARIMBO.filter((c) => c in esperado).map((c) => [c, esperado[c]])) : undefined,
      });
      if (r.http === 400) resultados.push({ imovel_nucleo_id: id, ok: false, erro: r.mensagem });
      else resultados.push({ imovel_nucleo_id: id, ok: true, criado: r.http === 201 });
    } catch (e: any) {
      resultados.push({ imovel_nucleo_id: id, ok: false, erro: e?.message || 'erro ao gravar' });
    }
  }
  return { resultados };
}

// POST /lote-parametros/importar — { itens: [{ imovel_nucleo_id, ...campos }] }
rotasLoteParametros.post('/lote-parametros/importar', async (req: Request, res: Response) => {
  try {
    if (!podeEscrever(req)) { erro(res, 403, 'SEM_PERMISSAO', 'Sem permissão para importar parâmetros de lote'); return; }
    const itens = req.body?.itens;
    if (!Array.isArray(itens) || itens.length === 0) { erro(res, 400, 'ITENS_INVALIDOS', 'itens deve ser uma lista não vazia'); return; }
    if (itens.length > MAX_ITENS_IMPORTACAO) {
      erro(res, 400, 'ITENS_DEMAIS', `Máximo de ${MAX_ITENS_IMPORTACAO} lotes por importação`); return;
    }
    res.json(await importarParametros(req.dados! as unknown as DadosParametros, itens,
      await glebasEntre(req.modulos?.imobiliario as HelperGlebas | undefined, itens)));
  } catch (e: any) {
    console.error('Erro em POST /lote-parametros/importar:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

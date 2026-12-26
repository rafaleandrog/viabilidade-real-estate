// A gravação do "Salvar alterações": pega o que o rascunho do estudo tem pendente
// e grava registro por registro, na ordem de dependência. Quem chama é só a tela
// do estudo (`tela-estudo.ts`).
//
// Cada registro é independente: um que falha continua no rascunho e os outros são
// gravados. Nenhuma exceção sai daqui; toda falha vira um item nomeado do resultado.
//
// Para uma tela nova adotar: acrescente o gravador do tipo dela em `GRAVADORES` e as
// partes que ele muda em `PARTES`. Ver o contrato em `premissas-rascunho.ts`.

import {
  atualizarAlocacao, atualizarCronogramaLote, atualizarCustoAvancado, atualizarEstudo, atualizarFaseAvancado, atualizarFundingOperacao,
  atualizarParametrosAvancado, atualizarProdutoPreliminar, atualizarTipologia, listarProdutosPreliminar,
} from './viabilidade-api.js';
import { semConfirmacao } from './erro-api.js';
import type { ParteEstudo } from './estudo-alterado.js';
import { parseMesAno } from './fluxo-shared.js';
import { erroAliquotaImposto } from './imposto-regime.js';
import { erroJurosTabelaEstudo } from './financeiro-juros.js';
import { LIMITE_NOME_ESTUDO, nomeEstudoLimpo } from './estudo-status.js';
import { CONFERIR_FINANCIAMENTO } from './funding-validacao.js';
import type { RascunhoEstudo, RegistroPendente, TipoRegistro } from './premissas-rascunho.js';
import { validarObrigatorios } from './premissas-validacao.js';
import { baseProdutosM2, type ProformaInput } from './proforma.js';
import { dadosDoProduto } from './produtos-rascunho.js';
import { rotuloBaseProdutos, validarSomaPctAlv } from './produtos-alv.js';

/** O que cada registro muda no cálculo do Avançado (`viab:estudo-alterado`). */
const PARTES: Record<TipoRegistro, readonly ParteEstudo[]> = {
  estudo: ['estudo'],
  parametros: ['parametros', 'cronograma'],
  cronograma: ['cronograma'],
  fase: ['cronograma'],
  tipologia: ['tipologias'],
  produto: ['estudo'],
  receita: ['receitas'],
  alocacao: ['receitas'],
  custo: ['custos'],
  funding: ['funding'],
};

/** `semConfirmacao`: o servidor não confirmou, e o pedido pode ter gravado. */
export interface FalhaGravacao { rotulo: string; motivo: string; semConfirmacao?: true }
export interface ResultadoGravacao {
  /** Quantos registros foram gravados (inteiros ou em parte). */
  gravados: number;
  falhas: FalhaGravacao[];
  /** O que aconteceu e a pessoa precisa saber, sem ser falha (registro que não existe mais). */
  avisos: string[];
  partes: ParteEstudo[];
}

/** O estado de uma gravação em curso. */
interface Contexto {
  estudoId: number;
  /** A linha do estudo como está gravada; acompanha o que esta gravação confirma. */
  estudo: Record<string, any>;
  /** Os produtos do Preliminar, relidos no começo (`null` = não se aplica). */
  produtos: any[] | null;
  /** O que este clique leva, por produto. O que se digita depois dele não conta na conferência. */
  produtosDoClique: Map<number, Record<string, any>>;
}

/**
 * O pedido de um registro. `erros` são os campos que a conferência recusou: ficam no
 * rascunho com o motivo, e os outros campos do registro seguem. `bloqueio` recusa o
 * registro inteiro.
 */
interface Pedido {
  dados: Record<string, any>;
  erros?: Record<string, string>;
  bloqueio?: { motivo: string; campos: Record<string, string> };
  /** Campos que não valem mais e saem do rascunho sem pedido. */
  descartar?: string[];
  /** O corpo do pedido a partir dos campos válidos; sem ela, vai o que foi digitado. */
  corpo?: (dados: Record<string, any>) => Record<string, any>;
  enviar: (corpo: Record<string, any>) => Promise<any>;
}

type Gravador = (r: RegistroPendente, ctx: Contexto) => Pedido;

/** Texto aparado; vazio vira `null`, que é como as rotas gravam "sem valor". */
const limpo = (v: unknown): unknown => {
  if (typeof v === 'string') return v.trim() || null;
  return v === undefined ? null : v;
};

/** Mês do cronograma: inteiro a partir de `minimo`. Campo vazio não é zero, é erro. */
const erroMes = (minimo: number) => (v: any): string | null =>
  (typeof v === 'number' && Number.isInteger(v) && v >= minimo ? null
    : `informe um número inteiro a partir de ${minimo}`);

function separarErros(dados: Record<string, any>, conferir: Record<string, (v: any) => string | null>): Pick<Pedido, 'dados' | 'erros'> {
  const erros: Record<string, string> = {};
  const validos: Record<string, any> = {};
  for (const [k, v] of Object.entries(dados)) {
    const motivo = conferir[k]?.(v) ?? null;
    if (motivo) erros[k] = motivo; else validos[k] = v;
  }
  return { dados: validos, erros };
}

/** Nome vazio ou longo demais fica por salvar, com o motivo (a rota o recusaria). */
const erroNome = (v: unknown): string | null =>
  (nomeEstudoLimpo(v) === null ? `informe um nome de 1 a ${LIMITE_NOME_ESTUDO} caracteres` : null);

/** Texto maior que o `limite` da coluna em `schema.json` faria o servidor recusar todos os campos do estudo juntos. */
const erroTexto = (max: number) => (v: unknown): string | null =>
  (String(v ?? '').trim().length > max ? `use até ${max} caracteres` : null);

/**
 * O Preliminar só grava as Premissas com os obrigatórios preenchidos e os produtos
 * somando 100% da base. O catálogo conferido é o relido do servidor com as mudanças
 * deste clique por cima.
 */
function bloqueioPremissas(r: RegistroPendente, ctx: Contexto): Pedido['bloqueio'] {
  if (ctx.produtos === null) return undefined;
  const form = { ...ctx.estudo, ...r.dados };
  const { erros, faltando } = validarObrigatorios(form, ctx.estudo.tipo_empreendimento);
  if (faltando.length > 0) return { motivo: `preencha os campos obrigatórios: ${faltando.join(', ')}`, campos: erros };
  const base = baseProdutosM2({ ...form, produtos: ctx.produtos } as ProformaInput);
  const produtos = ctx.produtos.map((p) => ({ ...p, ...dadosDoProduto(p, ctx.produtosDoClique.get(Number(p.id)) ?? {}, base) }));
  const soma = validarSomaPctAlv(produtos, base, rotuloBaseProdutos(ctx.estudo.tipo_empreendimento));
  return soma.ok ? undefined : { motivo: `${soma.mensagem ?? 'os produtos devem somar 100%'} Ajuste na sub-aba Produtos.`, campos: {} };
}

const GRAVADORES: Partial<Record<TipoRegistro, Gravador>> = {
  estudo: (r, ctx) => ({
    ...separarErros(r.dados, {
      juros_tabela_aa_padrao: erroJurosTabelaEstudo,
      nome: erroNome,
      matricula: erroTexto(100),
      terreno_manual_nome: erroTexto(200),
      terreno_manual_cidade: erroTexto(100),
    }),
    bloqueio: bloqueioPremissas(r, ctx),
    enviar: (corpo) => atualizarEstudo(ctx.estudoId, corpo),
    corpo: (dados) => Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, limpo(v)])),
  }),

  parametros: (r, ctx) => ({
    ...separarErros(r.dados, {
      data_inicio_projeto: (v) => (v && !parseMesAno(String(v)) ? 'data de início inválida, use mmm/AAAA (ex.: jan/2027)' : null),
      ret_pct: erroAliquotaImposto,
      imposto_percentual: erroAliquotaImposto,
    }),
    enviar: (corpo) => atualizarParametrosAvancado(ctx.estudoId, corpo),
  }),

  // Um registro só, com campos `evento.campo`: a rota grava o lote inteiro ou nada.
  cronograma: (r, ctx) => {
    // Desligar o Pré-lançamento tira a linha dele do cronograma; mandá-la junto faria
    // o servidor recusar o lote inteiro.
    const semPre = ctx.estudo.tem_pre_lancamento === false;
    const descartar = semPre ? Object.keys(r.dados).filter((k) => k.startsWith('pre_lancamento.')) : [];
    const dados = Object.fromEntries(Object.entries(r.dados).filter(([k]) => !descartar.includes(k)));
    return {
      ...separarErros(dados, Object.fromEntries(Object.keys(dados).map((k) => [k, erroMes(k.endsWith('.duracao_meses') ? 1 : 0)]))),
      descartar,
      enviar: (corpo) => {
        const eventos: Record<string, Record<string, any>> = {};
        for (const [k, v] of Object.entries(corpo)) {
          const [evento, campo] = k.split('.');
          eventos[evento] = { ...eventos[evento], [campo]: v };
        }
        return atualizarCronogramaLote(ctx.estudoId, eventos);
      },
    };
  },

  fase: (r, ctx) => ({
    ...separarErros(r.dados, { inicio_mes: erroMes(0), duracao_meses: erroMes(1) }),
    enviar: (corpo) => atualizarFaseAvancado(ctx.estudoId, r.id, corpo),
  }),

  // A rota recusa a linha inteira quando a quantidade vem vazia.
  tipologia: (r, ctx) => ({
    ...separarErros(r.dados, { quantidade: (v) => (v === null || v === undefined || v === '' ? 'informe a quantidade de unidades' : null) }),
    enviar: (corpo) => atualizarTipologia(ctx.estudoId, r.id, corpo),
  }),

  custo: (r, ctx) => ({
    ...separarErros(r.dados, { inicio_mes: erroMes(0), duracao_meses: erroMes(1) }),
    enviar: (corpo) => atualizarCustoAvancado(ctx.estudoId, r.id, corpo),
  }),

  produto: (r, ctx) => ({
    dados: r.dados,
    enviar: (corpo) => atualizarProdutoPreliminar(ctx.estudoId, r.id, corpo),
  }),

  // Só o nome do grupo: absorção e pagamento gravam no "Aplicar" das janelas.
  receita: (r, ctx) => ({
    dados: r.dados,
    enviar: (corpo) => atualizarFaseAvancado(ctx.estudoId, r.id, corpo),
  }),

  alocacao: (r, ctx) => ({
    ...separarErros(r.dados, {
      unidades: (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? null : 'informe um número inteiro a partir de 0'),
      preco_m2: (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? null : 'informe um valor a partir de 0'),
    }),
    enviar: (corpo) => atualizarAlocacao(ctx.estudoId, r.pai!, r.id, corpo),
  }),

  // Só o Financiamento à produção: as outras operações são gravadas pela janela delas.
  funding: (r, ctx) => ({
    ...separarErros(r.dados, CONFERIR_FINANCIAMENTO),
    enviar: (corpo) => atualizarFundingOperacao(ctx.estudoId, r.id, corpo),
  }),
};

/**
 * O servidor confere o saldo de unidades a cada gravação: levar unidades de um grupo para
 * outro só passa se a alocação que diminui for gravada antes, e o mesmo vale entre a
 * quantidade da tipologia, as alocações e a permuta física. O registro recusado por saldo
 * volta para o fim da fila e é tentado de novo enquanto outra coisa for gravada.
 */
const faltouSaldo = (codigo: unknown): boolean =>
  ['SALDO_ESGOTADO', 'SALDO_EXCEDIDO', 'PERMUTA_EXCEDE_ALOCADO', 'PERMUTA_SALDO_EXCEDIDO'].includes(String(codigo));

/** A linha que a mudança editava foi removida (o estudo não: esse é falha). */
export const sumiu = (tipo: TipoRegistro, codigo: unknown): boolean =>
  tipo !== 'estudo' && tipo !== 'parametros' && tipo !== 'cronograma'
  && typeof codigo === 'string' && codigo !== 'ESTUDO_NAO_ENCONTRADO'
  // A tipologia escolhida saiu do catálogo; a alocação continua lá.
  && !(tipo === 'alocacao' && codigo === 'TIPOLOGIA_NAO_ENCONTRADA') && /_NAO_ENCONTRAD[AO]$/.test(codigo);

const rotuloDe = (rotulos: Record<string, string>, campos: string[]): string =>
  [...new Set(campos.map((c) => rotulos[c]).filter(Boolean))].join(', ');

const _emCurso = new WeakMap<RascunhoEstudo, Promise<ResultadoGravacao>>();

/** A gravação em andamento deste rascunho, se houver. */
export const gravacaoEmCurso = (r: RascunhoEstudo): Promise<ResultadoGravacao> | undefined => _emCurso.get(r);

/** Grava o que está pendente. Chamada com outra gravação em andamento devolve a mesma, sem pedido novo. */
export function gravarRascunho(rascunho: RascunhoEstudo, estudoSalvo: Record<string, any>): Promise<ResultadoGravacao> {
  const atual = _emCurso.get(rascunho);
  if (atual) return atual;
  const nova = gravar(rascunho, estudoSalvo).finally(() => { _emCurso.delete(rascunho); });
  _emCurso.set(rascunho, nova);
  return nova;
}

async function gravar(rascunho: RascunhoEstudo, estudoSalvo: Record<string, any>): Promise<ResultadoGravacao> {
  const res: ResultadoGravacao = { gravados: 0, falhas: [], avisos: [], partes: [] };
  // A foto do clique: o que for digitado daqui em diante fica para o próximo.
  const pendentes = rascunho.pendentes();
  const ctx: Contexto = {
    estudoId: rascunho.estudoId, estudo: { ...estudoSalvo }, produtos: null,
    produtosDoClique: new Map(pendentes.filter((r) => r.tipo === 'produto').map((r) => [r.id, r.dados])),
  };
  const falhar = (r: RegistroPendente, motivo: string, campos: Record<string, string> = {}, chaves = Object.keys(r.dados)) => {
    rascunho.falhar(r.tipo, r.id, motivo, campos);
    res.falhas.push({ rotulo: rotuloDe(r.rotulos, chaves), motivo });
  };
  const semResposta = (r: RegistroPendente, chaves: string[]) => {
    rascunho.falhar(r.tipo, r.id, SEM_RESPOSTA, {}, true);
    res.falhas.push({ rotulo: rotuloDe(r.rotulos, chaves), motivo: SEM_RESPOSTA, semConfirmacao: true });
  };
  const removido = (r: RegistroPendente) => {
    rascunho.esquecer(r.tipo, r.id);
    // A página aberta relê e deixa de mostrar a linha.
    res.partes = [...new Set([...res.partes, ...PARTES[r.tipo]])];
    res.avisos.push(`${rotuloDe(r.rotulos, Object.keys(r.dados))}: a linha foi removida, e a mudança nela foi descartada.`);
  };
  for (const r of pendentes) rascunho.marcarEnvio(r.tipo, r.id, r.dados);

  let erroProdutos = '';
  if (ctx.estudo.nivel_analise !== 'avancado' && pendentes.length > 0) {
    try {
      const lidos = await listarProdutosPreliminar(ctx.estudoId);
      if (!lidos || lidos.erro) erroProdutos = lidos?.mensagem || 'não foi possível ler os produtos do estudo';
      else ctx.produtos = lidos.dados || [];
    } catch (e: any) { erroProdutos = e?.message || 'não foi possível ler os produtos do estudo'; }
  }

  const fila = [...pendentes];
  const adiados = new Map<RegistroPendente, { gravados: number; motivo: string; campos: string[] }>();
  /** Recusada por saldo: vai para o fim da fila, e só é tentada de novo se outra coisa for gravada até lá. */
  const adiar = (r: RegistroPendente, motivo: string, campos: string[]) => {
    adiados.set(r, { gravados: res.gravados, motivo, campos });
    fila.push(r);
  };
  for (const r of fila) {
    // Removido ou descartado durante a gravação: não há o que mandar.
    if (!rascunho.tem(r.tipo, r.id)) continue;
    if (erroProdutos) { falhar(r, erroProdutos); continue; }
    const adiado = adiados.get(r);
    if (adiado && adiado.gravados === res.gravados) { falhar(r, adiado.motivo, {}, adiado.campos); continue; }
    const pedido = GRAVADORES[r.tipo]?.(r, ctx);
    if (!pedido) { falhar(r, 'esta tela ainda não grava por aqui'); continue; }
    if (pedido.bloqueio) { falhar(r, pedido.bloqueio.motivo, pedido.bloqueio.campos); continue; }
    if (pedido.descartar?.length) rascunho.descartar(r.tipo, r.id, pedido.descartar);

    let corpo = pedido.corpo ? pedido.corpo(pedido.dados) : pedido.dados;
    if (r.tipo === 'produto') {
      const p = ctx.produtos?.find((x) => Number(x.id) === r.id);
      if (!p) { removido(r); continue; }
      corpo = dadosDoProduto(p, corpo, baseProdutosM2({ ...ctx.estudo, produtos: ctx.produtos } as ProformaInput));
    }
    if (Object.keys(corpo).length > 0) {
      try {
        const resposta = await pedido.enviar(corpo);
        if (resposta?.erro) {
          if (sumiu(r.tipo, resposta.erro)) removido(r);
          else if (faltouSaldo(resposta.erro)) adiar(r, resposta.mensagem || 'erro ao salvar', Object.keys(pedido.dados));
          else falhar(r, resposta.mensagem || 'erro ao salvar', {}, Object.keys(pedido.dados));
          continue;
        }
        if (r.tipo === 'estudo' || r.tipo === 'parametros') ctx.estudo = { ...ctx.estudo, ...corpo };
        rascunho.confirmar(r.tipo, r.id, pedido.dados, resposta, corpo);
        res.gravados += 1;
        res.partes = [...new Set([...res.partes, ...PARTES[r.tipo]])];
      } catch (e: any) {
        // `urbiVerso.api` lança em resposta de erro, com o código do servidor em `codigo`.
        if (sumiu(r.tipo, e?.codigo)) { removido(r); continue; }
        if (faltouSaldo(e?.codigo)) { adiar(r, e?.message || 'erro ao salvar', Object.keys(pedido.dados)); continue; }
        if (semConfirmacao(e)) { semResposta(r, Object.keys(pedido.dados)); continue; }
        falhar(r, e?.message || 'erro ao salvar', {}, Object.keys(pedido.dados));
        continue;
      }
    } else rascunho.marcarEnvio(r.tipo, r.id, {});
    for (const [campo, motivo] of Object.entries(pedido.erros ?? {})) falhar(r, motivo, { [campo]: motivo }, [campo]);
  }
  return res;
}

/** O que a pessoa faz quando a gravação ficou sem resposta. O digitado segue no rascunho. */
const SEM_RESPOSTA = 'a conexão ou o servidor falhou. O que você digitou continua aqui: confira a internet e, antes de salvar de novo, abra o estudo em outra aba para ver o que ficou gravado.';

const semPonto = (s: string): string => s.trim().replace(/[.\s]+$/, '');

/** O aviso na tela depois de gravar: sucesso, ou o que não foi salvo e por quê. */
export function avisoDaGravacao(r: ResultadoGravacao): { mensagem: string; tipo: 'sucesso' | 'erro' | 'alerta' } {
  const avisos = r.avisos.join(' ');
  if (r.falhas.length > 0) {
    const recusadas = r.falhas.filter((f) => !f.semConfirmacao);
    const incertas = r.falhas.filter((f) => f.semConfirmacao);
    const partes = [
      recusadas.length > 0 && `Não foi salvo: ${recusadas.map((f) => `${f.rotulo} (${semPonto(f.motivo)})`).join('; ')}.`,
      // Sem resposta não se afirma que não gravou. O motivo é o mesmo para todas: sai uma vez.
      incertas.length > 0 && `Não deu para confirmar se foi salvo: ${incertas.map((f) => f.rotulo).join('; ')}. ${incertas[0].motivo.replace(/^a /, 'A ')}`,
      r.gravados > 0 && 'As outras alterações foram salvas.',
      avisos,
    ];
    return { mensagem: partes.filter(Boolean).join(' '), tipo: 'erro' };
  }
  if (avisos) return { mensagem: `${r.gravados > 0 ? 'Alterações salvas. ' : ''}${avisos}`, tipo: 'alerta' };
  return { mensagem: 'Alterações salvas.', tipo: 'sucesso' };
}

/**
 * O aviso quando a pessoa escolheu "Sair sem salvar" com a gravação em curso: o pedido que já
 * tinha ido ao servidor não volta, e o resto foi descartado. Nada gravado, nada a dizer; sem resposta, não se sabe.
 */
export function avisoDaGravacaoAbandonada(r: ResultadoGravacao): { mensagem: string; tipo: 'alerta' } | null {
  if (r.falhas.some((f) => f.semConfirmacao)) {
    const parte = r.gravados > 0 ? 'parte das alterações já foi salva, e outra parte pode ter sido' : 'parte das alterações pode ter sido salva';
    return { mensagem: `Você saiu sem salvar, e a conexão ou o servidor falhou: ${parte}. Confira ao abrir o estudo de novo.`, tipo: 'alerta' };
  }
  if (r.gravados === 0) return null;
  return { mensagem: 'Você saiu sem salvar, mas parte das alterações já tinha sido enviada e foi salva.', tipo: 'alerta' };
}

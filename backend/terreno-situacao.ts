import type { ExecutorDados } from './permissoes-estudo.js';
import { Recusa } from './rotas/resposta-erro.js';

// Situação do terreno (`terreno_situacoes`): o que os estudos dizem de cada imóvel do módulo
// imobiliário. É aviso, não trava, e mora só no schema do app: nada é gravado no módulo.
// Terreno sem linha é livre. Linha com `origem = manual` é da pessoa: a regra não a toca.

export type TipoImovel = 'gleba' | 'lote';
export type SituacaoTerreno = 'em_estudo' | 'comprometido' | 'usado';
/** Gleba e lote podem ter o mesmo id: o terreno é sempre o par. */
export interface Terreno { tipo_imovel: TipoImovel; imovel_nucleo_id: number }

type Linha = Record<string, any>;

const chaveDe = (t: Terreno): string => `${t.tipo_imovel}:${t.imovel_nucleo_id}`;
const terrenoDa = (chave: string): Terreno => {
  const [tipo, id] = chave.split(':');
  return { tipo_imovel: tipo as TipoImovel, imovel_nucleo_id: Number(id) };
};

/** A REGRA. Recebe os estudos vivos que citam o terreno; vale a situação mais forte; `null` é livre. */
export function calcularSituacao(estudos: ReadonlyArray<{ status: string; alocado: boolean }>): SituacaoTerreno | null {
  const aprovados = estudos.filter((e) => e.status === 'aprovado');
  if (aprovados.some((e) => e.alocado)) return 'usado';
  if (aprovados.length > 0) return 'comprometido';
  return estudos.some((e) => e.status === 'rascunho' || e.status === 'em_analise') ? 'em_estudo' : null;
}

/** O estudo está alocado a uma Empresa? Excluir a Empresa anula a coluna (`rotas/empresas.ts`). */
function estudoAlocado(estudo: Linha): boolean {
  return estudo.empresa_id != null;
}

/** O terreno de um vínculo. Vínculo antigo sem `tipo_imovel`: o tipo é o que o empreendimento exige. */
export function terrenoDoVinculo(vinculo: Linha, estudo: Linha): Terreno | null {
  const id = Number(vinculo.imovel_nucleo_id);
  if (!Number.isInteger(id)) return null;
  const tipo = vinculo.tipo_imovel ?? (estudo.tipo_empreendimento === 'loteamento' ? 'gleba' : 'lote');
  return { tipo_imovel: tipo, imovel_nucleo_id: id };
}

/** Os estudos que citam cada terreno, um de cada. Vínculo de estudo ausente da lista (excluído) não conta. */
export function estudosPorTerreno(vinculos: ReadonlyArray<Linha>, estudos: ReadonlyArray<Linha>): Map<string, Linha[]> {
  const porId = new Map(estudos.map((e) => [Number(e.id), e]));
  const saida = new Map<string, Linha[]>();
  for (const v of vinculos) {
    const estudo = porId.get(Number(v.estudo_id));
    const terreno = estudo && terrenoDoVinculo(v, estudo);
    if (!estudo || !terreno) continue;
    const chave = chaveDe(terreno);
    const lista = saida.get(chave) ?? [];
    if (!lista.includes(estudo)) lista.push(estudo);
    saida.set(chave, lista);
  }
  return saida;
}

interface Leitura { citam: Map<string, Linha[]>; gravadas: Map<string, Linha> }

/** O que falta gravar para a tabela dizer o que a regra diz: `situacao` nula apaga a linha. */
function pendencias({ citam, gravadas }: Leitura): Array<{ terreno: Terreno; atual?: Linha; situacao: SituacaoTerreno | null }> {
  // Em ordem de chave: duas gravações simultâneas tomam as linhas na mesma ordem.
  return [...new Set([...gravadas.keys(), ...citam.keys()])].sort().flatMap((chave) => {
    const atual = gravadas.get(chave);
    if (atual?.origem === 'manual') return [];
    const situacao = calcularSituacao((citam.get(chave) ?? [])
      .map((e) => ({ status: String(e.status), alocado: estudoAlocado(e) })));
    return (atual?.situacao ?? null) === situacao ? [] : [{ terreno: terrenoDa(chave), atual, situacao }];
  });
}

const porChave = (linhas: ReadonlyArray<Linha>): Map<string, Linha> =>
  new Map(linhas.map((l) => [chaveDe({ tipo_imovel: l.tipo_imovel, imovel_nucleo_id: Number(l.imovel_nucleo_id) }), l]));

/** Vínculos e estudos (de qualquer status; o excluído fica fora) dos imóveis pedidos, ou de todos. */
async function lerCitacoes(dados: ExecutorDados, filtros: Linha): Promise<Map<string, Linha[]>> {
  const vinculos = await dados.varrerTudo('estudo_imoveis', { filtros });
  const ids = [...new Set(vinculos.map((v) => Number(v.estudo_id)))];
  // Lista vazia não vira condição no SDK: leria todos os estudos.
  const estudos = ids.length === 0 ? [] : await dados.varrerTudo('estudos', { filtros: { id: ids } });
  return estudosPorTerreno(vinculos, estudos);
}

/**
 * Deixa a tabela igual ao que a regra calcula, nos terrenos pedidos ou em todos. Chame DEPOIS da
 * escrita que mudou a resposta e na MESMA transação dela. Devolve quantos terrenos mudaram.
 */
export async function recalcularSituacoes(trx: ExecutorDados, alvo: ReadonlyArray<Terreno> | 'todos'): Promise<number> {
  if (alvo !== 'todos' && alvo.length === 0) return 0;
  const chaves = alvo === 'todos' ? null : new Set(alvo.map(chaveDe));
  const filtros: Linha = alvo === 'todos' ? {} : { imovel_nucleo_id: [...new Set(alvo.map((t) => t.imovel_nucleo_id))] };
  const soPedidos = <T>(m: Map<string, T>) => new Map([...m].filter(([chave]) => !chaves || chaves.has(chave)));

  // Trava antes de ler os estudos: quem esperou a trava já lê o que a outra transação gravou.
  const travadas: Linha[] = [];
  for (const linha of soPedidos(porChave(await trx.varrerTudo('terreno_situacoes', { filtros }))).values()) {
    const viva = await trx.buscar('terreno_situacoes', Number(linha.id), { travar: true });
    if (viva) travadas.push(viva);
  }
  const mudar = pendencias({ citam: soPedidos(await lerCitacoes(trx, filtros)), gravadas: porChave(travadas) });
  for (const { terreno, atual, situacao } of mudar) {
    if (atual && situacao) await trx.atualizar('terreno_situacoes', Number(atual.id), { situacao });
    else if (atual) await trx.deletar('terreno_situacoes', Number(atual.id));
    else {
      // Sem `origem` no payload: a linha nova nasce `automatica` pelo padrão da coluna, e a que outra
      // gravação criou neste intervalo mantém a dela. Se for manual, desfaz tudo em vez de sobrescrever.
      const linha = await trx.criarOuAtualizar('terreno_situacoes', ['tipo_imovel', 'imovel_nucleo_id'], { ...terreno, situacao });
      if (linha.origem === 'manual') {
        throw new Recusa(409, 'GRAVACAO_SIMULTANEA', 'Outra gravação aconteceu ao mesmo tempo. Tente de novo.');
      }
    }
  }
  return mudar.length;
}

/** Recalcula, de uma vez, os terrenos que os estudos citam: depois de mudar status, alocação ou existência deles. */
export async function recalcularDosEstudos(trx: ExecutorDados, estudos: ReadonlyArray<Linha>): Promise<void> {
  if (estudos.length === 0) return; // lista vazia não vira condição no SDK
  const porId = new Map(estudos.map((e) => [Number(e.id), e]));
  const vinculos = await trx.varrerTudo('estudo_imoveis', { filtros: { estudo_id: [...porId.keys()] } });
  await recalcularSituacoes(trx, vinculos.flatMap((v) => terrenoDoVinculo(v, porId.get(Number(v.estudo_id))!) ?? []));
}

/** O mesmo, para um estudo só. */
export async function recalcularDoEstudo(trx: ExecutorDados, estudo: Linha): Promise<void> {
  await recalcularDosEstudos(trx, [estudo]);
}

/** A pessoa marca o terreno à mão. A partir daí a regra não mexe na linha. */
export async function marcarSituacao(
  trx: ExecutorDados, terreno: Terreno, marca: { situacao: SituacaoTerreno; observacao: string | null; autorId: number },
): Promise<void> {
  await trx.criarOuAtualizar('terreno_situacoes', ['tipo_imovel', 'imovel_nucleo_id'], {
    ...terreno, situacao: marca.situacao, origem: 'manual', observacao: marca.observacao, autor_id: marca.autorId,
  });
}

/** Desfaz a marcação à mão: a linha volta ao que a regra calcula agora. Sem marcação, não muda nada. */
export async function voltarAoAutomatico(trx: ExecutorDados, terreno: Terreno): Promise<void> {
  for (const linha of await trx.varrerTudo('terreno_situacoes', { filtros: { ...terreno } })) {
    const viva = await trx.buscar('terreno_situacoes', Number(linha.id), { travar: true });
    if (viva?.origem !== 'manual') continue;
    await trx.atualizar('terreno_situacoes', Number(viva.id), { origem: 'automatica', observacao: null, autor_id: null });
  }
  await recalcularSituacoes(trx, [terreno]);
}

/**
 * Tudo o que a tela mostra, por terreno que tem linha ou que algum estudo cita.
 *
 * Restaurar um estudo é da Lixeira da plataforma, que não avisa o app. Por isso a leitura confere a
 * tabela com a regra e responde o que a regra diz. A diferença só é gravada com `podeGravar`: quem tem
 * só leitura no app não grava nada por uma rota dele (`docs/permissoes.md` do SDK).
 */
export async function lerSituacoes(dados: ExecutorDados, podeGravar: boolean): Promise<Array<{ terreno: Terreno; linha?: Linha; estudos: Linha[] }>> {
  // A tabela ANTES dos estudos: o que alguém gravar entre as duas leituras aparece nos estudos, e a
  // regra refaz a situação com eles. Na ordem inversa, a resposta juntaria estudo velho e linha nova.
  const ler = async (): Promise<Leitura> => {
    const gravadas = porChave(await dados.varrerTudo('terreno_situacoes'));
    return { gravadas, citam: await lerCitacoes(dados, {}) };
  };
  let leitura = await ler();
  let mudar = pendencias(leitura);
  if (podeGravar && mudar.length > 0) {
    await dados.transaction((trx) => recalcularSituacoes(trx, mudar.map((m) => m.terreno)));
    leitura = await ler();
    mudar = pendencias(leitura);
  }
  const { citam, gravadas } = leitura;
  for (const { terreno, atual, situacao } of mudar) {
    if (situacao) gravadas.set(chaveDe(terreno), { origem: 'automatica', ...atual, situacao });
    else gravadas.delete(chaveDe(terreno));
  }
  return [...new Set([...gravadas.keys(), ...citam.keys()])].sort()
    .map((chave) => ({ terreno: terrenoDa(chave), linha: gravadas.get(chave), estudos: citam.get(chave) ?? [] }));
}

// Empresa: o agrupamento de estudos do consolidado. Aqui, só as regras puras que
// a aba Empresas, a tela de Estudos e a tela do estudo dividem.

/** Uma Empresa como `GET /empresas` a devolve. As contagens são de todos os estudos, inclusive os que a pessoa não abre. */
export interface Empresa {
  id: number;
  nome: string;
  descricao?: string | null;
  autor_nome?: string | null;
  criado_em?: string | null;
  estudos_alocados: number;
  estudos_aprovados: number;
}

/** O nome cabe em 200 caracteres no banco (`schema.json`). */
export const LIMITE_NOME_EMPRESA = 200;

export const SEM_EMPRESA = 'Sem Empresa';
/** Alocado, mas o nome não foi lido (ou a Empresa saiu da lista). */
const SEM_NOME = '—';
const LIMITE_NO_CARTAO = 40;
/** No botão do filtro, que não quebra linha: cabe em 360px. */
export const LIMITE_NO_FILTRO = 26;

/** O nome pronto para gravar, ou `null` quando está vazio ou passa do limite. */
export function nomeEmpresaLimpo(nome: string): string | null {
  const limpo = nome.trim();
  return limpo.length > 0 && limpo.length <= LIMITE_NOME_EMPRESA ? limpo : null;
}

/** Criar, editar e excluir Empresa pede nível de escrita no app, como criar estudo. */
export function podeGerirEmpresas(nivelApp: string | null | undefined): boolean {
  return nivelApp === 'escrita' || nivelApp === 'admin';
}

/** O rótulo de uma Empresa numa lista de escolha: dois nomes iguais levam o número, para dar para escolher. */
export function rotuloDaEmpresa(e: Empresa, empresas: readonly Empresa[]): string {
  return empresas.some((x) => x.id !== e.id && x.nome === e.nome) ? `${e.nome} (nº ${e.id})` : e.nome;
}

export function nomeDaEmpresa(id: unknown, empresas: readonly Empresa[] | null): string {
  const e = empresas?.find((x) => Number(x.id) === Number(id));
  return e ? rotuloDaEmpresa(e, empresas!) : SEM_NOME;
}

/** Na linha de detalhes do cartão e no botão do filtro o nome longo é cortado; inteiro, ele fica na dica. */
export function nomeCurto(nome: string, limite = LIMITE_NO_CARTAO): string {
  return nome.length > limite ? `${nome.slice(0, limite - 1).trimEnd()}…` : nome;
}

/** A chave do filtro da tela de Estudos: `sem` ou `empresa:<id>`. */
export function chaveDaEmpresa(id: unknown): string {
  return id == null ? 'sem' : `empresa:${Number(id)}`;
}

/** As opções do filtro, na ordem da lista (por nome): "Sem Empresa" primeiro. */
export function opcoesDeFiltro(empresas: readonly Empresa[]): Record<string, string> {
  return Object.fromEntries([['sem', SEM_EMPRESA], ...empresas.map((e) => [chaveDaEmpresa(e.id), rotuloDaEmpresa(e, empresas)])]);
}

/** As opções do campo Empresa do estudo. Valor vazio tira o estudo da Empresa. */
export function opcoesDeAlocacao(empresas: readonly Empresa[]): { valor: string; rotulo: string }[] {
  return [{ valor: '', rotulo: SEM_EMPRESA }, ...empresas.map((e) => ({ valor: String(e.id), rotulo: rotuloDaEmpresa(e, empresas) }))];
}

const contar = (n: number): string => (n === 1 ? '1 estudo' : `${n} estudos`);

/** O que a exclusão faz com os estudos, para a confirmação. */
export function avisoDeExclusao(alocados: number): string {
  if (alocados === 0) return 'Nenhum estudo está nela.';
  return `${contar(alocados)} ${alocados === 1 ? 'ficará' : 'ficarão'} sem Empresa. ${alocados === 1 ? 'O estudo não é excluído' : 'Os estudos não são excluídos'}.`;
}

/** O que aconteceu, com a contagem que o servidor devolveu. */
export function avisoDeExcluida(desalocados: number): string {
  return desalocados > 0 ? `Empresa excluída. ${contar(desalocados)} ${desalocados === 1 ? 'ficou' : 'ficaram'} sem Empresa.` : 'Empresa excluída.';
}

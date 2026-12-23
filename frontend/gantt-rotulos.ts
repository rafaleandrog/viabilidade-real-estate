// Coluna de nomes do Gantt do Cronograma: a margem acompanha o nome mais longo
// até um teto; acima dele o nome sai com reticências e o inteiro no `<title>`.
//
// A largura é ESTIMADA por classe de caractere, para cima: o SVG é montado antes
// de existir na página, e a fonte pode ainda não ter carregado. Sobra de margem é
// espaço vazio; falta de margem corta o começo do nome.

/** Margem mínima (a de sempre) e máxima, em unidades do `viewBox` de 800. */
export const MARGEM_MINIMA = 130;
export const MARGEM_MAXIMA = 260;
/** Respiro entre o nome e a barra, e entre o nome e a borda esquerda. */
export const RESPIRO_NOME = 8;
const RESPIRO_BORDA = 4;
const FONTE = 11;

/** Largura estimada de um caractere, em `em`. */
function larguraEm(c: string): number {
  if (/[ .,;:'|!ijl]/.test(c)) return 0.36;
  if (/[MWmw@%—]/.test(c)) return 0.98;
  if (/[frt()\-\/]/.test(c)) return 0.42;
  if (/[A-ZÀ-Þ&]/.test(c)) return 0.78;
  if (c.codePointAt(0)! < 0x250) return 0.6;
  return 1.1;
}

const largura = (texto: string): number =>
  [...texto].reduce((soma, c) => soma + larguraEm(c), 0) * FONTE;

export interface RotuloGantt {
  texto: string;
  /** O nome inteiro, só quando `texto` saiu com reticências. */
  completo: string | null;
}

/** A margem esquerda do desenho e o texto de cada nome, na ordem recebida. */
export function rotulosGantt(nomes: string[]): { margem: number; rotulos: RotuloGantt[] } {
  const reserva = RESPIRO_NOME + RESPIRO_BORDA;
  const cabe = MARGEM_MAXIMA - reserva;
  const rotulos = nomes.map((nome): RotuloGantt => {
    if (largura(nome) <= cabe) return { texto: nome, completo: null };
    const letras = [...nome];
    while (letras.length > 1 && largura(`${letras.join('')}…`) > cabe) letras.pop();
    return { texto: `${letras.join('').trimEnd()}…`, completo: nome };
  });
  const maior = Math.max(0, ...rotulos.map((r) => largura(r.texto)));
  return { margem: Math.min(MARGEM_MAXIMA, Math.max(MARGEM_MINIMA, Math.ceil(maior) + reserva)), rotulos };
}

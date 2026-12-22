// Os pontos de uma curva de distribuição, do jeito que a aba Curvas os mostra: o mês, o percentual
// gravado e o acumulado. Função pura, fora do componente, para o gráfico e a tabela lerem a mesma
// lista — e para o teste conferir que ela é a dos pontos gravados.

export interface PontoDaCurva {
  mes: number;
  pct: number;
  acumulado: number;
}

export interface CurvaEmPontos {
  pontos: PontoDaCurva[];
  soma: number;
  /** O mesmo predicado que o salvar e o backend (`validarValoresCurva`) usam. */
  somaFecha: boolean;
}

// Só para a soma em ponto flutuante não mostrar 99,99999999 onde os pontos fecham.
const limpar = (v: number) => Math.round(v * 1e6) / 1e6;

export function somaFecha(soma: number): boolean {
  return Math.abs(soma - 100) <= 0.01;
}

export function curvaEmPontos(valores: unknown): CurvaEmPontos {
  const linhas = (Array.isArray(valores) ? valores : [])
    .map((v: any) => ({ mes: Number(v?.mes), pct: Number(v?.pct) || 0 }))
    .sort((a, b) => a.mes - b.mes);
  let corrente = 0;
  const pontos = linhas.map((l) => {
    corrente += l.pct;
    return { ...l, acumulado: limpar(corrente) };
  });
  const soma = limpar(corrente);
  return { pontos, soma, somaFecha: somaFecha(soma) };
}

// Soma das áreas dos imóveis vinculados ao estudo (tela do terreno do Núcleo).
// Leitura que falhou é `null`, e nunca zero: com uma delas a soma é parcial e não se grava.

export interface SomaAreas {
  /** Soma das áreas lidas, em m² com 2 casas (a escala da coluna). */
  total: number;
  /** Quantas leituras falharam; acima de zero, `total` é parcial. */
  falhas: number;
}

const centesimos = (v: unknown): number => Math.round((Number(v) || 0) * 100);

/** `area` `null` é leitura que falhou; imóvel sem área cadastrada chega aqui como `0`. */
export function somarAreas(areas: (number | null)[]): SomaAreas {
  let total = 0;
  let falhas = 0;
  for (const a of areas) {
    if (a === null) falhas += 1;
    else total += a;
  }
  return { total: centesimos(total) / 100, falhas };
}

/** A área gravada no estudo difere de uma soma completa: falta refazê-la. */
export function somaPendente(soma: SomaAreas, gravada: unknown): boolean {
  return soma.falhas === 0 && centesimos(soma.total) !== centesimos(gravada);
}

// Monta os limites (min/max) e as faixas coloridas de um medidor a partir do
// benchmark. Se o admin configurou min/máx + 2 cortes (na aba Benchmark), usa 3
// faixas com cores fixas por semântica (vermelho/amarelo/verde), invertidas quando
// a regra é "não exceder" (menor é melhor). Sem configuração válida, cai na faixa
// automática de 2 cores em torno da meta. Função pura, testada.

export interface FaixaMedidor { ate: number; cor: string; }
export interface ConfigMedidor {
  min: number; max: number; faixas: FaixaMedidor[];
  // #451: o valor recebido está fora de [min, max]. Só o ramo CONFIGURADO
  // estoura — o fallback automático (abaixo) adapta o `max` ao valor e nunca
  // dispara. Sem isto, um valor 70,32 num medidor 20–40 desenhava o ponteiro
  // encostado no fim da escala, indistinguível de um valor exatamente 40.
  foraEscala: boolean;
}

const COR = {
  erro: 'var(--cor-erro)',
  alerta: 'var(--cor-alerta)',
  sucesso: 'var(--cor-sucesso)',
} as const;

// Configurado = os 4 valores finitos e estritamente crescentes (min<f1<f2<max).
function limitesConfigurados(b: any): [number, number, number, number] | null {
  const cMin = Number(b?.medidor_min);
  const c1 = Number(b?.medidor_faixa1_ate);
  const c2 = Number(b?.medidor_faixa2_ate);
  const cMax = Number(b?.medidor_max);
  const ok = [cMin, c1, c2, cMax].every(Number.isFinite) && cMin < c1 && c1 < c2 && c2 < cMax;
  return ok ? [cMin, c1, c2, cMax] : null;
}

// #571: `val` aceita `null` — indicador com denominador inválido (ex.: VGV ≤
// 0). Sem valor definido não há como desenhar o ponteiro honestamente numa
// escala; `null` é tratado como "sem medidor", o mesmo desfecho de um
// benchmark sem configuração válida (`meta <= 0` abaixo).
export function montarMedidor(b: any, val: number | null): ConfigMedidor | null {
  if (val === null) return null;
  const naoExceder = b?.regra_comparacao === 'nao_exceder';
  const limites = limitesConfigurados(b);
  if (limites) {
    const [cMin, c1, c2, cMax] = limites;
    // Cores fixas; "não exceder" inverte (verde na região baixa).
    const cores = naoExceder ? [COR.sucesso, COR.alerta, COR.erro] : [COR.erro, COR.alerta, COR.sucesso];
    return {
      min: cMin, max: cMax,
      faixas: [{ ate: c1, cor: cores[0] }, { ate: c2, cor: cores[1] }, { ate: cMax, cor: cores[2] }],
      foraEscala: val < cMin || val > cMax,
    };
  }
  // Fallback automático (2 faixas em torno da meta). `max` já se adapta ao
  // valor recebido (`val * 1.2` entra no máximo), então este ramo nunca
  // estoura — `foraEscala` fica sempre false aqui, por construção.
  const meta = Number(b?.valor) || 0;
  if (meta <= 0) return null;
  const max = Math.max(meta * 2, val * 1.2, meta + 10);
  const faixas: FaixaMedidor[] = naoExceder
    ? [{ ate: meta, cor: COR.sucesso }, { ate: max, cor: COR.erro }]
    : [{ ate: meta, cor: COR.erro }, { ate: max, cor: COR.sucesso }];
  return { min: 0, max, faixas, foraEscala: false };
}

// Medidor da aba Benchmark: as quatro faixas GRAVADAS, com a agulha na META do
// indicador (no Resumo e nos Gráficos a agulha é o valor do estudo). As faixas
// saem de `montarMedidor`, a mesma função das telas do estudo. `null` = a aba
// mostra só os números: falta a meta, falta um dos quatro limites, ou eles não
// estão em ordem crescente. A faixa automática em torno da meta não entra aqui:
// com a agulha na própria meta, ela não diria nada sobre o que está gravado.
export function montarMedidorDaMeta(b: any): (ConfigMedidor & { meta: number }) | null {
  const vazio = (v: unknown) => v === null || v === undefined || v === '';
  const gravados = [b?.valor, b?.medidor_min, b?.medidor_faixa1_ate, b?.medidor_faixa2_ate, b?.medidor_max];
  if (gravados.some(vazio)) return null;
  const meta = Number(b.valor);
  if (!Number.isFinite(meta) || !limitesConfigurados(b)) return null;
  const cfg = montarMedidor(b, meta);
  return cfg && { ...cfg, meta };
}

// Cor da faixa do velocímetro em que o valor cai (config de 3 faixas ou fallback
// de 2). No corte exato o KPI fica na faixa mais favorável; o arco do medidor
// trata `ate` como inclusivo e pinta esse ponto com a faixa de baixo — só ali
// as duas cores podem diferir. null quando não há medidor válido.
function corFaixa(b: any, val: number | null): string | null {
  // #571: sai cedo e explícito — `montarMedidor` também recusa `null`, mas
  // por dentro dele o TS não consegue estreitar o `val` desta função de volta
  // para `number` só porque `cfg` saiu não-nulo.
  if (val === null) return null;
  const cfg = montarMedidor(b, val);
  if (!cfg) return null;
  return faixaDoValor(b, cfg.faixas, val).cor;
}

// Faixa em que o valor cai, comparando o valor de PLENA precisão (nunca
// arredondado antes) com o corte. Valor exatamente NO corte pertence à faixa
// melhor: em "atingir ou superar" a faixa de cima (atingir a meta é cumpri-la);
// em "não exceder" a de baixo (igual ao teto não o ultrapassa).
export function faixaDoValor(b: any, faixas: FaixaMedidor[], val: number): FaixaMedidor {
  const naoExceder = b?.regra_comparacao === 'nao_exceder';
  const achada = faixas.find((f) => (naoExceder ? val <= f.ate : val < f.ate));
  return achada ?? faixas[faixas.length - 1];
}

// Variante (sucesso/alerta/erro) da faixa — colore o texto de urbi-kpi e o
// ícone de status (`urbi-icone` círculo) com os 3 níveis do velocímetro. A tela
// não usa emoji: o status é um ícone da plataforma pintado por token.
const VARIANTE: Record<string, string> = {
  [COR.erro]: 'erro',
  [COR.alerta]: 'alerta',
  [COR.sucesso]: 'sucesso',
};

export function varianteFaixa(b: any, val: number | null): string {
  const cor = corFaixa(b, val);
  return cor ? (VARIANTE[cor] ?? '') : '';
}

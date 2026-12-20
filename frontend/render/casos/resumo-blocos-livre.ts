// O caso `resumo-blocos` num estudo sem operação de funding: o Resumo lê o
// Fluxo de Caixa Livre. Ver o topo de `resumo-blocos.ts`.
import { casoResumo } from './resumo-blocos.js';

export const caso = casoResumo('resumo-blocos-livre', { comFunding: false, gruposAplicados: false });

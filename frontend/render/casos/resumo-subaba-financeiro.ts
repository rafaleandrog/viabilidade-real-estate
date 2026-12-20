// O caso `resumo-blocos` com os grupos de Receitas já aplicados: a primeira
// pendência de Viabilidade é a taxa de desconto vazia, na sub-aba Financeiro.
// Clicar na linha de Viabilidade do cartão "O que falta" tem de abrir
// Viabilidade NESSA sub-aba, e não na padrão (Receitas). Ver o topo de
// `resumo-blocos.ts`.
import { casoResumo } from './resumo-blocos.js';

export const caso = casoResumo('resumo-subaba-financeiro', { comFunding: true, gruposAplicados: true });

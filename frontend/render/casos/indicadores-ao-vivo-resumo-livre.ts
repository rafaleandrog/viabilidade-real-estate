// Caso de render: a mesma paridade de `indicadores-ao-vivo-resumo`, num estudo
// sem operação de funding — o Resumo e o painel leem o Fluxo de Caixa Livre.
import { casoParidade } from './indicadores-ao-vivo-resumo.js';

export const caso = casoParidade('indicadores-ao-vivo-resumo-livre', false);

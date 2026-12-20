// Caso de render: a barra de etapas do Avançado em todas as páginas, em toda
// largura (Rodada 18, fase 4). Mesma montagem do caso `data-room` (a
// `viab-tela-avancado` inteira); a medida percorre as oito páginas.

import { caso as base } from './data-room.js';
import { medirEtapas } from './paginas-celular.js';

export const caso = {
  ...base,
  nome: 'paginas-celular-avancado',
  // A medida percorre as oito páginas e volta à da montagem; o que se exige é
  // a barra (o data room, exigido pelo caso base, é medido no caso dele).
  exigir: [{ seletor: 'urbi-abas.etapas', minimo: 1 }],
  // A medida troca de página: a página aberta na montagem é a do caso base.
  // A página Custos tem id interno `obra` e slug público `custos` (#250): a
  // barra precisa emitir o SLUG.
  medir: (raiz: HTMLElement) => medirEtapas(raiz, 'obra'),
};

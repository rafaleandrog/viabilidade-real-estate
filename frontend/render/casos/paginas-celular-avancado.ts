// Caso de render: navegação de páginas do Avançado no celular e no desktop
// (#1035). Mesma montagem do caso `data-room` (a `viab-tela-avancado` inteira).

import { caso as base } from './data-room.js';
import { medirPaginas } from './paginas-celular.js';

export const caso = {
  ...base,
  nome: 'paginas-celular-avancado',
  // A página Custos tem id interno `obra` e slug público `custos` (#250):
  // a barra precisa emitir o SLUG, como a lista lateral.
  medir: (raiz: HTMLElement) => medirPaginas(raiz, 'viab-tela-avancado', 'obra'),
};

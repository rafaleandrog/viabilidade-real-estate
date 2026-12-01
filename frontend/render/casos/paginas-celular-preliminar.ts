// Caso de render: navegação de páginas do Preliminar no celular e no desktop
// (#1035). Mesma montagem do caso `estudo-derivar-botao` (o estudo Preliminar
// inteiro, aberto por um editor).

import { caso as base } from './estudo-derivar-botao.js';
import { medirPaginas } from './paginas-celular.js';

export const caso = {
  ...base,
  nome: 'paginas-celular-preliminar',
  medir: (raiz: HTMLElement) => medirPaginas(raiz, 'viab-tela-preliminar', 'graficos'),
};

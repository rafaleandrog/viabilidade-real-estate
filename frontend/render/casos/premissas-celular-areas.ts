// Caso de render: a tabela de Áreas (Incorporação) da tela de Premissas no
// celular (#1034). Mesma montagem de `cascata-areas-incorporacao`.

import { caso as base } from './cascata-areas-incorporacao.js';
import { medirTabelaPremissas } from './premissas-celular.js';

export const caso = {
  ...base,
  nome: 'premissas-celular-areas',
  medir: (raiz: HTMLElement) => medirTabelaPremissas(raiz, 'table.areas'),
};

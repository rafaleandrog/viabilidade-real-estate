// Caso de render: a tabela de Produtos da tela de Premissas no celular (#1034).
// Mesma montagem de `catalogo-produtos-tipo`.

import { caso as base } from './catalogo-produtos-tipo.js';
import { medirTabelaPremissas } from './premissas-celular.js';

export const caso = {
  ...base,
  nome: 'premissas-celular-produtos',
  // O caso de base exige as `col` do colgroup VISÍVEIS; no modo bloco do
  // celular o colgroup e o cabeçalho ficam ocultos de propósito. Aqui basta a
  // tabela com as linhas e os campos.
  exigir: [
    { seletor: 'table.prod', minimo: 1 },
    { seletor: 'table.prod td.tipo urbi-select', minimo: 2 },
  ],
  medir: (raiz: HTMLElement) => medirTabelaPremissas(raiz, 'table.prod'),
};

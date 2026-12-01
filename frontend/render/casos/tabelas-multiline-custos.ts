// Caso de render: a(s) `urbi-tabela` desta tela chegam com `responsivo="multiline"` (#1032).
// Mesma montagem de `custos-bases-pct`; ver o topo de `tabelas-multiline.ts`.

import { caso as base } from './custos-bases-pct.js';
import { medirTabelas } from './tabelas-multiline.js';

export const caso = { ...base, nome: 'tabelas-multiline-custos', medir: medirTabelas };

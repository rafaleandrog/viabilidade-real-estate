// Caso de render: a(s) `urbi-tabela` desta tela chegam com `responsivo="multiline"` (#1032).
// Mesma montagem de `painel-abas-lazy`; ver o topo de `tabelas-multiline.ts`.

import { caso as base } from './painel-abas-lazy.js';
import { medirTabelas } from './tabelas-multiline.js';

export const caso = { ...base, nome: 'tabelas-multiline-painel', medir: medirTabelas };

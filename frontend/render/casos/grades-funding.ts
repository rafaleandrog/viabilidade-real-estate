// A tela de `funding-linha-aberta`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './funding-linha-aberta.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-funding', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

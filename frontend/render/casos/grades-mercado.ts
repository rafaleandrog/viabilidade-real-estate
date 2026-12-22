// A tela de `mercado-pagina`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './mercado-pagina.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-mercado', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

// A tela de `custos-consolidado`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './custos-consolidado.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-custos', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

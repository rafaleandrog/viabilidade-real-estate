// A tela de `sensibilidade-celular`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './sensibilidade-celular.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-sensibilidade', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

// A tela de `funding-antecipacao`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './funding-antecipacao.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-antecipacao', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

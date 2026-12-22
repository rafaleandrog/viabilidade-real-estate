// A tela de `receitas-leitura-grupos`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './receitas-leitura-grupos.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-receitas', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

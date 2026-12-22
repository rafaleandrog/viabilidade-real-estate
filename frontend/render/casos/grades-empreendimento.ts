// A tela de `empreendimento-informacoes`, com a medida das grades no lugar da dele. Ver `medir-grades.ts`.
import { caso as base } from './empreendimento-informacoes.js';
import { medirGrades } from './medir-grades.js';

export const caso = { ...base, nome: 'grades-empreendimento', medir: async (raiz: HTMLElement) => medirGrades(raiz) };

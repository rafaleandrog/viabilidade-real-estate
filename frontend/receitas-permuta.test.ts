// A aba Receitas mostra, por Grupo, quantas unidades vão para a permuta física
// e quanto sobra à venda — e o número tem de ser o MESMO que o motor usa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularFluxo, type FluxoConfig } from './fluxo-caixa-motor.js';
import { linhasReceitaDosGrupos, permutaPorGrupo } from './receitas-permuta.js';

const catalogo = [{ id: 7, nome: 'Lote 250', area_privativa_m2: 250, quantidade: 200 }];
const permuta = [{ id: 1, grupo: 'terreno', categoria: 'Preço', subcategoria: 'Permuta física',
  permuta_tipologia_id: 7, permuta_quantidade: 30 }];
const fases = [
  { id: 1, nome: 'G1', alocacoes: [{ id: 11, tipologia_id: 7, unidades: 20, preco_m2: 1000 }] },
  { id: 2, nome: 'G2', alocacoes: [{ id: 21, tipologia_id: 7, unidades: 180, preco_m2: 1000 }] },
];

test('lotes à venda = alocados − permutados, por Grupo, e a soma fecha com o motor', () => {
  const m = permutaPorGrupo(fases, catalogo, permuta);
  // A reserva consome o G1 inteiro (20) e as 10 restantes do G2.
  assert.deepEqual([m.get(1)!.permutadas, m.get(1)!.aVenda], [20, 0]);
  assert.deepEqual([m.get(2)!.permutadas, m.get(2)!.aVenda], [10, 170]);
  assert.equal(m.get(2)!.porAlocacao.get(21), 10);
  const vgvAVenda = m.get(1)!.vgvAVenda + m.get(2)!.vgvAVenda;
  assert.equal(vgvAVenda, 170 * 250 * 1000);

  const calc = calcularFluxo({
    dataInicio: 'jan/2027', taxaDescontoAa: 12, jurosTabelaAaEstudo: 0,
    cronograma: [{ evento: 'lancamento', inicio_mes: 0, duracao_meses: 1 }, { evento: 'obra', inicio_mes: 1, duracao_meses: 6 }],
    linhasReceita: linhasReceitaDosGrupos(fases, catalogo).map((l) => ({ ...l, absorcao: { modo: 'linear' } })),
    linhasCusto: permuta, areaTerreno: 0,
  } as FluxoConfig);
  assert.equal(calc.vgvVendavel, vgvAVenda, 'a tela e o motor dão o mesmo VGV à venda');
});

test('sem linha de permuta física, nada sai: à venda = alocado', () => {
  const m = permutaPorGrupo(fases, catalogo, []);
  assert.equal(m.get(2)!.permutadas, 0);
  assert.equal(m.get(2)!.aVenda, 180);
  assert.equal(m.get(2)!.vgvAVenda, m.get(2)!.vgv);
});

test('a aba Receitas carrega os Custos e mostra o que sobra à venda (fiação)', () => {
  const fonte = readFileSync(new URL('./tela-fluxo-receitas.ts', import.meta.url), 'utf8');
  assert.match(fonte, /listarCustosAvancado\(this\.estudo\.id\)/);
  assert.match(fonte, /permutaPorGrupo\(this\.fases, this\.tipologias, this\.custos\)/);
  assert.match(fonte, /VGV à venda/);
});

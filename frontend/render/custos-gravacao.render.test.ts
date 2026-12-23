// O que cada campo de Custos e de Tipologias grava, corpo por corpo. A tabela `CORPOS`
// foi medida na tela que gravava a cada alteração, antes do "Salvar alterações": é a
// referência de que mudar o momento da gravação não mudou o que se grava.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarRender } from '../../scripts/render-check.mjs';
import { declaracoesOciosas, motivoParaPular, naoDeclaradas, relato } from './apoio.js';

const pular = await motivoParaPular();

const CORPOS: Record<string, [rota: string, corpo: Record<string, unknown>]> = {
  'categoria com troca de unidade': ['custos/3', {
    categoria: 'Corretagem de vendas', subcategoria: null, orcamento_valor_canonico: 300000, orcamento_valor: 0.594436078307046, orcamento_unidade: 'pct_vgv',
  }],
  'categoria que muda o evento': ['custos/3', { categoria: 'Manutenção pós-obra', subcategoria: null, cronograma_evento: 'pos_obra', fase_ancora_id: null }],
  'subcategoria': ['custos/1', { subcategoria: 'Permuta física' }],
  'subcategoria em texto livre': ['custos/8', { subcategoria: 'Sondagem' }],
  'tipologia da permuta física': ['custos/5', { permuta_tipologia_id: 2 }],
  'quantidade da permuta física': ['custos/5', { permuta_quantidade: 4 }],
  'valor em R$ com centavos': ['custos/1', { orcamento_valor: 9500000.5, orcamento_valor_canonico: 9500000.5 }],
  'valor em % com vírgula': ['custos/4', { orcamento_valor: 3.75, orcamento_valor_canonico: 1892550 }],
  'valor apagado': ['custos/1', { orcamento_valor: null, orcamento_valor_canonico: null }],
  'valor zero': ['custos/1', { orcamento_valor: 0, orcamento_valor_canonico: 0 }],
  'unidade R$ para % VGV': ['custos/3', { orcamento_valor_canonico: 300000, orcamento_valor: 0.594436078307046, orcamento_unidade: 'pct_vgv' }],
  'unidade R$ para R$/m²': ['custos/1', { orcamento_valor_canonico: 9000000, orcamento_valor: 1875, orcamento_unidade: 'rs_m2_terreno' }],
  'deduzir impostos': ['custos/6', { permuta_financeira_deduzir_imposto: true }],
  'deduzir corretagem': ['custos/6', { permuta_financeira_deduzir_corretagem: true }],
  'Preço por curva': ['custos/1', { distribuicao_modo: 'fixo', curva_id: 21 }],
  'Preço por vendas': ['custos/1', { distribuicao_modo: 'sales_revenue', curva_id: null }],
  'curva': ['custos/7', { curva_id: 21 }],
  'evento do cronograma': ['custos/7', { cronograma_evento: 'obra', fase_ancora_id: null }],
  'fase do cronograma': ['custos/7', { fase_ancora_id: 31, cronograma_evento: 'customizado' }],
  'da fase para um evento': ['custos/9', { cronograma_evento: 'lancamento', fase_ancora_id: null }],
  'da fase para customizado': ['custos/9', { cronograma_evento: 'customizado', fase_ancora_id: null }],
  'início': ['custos/7', { inicio_mes: 5 }],
  'duração': ['custos/7', { duracao_meses: 9 }],
  'nome da tipologia': ['tipologias/1', { nome: 'Studio garden' }],
  'tipo da tipologia': ['tipologias/1', { tipo_unidade: 'loja' }],
  'tipologia: área': ['tipologias/1', { area_privativa_m2: 32.5 }],
  'tipologia: dormitórios': ['tipologias/1', { dormitorios: 2 }],
  'tipologia: vagas': ['tipologias/1', { vagas: 1 }],
  'tipologia: unidades': ['tipologias/1', { quantidade: 45 }],
};

/** Campos do corpo antigo que repetiam o valor já gravado na linha: o rascunho só leva o que mudou. */
const REPETIDOS: Record<string, string[]> = {
  'categoria com troca de unidade': ['subcategoria'],
  'categoria que muda o evento': ['subcategoria', 'fase_ancora_id'],
  // A linha 1 não tem o equivalente em R$ gravado: apagar o valor não o muda.
  'valor apagado': ['orcamento_valor_canonico'],
  'Preço por curva': ['distribuicao_modo'],
  'Preço por vendas': ['curva_id'],
  'evento do cronograma': ['fase_ancora_id'],
  'fase do cronograma': ['cronograma_evento'],
  'da fase para customizado': ['cronograma_evento'],
};

async function medir(caso: string): Promise<{ m: any; a: any }> {
  const a = await verificarRender({ caso, larguras: [1280] });
  assert.deepEqual(a.erroConsole, [], 'a página lançou erro' + relato(a));
  assert.deepEqual(naoDeclaradas(a), [], relato(a));
  assert.deepEqual(declaracoesOciosas(a), [], relato(a));
  return { m: a.extra?.['1280'], a };
}

test('cada campo de Custos e de Tipologias grava o corpo de sempre', { skip: pular ?? false }, async () => {
  const { m } = await medir('custos-gravacao');
  assert.deepEqual(Object.keys(m).sort(), Object.keys(CORPOS).sort());
  for (const [gesto, [rota, corpo]] of Object.entries(CORPOS)) {
    const novo = Object.fromEntries(Object.entries(corpo).filter(([campo]) => !(REPETIDOS[gesto] ?? []).includes(campo)));
    assert.deepEqual(m[gesto], {
      antes: [], gravados: [{ metodo: 'PATCH', rota: `/estudos/4242/avancado/${rota}`, corpo: novo }], resta: false,
    }, gesto);
  }
});

test('#1157: abrir Custos de estudo que já tem linhas não grava, e a tela mostra o prazo do cálculo', { skip: pular ?? false }, async () => {
  const { m } = await medir('custos-abrir');
  for (const tipo of ['incorporacao', 'loteamento']) {
    // Falta a Corretagem, e as duas Construções estão fora da Obra: nada disso é gravado ao abrir.
    assert.deepEqual(m.escritas[`${tipo}, edita`], []);
    assert.deepEqual(m.escritas[`${tipo}, só lê`], []);
    assert.deepEqual(m.escritas[`${tipo}, só lê, sem linhas`], []);
    const novo = m.escritas[`${tipo}, estudo novo`];
    assert.equal(novo.length, 3, 'o estudo sem nenhuma linha recebe as três padrão, uma vez');
    assert.ok(novo.every((e: string) => e.startsWith('POST ')));
  }
  assert.deepEqual(m.escritas.medida, []);
  assert.equal(typeof m.tirAntes, 'number');
  assert.equal(m.tirDepois, m.tirAntes, 'abrir a tela mudou a TIR');
  // Criadas sem evento: o cálculo usa mês 0 e duração 1, e é isso que aparece, editável.
  const daApi = { cronograma: 'customizado', inicio: 0, duracao: 1 };
  assert.deepEqual(m.api, [daApi, daApi]);
  assert.deepEqual(m.ancorada, { seletor: false, texto: 'Obra', inicio: 'fev/28', duracao: '24 meses' });
});

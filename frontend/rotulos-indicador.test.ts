import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numerosDoCartao } from './estudo-cartao.js';
import { readFileSync } from 'node:fs';
import { INVENTARIO_ROTULOS_INDICADOR, ROTULOS_COM_EXCECAO_DOCUMENTADA } from './rotulos-indicador.js';

// #443 critério de aceite 3: "um teste de unicidade de rótulo... sobre uma
// tabela INVENTARIO_ROTULOS_INDICADOR exportada (rótulo → função-fonte). O teste afirma
// que nenhum rótulo aparece duas vezes com funções-fonte diferentes."
//
// A tabela é mantida à mão (não há parser de AST aqui) — o que a torna mais
// que decoração são as DUAS asserções abaixo: a de unicidade confere a
// TABELA em si (pega quem adiciona uma entrada conflitante); a de "wiring"
// confere que o texto de cada `rotulo` REALMENTE existe no arquivo citado
// (pega quem reverte um rótulo no componente sem atualizar esta tabela — ou
// vice-versa). Nenhuma das duas sozinha bastaria.

test('INVENTARIO_ROTULOS_INDICADOR: nenhum rótulo repete com função-fonte diferente (fora das exceções documentadas)', () => {
  const porRotulo = new Map<string, Set<string>>();
  for (const r of INVENTARIO_ROTULOS_INDICADOR) {
    if (!porRotulo.has(r.rotulo)) porRotulo.set(r.rotulo, new Set());
    porRotulo.get(r.rotulo)!.add(r.fonte);
  }
  for (const [rotulo, fontes] of porRotulo) {
    // Exceção documentada: só as duas fontes que ela nomeia; uma terceira reprova.
    const excecao = ROTULOS_COM_EXCECAO_DOCUMENTADA[rotulo] ?? [];
    if (excecao.length && [...fontes].every((f) => excecao.includes(f))) continue;
    assert.equal(
      fontes.size, 1,
      `rótulo "${rotulo}" aparece com ${fontes.size} funções-fonte diferentes: ${[...fontes].join(' | ')}. ` +
      'Ou é o mesmo rótulo/fórmula (junte as entradas), ou é uma colisão real (renomeie um dos dois).',
    );
  }
});

test('INVENTARIO_ROTULOS_INDICADOR: nenhuma entrada duplicada exata (mesmo rótulo + mesmo arquivo)', () => {
  const chaves = new Set<string>();
  for (const r of INVENTARIO_ROTULOS_INDICADOR) {
    for (const arq of r.arquivos) {
      const chave = `${r.rotulo}::${arq}`;
      assert.ok(!chaves.has(chave), `entrada duplicada: ${chave}`);
      chaves.add(chave);
    }
  }
});

/**
 * Remove comentários (linha `//...` e bloco `/star ... star/`) antes de
 * procurar um rótulo no código-fonte.
 *
 * ⚠️ Sem isto o teste de wiring é decorativo: os próprios comentários que
 * este PR (#443/#474) acrescentou explicando a renomeação CITAM o texto do
 * rótulo novo em prosa (ex.: "...(VGV potencial, Resultado, Margem de
 * caixa...)"). Reverter o `rotulo="VGV potencial"` de volta para `"VGV"` no
 * template deixa o comentário intacto, e um `includes()` ingênuo continua
 * achando "VGV potencial" — só que na FRASE, não no CÓDIGO. Medido por
 * mutação nesta sessão: reverter os três `rotulo=` de `tela-resumo.ts`
 * SEM esta função passava os 4 testes deste arquivo. Com ela, quebra.
 */
function semComentarios(conteudo: string): string {
  return conteudo
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((linha) => {
      const i = linha.indexOf('//');
      return i === -1 ? linha : linha.slice(0, i);
    })
    .join('\n');
}

test('INVENTARIO_ROTULOS_INDICADOR: cada rótulo declarado existe DE FATO no(s) arquivo(s) citado(s), FORA de comentários (wiring)', () => {
  for (const r of INVENTARIO_ROTULOS_INDICADOR) {
    for (const arq of r.arquivos) {
      // `arq` é relativo à raiz do repo; este arquivo de teste mora em
      // `frontend/`, um nível abaixo — daí o `../`.
      const bruto = readFileSync(new URL(`../${arq}`, import.meta.url), 'utf8');
      const conteudo = semComentarios(bruto);
      assert.ok(
        conteudo.includes(r.rotulo),
        `"${r.rotulo}" não foi encontrado em CÓDIGO (fora de comentários) de ${arq} — a tabela ` +
        'INVENTARIO_ROTULOS_INDICADOR desincronizou do código (rótulo revertido no componente, ou a tabela ' +
        'nunca foi atualizada). Um comentário citando o texto não basta.',
      );
    }
  }
});

test('ROTULOS_COM_EXCECAO_DOCUMENTADA: VGV e Margem do cartão dizem a definição do nível no title', () => {
  // O cartão mostra Preliminar e Avançado com o mesmo rótulo; quem desambigua é o title.
  const r = { vgv: 1_000_000, resultado: 1, margemPct: 10, roiPct: 5, areaLiquidaVenda: 1 };
  const titulo = (nivel: string, rotulo: string) =>
    numerosDoCartao({ nivel_analise: nivel }, r, false).find((n) => n.rotulo === rotulo)!.title;
  assert.match(titulo('preliminar', 'VGV'), /VGV nominal .*\(Preliminar\)/);
  assert.match(titulo('avancado', 'VGV'), /Receita Bruta .*\(Avançado\)/);
  assert.match(titulo('preliminar', 'Margem'), /resultado \/ VGV nominal \(Preliminar\)/);
  assert.match(titulo('avancado', 'Margem'), /Receita Bruta .*antes do funding \(Avançado\)/);
});

test('ROTULOS_COM_EXCECAO_DOCUMENTADA: cada exceção trava em exatamente DUAS fontes conhecidas', () => {
  for (const [rotulo, fontes] of Object.entries(ROTULOS_COM_EXCECAO_DOCUMENTADA)) {
    assert.equal(
      new Set(fontes).size, 2,
      `exceção "${rotulo}" precisa ter exatamente 2 fontes distintas documentadas (tem ${new Set(fontes).size}) — ` +
      'uma terceira fonte para o mesmo rótulo é uma colisão nova, não uma exceção conhecida.',
    );
  }
  // Se um dos dois sair do cartão, a exceção fica órfã e é hora de apagá-la.
  const rotulos = numerosDoCartao({}, null, false).map((n) => n.rotulo);
  for (const rotulo of Object.keys(ROTULOS_COM_EXCECAO_DOCUMENTADA)) {
    assert.ok(rotulos.includes(rotulo), `"${rotulo}" (exceção documentada) não está mais no cartão do estudo — apague a exceção`);
  }
});

// Roteiro dos três gráficos em R$ milhões (issue 1141) e do payback sem data de início (issue 1147), com
// os primitivos REAIS da plataforma:
//
//   PASTA_GRAFICOS=<pasta> node scripts/celular/rodar.mjs https://<sua-instancia> --larguras 1360,900,390 \
//     --roteiro scripts/celular/roteiros/graficos-em-milhoes.mjs
//
// Fotografa cada gráfico com os dados do estudo e depois com a série forçada a nove dígitos (R$ 987
// milhões) e com negativos, e reprova rótulo que passe da borda do próprio gráfico. O payback é
// fotografado no Fluxo de Caixa com a data de início apagada só na leitura (nada é gravado).

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

/** Os textos do SVG do gráfico que saem da caixa dele. */
const cortados = (el) => {
  const caixa = el.getBoundingClientRect();
  const textos = [...el.shadowRoot.querySelectorAll('svg text')];
  return {
    quantos: textos.length,
    fora: textos.filter((t) => {
      const r = t.getBoundingClientRect();
      return r.width > 0 && (r.left < caixa.left - 0.5 || r.right > caixa.right + 0.5);
    }).map((t) => t.textContent.trim()),
    titulo: el.getAttribute('titulo') ?? '',
  };
};

/** Série de nove dígitos (em milhões), com a última negativa. */
const forcar = (el, sinal) => {
  const maior = Math.max(1e-9, ...el.series.flatMap((s) => s.valores.map((v) => Math.abs(v ?? 0))));
  el.series = el.series.map((s) => ({ ...s, valores: s.valores.map((v) => (v ?? 0) * sinal * 987.654321 / maior) }));
};

export default async function roteiro({ pag, ids, abrir, foto, nome }) {
  const folga = (ms = 600) => pag.waitForTimeout(ms);
  const medir = async (grafico, passo) => {
    await grafico.scrollIntoViewIfNeeded();
    await folga();
    const m = await grafico.evaluate(cortados);
    conferir(m.quantos > 0, `${nome}: ${passo} sem rótulo de eixo para medir`);
    conferir(!m.fora.length, `${nome}: ${passo} com rótulo cortado: ${m.fora.join(' | ')}`);
    // Nos Custos o título é do bloco que envolve o gráfico: a foto leva os dois.
    const alvo = await grafico.evaluate((g) => g.parentElement.classList.contains('graf-bloco')) ? grafico.locator('xpath=..') : grafico;
    await alvo.screenshot({ path: `${process.env.PASTA_GRAFICOS}/${nome.replace('px ', '-')}-${passo}.png` });
  };
  const tres = async (grafico, passo) => {
    await medir(grafico, `${passo}-estudo`);
    await grafico.evaluate(forcar, 1);
    await medir(grafico, `${passo}-nove-digitos`);
    await grafico.evaluate(forcar, -1);
    await medir(grafico, `${passo}-negativos`);
  };

  await abrir(`/detalhe/${ids.av}/obra/obra`);
  const custos = pag.locator('viab-fluxo-custos urbi-card[titulo="Avanço da obra"]').first();
  await custos.waitFor();
  for (const titulo of ['Custo mensal da obra (R$ milhões)', 'Desembolso acumulado (R$ milhões)']) {
    conferir(await custos.getByText(titulo).count() === 1, `${nome}: falta o título "${titulo}"`);
  }
  await tres(custos.locator('urbi-grafico-colunas'), 'custos-mensal');
  await tres(custos.locator('urbi-grafico-area'), 'custos-acumulado');

  await abrir(`/detalhe/${ids.av}/funding/financiamento-producao`);
  const fap = pag.locator('viab-funding urbi-grafico-linha.grafico-fap');
  await fap.waitFor();
  conferir(await fap.getAttribute('titulo') === 'Alavancagem mês a mês (R$ milhões)', `${nome}: título do Funding`);
  await tres(fap, 'funding');

  // Sem data de início: a leitura dos parâmetros volta sem ela.
  await pag.route(/\/avancado\/parametros$/, async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const resposta = await r.fetch();
    return r.fulfill({ response: resposta, json: { ...await resposta.json(), data_inicio_projeto: null } });
  });
  await abrir(`/detalhe/${ids.av}/fluxo/fluxo-caixa`);
  const card = pag.locator('viab-fluxo-ver .kpi-card', { hasText: 'Payback' }).first();
  await card.waitFor();
  const texto = (await card.locator('.valor').textContent()).trim();
  conferir(/^M\+\d+$|^—$/.test(texto), `${nome}: payback sem data saiu "${texto}"`);
  await card.scrollIntoViewIfNeeded();
  await foto('payback-sem-data-cartao');
  await abrir(`/detalhe/${ids.av}/fluxo/analise-financeira`);
  const curva = pag.locator('viab-fluxo-ver svg[aria-label="Fluxo de caixa acumulado"]').filter({ visible: true }).first();
  await curva.waitFor();
  const svg = await curva.evaluate((s) => s.textContent);
  conferir(!svg.includes('null') && /Payback: M\+\d+/.test(svg), `${nome}: marco do payback sem data: ${svg}`);
  // No celular o gráfico rola de lado: a foto leva o marco para dentro da tela.
  await curva.evaluate((s) => [...s.querySelectorAll('text')].find((t) => t.textContent.includes('Payback'))
    .scrollIntoView({ block: 'center', inline: 'center' }));
  await folga();
  await curva.locator('xpath=ancestor::div[contains(@class,"graf-wrap")]').screenshot({ path: `${process.env.PASTA_GRAFICOS}/${nome.replace('px ', '-')}-payback-sem-data-grafico.png` });
}

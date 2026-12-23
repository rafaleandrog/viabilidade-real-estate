// Roteiro do Gantt do Cronograma com nome de fase longo e muito longo, com os primitivos REAIS da
// plataforma (a fonte deles é a que decide se o nome cabe na margem):
//
//   PASTA_GRAFICOS=<pasta> node scripts/celular/rodar.mjs https://<sua-instancia> --larguras 1360,390 \
//     --roteiro scripts/celular/roteiros/gantt-nomes.mjs
//
// As fases são postas só na leitura; nada é gravado. Reprova nome que passe da borda esquerda do
// desenho ou que encoste na barra.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

const FASES = [
  'Repasse',
  'Comercialização da segunda torre',
  'Comercialização da segunda torre e das lojas do térreo voltadas para a avenida',
];

export default async function roteiro({ pag, ids, abrir, nome }) {
  await pag.route(/\/avancado\/fases(\?.*)?$/, async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    return r.fulfill({ json: { dados: FASES.map((n, i) => ({ id: 900 + i, tipo: 'cronograma', nome: n, inicio_mes: i * 6, duracao_meses: 12 })) } });
  });
  await abrir(`/detalhe/${ids.av}/empreendimento/cronograma`);
  const gantt = pag.locator('viab-fluxo-cronograma .gantt-wrap').first();
  await gantt.waitFor();
  await pag.waitForTimeout(600);
  const m = await gantt.evaluate((w) => {
    const svg = w.querySelector('svg');
    const barra = Math.min(...[...svg.querySelectorAll('rect')].map((r) => r.getBBox().x));
    return {
      barra,
      nomes: [...svg.querySelectorAll('text[text-anchor="end"]')].map((t) => {
        const c = t.getBBox();
        return { texto: [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(), titulo: t.querySelector('title')?.textContent ?? null, esquerda: c.x, direita: c.x + c.width };
      }),
    };
  });
  for (const n of m.nomes) {
    conferir(n.esquerda >= 0, `${nome}: "${n.texto}" cortado à esquerda (${n.esquerda})`);
    conferir(n.direita < m.barra, `${nome}: "${n.texto}" encosta na barra`);
  }
  conferir(m.nomes.some((n) => n.titulo === FASES[2]), `${nome}: falta o nome inteiro ao parar o mouse`);
  await gantt.scrollIntoViewIfNeeded();
  await gantt.screenshot({ path: `${process.env.PASTA_GRAFICOS}/${nome.replace('px ', '-')}-gantt-nomes.png` });
}

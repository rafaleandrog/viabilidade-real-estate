// Roteiro dos documentos impressos e do filtro de fase, com os primitivos REAIS da plataforma:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/documentos.mjs --fotos <pasta>
//
// Fotografa o PDF da Proforma do Preliminar e o Dossiê dos dois níveis, conferindo que nenhum sai no preto
// do navegador (a janela de impressão é outro documento e depende do tema claro levado a ela), e a página
// Resultados filtrada por um dos dois Grupos. O PDF do Fluxo de Caixa é do roteiro `resultados.mjs`.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

export default async function roteiro({ pag, ids, nome, abrir, foto }) {
  /** Abre o documento, confere que há cor de tema nele e fotografa a página inteira, como papel. */
  const documento = async (abrirDocumento, passo) => {
    const [doc] = await Promise.all([pag.waitForEvent('popup'), abrirDocumento()]);
    await doc.waitForSelector('table');
    await doc.waitForTimeout(500);
    const m = await doc.evaluate(() => {
      const cores = new Set();
      for (const el of document.body.querySelectorAll(':not(button)')) cores.add(getComputedStyle(el).color);
      return { cores: [...cores], altura: document.documentElement.scrollHeight };
    });
    // Texto e texto de apoio, ao menos; sem o tema claro sobra só o preto. O botão de imprimir não vai ao papel.
    conferir(m.cores.length >= 2 && !m.cores.includes('rgb(0, 0, 0)'), `${nome}: ${passo} sem as cores do tema claro (${m.cores.join(' · ')})`);
    if (pag.viewportSize().width >= 1360) {
      await doc.setViewportSize({ width: 1000, height: Math.min(m.altura, 6000) });
      await foto(passo, doc);
    }
    await doc.close();
  };
  const exportar = () => pag.locator('viab-tela-estudo').getByText('Exportar', { exact: true }).first().click();

  await abrir(`/detalhe/${ids.inc}/proforma/proforma`);
  await documento(() => pag.getByText('Exportar PDF', { exact: true }).click(), 'pdf-proforma-preliminar');
  await documento(exportar, 'pdf-dossie-preliminar');
  await abrir(`/detalhe/${ids.av}/resumo`);
  await documento(exportar, 'pdf-dossie-avancado');

  // O filtro de fase só existe com dois Grupos: cria o segundo, com uma unidade da última tipologia.
  await pag.evaluate(async (av) => {
    const api = (metodo, rota, corpo) => window.urbiVerso.api(rota, corpo ? { method: metodo, body: JSON.stringify(corpo) } : { method: metodo });
    const base = `/estudos/${av}/avancado`;
    const existentes = (await api('GET', `${base}/fases?tipo=receita`)).dados;
    if (existentes.some((f) => f.nome === 'Lojas')) return;
    const primeiro = existentes[0]; const a = primeiro.alocacoes.at(-1);
    await api('PATCH', `${base}/fases/${primeiro.id}/alocacoes/${a.id}`, { unidades: a.unidades - 1 });
    const g = await api('POST', `${base}/fases`, { tipo: 'receita', nome: 'Lojas' });
    await api('PATCH', `${base}/fases/${g.id}`, { nome: 'Lojas', absorcao: primeiro.absorcao, fluxo_pagamento: primeiro.fluxo_pagamento });
    await api('POST', `${base}/fases/${g.id}/alocacoes`, { tipologia_id: a.tipologia_id, unidades: 1, preco_m2: a.preco_m2 });
  }, ids.av);
  await abrir(`/detalhe/${ids.av}/resultados`);
  const ver = pag.locator('viab-fluxo-ver');
  const texto = () => ver.evaluate((el) => el.shadowRoot.querySelector('table.fx').textContent);
  const inteiro = await texto();
  await ver.locator('urbi-select select').first().selectOption({ label: 'Lojas' });
  await pag.waitForTimeout(400);
  conferir(await texto() !== inteiro, `${nome}: o filtro de fase não mudou a tabela`);
  await foto('resultados-filtro-de-fase');
}

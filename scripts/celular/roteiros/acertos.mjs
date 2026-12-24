// Roteiro dos acertos finais da Rodada 19, com os primitivos REAIS da plataforma:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --larguras 1360,390 --fotos <pasta> \
//     --roteiro scripts/celular/roteiros/acertos.mjs
//
// Fotografa a tela de Estudos quando as curvas não são lidas, as fontes do Apelo que abrem na Análise de mercado e em Informações, os arquivos sem
// endereço no Data room e o Avanço da obra com estorno na Gestão. Reprova botão que não abre o
// endereço do arquivo e gráfico em estado de erro.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

export default async function roteiro({ pag, ids, dados, abrir, foto, nome }) {
  const folga = (ms = 500) => pag.waitForTimeout(ms);
  const mostrar = async (alvo, passo) => { await alvo.scrollIntoViewIfNeeded(); await folga(); await foto(passo); };

  // PDF com arquivo, planilha com arquivo, um que venceu e um que falhou agora.
  const fontes = (await dados.listar('apelo_comercial_documentos', {})).dados;
  const comArquivo = fontes.filter((d) => d.nome_arquivo);
  await dados.atualizar('apelo_comercial_documentos', comArquivo[0].id, { documento: 1 });
  await dados.atualizar('apelo_comercial_documentos', comArquivo[1].id, { documento: 2, nome_arquivo: 'estudo-de-mercado-da-consultoria.xlsx' });
  await pag.route(/\/empreendimento\/documentos$/, async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const resposta = await r.fetch();
    const corpo = await resposta.json();
    corpo.dados.filter((d) => d.documento).slice(0, 2).forEach((d, i) => Object.assign(d, { url: null, url_falhou: i === 1 }));
    return r.fulfill({ response: resposta, json: corpo });
  });

  // Tela de Estudos com a leitura das curvas falhando e um custo preso a uma curva.
  await pag.route(/\/avancado\/curvas(\?.*)?$/, (r) => r.fulfill({ status: 503, json: { erro: 'INDISPONIVEL', mensagem: 'fora do ar' } }));
  await pag.route(/\/avancado\/custos$/, async (r) => {
    const resposta = await r.fetch();
    const corpo = await resposta.json();
    corpo.dados[0].curva_id = 1;
    return r.fulfill({ response: resposta, json: corpo });
  });
  await abrir('/');
  await folga(1200);
  await foto('estudos-curvas-ilegiveis');
  await pag.unroute(/\/avancado\/curvas(\?.*)?$/);
  await pag.unroute(/\/avancado\/custos$/);

  await abrir(`/detalhe/${ids.av}/mercado`);
  const lista = pag.locator('viab-apelo-fontes');
  const abrirPdf = lista.locator('urbi-botao', { hasText: 'Abrir' }).first();
  await abrirPdf.waitFor();
  conferir(await lista.locator('urbi-botao', { hasText: 'Baixar' }).count() >= 1, `${nome}: a planilha não tem Baixar`);
  await mostrar(lista, 'fontes-do-apelo');
  const [aba] = await Promise.all([pag.context().waitForEvent('page'), abrirPdf.click()]);
  conferir(/arquivo-smoke\/1\?/.test(aba.url()) || /arquivo-smoke\/1\?/.test((await aba.waitForURL(/arquivo-smoke/), aba.url())), `${nome}: abriu ${aba.url()}`);
  await aba.close();

  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);
  const projetos = pag.locator('viab-empreendimento-info .projetos');
  await projetos.waitFor();
  await mostrar(projetos, 'informacoes-projetos-e-links');

  await abrir(`/detalhe/${ids.av}/empreendimento/data-room`);
  const sala = pag.locator('viab-data-room');
  await sala.getByText('Não abriu agora').first().waitFor();
  conferir(await sala.getByText('Arquivo indisponível').count() >= 1, `${nome}: falta o aviso do arquivo que sumiu`);
  await mostrar(sala.getByText('Não abriu agora').first(), 'data-room-sem-endereco');

  // Estorno na Gestão da obra, só na leitura: nada é gravado.
  await pag.route(/\/avancado\/custos$/, async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const resposta = await r.fetch();
    const corpo = await resposta.json();
    const obra = corpo.dados.find((c) => c.grupo === 'obra');
    corpo.dados = corpo.dados.filter((c) => c.categoria !== 'Gestão da obra');
    corpo.dados.push({ ...obra, id: 99_999, categoria: 'Gestão da obra', subcategoria: null, orcamento_unidade: 'rs', orcamento_valor: -3_000_000, orcamento_valor_canonico: -3_000_000 });
    return r.fulfill({ response: resposta, json: corpo });
  });
  await abrir(`/detalhe/${ids.av}/obra/obra`);
  const avanco = pag.locator('viab-fluxo-custos urbi-card[titulo="Avanço da obra"]').first();
  await avanco.waitFor();
  await avanco.locator('urbi-checkbox').first().click();
  await folga();
  const grafico = avanco.locator('urbi-grafico-colunas');
  const estado = await grafico.evaluate((g) => ({ series: g.series.length, barras: g.shadowRoot.querySelectorAll('svg rect, svg path').length, texto: g.shadowRoot.textContent.replace(/\s+/g, ' ').slice(0, 200) }));
  conferir(estado.series === 2 && estado.barras > 2, `${nome}: o gráfico não desenhou as duas séries: ${JSON.stringify(estado)}`);
  await mostrar(grafico, 'obra-com-estorno');
}

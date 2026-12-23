// Roteiro do cadastro do terreno (cidade, UF, localização e, no lote, parâmetros) com os primitivos REAIS
// da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/terrenos.mjs --fotos <pasta>
//
// Fotografa o lote completo, a gleba, o terreno sem cadastro, as duas janelas, a busca por cidade, quem só
// lê e o módulo fora do ar. O módulo imobiliário é o simulado de `rodar.mjs`; o pedido com o cabeçalho
// `x-smoke-modulo: fora` chega ao backend sem ele, e a recusa que aparece na tela é a da rota de verdade.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

export default async function roteiro({ pag, abrir, foto, nome }) {
  const tela = pag.locator('viab-tela-dashboard');
  const detalhe = tela.locator('#detalhe-terreno');
  const janela = tela.locator('viab-lote-parametros');
  const folga = (ms = 350) => pag.waitForTimeout(ms);
  const escolher = async (terreno) => {
    await tela.locator('urbi-2x1 urbi-tabela').getByText(terreno).first().click();
    await detalhe.locator('urbi-card').first().waitFor();
    await folga();
    // No celular o detalhe fica embaixo da lista.
    await detalhe.locator('urbi-card').nth(1).scrollIntoViewIfNeeded();
    if (pag.viewportSize().width <= 480) await detalhe.evaluate((d) => d.scrollIntoView({ block: 'start' }));
    await folga(200);
  };
  const campo = (rotulo) => janela.locator(`urbi-input[label="${rotulo}"] input`);
  const cabe = async () => {
    const sobra = await janela.evaluate((j) => Math.max(...[...j.shadowRoot.querySelectorAll('urbi-input, urbi-select, viab-num, urbi-botao')]
      .map((e) => Math.max(e.getBoundingClientRect().right - innerWidth, -e.getBoundingClientRect().left))));
    conferir(sobra <= 0, `${nome}: a janela passa ${sobra}px da tela`);
  };

  await abrir('/terrenos');
  await escolher('LOTE-12-QUADRA-305-SUDOESTE');
  await foto('1-lote-completo');
  await detalhe.getByText('Editar localização e parâmetros').click();
  await campo('Cidade').waitFor(); await folga();
  conferir(await campo('Cidade').inputValue() === 'Brasília', `${nome}: a janela abriu sem a cidade gravada`);
  await cabe();
  await foto('2-janela-lote');
  await janela.getByText('Cancelar').click();

  await escolher('GLEBA-FAZENDA-BOA-VISTA');
  await foto('3-gleba');
  await detalhe.getByText('Editar localização').click();
  await campo('Cidade').waitFor(); await folga();
  await cabe();
  await foto('4-janela-gleba');
  await janela.getByText('Cancelar').click();

  await escolher('GLEBA-VALE-VERDE');
  conferir(await detalhe.getByText('Nenhuma cidade ou localização cadastrada.').isVisible(), `${nome}: falta o aviso de terreno sem cadastro`);
  await foto('5-sem-cadastro');

  // Módulo fora do ar na hora de gravar: a recusa aparece, o digitado fica e nada é gravado.
  await detalhe.getByText('Editar localização').click();
  await campo('Cidade').fill('Planaltina');
  await pag.route('**/api/viabilidade/lote-parametros/*', (r) => r.continue({ headers: { ...r.request().headers(), 'x-smoke-modulo': 'fora' } }));
  await janela.getByText('Salvar', { exact: true }).click();
  await janela.locator('urbi-banner[variante=erro]').waitFor(); await folga();
  conferir(await campo('Cidade').inputValue() === 'Planaltina', `${nome}: a recusa apagou o digitado`);
  await foto('6-modulo-fora-ao-gravar');
  await pag.unroute('**/api/viabilidade/lote-parametros/*');
  await janela.getByText('Cancelar').click();
  const gravado = await pag.evaluate(() => window.urbiVerso.api('/lote-parametros?imoveis=102'));
  conferir(gravado.total === 0, `${nome}: gravou num imóvel não conferido`);

  // Gravar de verdade num lote, e achar pela cidade.
  await escolher('LOTE-7-QUADRA-104-NOROESTE');
  await detalhe.getByText('Editar localização e parâmetros').click();
  // O banco em memória guarda o da largura anterior: grava sempre uma cidade diferente da que está lá.
  const cidade = await campo('Cidade').inputValue() === 'Taguatinga' ? 'Ceilândia' : 'Taguatinga';
  await campo('Cidade').fill(cidade);
  await janela.getByText('Salvar', { exact: true }).click();
  await pag.locator('urbi-toaster').getByText('Cadastro do terreno salvo.').waitFor({ timeout: 5_000 });
  await detalhe.getByText(cidade).waitFor();
  const busca = tela.locator('urbi-input[label="Buscar terreno"] input');
  await busca.scrollIntoViewIfNeeded();
  await busca.fill('brasilia'); await folga();
  const achados = await tela.locator('urbi-2x1 urbi-tabela').evaluate((t) => t.linhas.map((l) => l.id));
  conferir(String(achados) === '201', `${nome}: a busca por cidade achou ${achados}`);
  await foto('7-busca-por-cidade');
  await busca.fill('');

  await folga(4_200); // O aviso de sucesso sai da tela.
  // Quem só lê: vê os cartões e a janela, sem poder editar.
  await pag.evaluate(() => { window.urbiVerso.contexto = () => ({ nivel: 'leitura', roles: [] }); });
  await escolher('LOTE-12-QUADRA-305-SUDOESTE');
  await foto('8-leitor');
  await detalhe.getByText('Ver localização e parâmetros').click();
  await campo('Cidade').waitFor(); await folga();
  conferir(await campo('Cidade').isDisabled(), `${nome}: quem só lê conseguiria digitar`);
  await foto('9-leitor-janela');
  await janela.getByText('Fechar').click();

  // Módulo fora do ar ao abrir a aba.
  await abrir('/curvas');
  await pag.evaluate(() => { window.urbiVerso._terrenos = async () => { throw Object.assign(new Error('O módulo imobiliário não respondeu'), { status: 502, codigo: 'MODULO_FALHOU' }); }; });
  await abrir('/terrenos', { recarregar: false }); await folga();
  await foto('10-modulo-fora-ao-abrir');
}

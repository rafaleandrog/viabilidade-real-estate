// Roteiro do "Salvar alterações" com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/salvar.mjs --fotos <pasta>
//
// Digita com o teclado, sem sair do campo, e fotografa o botão desligado, ligado e gravando, o aviso
// de sucesso, o de falha em parte e a pergunta ao sair. O que o harness de render não alcança, porque
// lá os primitivos são stubs: se o campo de texto avisa a cada tecla (só no blur, o clique cairia num
// botão ainda desligado), se o botão desligado ignora o clique, se ele cabe na tela do celular e se
// continua do mesmo tamanho e no mesmo lugar quando a cor muda.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

export default async function roteiro({ pag, ids, abrir, foto, nome }) {
  const salvar = pag.locator('urbi-botao.salvar-alteracoes');
  const estado = async () => salvar.evaluate((b) => (b.carregando ? 'gravando' : b.desabilitado ? 'desligado' : 'ligado'));
  const esperar = async (qual) => {
    for (let i = 0; i < 60; i++) { if (await estado() === qual) return; await pag.waitForTimeout(50); }
    throw new Error(`${nome}: o botão devia estar ${qual} e está ${await estado()}`);
  };
  const aviso = async (texto) => { await pag.locator('urbi-toaster').getByText(texto).waitFor({ timeout: 5_000 }); await pag.waitForTimeout(300); };
  const cabe = async () => {
    const r = await salvar.boundingBox();
    const largura = pag.viewportSize().width;
    conferir(r && r.x >= 0 && r.x + r.width <= largura + 1, `${nome}: o botão sai da tela (${JSON.stringify(r)})`);
  };
  let escritas = [];
  pag.on('request', (r) => { if (r.method() !== 'GET' && r.url().includes('/api/viabilidade/')) escritas.push(`${r.method()} ${new URL(r.url()).pathname}`); });

  // Informações: desligado, e o clique num botão desligado não grava.
  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);
  await esperar('desligado');
  await cabe();
  escritas = [];
  await salvar.click({ force: true });
  await pag.waitForTimeout(150);
  conferir(escritas.length === 0, `${nome}: o botão desligado gravou`);
  await foto('1-desligado');

  // Uma tecla já liga, com o foco ainda no campo; desfazer desliga.
  const matricula = pag.locator('viab-empreendimento-info .campo.matricula input');
  const original = await matricula.inputValue();
  await matricula.click();
  await pag.keyboard.press('End');
  const caixa = async () => {
    const b = await salvar.boundingBox();
    return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10).join(' ');
  };
  const apagado = { caixa: await caixa(), variante: await salvar.evaluate((b) => b.variante) };
  await pag.keyboard.type('7');
  await esperar('ligado');
  const aceso = { caixa: await caixa(), variante: await salvar.evaluate((b) => b.variante) };
  conferir(apagado.variante === 'secundario' && aceso.variante === 'primario', `${nome}: a cor não acompanha o estado (${apagado.variante}, ${aceso.variante})`);
  conferir(apagado.caixa === aceso.caixa, `${nome}: o botão mudou de lugar ou tamanho (${apagado.caixa} → ${aceso.caixa})`);
  await pag.keyboard.press('Backspace');
  await esperar('desligado');
  await matricula.fill(`Matrícula 45.${210 + Math.floor(original.length)}`);
  const descricao = pag.locator('viab-empreendimento-info textarea').first();
  await descricao.fill('Duas torres residenciais com lojas no térreo, a 300 m da estação.');
  await esperar('ligado');
  await foto('2-ligado');

  // Gravando: a resposta demora. Depois, o aviso.
  let soltar;
  const porta = new Promise((ok) => { soltar = ok; });
  await pag.route('**/api/viabilidade/estudos/*', async (r) => { if (r.request().method() === 'PATCH') await porta; await r.continue(); });
  escritas = [];
  await salvar.click();
  await esperar('gravando');
  await foto('3-gravando');
  soltar();
  await aviso('Alterações salvas');
  await foto('4-salvo');
  await esperar('desligado');
  conferir(escritas.length === 1, `${nome}: esperava um pedido, saíram ${escritas.join(', ')}`);
  await pag.unroute('**/api/viabilidade/estudos/*');

  // Falha em parte: duração da Obra (cronograma) recebe 500, o estudo grava.
  await matricula.fill('Matrícula 45.999');
  await abrir(`/detalhe/${ids.av}/empreendimento/cronograma`, { recarregar: false });
  const obra = pag.locator('viab-fluxo-cronograma viab-num[rotulo-acessivel="Duração de Obra"] input');
  await obra.waitFor();
  // Parte do valor gravado: o banco em memória guarda o da largura anterior.
  const duracao = String(Number(await obra.inputValue()) + 1);
  await obra.fill(duracao);
  await esperar('ligado');
  await pag.route('**/avancado/cronograma', (r) => (r.request().method() === 'PATCH'
    ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"erro":"Erro interno do servidor"}' }) : r.continue()));
  await pag.waitForTimeout(4_200); // O aviso anterior sai da tela.
  await salvar.click();
  await aviso('Não foi salvo: Obra');
  await foto('5-falha-em-parte');
  await esperar('ligado');
  await pag.unroute('**/avancado/cronograma');

  // Sair com a mudança pendente pergunta; o clique em Cancelar deixa tudo como estava.
  await pag.waitForTimeout(4_200);
  await pag.evaluate(() => window.urbiVerso.navegarSub('/'));
  await pag.getByText('Salvar e continuar').waitFor();
  await pag.waitForTimeout(300);
  await foto('6-pergunta-ao-sair');
  await pag.getByText('Cancelar', { exact: true }).click();
  await pag.waitForTimeout(200);
  conferir(await obra.inputValue() === duracao, `${nome}: cancelar a saída perdeu o digitado`);

  // Vírgula decimal sem sair do campo, com o clique logo em seguida.
  await abrir(`/detalhe/${ids.av}/viabilidade/financeiro`, { recarregar: false });
  const juros = pag.locator('viab-tela-financeiro viab-num[label="Juros de tabela"] input');
  const novo = (await juros.inputValue()).startsWith('10,5') ? '11,5' : '10,5';
  await juros.click();
  await juros.fill('');
  await pag.keyboard.type(novo);
  await salvar.click();
  await aviso('Alterações salvas');
  await esperar('desligado');
  conferir((await juros.inputValue()).replace(/0+$/, '') === novo, `${nome}: juros ficou ${await juros.inputValue()}`);

  // Preliminar: o mesmo botão, com um campo de Premissas mudado.
  await abrir(`/detalhe/${ids.inc}/premissas/custos`);
  await esperar('desligado');
  await cabe();
  const campo = pag.locator('viab-tela-premissas div.campo-unidade', { hasText: 'construção' }).locator('viab-num input').first();
  await campo.click();
  await pag.keyboard.press('Control+A');
  await pag.keyboard.type('5100');
  await esperar('ligado');
  conferir(/^5\.?100$/.test(await campo.inputValue()), `${nome}: construção ficou ${await campo.inputValue()}`);
  await foto('7-preliminar-ligado');
}

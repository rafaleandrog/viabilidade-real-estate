// Roteiro do estudo criado a partir de terreno real, com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/estudo-terreno.mjs --fotos <pasta>
//
// Cria um estudo pelo "Criar estudo" da aba Terrenos e confere que a área e os coeficientes chegaram sem
// digitar; fotografa o estudo de um lote, de vários lotes, de gleba e de terreno digitado, o aviso de
// terreno alterado (e o "Atualizar do terreno"), o módulo fora do ar e a lista de Estudos.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const CARIMBO = { parcelamento_id: 1, rua: 'SQNW 104', numero_lote: '7', quadra: '104', conjunto: null, area_m2: '3200.50' };
const NOMES = { um: 'Residencial Sudoeste', dois: 'Conjunto Sudoeste e Noroeste', gleba: 'Loteamento Fazenda Boa Vista', digitado: 'Edifício Araucárias' };

export default async function roteiro({ pag, dados, abrir, foto, nome }) {
  const largura = pag.viewportSize().width;
  const alturaOriginal = pag.viewportSize().height;
  const cel = largura <= 480;
  const folga = (ms = 400) => pag.waitForTimeout(ms);
  const inteira = async (passo, altura) => {
    await pag.setViewportSize({ width: largura, height: altura });
    await folga();
    await foto(passo);
    await pag.setViewportSize({ width: largura, height: alturaOriginal });
    await folga(150);
  };
  const semRolagemDaPagina = async (onde) => {
    const sobra = await pag.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    conferir(sobra <= 1, `${nome}: ${onde} rola de lado (${sobra}px)`);
  };
  const api = (caminho, metodo, corpo) => pag.evaluate(([c, m, b]) => window.urbiVerso.api(c, { method: m, body: b ? JSON.stringify(b) : undefined }), [caminho, metodo, corpo]);
  const ler = (id) => dados.buscar('estudos', id);
  const numeros = async (id) => {
    const e = await ler(id);
    return [e.area_terreno_nucleo, e.coef_aproveitamento_basico, e.coef_aproveitamento_maximo].map((v) => (v === null || v === undefined ? null : Number(v)));
  };

  // O banco é o mesmo entre as larguras: tira os estudos da passada anterior e repõe o cadastro do lote 202.
  for (const e of await dados.varrerTudo('estudos')) if (Object.values(NOMES).includes(e.nome)) await dados.remover('estudos', e.id);
  const cadastro202 = (await dados.varrerTudo('lote_parametros')).find((c) => c.imovel_nucleo_id === 202);
  const inicial = { imovel_nucleo_id: 202, ...CARIMBO, coef_minimo: '1.00', coef_maximo: '3.00', gabarito_maximo: '15.00', uos: 'RE 3', uso: 'Residencial', cidade: 'Brasília', uf: 'DF', localizacao: 'Setor Noroeste' };
  if (cadastro202) await dados.atualizar('lote_parametros', cadastro202.id, inicial);
  else await dados.criar('lote_parametros', inicial);

  // ── Um lote, pela janela da aba Terrenos ──────────────────────────────────
  await abrir('/terrenos/201');
  const painel = pag.locator('viab-tela-dashboard');
  await painel.locator('#detalhe-terreno').getByText('Criar estudo').click();
  await painel.locator('urbi-input[label="Nome do estudo"] input').fill(NOMES.um);
  await folga();
  await foto('1-criar-estudo');
  await painel.locator('urbi-botao[variante=primario]').getByText('Criar estudo').last().click();
  await pag.locator('viab-tela-estudo').waitFor();
  const um = (await dados.varrerTudo('estudos')).find((e) => e.nome === NOMES.um);
  conferir(String(await numeros(um.id)) === '5400,1,6', `${nome}: um lote chegou com ${await numeros(um.id)}`);
  conferir(um.uf === 'DF', `${nome}: a UF do cadastro não chegou (${um.uf})`);

  // ── Vários lotes, gleba e digitado ────────────────────────────────────────
  const criar = async (nomeDoEstudo, tipo, imoveis, extra = {}) => {
    const e = await api('/estudos', 'POST', { nome: nomeDoEstudo, tipo_empreendimento: tipo, nivel_analise: 'avancado', origem_terreno: imoveis.length ? 'nucleo' : 'manual', uf: 'DF' });
    for (const [imovel_nucleo_id, tipo_imovel] of imoveis) await api(`/estudos/${e.id}/imoveis`, 'POST', { imovel_nucleo_id, tipo_imovel });
    await api(`/estudos/${e.id}`, 'PATCH', extra);
    return e.id;
  };
  // Média ponderada dos dois lotes: (5400 × 1 + 3200,5 × 1) e (5400 × 6 + 3200,5 × 3) sobre a área somada.
  const varios = await criar(NOMES.dois, 'incorporacao', [[201, 'lote'], [202, 'lote']], { area_terreno_nucleo: 8600.5, coef_aproveitamento_basico: 1, coef_aproveitamento_maximo: 4.88 });
  const gleba = await criar(NOMES.gleba, 'loteamento', [[101, 'gleba']], { area_terreno_nucleo: 250000 });
  const digitado = await criar(NOMES.digitado, 'incorporacao', [], {
    terreno_manual_nome: 'Lote na Avenida das Araucárias', terreno_manual_cidade: 'Águas Claras', terreno_manual_area: 4100, coef_aproveitamento_basico: 1, coef_aproveitamento_maximo: 4,
  });

  const pagina = pag.locator('viab-empreendimento-info');
  const informacoes = async (id, passo, altura = cel ? 1700 : 1350) => {
    await abrir(`/detalhe/${id}/empreendimento/informacoes`);
    await pagina.locator('.dado.terreno-origem').waitFor();
    await folga();
    await semRolagemDaPagina(passo);
    await inteira(passo, altura);
  };
  const terreno = pagina.locator('viab-terreno-nucleo');
  await informacoes(varios, '3-varios-lotes', cel ? 2000 : 1350);
  conferir(await terreno.locator('.ver-terreno').count() === 2, `${nome}: cada lote tem o atalho para Terrenos`);
  conferir(await terreno.locator('urbi-banner').count() === 0, `${nome}: aviso sem nada diferente: ${await terreno.locator('urbi-banner').allTextContents()}`);
  await informacoes(gleba, '4-gleba');
  await informacoes(digitado, '5-terreno-digitado');
  conferir((await pagina.locator('.dado.terreno-origem').textContent()).includes('Digitado'), `${nome}: o digitado se diz digitado`);

  // Preliminar de um lote: Premissas.
  await abrir(`/detalhe/${um.id}/premissas/terreno`);
  await pag.locator('viab-tela-premissas viab-terreno-nucleo .ver-terreno').waitFor();
  await folga();
  await semRolagemDaPagina('premissas');
  const altura = (await pag.locator('viab-tela-premissas viab-terreno-nucleo urbi-lista [role=button]').first().boundingBox()).height;
  conferir(altura >= 44, `${nome}: o lote da busca tem ${altura}px de altura para tocar`);
  await inteira('2-um-lote', cel ? 2300 : 1500);

  // ── O cadastro muda depois ────────────────────────────────────────────────
  await api('/lote-parametros/202', 'PUT', { ...CARIMBO, coef_maximo: 5 });
  await informacoes(varios, '6-terreno-alterado', cel ? 2000 : 1350);
  conferir(String(await numeros(varios)) === '8600.5,1,4.88', `${nome}: o estudo mudou sozinho: ${await numeros(varios)}`);
  await terreno.getByText('Atualizar do terreno').click();
  await terreno.locator('urbi-banner').waitFor({ state: 'detached' });
  conferir(String(await numeros(varios)) === '8600.5,1,5.63', `${nome}: "Atualizar do terreno" gravou ${await numeros(varios)}`);

  // ── Módulo fora do ar: abre com o gravado e avisa ─────────────────────────
  await abrir('/curvas');
  await pag.evaluate(() => { window.urbiVerso._terrenos = async () => { throw Object.assign(new Error('O módulo imobiliário não respondeu'), { status: 502, codigo: 'MODULO_FALHOU' }); }; });
  await abrir(`/detalhe/${varios}/empreendimento/informacoes`, { recarregar: false });
  await terreno.locator('urbi-banner').first().waitFor();
  await folga();
  conferir((await pagina.locator('.dado.terreno-area').textContent()).includes('8.600,50'), `${nome}: a área gravada continua à vista`);
  await inteira('7-modulo-fora', cel ? 2000 : 1350);

  // ── Lista de Estudos ──────────────────────────────────────────────────────
  await abrir('/');
  await painel.getByText(NOMES.gleba).first().waitFor();
  await folga();
  await semRolagemDaPagina('a lista de Estudos');
  await inteira('8-lista-de-estudos', cel ? 1500 : 1000);
}

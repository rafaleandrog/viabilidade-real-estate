// Roteiro de Empreendimento › Informações com os primitivos REAIS da plataforma:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/informacoes.mjs --fotos <pasta>
//
// Fotografa a página com 8 imagens, com uma imagem ampliada, com mudança por salvar, com o terreno digitado e o
// do módulo imobiliário, sem imagem e num estudo vazio. Confere o que o harness de render não alcança: a faixa rola de lado sem a
// página rolar, e a imagem se amplia pelo teclado.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const NOMES = ['Fachada norte', 'Fachada sul', 'Área de lazer', 'Hall de entrada', 'Planta tipo humanizada', 'Vista aérea', 'Varanda gourmet'];
const CORES = ['#3b5b7a', '#7a5b3b', '#3b7a5b', '#6a3b7a', '#7a3b4b', '#4b6a2f', '#2f6a6a', '#555a80'];

export default async function roteiro({ pag, ids, abrir, foto, nome }) {
  const largura = pag.viewportSize().width;
  const alturaOriginal = pag.viewportSize().height;
  // Cada arquivo com a sua cor, para as oito não parecerem a mesma imagem.
  await pag.route('**/arquivo-smoke/*', (r) => {
    const id = Number(/arquivo-smoke\/(\d+)/.exec(r.request().url())?.[1] ?? 0);
    return r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 160 90"><rect width="160" height="90" fill="${CORES[id % CORES.length]}"/><path d="M20 80V40h30v40M60 80V20h40v60M110 80V50h30v30" fill="#dde"/></svg>` });
  });

  const pagina = () => pag.locator('viab-empreendimento-info');
  /** Foto com a janela esticada até o fim do conteúdo, que rola por dentro dos primitivos. */
  const inteira = async (passo, altura = 2000) => {
    await pag.setViewportSize({ width: largura, height: altura });
    await pag.waitForTimeout(400);
    await foto(passo);
    await pag.setViewportSize({ width: largura, height: alturaOriginal });
    await pag.waitForTimeout(150);
  };
  const semRolagemDaPagina = async () => {
    const sobra = await pag.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    conferir(sobra <= 1, `${nome}: a página rola de lado (${sobra}px)`);
  };

  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);
  // Volta a oito imagens: a largura anterior terminou removendo todas.
  await pag.evaluate(async ([id, nomes]) => {
    const base = `/api/viabilidade/estudos/${id}/empreendimento/documentos`;
    const ehImagem = (d) => d.documento && /\.(png|jpe?g|webp)$/i.test(d.nome_arquivo ?? '');
    const atuais = (await (await fetch(base)).json()).dados.filter(ehImagem);
    for (let i = atuais.length; i < 8; i++) {
      const corpo = new FormData();
      corpo.append('arquivo', new Blob(['x'], { type: 'image/png' }), `imagem-${i}.png`);
      const { upload_id } = await (await fetch('/api/dados/viabilidade/estudo_documentos/__upload', { method: 'POST', body: corpo })).json();
      // A primeira que entra depois de tudo removido é a principal.
      const principal = i === 0 ? { categoria: 'imagem_principal', secao: 'projeto', nome: 'Perspectiva da fachada' } : {};
      await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secao: 'comercial', nome: nomes[(i - 1 + nomes.length) % nomes.length], nome_arquivo: `imagem-${i}.png`, upload_id, ...principal }) });
    }
  }, [ids.av, NOMES]);
  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);
  await pagina().locator('.imagem').nth(7).waitFor();
  const fileira = await pagina().locator('.fileira').evaluate((f) => ({ total: f.scrollWidth, visivel: f.clientWidth }));
  conferir(fileira.total > fileira.visivel, `${nome}: a faixa devia rolar de lado (${fileira.total} ≤ ${fileira.visivel})`);
  await semRolagemDaPagina();
  await pagina().locator('.fileira').evaluate((f) => { f.scrollLeft = 400; });
  conferir(await pagina().locator('.fileira').evaluate((f) => f.scrollLeft) > 0, `${nome}: a faixa não rolou`);
  await pagina().locator('.fileira').evaluate((f) => { f.scrollLeft = 0; });
  await inteira('1-oito-imagens');

  // Todo campo cabe no cartão, e os da mesma linha têm rótulo e moldura começando na mesma altura.
  const medida = await pagina().evaluate((p) => {
    const caixa = (e) => e.getBoundingClientRect();
    const descricao = caixa(p.shadowRoot.querySelector('.descricao urbi-textarea').shadowRoot.querySelector('label').nextElementSibling);
    return {
      direita: descricao.right,
      campos: ['nome', 'matricula', 'uf'].map((c) => {
        const raiz = p.shadowRoot.querySelector(`.campo.${c}`).firstElementChild.shadowRoot;
        const etiqueta = raiz.querySelector('label');
        const [campo, rotulo] = [caixa(etiqueta.nextElementSibling), caixa(etiqueta)];
        return { c, topo: campo.top, rotulo: rotulo.top, direita: campo.right };
      }),
    };
  });
  if (largura <= 390) {
    for (const m of medida.campos) conferir(m.direita <= medida.direita + 0.5, `${nome}: ${m.c} passa da margem do cartão (${m.direita} > ${medida.direita})`);
  }
  const [primeiro] = medida.campos;
  for (const m of medida.campos.filter((x) => Math.abs(x.topo - primeiro.topo) < 20)) {
    conferir(Math.abs(m.topo - primeiro.topo) < 0.5 && Math.abs(m.rotulo - primeiro.rotulo) < 0.5,
      `${nome}: ${m.c} desalinhado de ${primeiro.c} (campo ${m.topo} × ${primeiro.topo}, rótulo ${m.rotulo} × ${primeiro.rotulo})`);
  }

  // Ampliar pelo teclado, e fechar com Esc.
  const primeira = pagina().locator('.imagem urbi-botao').first();
  await primeira.locator('button').focus();
  await pag.keyboard.press('Enter');
  await pagina().locator('urbi-modal img').waitFor();
  await pag.waitForTimeout(400);
  await foto('2-ampliada');
  const vao = await pagina().evaluate((p) => p.shadowRoot.querySelector('urbi-modal urbi-botao').getBoundingClientRect().top
    - p.shadowRoot.querySelector('urbi-modal img').getBoundingClientRect().bottom);
  conferir(Math.abs(vao - 16) < 1, `${nome}: ${vao}px entre a imagem e o botão Baixar, e não 16`);
  await pag.keyboard.press('Escape');
  await pagina().locator('urbi-modal img').waitFor({ state: 'detached' });
  await pag.waitForTimeout(300);
  conferir(await primeira.evaluate((b) => b.matches(':focus') || !!b.shadowRoot.activeElement), `${nome}: ao fechar, o foco não volta à imagem`);

  // Mudança por salvar.
  const matricula = pagina().locator('.campo.matricula input');
  await matricula.fill('Matrícula 45.210 — 2º Ofício de Registro de Imóveis');
  await pagina().locator('textarea').first().fill('Duas torres residenciais com lojas no térreo, a 300 m da estação.');
  await pag.locator('urbi-botao.salvar-alteracoes').waitFor();
  await inteira('3-pendente');
  await pagina().locator('.alterar-terreno').click();
  await pagina().locator('.campo.terreno-cidade-campo input').fill('Brasília');
  const desnivel = await pagina().evaluate((p) => {
    const molduras = [...p.shadowRoot.querySelector('.terreno .campos').children].map((c) => {
      const campo = c.matches('viab-num') ? c : c.firstElementChild;
      return campo.shadowRoot.querySelector('label').nextElementSibling.getBoundingClientRect();
    });
    const linha = molduras.filter((m) => Math.abs(m.top - molduras[0].top) < 30);
    return Math.max(...linha.map((m) => Math.abs(m.top - molduras[0].top)));
  });
  conferir(desnivel < 1.5, `${nome}: campos do terreno desalinhados em ${desnivel}px`);
  await inteira('6-terreno-digitado');
  // Desfaz sem gravar: o banco é o mesmo para a próxima largura.
  await pag.reload();
  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);

  // Terreno do módulo imobiliário: o estudo já tem um lote vinculado; troca a origem, fotografa e volta.
  const origem = (valor) => pag.evaluate(([id, corpo]) => fetch(`/api/viabilidade/estudos/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).then((r) => r.ok),
    [ids.av, { origem_terreno: valor, area_terreno_nucleo: valor === 'nucleo' ? 5400 : null }]);
  conferir(await origem('nucleo'), `${nome}: a origem do terreno não gravou`);
  await pag.reload();
  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);
  await pagina().locator('.dado.terreno-imoveis').waitFor();
  await pagina().locator('viab-terreno-nucleo .item').first().waitFor();
  conferir(await pagina().locator('.campo.terreno-cidade-campo').count() === 0, `${nome}: a cidade do terreno do módulo não se digita`);
  conferir((await pagina().locator('.dado.terreno-cidade').textContent()).includes('Brasília/DF'), `${nome}: a cidade do terreno do módulo vem do cadastro`);
  await semRolagemDaPagina();
  await inteira('7-terreno-do-modulo', 2200);
  await origem('manual');
  await pag.reload();
  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);

  // Sem imagem: tira todas no Data room e volta.
  await pag.evaluate(async (id) => {
    const base = `/api/viabilidade/estudos/${id}/empreendimento/documentos`;
    for (const d of (await (await fetch(base)).json()).dados) {
      if (d.documento && /\.(png|jpe?g|webp)$/i.test(d.nome_arquivo ?? '')) await fetch(`${base}/${d.id}/remover`, { method: 'PATCH' });
    }
  }, ids.av);
  await abrir(`/detalhe/${ids.av}/empreendimento/informacoes`);
  await pagina().locator('.atalho').first().waitFor();
  await semRolagemDaPagina();
  await inteira('4-sem-imagem', 1600);

  // Estudo vazio: nada preenchido.
  const vazio = await pag.evaluate(async () => {
    const nomeDoEstudo = 'Estudo sem nada preenchido';
    const lista = await (await fetch('/api/viabilidade/estudos')).json();
    const achado = (lista.dados ?? lista).find((e) => e.nome === nomeDoEstudo);
    if (achado) return achado.id;
    const r = await fetch('/api/viabilidade/estudos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: nomeDoEstudo, tipo_empreendimento: 'incorporacao', nivel_analise: 'avancado' }) });
    return (await r.json()).id;
  });
  await abrir(`/detalhe/${vazio}/empreendimento/informacoes`);
  await pagina().locator('.atalho').first().waitFor();
  await semRolagemDaPagina();
  await inteira('5-vazio', 1600);
}

// Roteiro de Viabilidade › Receitas com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/receitas.mjs --fotos <pasta>
//
// Três grupos: um com absorção e pagamento aplicados, um só com a absorção e um sem nada. Fotografa a
// página, as duas janelas (de um grupo aplicado e de um que não foi), uma mudança pendente e a
// bolinha que passa a verde depois do Aplicar.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

export default async function roteiro({ pag, ids, abrir, foto, nome }) {
  const api = (metodo, rota, corpo) => pag.evaluate(async ([m, r, c]) => {
    const resp = await fetch(`/api/viabilidade${r}`, { method: m, headers: { 'content-type': 'application/json' }, body: c ? JSON.stringify(c) : undefined });
    const j = await resp.json();
    if (!resp.ok) throw new Error(`${m} ${r}: ${JSON.stringify(j)}`);
    return j;
  }, [metodo, rota, corpo]);
  const base = `/estudos/${ids.av}/avancado`;
  const rota = `/detalhe/${ids.av}/viabilidade/receitas`;

  // Os mesmos grupos em toda largura: o banco em memória guarda o que a anterior deixou.
  // A permuta física sai das unidades alocadas, então ela fica em zero enquanto não há grupo.
  await abrir(rota);
  const permuta = (await api('GET', `${base}/custos`)).dados.find((c) => c.permuta_tipologia_id);
  await api('PATCH', `${base}/custos/${permuta.id}`, { permuta_quantidade: 0 });
  for (const f of (await api('GET', `${base}/fases?tipo=receita`)).dados) {
    // O banco em memória não apaga em cascata como o de verdade.
    for (const a of f.alocacoes) await api('PATCH', `${base}/fases/${f.id}/alocacoes/${a.id}/remover`);
    await api('PATCH', `${base}/fases/${f.id}/remover`);
  }
  const tips = (await api('GET', `${base}/tipologias`)).dados;
  const absorcao = (pre, lanc, obra) => ({ modo: 'distribuido', correcao_estoque: false, aplicado: true, blocos: [
    { evento: 'pre_lancamento', pct: pre }, { evento: 'lancamento', pct: lanc }, { evento: 'obra', pct: obra }, { evento: 'pos_obra', pct: 100 - pre - lanc - obra }] });
  const criar = async (titulo, dados, alocacoes) => {
    const g = await api('POST', `${base}/fases`, { tipo: 'receita', nome: titulo });
    await api('PATCH', `${base}/fases/${g.id}`, { nome: titulo, ...dados });
    for (const [i, unidades, preco_m2] of alocacoes) await api('POST', `${base}/fases/${g.id}/alocacoes`, { tipologia_id: tips[i].id, unidades, preco_m2 });
  };
  await api('PATCH', `/estudos/${ids.av}`, { juros_tabela_aa_padrao: 12 });
  await criar('Torre Norte: apartamentos de 2 e 3 quartos', {
    absorcao: absorcao(0, 30, 50),
    fluxo_pagamento: { aplicado: true, entrada: [{ pct: 10, parcelas: 1, descontoPct: 0 }],
      parcelas: [{ pct: 30, parcelas: 24, periodicidade: 'mensal' }], repasse: { apos_entrega_meses: 0 } },
  }, [[0, 60, 12_500], [1, 24, 13_200]]);
  await criar('Lojas do térreo', { absorcao: absorcao(0, 20, 40) }, [[2, 6, 15_000]]);
  await criar('Unidades finais', {}, [[0, 15, 13_400]]);
  await api('PATCH', `${base}/custos/${permuta.id}`, { permuta_quantidade: 3 });

  await abrir(rota);
  const tela = pag.locator('viab-fluxo-receitas');
  const grupo = (i) => tela.locator('urbi-card[data-grupo]').nth(i);
  const bolinhas = () => tela.locator('.stat').evaluateAll((xs) => xs.map((x) => (x.classList.contains('ok') ? 'verde' : 'vermelha')).join(' '));
  conferir(await bolinhas() === 'verde verde verde vermelha vermelha vermelha', `${nome}: bolinhas ${await bolinhas()}`);
  await foto('1-pagina');
  const verResumo = async (qual) => {
    await tela.locator('urbi-card.resumo-vendas').evaluate((c) => c.scrollIntoView({ block: 'start' }));
    await pag.waitForTimeout(200);
    await foto(qual);
    // No celular o resumo passa da altura da janela: a segunda foto mostra o fim dele.
    if (pag.viewportSize().width < 900) {
      await tela.locator('.vendas-acumuladas').evaluate((c) => c.scrollIntoView({ block: 'end' }));
      await pag.waitForTimeout(200);
      await foto(`${qual}-fim`);
    }
    await grupo(0).evaluate((c) => c.scrollIntoView({ block: 'center' }));
  };
  await verResumo('1-resumo');

  const janela = async (i, botao, qual) => {
    await grupo(i).locator(botao).click();
    await tela.locator('urbi-modal').waitFor({ state: 'attached' });
    await pag.waitForTimeout(400);
    await foto(qual);
  };
  const fechar = async () => { await tela.getByText('Cancelar', { exact: true }).click(); await pag.waitForTimeout(200); };
  await janela(0, '.abrir-absorcao', '2-absorcao');
  await fechar();
  await janela(0, '.abrir-pagamento', '3-pagamento');
  await fechar();
  await janela(2, '.abrir-pagamento', '4-pagamento-nao-aplicado');
  await fechar();

  // Digitado com o teclado: liga o botão, muda o resumo e não grava.
  const escritas = [];
  pag.on('request', (r) => { if (r.method() !== 'GET' && r.url().includes('/api/viabilidade/')) escritas.push(new URL(r.url()).pathname); });
  const total = () => tela.locator('.total-vendido').evaluate((k) => k.valor);
  const antes = await total();
  await grupo(2).locator('tbody viab-num input').first().fill('10');
  await pag.waitForTimeout(150);
  conferir(await total() === antes - 5, `${nome}: o resumo foi de ${antes} para ${await total()}`);
  conferir(!await pag.locator('urbi-botao.salvar-alteracoes').evaluate((b) => b.desabilitado), `${nome}: o Salvar não ligou`);
  conferir(escritas.length === 0, `${nome}: digitar gravou ${escritas.join(', ')}`);
  await grupo(2).evaluate((c) => c.scrollIntoView({ block: 'center' }));
  await pag.waitForTimeout(200);
  await foto('5-pendente');

  // Aplicar grava na hora, a bolinha fica verde e a mudança segue pendente.
  await grupo(2).locator('.abrir-pagamento').click();
  await tela.getByText('Aplicar', { exact: true }).click();
  await tela.locator('urbi-modal').waitFor({ state: 'detached' });
  await pag.waitForTimeout(300);
  conferir(await bolinhas() === 'verde verde verde vermelha vermelha verde', `${nome}: depois de aplicar, ${await bolinhas()}`);
  conferir(escritas.length === 1 && await total() === antes - 5, `${nome}: aplicar gravou ${escritas.join(', ')}`);
  await foto('6-aplicado-e-pendente');
}

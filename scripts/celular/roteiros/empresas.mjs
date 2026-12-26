// Roteiro das Empresas, com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/empresas.mjs --fotos <pasta>
//
// Cria uma Empresa pela aba, aloca um estudo pela tela dele, vê o estudo contado na Empresa e filtrado em
// Estudos, confere o aviso do consolidado, o que quem só lê vê e a exclusão que desaloca.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const NOVA = 'Incorporadora Roteiro Norte';

export default async function roteiro({ pag, ids, dados, abrir, foto, nome }) {
  const folga = (ms = 400) => pag.waitForTimeout(ms);
  const semRolagem = async (onde) => {
    const sobra = await pag.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    conferir(sobra <= 1, `${nome}: ${onde} rola de lado (${sobra}px)`);
  };
  /** Todo o conteúdo do alvo dentro da janela: nada cortado à direita. */
  const caixa = async (alvo, onde) => {
    const b = await alvo.boundingBox();
    conferir(b && b.width > 0 && b.x >= -0.5 && b.x + b.width <= pag.viewportSize().width + 0.5, `${nome}: ${onde} fora da tela (${JSON.stringify(b)})`);
    return `${Math.round(b.x)}..${Math.round(b.x + b.width)}`;
  };
  // O banco é o mesmo entre as larguras: desfaz o que a passada anterior deixou.
  for (const e of await dados.varrerTudo('empresas')) if (e.nome === NOVA) await dados.remover('empresas', e.id);
  const original = (await dados.buscar('estudos', ids.lot)).empresa_id ?? null;

  const tela = pag.locator('viab-tela-empresas');
  await abrir('/empresas');
  await foto('1-lista');
  await tela.locator('.nova-empresa').click();
  await tela.locator('urbi-modal urbi-input input').fill(NOVA);
  await tela.locator('urbi-modal urbi-textarea textarea').fill('Criada pelo roteiro');
  await folga();
  await foto('2-nova');
  await tela.locator('.salvar-empresa').click();
  const cartao = tela.locator('urbi-card[data-empresa]').filter({ hasText: NOVA });
  await cartao.waitFor();
  const criada = (await dados.varrerTudo('empresas')).find((e) => e.nome === NOVA);
  conferir(criada?.descricao === 'Criada pelo roteiro', `${nome}: a descrição não foi gravada`);
  await semRolagem('a aba Empresas');

  await abrir(`/detalhe/${ids.lot}/premissas`);
  const estudo = pag.locator('viab-tela-estudo');
  await foto('3-estudo');
  const medidas = [`botão ${await caixa(estudo.locator('.abrir-empresa'), 'o botão Empresa')}`];
  await estudo.locator('.abrir-empresa').click();
  const campo = estudo.locator('urbi-modal urbi-select');
  await campo.waitFor();
  await campo.click();
  await folga();
  await pag.getByText(NOVA, { exact: true }).last().click();
  await estudo.locator('.aviso-consolidado').waitFor();
  await folga();
  medidas.push(`campo ${await caixa(campo, 'o campo Empresa')}`, `salvar ${await caixa(estudo.locator('.salvar-empresa'), 'o Salvar')}`);
  await foto('4-alocar');
  await estudo.locator('.salvar-empresa').click();
  await estudo.locator('.salvar-empresa').waitFor({ state: 'detached' });
  conferir(Number((await dados.buscar('estudos', ids.lot)).empresa_id) === Number(criada.id), `${nome}: a alocação não foi gravada`);
  await estudo.getByText(`Empresa: ${NOVA}`).first().waitFor();
  await foto('5-alocado');
  await semRolagem('o estudo');

  await abrir('/empresas');
  const numeros = await cartao.locator('[data-numero] strong').allTextContents();
  conferir(numeros.join() === '1,0', `${nome}: a Empresa mostra ${numeros}`);
  medidas.push(`cartão ${await caixa(cartao, 'o cartão')}`, `menu ${await caixa(cartao.locator('.cartao-menu'), 'o menu')}`);

  await abrir('/');
  const painel = pag.locator('viab-tela-dashboard');
  await painel.locator('[data-filtro="empresa"]').click();
  await folga();
  await foto('6-filtro');
  await painel.locator('urbi-menu-contexto').getByText(NOVA, { exact: true }).click();
  await folga();
  conferir(await painel.locator('urbi-card[data-estudo]').count() === 1, `${nome}: o filtro por Empresa não ficou com um estudo`);
  await foto('7-filtrado');
  await semRolagem('a tela de Estudos');
  // Nome que não cabe: o botão do filtro o corta, e fica dentro da tela.
  await painel.locator('[data-filtro="empresa"]').click();
  await folga();
  await painel.locator('urbi-menu-contexto').getByText(/^Incorporadora Parque/).click();
  await folga();
  medidas.push(`filtro ${await caixa(painel.locator('[data-filtro="empresa"]'), 'o botão do filtro')}`);

  // Excluir: a confirmação conta, e o estudo fica sem Empresa.
  await abrir('/empresas');
  await cartao.locator('.cartao-menu').click();
  await folga();
  await tela.locator('urbi-menu-contexto').getByText('Excluir', { exact: true }).click();
  await tela.getByText('1 estudo ficará sem Empresa').waitFor();
  await folga();
  await foto('8-excluir');
  await tela.locator('.confirmar-excluir').click();
  await cartao.waitFor({ state: 'detached' });
  conferir((await dados.buscar('estudos', ids.lot)).empresa_id === null, `${nome}: o estudo seguiu na Empresa excluída`);
  if (original !== null) await dados.atualizar('estudos', ids.lot, { empresa_id: original });
  console.log(`${nome}: ${medidas.join(' · ')}`);
}

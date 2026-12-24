// Roteiro das janelas e menus que nenhuma rota abre sozinha, com os primitivos REAIS da plataforma:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/janelas.mjs --fotos <pasta>
//
// Fotografa o menu "⋯" de um cartão de Estudos, a janela de estudo novo, as duas janelas de um Grupo de
// Receitas e a pergunta de quem sai com mudança por salvar. Completa as fotos das rotas (`--fotos` sem
// `--roteiro`), que juntas são o conjunto da conferência final de uma rodada. Nada é gravado.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };

export default async function roteiro({ pag, ids, nome, abrir, foto }) {
  const folga = () => pag.waitForTimeout(400);
  const painel = pag.locator('viab-tela-dashboard');

  await abrir('/');
  await painel.locator('.cartao-menu').first().click();
  await painel.locator('urbi-menu-contexto').getByText('Duplicar').waitFor();
  await folga();
  await foto('estudos-menu');

  await abrir('/');
  await painel.getByText('Novo estudo', { exact: true }).first().click();
  await painel.locator('urbi-input[label="Nome do estudo"]').waitFor();
  await folga();
  await foto('estudos-novo');

  const receitas = pag.locator('viab-fluxo-receitas');
  for (const [botao, passo] of [['.abrir-absorcao', 'receitas-absorcao'], ['.abrir-pagamento', 'receitas-pagamento']]) {
    await abrir(`/detalhe/${ids.av}/viabilidade/receitas`);
    await receitas.locator('urbi-card[data-grupo]').first().locator(botao).click();
    await receitas.locator('urbi-modal').waitFor({ state: 'attached' });
    await folga();
    await foto(passo);
  }

  await abrir(`/detalhe/${ids.av}/viabilidade/receitas`);
  await receitas.locator('urbi-card[data-grupo]').first().locator('tbody viab-num input').first().fill('7');
  await pag.keyboard.press('Tab');
  const salvar = pag.locator('urbi-botao.salvar-alteracoes');
  await folga();
  conferir(!await salvar.evaluate((b) => b.desabilitado), `${nome}: o Salvar alterações não ligou`);
  await foto('salvar-ligado');
  await pag.locator('viab-tela-estudo').getByText('Duplicar', { exact: true }).first().click();
  await pag.locator('viab-tela-estudo').getByText('Há alterações não salvas').first().waitFor();
  await folga();
  await foto('salvar-pergunta');
}

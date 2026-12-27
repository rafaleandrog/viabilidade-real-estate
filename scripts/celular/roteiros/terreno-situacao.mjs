// Roteiro da marcação manual do terreno com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/terreno-situacao.mjs --fotos <pasta>
//
// Abre "Marcar situação", confere o aviso de quem vê a observação, marca, e pede a volta ao automático duas
// vezes: cancelando (nenhum pedido sai) e confirmando. O banco em memória não junta o nome do autor: a
// resposta da leitura é completada aqui, como marcação de outra pessoa.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const TERRENO = 'LOTE-12-QUADRA-305-SUDOESTE';

export default async function roteiro({ pag, abrir, foto, nome }) {
  const tela = pag.locator('viab-tela-dashboard');
  const detalhe = tela.locator('#detalhe-terreno');
  const folga = (ms = 350) => pag.waitForTimeout(ms);
  const autor = { autor_id: 9, autor_nome: 'Marina Duarte de Albuquerque' };
  const remocoes = [];
  await pag.route('**/api/viabilidade/imoveis/situacao', async (r) => {
    const resposta = await r.fetch();
    const j = await resposta.json();
    await r.fulfill({ response: resposta, json: { ...j, dados: j.dados.map((t) => (t.origem === 'manual' ? { ...t, ...autor } : t)) } });
  });
  pag.on('request', (r) => { if (r.url().endsWith('/remover')) remocoes.push(r.url()); });

  /** Janela, textos e botões dentro da tela, com os componentes de verdade. */
  const medir = async (janela, qual) => {
    const m = await janela.evaluate((modal) => {
      const caixas = [];
      const andar = (raiz) => {
        for (const n of raiz.querySelectorAll('*')) {
          const c = n.getBoundingClientRect();
          if (c.width > 0 && getComputedStyle(n).position !== 'fixed') caixas.push([n.localName, c.left, c.right]);
          if (n.shadowRoot) andar(n.shadowRoot);
        }
      };
      andar(modal);
      return { esquerda: Math.min(...caixas.map((c) => c[1])), direita: Math.max(...caixas.map((c) => c[2])), tela: innerWidth };
    });
    console.log(`${nome} ${qual}: de ${Math.round(m.esquerda)} a ${Math.round(m.direita)} em ${m.tela}px`);
    conferir(m.esquerda >= 0 && m.direita <= m.tela, `${nome}: ${qual} passa da tela`);
  };

  await abrir('/terrenos');
  await tela.locator('urbi-2x1 urbi-tabela').getByText(TERRENO).first().click();
  await detalhe.locator('urbi-card').first().waitFor();
  await folga();
  await detalhe.getByText('Marcar situação', { exact: true }).click();
  const marcar = tela.locator('viab-situacao-terreno');
  const aviso = marcar.locator('[data-campo="visibilidade"]');
  await aviso.waitFor(); await folga();
  conferir(await aviso.isVisible(), `${nome}: falta o aviso de visibilidade`);
  await marcar.locator('textarea').fill('Vendido em 2025 para a incorporadora vizinha, com escritura já registrada.');
  await medir(marcar.locator('urbi-modal'), 'marcar');
  await foto('1-marcar');
  await marcar.getByText('Salvar', { exact: true }).click();
  await detalhe.getByText('Voltar ao automático').waitFor(); await folga(4_500);

  const volta = tela.locator('urbi-modal.confirmar-volta');
  await detalhe.getByText('Voltar ao automático').click();
  await volta.getByText('Quem marcou foi Marina Duarte de Albuquerque.').waitFor(); await folga();
  await medir(volta, 'confirmação');
  await foto('2-confirmacao-de-outra-pessoa');
  await volta.getByText('Cancelar', { exact: true }).click(); await folga();
  conferir(remocoes.length === 0 && await volta.count() === 0, `${nome}: cancelar chamou o servidor ou não fechou`);

  await detalhe.getByText('Voltar ao automático').click();
  await volta.getByText('Apagar marcação').waitFor(); await folga();
  await volta.getByText('Apagar marcação').click();
  await detalhe.getByText('Marcar situação', { exact: true }).waitFor(); await folga();
  conferir(remocoes.length === 1 && await volta.count() === 0, `${nome}: confirmar não apagou uma vez só`);
  await foto('3-voltou');
}

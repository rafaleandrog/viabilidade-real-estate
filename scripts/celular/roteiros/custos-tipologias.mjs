// Roteiro de Tipologias e das cinco abas de Custos com o "Salvar alterações", sobre os primitivos REAIS:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/custos-tipologias.mjs --fotos <pasta>
//
// Em cada página: fotografa sem mudança, digita tecla a tecla num campo da tabela (o foco tem de ficar
// no campo, e nada pode sair para o servidor), fotografa com a mudança pendente, salva com o servidor
// recusando (o aviso diz qual linha, e o valor fica), fotografa, e salva de verdade.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const PAGINAS = [
  ['tipologias', 'empreendimento/tipologias', 'viab-empreendimento-tipologias', 0],
  ['terreno', 'custos/terreno', 'viab-fluxo-custos', 0],
  ['obras', 'custos/obra', 'viab-fluxo-custos', 0],
  ['diretos', 'custos/diretos', 'viab-fluxo-custos', 0],
  ['indiretos', 'custos/indireto', 'viab-fluxo-custos', 0],
  ['financeiro', 'custos/financeiro', 'viab-fluxo-custos', 0],
];
/** Linhas que o estudo derivado do Preliminar não tem, para as tabelas saírem como numa viabilidade real. */
const LINHAS = [
  { grupo: 'obra', categoria: 'Decoração', orcamento_valor: 1_250_000, orcamento_unidade: 'rs', cronograma_evento: 'obra' },
  { grupo: 'indireto', categoria: 'Projetos', orcamento_valor: 1_480_000, orcamento_unidade: 'rs', cronograma_evento: 'planejamento' },
  { grupo: 'financeiro', categoria: 'Outro', subcategoria: 'Taxa de registro do financiamento', orcamento_valor: 380_000, orcamento_unidade: 'rs', cronograma_evento: 'obra' },
];
let semeado = false;

export default async function roteiro({ pag, ids, abrir, foto, nome }) {
  const salvar = pag.locator('urbi-botao.salvar-alteracoes');
  const estado = () => salvar.evaluate((b) => (b.carregando ? 'gravando' : b.desabilitado ? 'desligado' : 'ligado'));
  const esperar = async (qual, onde) => {
    for (let i = 0; i < 80; i++) { if (await estado() === qual) return; await pag.waitForTimeout(50); }
    throw new Error(`${nome} ${onde}: o botão devia estar ${qual} e está ${await estado()}`);
  };
  const semAviso = () => pag.waitForFunction(() => {
    const t = document.querySelector('urbi-toaster');
    return !t || !(t.shadowRoot ?? t).textContent.replace(/\s/g, '');
  }, null, { timeout: 8_000 }).catch(() => {});
  const escritas = [];
  pag.on('request', (r) => { if (r.method() !== 'GET' && r.url().includes('/api/viabilidade/')) escritas.push(`${r.method()} ${new URL(r.url()).pathname}`); });

  if (!semeado) {
    semeado = true;
    await abrir(`/detalhe/${ids.av}/resumo`);
    await pag.evaluate(async ([id, linhas]) => {
      for (const l of linhas) await window.urbiVerso.api(`/estudos/${id}/avancado/custos`, { method: 'POST', body: JSON.stringify(l) });
    }, [ids.av, LINHAS]);
    escritas.length = 0;
  }

  await abrir(`/detalhe/${ids.av}/empreendimento/tipologias`);
  for (const [rotulo, rota, tela] of PAGINAS) {
    await abrir(`/detalhe/${ids.av}/${rota}`, { recarregar: false });
    const campo = pag.locator(`${tela} viab-num input >> visible=true`).nth(rotulo === 'financeiro' ? 1 : 0);
    await campo.waitFor();
    await campo.scrollIntoViewIfNeeded();
    await esperar('desligado', rotulo);
    conferir(escritas.length === 0, `${nome} ${rotulo}: abrir a página gravou ${escritas.join(', ')}`);
    await foto(`${rotulo}-1-sem-mudanca`);

    const antes = await campo.inputValue();
    const novo = String((Number(antes.replace(/\./g, '').replace(',', '.')) || 0) + 1).replace('.', ',');
    await campo.click();
    await pag.keyboard.press('Control+A');
    await pag.keyboard.type(novo, { delay: 25 });
    const digitado = await campo.inputValue();
    conferir(digitado.replace(/\./g, '').startsWith(novo), `${nome} ${rotulo}: digitei ${novo} e o campo mostra ${digitado}`);
    await esperar('ligado', rotulo);
    conferir(escritas.length === 0, `${nome} ${rotulo}: digitar gravou ${escritas.join(', ')}`);
    await foto(`${rotulo}-2-pendente`);

    await pag.route('**/avancado/**', (r) => (r.request().method() === 'PATCH'
      ? r.fulfill({ status: 422, contentType: 'application/json', body: '{"erro":true,"codigo":"VALOR_RECUSADO","mensagem":"valor acima do limite do estudo"}' }) : r.continue()));
    await salvar.click();
    await pag.locator('urbi-toaster').getByText('Não foi salvo').waitFor({ timeout: 5_000 });
    await pag.waitForTimeout(300);
    await esperar('ligado', `${rotulo}, recusado`);
    await foto(`${rotulo}-3-recusado`);
    await pag.unroute('**/avancado/**');

    await semAviso();
    escritas.length = 0;
    await salvar.click();
    await esperar('desligado', `${rotulo}, salvo`);
    conferir(escritas.length === 1 && escritas[0].startsWith('PATCH '), `${nome} ${rotulo}: esperava um pedido, saíram ${escritas.join(', ')}`);
    escritas.length = 0;
    await semAviso();
  }
}

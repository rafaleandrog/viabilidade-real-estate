// Roteiro da página da Empresa com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/empresa-pagina.mjs --fotos <pasta>
//
// O smoke padrão só mostra um estudo no fluxo. Aqui a Empresa passa por quatro estados: um estudo; quatro
// aprovados de nomes longos e datas diferentes, com quatro avisos ao mesmo tempo, na visão anual; a mesma
// com tudo expandido em Mensal; e um estudo fora do ar ("parcial"). Mede os vãos e os alinhamentos, e lança se algo sair do lugar.

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const NOMES = [
  'Residencial Parque das Águas Claras Torre Norte Segunda Etapa com Mall e Edifício-Garagem',
  'Condomínio Horizontal Jardim Botânico Quadra 305 Lote 71 e Lote 72',
  'Beta',
  'Reserva do Paranoá Fase 3',
];
const DATAS = ['jan/2027', 'jul/2028', 'mar/2030', 'out/2027'];

/** Roda na tela da Empresa: os vãos entre os blocos, o início do nome na lista e o do texto na tabela. */
function medir(el) {
  const sr = el.shadowRoot;
  const cx = (n) => n.getBoundingClientRect();
  const dist = (l) => [...new Set(l)].sort((a, b) => a - b);
  const r1 = (v) => Math.round(v * 10) / 10;
  // O pai dos cartões, seja qual for a pilha: os blocos são os filhos dele.
  const blocos = [...sr.querySelector('urbi-card').parentElement.children].map(cx).filter((r) => r.height > 0);
  /** Onde começa cada linha de texto dentro do nó, atravessando o primitivo. */
  const linhasDeTexto = (n) => {
    const saida = [];
    const andar = (x) => {
      for (const f of [...(x.shadowRoot?.childNodes ?? []), ...x.childNodes]) {
        if (f.nodeType === 3 && f.textContent.trim()) {
          const faixa = document.createRange(); faixa.selectNodeContents(f);
          for (const r of faixa.getClientRects()) if (r.width > 1) saida.push([Math.round(r.top), r1(r.left)]);
        } else if (f.nodeType === 1 && !/^(style|urbi-icone)$/.test(f.localName)) andar(f);
      }
    };
    andar(n);
    const porLinha = new Map();
    for (const [topo, esq] of saida) porLinha.set(topo, Math.min(esq, porLinha.get(topo) ?? Infinity));
    return [...porLinha.entries()].sort((a, b) => a[0] - b[0]).map(([, esq]) => esq);
  };
  const lista = sr.querySelector('urbi-tabela').shadowRoot;
  const primeira = lista.querySelector('tbody tr');
  const nomes = [...lista.querySelectorAll('tbody tr')].map((tr) => linhasDeTexto(tr.children[0].querySelector('urbi-botao') ?? tr.children[0])[0]);
  const th = lista.querySelector('thead th');
  return {
    vaos: dist(blocos.slice(1).map((r, i) => r1(r.top - blocos[i].bottom))),
    lista: { cabecalho: cx(th).width ? linhasDeTexto(th)[0] : null, nomes: dist(nomes), outraCelula: linhasDeTexto(primeira.children[1])[0] },
    // Só as linhas com seta que quebram: onde começa cada linha do nome.
    quebra: Object.fromEntries([...sr.querySelectorAll('table.fx .toggle')].map((b) => [b.textContent.trim(), dist(linhasDeTexto(b))]).filter(([, l], i, t) => l.length > 1 || i === t.length - 1)),
    linhasDoNome: Math.max(0, ...[...sr.querySelectorAll('table.fx .toggle')].map((b) => linhasDeTexto(b).length)),
    centavos: [...sr.querySelectorAll('table.fx td.num')].filter((c) => /,\d\d\)?$/.test(c.textContent.trim())).length,
    legenda: [...sr.querySelectorAll('.legenda li')].map((l) => l.textContent.trim()),
    avisos: sr.querySelectorAll('urbi-banner').length,
  };
}

export default async function roteiro({ pag, ids, dados, abrir, foto, cortados, nome }) {
  const rota = `/empresas/${ids.emp}`;
  const tela = pag.locator('viab-tela-empresa');
  const largura = pag.viewportSize().width;
  const janela = pag.viewportSize();
  /** O app rola por dentro: a foto do todo pede a janela esticada até o fundo da página. */
  const fotoInteira = async (passo) => {
    await pag.setViewportSize({ width: largura, height: 6000 });
    await pag.waitForTimeout(300);
    const fundo = await tela.evaluate((el) => Math.ceil(Math.max(...[...el.shadowRoot.querySelectorAll('urbi-card')].map((c) => c.getBoundingClientRect().bottom)) + 80));
    await pag.setViewportSize({ width: largura, height: Math.min(fundo, 6000) });
    await pag.waitForTimeout(300);
    await foto(passo);
    await pag.setViewportSize(janela);
    await pag.waitForTimeout(200);
  };
  const passo = async (rotulo) => {
    await pag.waitForTimeout(300);
    const fora = await cortados();
    conferir(fora.length === 0, `${nome}, ${rotulo}: conteúdo cortado: ${fora.slice(0, 4).join(' | ')}`);
    const m = await tela.evaluate(medir);
    console.log(`${nome} ${rotulo}: ${JSON.stringify(m)}`);
    await fotoInteira(rotulo);
    conferir(m.vaos.every((v) => Math.abs(v - 16) <= 1), `${nome}, ${rotulo}: vãos entre os blocos ${m.vaos}`);
    const borda = m.lista.cabecalho ?? m.lista.outraCelula;
    conferir(m.lista.nomes.every((x) => Math.abs(x - borda) <= 1), `${nome}, ${rotulo}: nomes em ${m.lista.nomes}, cabeçalho em ${borda}`);
    for (const [linha, xs] of Object.entries(m.quebra)) conferir(xs.length === 1, `${nome}, ${rotulo}: "${linha}" começa em ${xs}`);
    if (largura <= 900) conferir(m.linhasDoNome > 1, `${nome}, ${rotulo}: nenhum nome de linha quebra, a medida não vale`);
    conferir(m.centavos === 0, `${nome}, ${rotulo}: ${m.centavos} células com centavos`);
    conferir(m.legenda.some((l) => l.startsWith('Exposição máxima')), `${nome}, ${rotulo}: a legenda não diz o ponto vermelho`);
    return m;
  };

  // A semeadura não aprova nem data nenhum estudo. O banco é o mesmo entre as larguras: guarda e devolve.
  const original = Object.fromEntries(await Promise.all([ids.av, ids.inc, ids.lot].map(async (id) => {
    const e = await dados.buscar('estudos', id);
    return [id, { nome: e.nome, status: e.status, empresa_id: e.empresa_id ?? null, data_inicio_projeto: e.data_inicio_projeto ?? null, origem_terreno: e.origem_terreno }];
  })));
  const por = (id, i) => dados.atualizar('estudos', id, { nome: NOMES[i], status: 'aprovado', empresa_id: ids.emp, data_inicio_projeto: DATAS[i] });
  await por(ids.av, 0);
  await abrir(rota);
  await passo('1-um-estudo');

  const copias = await pag.evaluate(async ({ id, n }) => {
    const saida = [];
    for (let i = 0; i < n; i++) saida.push((await (await fetch(`/api/viabilidade/estudos/${id}/duplicar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json()).id);
    return saida;
  }, { id: ids.av, n: 5 });
  conferir(copias.every(Boolean), `${nome}: a cópia dos estudos falhou (${copias})`);
  for (const [i, id] of copias.slice(0, 3).entries()) await por(id, i + 1);
  // O mesmo terreno em todos: a semeadura já vincula um imóvel, que a cópia leva.
  for (const id of [ids.av, ...copias.slice(0, 3)]) await dados.atualizar('estudos', id, { origem_terreno: 'nucleo' });
  await dados.atualizar('estudos', copias[3], { nome: 'Aprovado sem data de início', status: 'aprovado', empresa_id: ids.emp, data_inicio_projeto: null });
  await dados.atualizar('estudos', copias[4], { nome: 'Estudo que a pessoa não acessa', status: 'aprovado', empresa_id: ids.emp });
  await dados.atualizar('estudos', ids.inc, { status: 'aprovado', empresa_id: ids.emp });
  await dados.atualizar('estudos', ids.lot, { empresa_id: ids.emp });
  // Quem está logado é admin e veria todos: a lista perde um, como para quem não é membro.
  const lista = /\/api\/viabilidade\/estudos(\?.*)?$/;
  await pag.route(lista, async (r) => {
    const resposta = await r.fetch();
    const corpo = await resposta.json();
    return r.fulfill({ response: resposta, json: { ...corpo, dados: corpo.dados.filter((e) => Number(e.id) !== Number(copias[4])) } });
  });
  await abrir(rota);
  const m = await passo('2-quatro-anual');
  conferir(m.avisos >= 4, `${nome}: só ${m.avisos} avisos`);
  await tela.locator('.controles').getByText('Mensal', { exact: true }).click();
  await tela.locator('.controles').getByText('Expandir tudo').click();
  await passo('3-quatro-mensal-aberta');
  await tela.locator('.fx-wrap').evaluate((el) => { el.scrollLeft = 900; });
  await tela.locator('.fx-wrap').scrollIntoViewIfNeeded();
  await foto('4-tabela-rolada');

  const quebrada = new RegExp(`/estudos/${copias[0]}/avancado/custos`);
  await pag.route(quebrada, (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"erro":{"codigo":"FORA","mensagem":"Banco fora do ar"}}' }));
  await abrir(rota);
  await passo('5-parcial');

  await pag.unroute(lista);
  await pag.unroute(quebrada);
  for (const id of copias) await dados.deletar('estudos', id);
  for (const [id, antes] of Object.entries(original)) await dados.atualizar('estudos', id, antes);
}

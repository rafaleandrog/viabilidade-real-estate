// Roteiro de Resultados com os primitivos REAIS da plataforma e o backend do app:
//
//   node scripts/celular/rodar.mjs https://<sua-instancia> --roteiro scripts/celular/roteiros/resultados.mjs --fotos <pasta>
//
// Confere, com o app inteiro montado: os endereços antigos e inválidos de Resultados, o voltar e o avançar
// do navegador, a troca de estudo, quem só lê, e que a tabela da tela, o CSV baixado e o PDF aberto dizem
// os mesmos números, no mensal e no anual. Fotografa a primeira página do PDF.
//
// ⚠️ A página do smoke não avisa o app quando o endereço muda pelo navegador (na instância, quem avisa é o
// shell). Sem o `hashchange` daqui, voltar mudaria a URL e a tela ficaria parada: o roteiro mediria nada.

import { readFileSync } from 'node:fs';

const conferir = (ok, mensagem) => { if (!ok) throw new Error(mensagem); };
const igual = (a, b, mensagem) => conferir(JSON.stringify(a) === JSON.stringify(b), `${mensagem}\n  ${JSON.stringify(a)}\n  ${JSON.stringify(b)}`);

export default async function roteiro({ pag, ids, abrir, foto, nome }) {
  const ouvirNavegador = () => pag.evaluate(() => {
    if (window.__ouveNavegador) return;
    window.__ouveNavegador = true;
    window.addEventListener('hashchange', () => {
      const s = location.hash.replace(/^#/, '');
      if (s !== window.urbiVerso.subRota()) window.urbiVerso.navegarSub(s);
    });
  });
  const onde = () => pag.evaluate(() => {
    const achar = (no, tag) => { for (const el of no.querySelectorAll('*')) { if (el.localName === tag) return el; if (el.shadowRoot) { const f = achar(el.shadowRoot, tag); if (f) return f; } } return null; };
    const av = achar(document, 'viab-tela-avancado');
    return { etapa: av?.shadowRoot.querySelector('urbi-abas.etapas')?.ativa ?? null, tabela: !!achar(document, 'viab-fluxo-ver')?.shadowRoot.querySelector('table.fx') };
  });
  const esperar = async (quer, quando) => {
    let agora;
    for (let i = 0; i < 100; i++) {
      agora = await onde();
      if (agora.etapa === quer.etapa && agora.tabela === quer.tabela) return;
      await pag.waitForTimeout(50);
    }
    throw new Error(`${nome}, ${quando}: esperava ${JSON.stringify(quer)} e está ${JSON.stringify(agora)}`);
  };
  const FLUXO = { etapa: 'fluxo', tabela: true };
  const ver = pag.locator('viab-fluxo-ver');
  /** As linhas da tabela, como estão na tela: rótulo e células, em texto. */
  const tela = () => ver.evaluate((el) => {
    // O `<br>` do rótulo separa duas palavras, e o `textContent` as juntaria.
    const texto = (n) => { const c = n.cloneNode(true); for (const b of c.querySelectorAll('br')) b.replaceWith(' '); return (c.textContent ?? '').replace(/\s+/g, ' ').trim(); };
    return {
      kpis: [...el.shadowRoot.querySelectorAll('urbi-grid.fileira-kpis urbi-kpi')].map((k) => [k.getAttribute('rotulo'), String(k.valor)]),
      linhas: [...el.shadowRoot.querySelectorAll('table.fx tbody tr:not(.divisoria)')].map((tr) => [...tr.children].map(texto)),
    };
  });

  // Endereços antigos e inválidos.
  const base = `/detalhe/${ids.av}`;
  for (const fim of ['resultados', 'resultados/analise-financeira', 'fluxo/analise-financeira', 'fluxo', 'resultados/nao-existe']) {
    await abrir(`${base}/${fim}`);
    await esperar(FLUXO, `endereço ${fim}`);
  }
  for (const fim of ['resultados/proforma', 'fluxo/proforma']) {
    await abrir(`${base}/${fim}`);
    await esperar({ etapa: 'resumo', tabela: false }, `endereço ${fim}`);
  }

  // Voltar e avançar do navegador, a partir de cliques na barra de etapas.
  await abrir(`${base}/custos/terreno`);
  await ouvirNavegador();
  const etapas = pag.locator('viab-tela-avancado urbi-abas.etapas');
  await etapas.getByText('Resultados').first().click();
  await esperar(FLUXO, 'clique em Resultados');
  await etapas.getByText('Cenários').first().click();
  await esperar({ etapa: 'cenarios', tabela: false }, 'clique em Cenários');
  await pag.goBack();
  await esperar(FLUXO, 'voltar de Cenários');
  await pag.goBack();
  await esperar({ etapa: 'obra', tabela: false }, 'voltar de Resultados');
  await pag.goForward();
  await esperar(FLUXO, 'avançar para Resultados');

  // A tela, o CSV e o PDF, no mensal e no anual.
  for (const visao of ['mensal', 'anual']) {
    if (visao === 'anual') {
      await ver.locator('urbi-badge').getByText('Anual').click();
      await pag.waitForTimeout(200);
    }
    const daTela = (await tela()).linhas;
    conferir(daTela.length > 10, `${nome}: a tabela ${visao} tem ${daTela.length} linhas`);
    const [baixado] = await Promise.all([pag.waitForEvent('download'), ver.locator('urbi-botao').getByText('CSV', { exact: true }).click()]);
    const csv = readFileSync(await baixado.path(), 'utf8').replace(/^\ufeff/, '').split(/\r?\n/).map((l) => l.split(';'));
    // O CSV não usa parênteses, e escreve o custo sem sinal (a linha já diz que é custo): compara o número
    // publicado sem o sinal. O sinal é conferido célula a célula em `frontend/fluxo-inteiros.test.ts`.
    const numero = (t) => t.replace(/^\((.*)\)$/, '$1').replace(/^[-']/, '');
    const colunas = daTela[0].length;
    const doCsv = csv.filter((l) => l.length === colunas).slice(1);
    igual(doCsv.map((l) => numero(l[0].trim())), daTela.map((l) => l[0]), `${nome}: o CSV ${visao} tem outras linhas`);
    daTela.forEach((l, i) => igual(doCsv[i].slice(1).map(numero), l.slice(1).map(numero), `${nome}: linha ${l[0]} do CSV ${visao}`));
    conferir(!daTela.flat().some((t) => /\d,\d\d(?!\d)/.test(t)), `${nome}: centavos na tabela ${visao}`);

    const [pdf] = await Promise.all([pag.waitForEvent('popup'), ver.locator('urbi-botao').getByText('PDF', { exact: true }).click()]);
    await pdf.waitForSelector('section.pagina table');
    const doPdf = await pdf.evaluate(() => [...document.querySelectorAll('section.pagina')].slice(0, 1).flatMap((s) => [...s.querySelectorAll('tbody tr')]
      .map((tr) => [...tr.children].map((n) => (n.textContent ?? '').replace(/\s+/g, ' ').trim()))));
    // A janela de impressão é outro documento: sem o tema claro da página, tudo sai no preto do navegador.
    const cores = await pdf.evaluate(() => ['svg .pos', 'svg .neg', '.kpi .r'].map((s) => { const el = document.querySelector(s); return el ? getComputedStyle(el).color : `falta ${s}`; }));
    conferir(new Set(cores).size === 3 && !cores.some((c) => c === 'rgb(0, 0, 0)' || c.startsWith('falta')), `${nome}: o PDF ${visao} saiu sem as cores do tema claro (${cores.join(' · ')})`);
    igual(doPdf.length, daTela.length, `${nome}: o PDF ${visao} tem outro número de linhas`);
    daTela.forEach((l, i) => igual(doPdf[i].slice(1), l.slice(1, doPdf[i].length), `${nome}: linha ${l[0]} do PDF ${visao}`));
    await pdf.setViewportSize({ width: 1400, height: 900 });
    if (pag.viewportSize().width >= 1360) await foto(`pdf-${visao}`, pdf);
    await pdf.close();
  }

  // Troca de estudo com a página aberta: os números são os do outro, iguais aos de quem abre direto nele.
  const outro = await pag.evaluate((lot) => window.urbiVerso.api(`/estudos/${lot}/derivar-avancado`, { method: 'POST', body: '{}' }).then((r) => r.estudo.id), ids.lot);
  await abrir(`${base}/resultados`);
  await esperar(FLUXO, 'antes da troca');
  const primeiro = await tela();
  await abrir(`/detalhe/${outro}/resultados`, { recarregar: false });
  await pag.waitForTimeout(800);
  await esperar(FLUXO, 'depois da troca (Loteamento)');
  const trocado = await tela();
  await abrir(`/detalhe/${outro}/resultados`);
  await esperar(FLUXO, 'aberto direto (Loteamento)');
  igual(trocado, await tela(), `${nome}: a troca de estudo deixou números do anterior`);
  conferir(JSON.stringify(trocado) !== JSON.stringify(primeiro), `${nome}: os dois estudos têm a mesma tabela`);
  await foto('loteamento');

  // Quem só lê vê a mesma página.
  await pag.evaluate(() => { window.urbiVerso.contexto = () => ({ nivel: 'leitura', roles: ['leitor'] }); });
  await abrir(`${base}/custos`, { recarregar: false });
  await abrir(`${base}/resultados`, { recarregar: false });
  await esperar(FLUXO, 'leitor');
  igual(await tela(), primeiro, `${nome}: quem só lê vê outra tabela`);
}

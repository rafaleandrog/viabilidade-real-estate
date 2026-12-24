// Caso de render: o lápis do nome contra o rascunho, a falha do servidor e a troca de estudo; os
// limites de texto; a faixa com mais de uma principal; o Apelo sem endereço. As asserções moram em
// `empreendimento.render.test.ts`.

import { achar, assentar, botaoSalvar, clicarSalvar, emitir, estadoDoBotao, patches } from './salvar-apoio.js';
import { esperarAte, pausa } from './faixa-apoio.js';
import {
  campo, caso as comportamento, dado, el, estudo, imagem, montar, nomesNaFaixa, q, renomearPeloLapis, s, texto, titulo,
} from './informacoes-comportamento.js';

const A = 4242;
const B = 4243;

const janela = () => [...el.shadowRoot.querySelectorAll('urbi-modal')].find((m: any) => m.getAttribute('title') === 'Editar nome do estudo') as any;
const subtitulo = () => { const p = el.shadowRoot.querySelector('urbi-shell-page'); return p.getAttribute('subtitulo') ?? p.subtitulo; };
const digitar = (onde: string, valor: string) => emitir(el, campo(onde), 'urbi:input-change', { valor });
const nomes = (deId?: number) => patches(s).filter((p) => !deId || p.rota.endsWith(`/estudos/${deId}`)).map((p) => p.corpo);
/** Prende o primeiro PATCH até a chamada devolvida. */
function prender(): () => void {
  let soltar = () => {};
  const porta = new Promise<void>((ok) => { soltar = ok; });
  let usado = false;
  s.segurar = (m) => { if (m !== 'PATCH' || usado) return undefined; usado = true; return porta; };
  return soltar;
}
const dois = () => ({ [A]: estudo(A), [B]: estudo(B, { estudo: { nome: 'Estudo B' } }) });

export const caso = {
  ...comportamento,
  nome: 'informacoes-lapis',
  async medir(raiz: HTMLElement) {
    // ── Falha: o servidor devolve o erro, ou o pedido lança ────────────────
    const falha: Record<string, any> = {};
    for (const [chave, erro] of [
      ['devolvido', { erro: 'SEM_PERMISSAO', mensagem: 'Sem permissão para editar' }], ['lancado', new Error('Sem conexão')],
    ] as const) {
      await montar(raiz, { [A]: estudo(A) });
      await digitar('nome', 'Digitado');
      s.recusar = () => erro;
      await renomearPeloLapis('Do lápis');
      await esperarAte(() => !janela()?.querySelector('[carregando]') && patches(s).length === 1);
      await assentar(el);
      falha[chave] = {
        motivo: texto(janela()).includes((erro as any).mensagem ?? (erro as any).message),
        titulo: titulo(), campo: campo('nome').valor, botao: estadoDoBotao(el), avisos: s.avisos.length,
      };
    }

    // ── Nome igual ao gravado: fecha sem pedido e o digitado segue ─────────
    await montar(raiz, { [A]: estudo(A) });
    await digitar('nome', 'Digitado');
    await renomearPeloLapis('Residencial Aurora');
    await assentar(el);
    const igual = { escritas: patches(s).length, aberta: !!janela(), campo: campo('nome').valor, botao: estadoDoBotao(el) };

    // ── "Salvar alterações" clicado com o lápis em voo: vai depois, sem o nome ──
    await montar(raiz, { [A]: estudo(A) });
    await digitar('nome', 'Digitado');
    await digitar('descricao', 'Catalão');
    let soltar = prender();
    await renomearPeloLapis('Do lápis');
    await pausa(20);
    botaoSalvar(el).click();
    await pausa(20);
    const antesDaResposta = patches(s).length;
    soltar();
    await esperarAte(() => patches(s).length === 2 && estadoDoBotao(el) === 'desligado');
    await assentar(el);
    const ordem = { antesDaResposta, corpos: nomes(), titulo: titulo(), gravado: s.estudos.get(A).dados.estudo.nome };

    // ── Digitado depois do clique do lápis não se perde ────────────────────
    await montar(raiz, { [A]: estudo(A) });
    soltar = prender();
    await renomearPeloLapis('Do lápis');
    await pausa(20);
    await digitar('nome', 'Digitado depois');
    soltar();
    await esperarAte(() => titulo() === 'Do lápis');
    await assentar(el);
    const depois = { campo: campo('nome').valor, botao: estadoDoBotao(el) };

    // ── Troca de estudo com a janela aberta, e com o pedido em voo ─────────
    await montar(raiz, dois());
    ([...el.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => b.title === 'Renomear estudo') as any).click();
    await assentar(el);
    const abriu = !!janela();
    el.estudoId = B;
    await esperarAte(() => titulo() === 'Estudo B');
    await assentar(el);
    const aberta = { abriu, aindaAberta: !!janela() };

    await montar(raiz, dois());
    soltar = prender();
    await renomearPeloLapis('A renomeado');
    await pausa(20);
    el.estudoId = B;
    await esperarAte(() => titulo() === 'Estudo B');
    // A pessoa já abriu a janela do outro estudo quando a resposta do primeiro chega.
    ([...el.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => b.title === 'Renomear estudo') as any).click();
    await assentar(el);
    soltar();
    await esperarAte(() => s.avisos.length > 0);
    await assentar(el);
    const voo = {
      titulo: titulo(), janela: !!janela(), emB: nomes(B),
      A: s.estudos.get(A).dados.estudo.nome, B: s.estudos.get(B).dados.estudo.nome,
    };

    // ── UF do cabeçalho: a gravada, não a escolhida ────────────────────────
    await montar(raiz, { [A]: estudo(A) });
    const uf = [subtitulo()];
    await emitir(el, q('.campo.uf urbi-select'), 'urbi:select-change', { valor: 'DF' });
    uf.push(subtitulo());
    await clicarSalvar(el, s);
    uf.push(subtitulo());

    // ── Limite de 100 caracteres: nada vai ao servidor; 100 cabe ───────────
    const limite: Record<string, any> = {};
    for (const [c, coluna, max] of [
      ['matricula', 'matricula', 100], ['terreno-cidade-campo', 'terreno_manual_cidade', 100], ['terreno-nome-campo', 'terreno_manual_nome', 200],
    ] as const) {
      await montar(raiz, { [A]: estudo(A) });
      q('.alterar-terreno')?.click();
      await assentar(el);
      await digitar(c, 'x'.repeat(max + 1));
      const aviso = await clicarSalvar(el, s);
      const recusou = { escritas: patches(s).length, aviso, botao: estadoDoBotao(el) };
      await digitar(c, 'x'.repeat(max));
      await clicarSalvar(el, s);
      limite[coluna] = { ...recusou, gravou: s.estudos.get(A).dados.estudo[coluna].length };
    }

    // ── Coluna que a instância ainda não tem: lê vazio e não trava o resto ─
    const antigo = estudo(A);
    delete antigo.dados.estudo.terreno_manual_cidade;
    await montar(raiz, { [A]: antigo });
    const vazia = dado('terreno-cidade');
    await digitar('matricula', '46.001');
    await clicarSalvar(el, s);
    const semColuna = { vazia, corpos: nomes(), botao: estadoDoBotao(el) };

    // ── Mais de uma principal, e nenhuma ───────────────────────────────────
    await montar(raiz, { [A]: estudo(A, { docs: [imagem(1), imagem(2, { principal: true }), imagem(3), imagem(4, { principal: true })] }) });
    const varias = nomesNaFaixa();
    await montar(raiz, { [A]: estudo(A, { docs: [imagem(1), imagem(2)] }) });
    const nenhuma = nomesNaFaixa();

    // ── As fontes do Apelo: com endereço, e sem ele por dois motivos ───────
    const hostil = '<img src=x onerror=alert(1)>.png';
    await montar(raiz, { [A]: estudo(A, {
      docs: [imagem(1, { nome: hostil, nome_arquivo: hostil })],
      apelo: [{ id: 7, tipo_dado: 'mercado', documento: 7, nome_arquivo: 'mercado.pdf', url: '/u/7?token=t' },
        { id: 8, tipo_dado: 'mercado', documento: 8, nome_arquivo: 'sumiu.pdf', url: null, url_falhou: false },
        { id: 9, tipo_dado: 'mercado', documento: 9, nome_arquivo: 'falhou.pdf', url: null, url_falhou: true }],
    }) });
    const tabela = q('.projetos urbi-tabela');
    const coluna = tabela.colunas.find((c: any) => c.id === 'acoes');
    const { render } = await import('lit');
    const apelo = tabela.linhas.map((l: any) => {
      const acoes = document.createElement('div');
      render(coluna.render(l), acoes);
      return [texto(acoes), acoes.querySelectorAll('urbi-botao').length];
    });
    // Releitura das fontes que falha: a lista fica, e a página diz que ela pode estar velha.
    const VELHA = 'Não foi possível reler parte dos arquivos; a lista pode estar desatualizada.';
    const avisaVelha = () => texto(q('.projetos')).includes(VELHA);
    const releituraApelo: any[] = [avisaVelha()];
    for (const falha of [true, false]) {
      s.recusarLeitura = (rota: string) => (falha && rota.includes('apelo-comercial') ? { erro: true, mensagem: 'fora do ar' } : undefined);
      await achar(el.shadowRoot, 'viab-empreendimento-info')._carregar();
      await assentar(el);
      releituraApelo.push(avisaVelha(), q('.projetos urbi-tabela').linhas.length);
    }
    const nomeHostil = { legenda: texto(q('.legenda')), imagens: q('.imagens').querySelectorAll('img').length };

    // ── Soma dos imóveis diferente da área gravada: o aviso não depende de abrir "Alterar terreno" ──
    const divergente = (mais: Record<string, any>, id: number) => estudo(id, {
      imoveis: [{ imovel_nucleo_id: 1 }, { imovel_nucleo_id: 2 }],
      estudo: { origem_terreno: 'nucleo', area_terreno_nucleo: '900.00', ...mais },
    });
    const soma: Record<string, any> = {};
    for (const [chave, mais] of [['rascunho', {}], ['aprovado', { status: 'aprovado' }]] as const) {
      // Um estudo por vez: o "Alterar terreno" aberto vale por estudo.
      const id = 5900 + Object.keys(soma).length;
      await montar(raiz, { [id]: divergente(mais, id) }, id);
      const terreno = q('viab-terreno-nucleo');
      await esperarAte(() => !!terreno.shadowRoot.querySelector('.item'));
      await assentar(el);
      const botoes = [...terreno.shadowRoot.querySelectorAll('urbi-botao')].map(texto);
      soma[chave] = { editavel: terreno.editavel, aviso: !!terreno.shadowRoot.querySelector('urbi-banner'), botoes };
    }

    // ── Terreno digitado e do módulo, nos dois tipos, e o módulo falhando ──
    const terreno: Record<string, any> = {};
    const vinculos = (n: number) => [11, 12].slice(0, n).map((imovel_nucleo_id, i) => ({ id: i + 1, imovel_nucleo_id }));
    let id = 6000;
    for (const tipo of ['incorporacao', 'loteamento']) {
      for (const situacao of ['digitado', 'modulo', 'recusa', 'cai']) {
        id += 1;
        const real = situacao !== 'digitado';
        const n = tipo === 'loteamento' ? 1 : 2;
        const e = estudo(id, {
          imoveis: real ? vinculos(n) : [],
          estudo: { tipo_empreendimento: tipo, origem_terreno: real ? 'nucleo' : 'manual', uf: real ? 'DF' : 'GO', area_terreno_nucleo: real ? `${n * 500}.00` : null },
        });
        // `montar` instala o servidor; a falha do módulo entra antes de a página ler.
        const recusa = situacao === 'recusa' ? () => ({ erro: 'MODULO_SEM_PERMISSAO', mensagem: 'Sem permissão no módulo imobiliário' })
          : situacao === 'cai' ? () => { throw new Error('Módulo fora do ar'); } : null;
        await montar(raiz, { [id]: e }, id, recusa);
        if (real) await esperarAte(() => !!q('viab-terreno-nucleo')?.shadowRoot.querySelector('.item, urbi-banner'));
        await assentar(el);
        q('.alterar-terreno').click();
        await assentar(el);
        terreno[`${tipo}-${situacao}`] = {
          nome: dado('terreno-nome'), imoveis: dado('terreno-imoveis'), cidade: dado('terreno-cidade'), area: dado('terreno-area'),
          campoCidade: !!campo('terreno-cidade-campo'),
          aviso: !!q('viab-terreno-nucleo')?.shadowRoot.querySelector('urbi-banner'),
        };
        if (!real) {
          await digitar('terreno-cidade-campo', 'Anápolis');
          const porSalvar = [dado('terreno-cidade'), estadoDoBotao(el), patches(s).length];
          await clicarSalvar(el, s);
          Object.assign(terreno[`${tipo}-${situacao}`], { porSalvar, corpos: nomes() });
        }
      }
    }

    // ── Um dos dois imóveis ilegível, e a leitura atrasada de outro estudo ─
    await montar(raiz, { 6101: estudo(6101, {
      imoveis: vinculos(2), estudo: { origem_terreno: 'nucleo', area_terreno_nucleo: '1000.00' },
    }) }, 6101, (c) => (c === '/terrenos/imoveis/12' ? { erro: 'NAO_ENCONTRADO' } : undefined));
    await esperarAte(() => dado('terreno-imoveis') !== '—');
    const parcial = dado('terreno-imoveis');
    q('viab-terreno-nucleo').dispatchEvent(new CustomEvent('viab:imoveis-lidos', { detail: { estudoId: 6102, nomes: ['De outro estudo'] } }));
    await assentar(el);
    const imoveis = { parcial, deOutro: dado('terreno-imoveis') };

    // Deixa na tela o mesmo estado do caso irmão, que é o que o harness mede.
    await comportamento.montar(raiz);

    return { imoveis, terreno, soma, falha, igual, ordem, depois, aberta, voo, uf, limite, semColuna, varias, nenhuma, apelo, releituraApelo, nomeHostil };
  },
};

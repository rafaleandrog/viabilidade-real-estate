// Caso de render: o lápis do nome contra o rascunho, a falha do servidor e a troca de estudo; os
// limites de texto; a faixa com mais de uma principal; o Apelo sem endereço. As asserções moram em
// `empreendimento.render.test.ts`.

import { assentar, botaoSalvar, clicarSalvar, emitir, estadoDoBotao, patches } from './salvar-apoio.js';
import { esperarAte, pausa } from './faixa-apoio.js';
import {
  campo, caso as comportamento, el, estudo, imagem, montar, nomesNaFaixa, q, renomearPeloLapis, s, texto, titulo,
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
    await digitar('cidade', 'Catalão');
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
    for (const c of ['cidade', 'matricula']) {
      await montar(raiz, { [A]: estudo(A) });
      await digitar(c, 'x'.repeat(101));
      const aviso = await clicarSalvar(el, s);
      const recusou = { escritas: patches(s).length, aviso, botao: estadoDoBotao(el) };
      await digitar(c, 'x'.repeat(100));
      await clicarSalvar(el, s);
      limite[c] = { ...recusou, gravou: s.estudos.get(A).dados.estudo[c].length };
    }

    // ── Coluna que a instância ainda não tem: lê vazio e não trava o resto ─
    const antigo = estudo(A);
    delete antigo.dados.estudo.cidade;
    await montar(raiz, { [A]: antigo });
    const vazia = campo('cidade').valor;
    await digitar('matricula', '46.001');
    await clicarSalvar(el, s);
    const semColuna = { vazia, corpos: nomes(), botao: estadoDoBotao(el) };

    // ── Mais de uma principal, e nenhuma ───────────────────────────────────
    await montar(raiz, { [A]: estudo(A, { docs: [imagem(1), imagem(2, { principal: true }), imagem(3), imagem(4, { principal: true })] }) });
    const varias = nomesNaFaixa();
    await montar(raiz, { [A]: estudo(A, { docs: [imagem(1), imagem(2)] }) });
    const nenhuma = nomesNaFaixa();

    // ── O Apelo como a rota dele devolve: a linha crua, sem endereço ───────
    const hostil = '<img src=x onerror=alert(1)>.png';
    await montar(raiz, { [A]: estudo(A, {
      docs: [imagem(1, { nome: hostil, nome_arquivo: hostil })],
      apelo: [{ id: 7, tipo_dado: 'mercado', documento: 7, nome_arquivo: 'mercado.pdf' }],
    }) });
    const tabela = q('.projetos urbi-tabela');
    const acoes = document.createElement('div');
    const coluna = tabela.colunas.find((c: any) => c.id === 'acoes');
    const { render } = await import('lit');
    render(coluna.render(tabela.linhas[0]), acoes);
    const apelo = { texto: texto(acoes), botoes: acoes.querySelectorAll('urbi-botao').length };
    const nomeHostil = { legenda: texto(q('.legenda')), imagens: q('.imagens').querySelectorAll('img').length };

    // ── Soma dos imóveis diferente da área gravada: o aviso não depende de abrir "Alterar terreno" ──
    const divergente = (mais: Record<string, any> = {}) => estudo(A, {
      imoveis: [{ imovel_nucleo_id: 1 }, { imovel_nucleo_id: 2 }],
      estudo: { origem_terreno: 'nucleo', area_terreno_nucleo: '900.00', ...mais },
    });
    const soma: Record<string, any> = {};
    for (const [chave, mais] of [['rascunho', {}], ['aprovado', { status: 'aprovado' }]] as const) {
      await montar(raiz, { [A]: divergente(mais) });
      const terreno = q('viab-terreno-nucleo');
      await esperarAte(() => !!terreno.shadowRoot.querySelector('.item'));
      await assentar(el);
      const botoes = [...terreno.shadowRoot.querySelectorAll('urbi-botao')].map(texto);
      soma[chave] = { editavel: terreno.editavel, aviso: !!terreno.shadowRoot.querySelector('urbi-banner'), botoes };
    }

    // Deixa na tela o mesmo estado do caso irmão, que é o que o harness mede.
    await comportamento.montar(raiz);

    return { soma, falha, igual, ordem, depois, aberta, voo, uf, limite, semColuna, varias, nenhuma, apelo, nomeHostil };
  },
};

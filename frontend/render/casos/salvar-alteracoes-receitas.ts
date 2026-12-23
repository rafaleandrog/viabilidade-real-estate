// Caso de render: nome do grupo e alocações no "Salvar alterações", dentro da tela do
// estudo de verdade e com um servidor que confere o saldo das tipologias.
//
// Um roteiro só, em ordem: digitar, aplicar uma janela com mudança pendente, salvar uma
// troca de unidades entre grupos, valor recusado, digitar durante a gravação, trocar de
// página e de estudo, remover grupo com mudança pendente e tipologia removida em outra página.

import '../../tela-estudo.js';
import { cascaDe, esperarAte, lerFaixa, pausa } from './faixa-apoio.js';
import {
  abrir, achar, assentar, botaoSalvar, clicarSalvar, digitarNumero, emitir, estadoDoBotao, estudoAvancado, montarTela, repintarAbas,
  servidor, type Servidor,
} from './salvar-apoio.js';

const A = 4242;
const B = 4250;
let el: any;
let s: Servidor;

const PLANO = {
  aplicado: true,
  componentes: [
    { tipo: 'imediato', participacaoPct: 20, descontoPct: 0 },
    { tipo: 'prazo_fixo', participacaoPct: 80, sinalPct: 5, prazoMeses: 24, defasagemMeses: 1, taxaMensal: 0.0098636, jurosNoMesDaContratacao: false },
  ],
};

function comReceitas(id: number) {
  const e = estudoAvancado(id);
  e.dados.tipologias = { dados: [
    { id: 1, nome: 'Tipo 62', quantidade: 80, area_privativa_m2: 62, preco_m2: 11_000 },
    { id: 2, nome: 'Tipo 90', quantidade: 40, area_privativa_m2: 90, preco_m2: 14_000 },
    { id: 3, nome: 'Loja', quantidade: 20, area_privativa_m2: 45, preco_m2: '18000.00' },
  ] };
  e.dados.custos.dados = e.dados.custos.dados.filter((c: any) => !c.permuta_tipologia_id);
  const grupo = (gid: number, nome: string, alocacoes: any[]) => ({
    id: gid, nome, tipo: 'receita', ordem: gid, absorcao: { modo: 'linear' }, fluxo_pagamento: structuredClone(PLANO), alocacoes,
    // A rota de receitas, que alimenta a faixa, traz as mesmas linhas já com a tipologia.
    tipologias: alocacoes.map((a) => ({ id: a.tipologia_id, quantidade: a.unidades, area_privativa_m2: 62, preco_m2: a.preco_m2 })),
  });
  const aloc = (aid: number, tipologia_id: number, unidades: number, preco: number) =>
    // O banco entrega decimal como texto.
    ({ id: aid, tipologia_id, unidades, preco_m2: preco.toFixed(2), ordem: aid });
  e.dados.receitas = { dados: [
    grupo(71, 'Torre A', [aloc(701, 1, 40, 11_000), aloc(702, 2, 10, 14_000)]),
    grupo(72, 'Torre B', [aloc(703, 1, 40, 11_000)]),
  ] };
  return e;
}

const tela = () => achar(el.shadowRoot, 'viab-fluxo-receitas');
const linha = (gid: number, i: number) => tela()?.shadowRoot.querySelectorAll(`urbi-card[data-grupo="${gid}"] tbody tr`)[i];
const unidades = (gid: number, i: number) => linha(gid, i)?.querySelectorAll('viab-num')[0];
const preco = (gid: number, i: number) => linha(gid, i)?.querySelectorAll('viab-num')[1];
const tipologia = (gid: number, i: number) => linha(gid, i)?.querySelector('urbi-select');
const nome = (gid: number) => tela()?.shadowRoot.querySelector(`urbi-card[data-grupo="${gid}"] urbi-input.nome`);
const vendido = () => (tela()?.shadowRoot.querySelector('.total-vendido') as any)?.valor;
const faixa = () => JSON.stringify(lerFaixa(cascaDe(el)).valores);
const naJanela = (texto: string) => [...tela().shadowRoot.querySelectorAll('urbi-modal urbi-botao')]
  .find((b: any) => b.textContent.trim() === texto) as any;
/** As gravações feitas desde a última chamada. */
let lidas = 0;
const novas = () => { const r = s.escritas.slice(lidas); lidas = s.escritas.length; return r.map((e) => [e.rota.replace(/^\/estudos\/\d+\/avancado\/fases/, ''), e.corpo]); };

async function receitas() {
  await abrir(el, 'viabilidade', 'receitas');
  await esperarAte(() => !!unidades(71, 0));
}

export const caso = {
  nome: 'salvar-alteracoes-receitas',
  exigir: [{ seletor: '.salvar-alteracoes', minimo: 1 }, { seletor: 'viab-fluxo-receitas', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.cor', 'urbi-banner.variante', 'urbi-botao.ariaLabel', 'urbi-botao.desabilitado',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grafico-linha.categorias',
    'urbi-grafico-linha.formato', 'urbi-grafico-linha.legenda', 'urbi-grafico-linha.minY', 'urbi-grafico-linha.series',
    'urbi-grafico-linha.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-grid.sem-expandir', 'urbi-input.placeholder', 'urbi-kpi.formato', 'urbi-kpi.variante',
    'urbi-prosa.papel', 'urbi-select.opcoes', 'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({ [A]: comReceitas(A), [B]: comReceitas(B) });
    el = await montarTela(raiz, A, 'viabilidade', 'receitas');
    await esperarAte(() => !!unidades(71, 0) && (lerFaixa(cascaDe(el)).valores.resultado ?? '—') !== '—');
  },
  async medir() {
    const r: Record<string, any> = {};
    lidas = s.escritas.length;
    const faixaSalva = faixa();
    r.inicio = { botao: estadoDoBotao(el), vendido: vendido() };

    // 1. Digitar não grava; o Resumo acompanha o digitado e a faixa não.
    await digitarNumero(el, unidades(72, 0), '25');
    await emitir(el, nome(71), 'urbi:input-change', { valor: 'Torre Aurora' });
    r.digitado = { botao: estadoDoBotao(el), vendido: vendido(), faixaParada: faixa() === faixaSalva, escritas: novas() };

    // 2. Aplicar as janelas de um grupo com mudança pendente.
    tela().shadowRoot.querySelector('urbi-card[data-grupo="71"] .abrir-pagamento').click();
    await assentar(el);
    naJanela('Aplicar').click();
    await esperarAte(() => !naJanela('Aplicar'));
    tela().shadowRoot.querySelector('urbi-card[data-grupo="72"] .abrir-absorcao').click();
    await assentar(el);
    const campos = tela().shadowRoot.querySelectorAll('table.abs viab-num');
    await digitarNumero(el, campos[1], '40');
    naJanela('Aplicar').click();
    await esperarAte(() => !!naJanela('Substituir a curva') || !naJanela('Aplicar'));
    const substituir = [...tela().shadowRoot.querySelectorAll('urbi-modal urbi-botao')].find((b: any) => /Substituir/.test(b.textContent)) as any;
    substituir?.click();
    await esperarAte(() => !tela().shadowRoot.querySelector('urbi-modal'));
    await assentar(el);
    r.janelas = { escritas: novas(), botao: estadoDoBotao(el), unidades: unidades(72, 0)?.valor, nome: nome(71)?.valor };

    // 3. A Torre A recebe unidades que só ficam livres quando a Torre B, gravada depois, diminui.
    await digitarNumero(el, unidades(71, 0), '50');
    await digitarNumero(el, preco(71, 0), '11500');
    r.troca = { aviso: await clicarSalvar(el, s), escritas: novas(), botao: estadoDoBotao(el), vendido: vendido() };
    await esperarAte(() => faixa() !== faixaSalva);

    // 4. Acima do disponível: o servidor recusa, com o motivo, e o digitado fica.
    await digitarNumero(el, unidades(71, 1), '99');
    r.recusado = { aviso: await clicarSalvar(el, s), escritas: novas(), botao: estadoDoBotao(el), valor: unidades(71, 1)?.valor };
    await digitarNumero(el, unidades(71, 1), '10');
    r.desfeito = estadoDoBotao(el);
    // Vazio também é recusado, aqui mesmo.
    await digitarNumero(el, unidades(71, 1), '');
    r.vazio = { aviso: await clicarSalvar(el, s), escritas: novas(), botao: estadoDoBotao(el) };

    // 5. Digitar durante a gravação.
    await digitarNumero(el, unidades(71, 1), '12');
    let soltar = () => {};
    const porta = new Promise<void>((ok) => { soltar = ok; });
    s.segurar = (metodo) => (metodo === 'PATCH' ? porta : undefined);
    const avisos = s.avisos.length;
    botaoSalvar(el).click();
    await pausa(20);
    await digitarNumero(el, unidades(71, 1), '13');
    soltar();
    await esperarAte(() => s.avisos.length > avisos);
    await assentar(el);
    s.segurar = () => undefined;
    r.durante = { escritas: novas(), valor: unidades(71, 1)?.valor, botao: estadoDoBotao(el) };
    await clicarSalvar(el, s);
    r.durante.depois = novas();

    // 6. Trocar de página e de estudo.
    await digitarNumero(el, unidades(71, 1), '14');
    await abrir(el, 'empreendimento', 'cronograma');
    await receitas();
    r.pagina = { valor: unidades(71, 1)?.valor, botao: estadoDoBotao(el) };
    await digitarNumero(el, unidades(71, 1), '13');
    el.estudoId = B;
    await esperarAte(() => el.estudo?.id === B && nome(71)?.valor === 'Torre A');
    await assentar(el);
    r.outroEstudo = { nome: nome(71)?.valor, unidades: unidades(71, 1)?.valor, botao: estadoDoBotao(el) };
    el.estudoId = A;
    await esperarAte(() => el.estudo?.id === A && nome(71)?.valor === 'Torre Aurora');
    await assentar(el);

    // 7. Trocar a tipologia leva o preço dela; voltar devolve o preço salvo. Removida em outra página, a troca sai.
    await emitir(el, tipologia(71, 1), 'urbi:select-change', { valor: '3' });
    r.tipologia = { preco: preco(71, 1)?.valor, botao: estadoDoBotao(el) };
    await emitir(el, tipologia(71, 1), 'urbi:select-change', { valor: '2' });
    r.tipologia.voltou = { preco: preco(71, 1)?.valor, botao: estadoDoBotao(el) };
    // Voltar à tipologia salva enquanto a troca é gravada: o preço original volta com ela.
    novas();
    await emitir(el, tipologia(71, 1), 'urbi:select-change', { valor: '3' });
    let soltarTroca = () => {};
    const portaTroca = new Promise<void>((ok) => { soltarTroca = ok; });
    s.segurar = (metodo) => (metodo === 'PATCH' ? portaTroca : undefined);
    const avisosTroca = s.avisos.length;
    botaoSalvar(el).click();
    await pausa(20);
    await emitir(el, tipologia(71, 1), 'urbi:select-change', { valor: '2' });
    soltarTroca();
    await esperarAte(() => s.avisos.length > avisosTroca);
    await assentar(el);
    s.segurar = () => undefined;
    r.tipologia.voltouGravando = { botao: estadoDoBotao(el), aviso: await clicarSalvar(el, s), escritas: novas(), preco: preco(71, 1)?.valor, depois: estadoDoBotao(el) };
    await emitir(el, tipologia(71, 1), 'urbi:select-change', { valor: '3' });
    const servidorA = s.estudos.get(A)!.dados;
    servidorA.tipologias.dados = servidorA.tipologias.dados.filter((t: any) => t.id !== 3);
    r.tipologia.recusa = { aviso: await clicarSalvar(el, s), botao: estadoDoBotao(el), aviso2: s.avisos.at(-1)?.mensagem };
    await abrir(el, 'empreendimento', 'cronograma');
    await receitas();
    r.tipologia.removida = { aviso: s.avisos.at(-1), preco: preco(71, 1)?.valor, botao: estadoDoBotao(el), linhas: !!linha(71, 1) };
    // O preço digitado depois da troca vale, mesmo igual ao que estava salvo na linha.
    novas();
    await emitir(el, tipologia(71, 1), 'urbi:select-change', { valor: '1' });
    r.tipologia.destino = preco(71, 1)?.valor;
    await digitarNumero(el, preco(71, 1), '14000');
    r.tipologia.precoIgual = {
      aviso: await clicarSalvar(el, s), escritas: novas(), preco: preco(71, 1)?.valor, botao: estadoDoBotao(el),
      servidor: servidorA.receitas.dados[0].alocacoes[1].preco_m2,
    };

    // 8. Remover um grupo com mudança pendente leva a mudança junto.
    await digitarNumero(el, unidades(72, 0), '20');
    await emitir(el, nome(72), 'urbi:input-change', { valor: 'Torre que sai' });
    const pendente = estadoDoBotao(el);
    tela().shadowRoot.querySelector('urbi-card[data-grupo="72"] .card-cab urbi-botao[icone*="trash"]').click();
    await assentar(el);
    naJanela('Remover').click();
    await esperarAte(() => !nome(72));
    await assentar(el);
    r.remocao = { pendente, botao: estadoDoBotao(el), escritas: novas(), vendido: vendido() };

    // 9. Saldo livre só no digitado: a linha nova espera o salvamento, porque o servidor a recusaria.
    const usadas = Number(unidades(71, 0).valor) + Number(unidades(71, 1).valor);
    tela().tipologias = tela().tipologias.map((t: any) => ({ ...t, quantidade: Number(t.id) === 1 ? usadas : 0 }));
    await digitarNumero(el, unidades(71, 0), '40');
    const adicionar = () => ([...tela().shadowRoot.querySelectorAll('urbi-card[data-grupo="71"] urbi-botao')]
      .find((b: any) => /Adicionar tipologia/.test(b.textContent)) as any).click();
    adicionar();
    await assentar(el);
    r.adicionar = { aviso: s.avisos.at(-1)?.mensagem, escritas: novas() };
    await clicarSalvar(el, s);
    novas();
    adicionar();
    await esperarAte(() => !!linha(71, 2));
    r.adicionar.depois = novas();
    repintarAbas(el.shadowRoot);
    return r;
  },
};

// Caso de render: a leitura repetida. Dois cliques em "Tentar de novo" leem duas vezes, e a falha
// que chega atrasada não apaga o que a segunda leu. No Terreno, repetir a busca não é repetir
// "Carregar mais". E a conta que quebra com as leituras boas não é chamada de leitura.

import '../../tela-estudo.js';
import '../../tela-analise-mercado.js';
import '../../tela-graficos.js';
import '../../tela-premissas.js';
import '../../tela-proforma.js';
import '../../tela-fluxo-ver.js';
import '../../tela-terreno-nucleo.js';
import '../../viabilidade-config-benchmarks.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';

const PRELIMINAR = { id: 1, nome: 'Estudo', nivel_analise: 'preliminar', tipo_empreendimento: 'loteamento', status: 'rascunho' };
const ERRO = { erro: true, status: 500, mensagem: 'Falha' };
const VAZIA = { dados: [], total: 0, parametros: { aliquota_ret_pct: 4 } };

let responder: (rota: string) => any = () => undefined;
const rotas: string[] = [];

const texto = (n: any) => n.textContent.replace(/\s+/g, ' ').trim();
const avisos = (el: any) => [...el.shadowRoot.querySelectorAll('urbi-banner.falha-leitura, urbi-banner.falha-calculo')].map(texto);
const assentar = async (el: any) => {
  for (let i = 0; i < 6; i += 1) { await new Promise((r) => setTimeout(r, 5)); await el.updateComplete; }
};
async function montar(raiz: HTMLElement, tag: string, props: Record<string, any>): Promise<any> {
  raiz.replaceChildren();
  const el = Object.assign(document.createElement(tag), props) as any;
  raiz.appendChild(el);
  await assentar(el);
  return el;
}
const tentar = (el: any) => el.shadowRoot.querySelector('.tentar-de-novo').click();

async function doisCliques(raiz: HTMLElement, tag: string, props: Record<string, any>) {
  const produtos = (rota: string) => rota.includes('/preliminar/produtos');
  responder = (rota) => (produtos(rota) ? ERRO : undefined);
  const el = await montar(raiz, tag, { estudo: PRELIMINAR, ...props });
  const antes = avisos(el);
  let chamada = 0;
  let falhar = () => {};
  responder = (rota) => {
    if (!produtos(rota)) return undefined;
    chamada += 1;
    return chamada === 1 ? new Promise((ok) => { falhar = () => ok(ERRO); }) : undefined;
  };
  tentar(el);
  tentar(el);
  await assentar(el);
  const leu = avisos(el);
  falhar();
  await assentar(el);
  return { antes, chamada, leu, atrasada: avisos(el) };
}

async function lotes(raiz: HTMLElement) {
  const pagina = (n: number) => ({ dados: [{ id: n, id_legivel: `L${n}` }], total: 2, paginas: 2 });
  let caida = false;
  responder = (rota) => {
    if (!rota.startsWith('/terrenos/lotes')) return undefined;
    return caida ? ERRO : pagina(Number(new URLSearchParams(rota.split('?')[1]).get('pagina') ?? 1));
  };
  const el = await montar(raiz, 'viab-terreno-nucleo', {
    editavel: true, estudo: { ...PRELIMINAR, tipo_empreendimento: 'incorporacao', origem_terreno: 'nucleo', imoveis: [] },
  });
  const opcoes = () => el.opcoes.map((o: any) => o.rotulo);
  const estado = () => ({ avisos: avisos(el), opcoes: opcoes() });
  const primeira = estado();
  caida = true;
  [...el.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => /Carregar mais/.test(b.textContent))!.click();
  await assentar(el);
  const maisFalhou = estado();
  caida = false;
  tentar(el);
  await assentar(el);
  const maisVoltou = estado();
  caida = true;
  el._buscarLotes();
  await assentar(el);
  const buscaFalhou = { ...estado(), lista: !!el.shadowRoot.querySelector('urbi-lista') };
  caida = false;
  tentar(el);
  await assentar(el);
  return { primeira, maisFalhou, maisVoltou, buscaFalhou, buscaVoltou: estado() };
}

async function contaQuebrada(raiz: HTMLElement) {
  const cheio = (rota: string) => respostaDaRota(rota, respostasEstudoAvancado());
  const receitas = (resposta: any) => { responder = (rota) => (rota.split('?')[0].endsWith('/avancado/receitas') ? resposta : cheio(rota)); };
  receitas({ dados: [null] });
  const el = await montar(raiz, 'viab-fluxo-ver', { estudo: ESTUDO_AVANCADO });
  const conta = avisos(el);
  receitas(ERRO);
  tentar(el);
  await assentar(el);
  const leitura = avisos(el);
  responder = cheio;
  tentar(el);
  await assentar(el);
  return { conta, leitura, depois: avisos(el) };
}

/** A resposta que chega resolvida com `{ erro }` numa releitura não desmonta o estudo aberto. */
async function estudoRelido(raiz: HTMLElement) {
  let caido = false;
  responder = (rota) => {
    if (/^\/estudos\/\d+$/.test(rota) && caido) return ERRO;
    return respostaDaRota(rota, respostasEstudoAvancado());
  };
  const el = await montar(raiz, 'viab-tela-estudo', { estudoId: ESTUDO_AVANCADO.id });
  const abriu = el.estudo?.id;
  caido = true;
  await el._carregar();
  await assentar(el);
  const falhou = { id: el.estudo?.id, avisos: avisos(el) };
  caido = false;
  tentar(el);
  await assentar(el);
  return { abriu, falhou, depois: avisos(el) };
}

/** Trocar a região com a releitura fora do ar: as coletas da antiga não ficam sob o nome da nova. */
async function regiaoTrocada(raiz: HTMLElement) {
  const regioes = [{ id: 1, nome: 'Um', ativa: true }, { id: 2, nome: 'Dois', ativa: true }];
  let atual = 1;
  let caido = false;
  responder = (rota) => {
    if (rota === '/mercado/regioes') return { dados: regioes };
    if (rota.endsWith('/analise-mercado/regiao')) { atual = 2; caido = true; return { ok: true }; }
    if (!rota.endsWith('/analise-mercado')) return undefined;
    return caido ? ERRO : { analise: null, regiao: regioes[atual - 1], coletas: [{ id: atual, tipo: 'anuncio', titulo: `Coleta da região ${atual}` }] };
  };
  const el = await montar(raiz, 'viab-tela-analise-mercado', { estudo: PRELIMINAR, editavel: true });
  const estado = () => ({ avisos: avisos(el), coleta: [...el.shadowRoot.querySelectorAll('urbi-tabela')].flatMap((n: any) => n.linhas ?? []).map((l: any) => l.item) });
  const antes = estado();
  await el._trocarRegiao('2');
  await assentar(el);
  const falhou = estado();
  caido = false;
  tentar(el);
  await assentar(el);
  return { antes, falhou, depois: estado() };
}

async function benchmarksSemeados(raiz: HTMLElement) {
  let lidas = 0;
  responder = (rota) => {
    if (!rota.startsWith('/benchmarks')) return undefined;
    if (rota.includes('/semear')) return { ok: true };
    lidas += 1;
    return lidas === 1 ? { dados: [{ id: 1, campo: 'margem_liquida', nome: 'Margem', tipo_empreendimento: 'loteamento' }] } : ERRO;
  };
  const el = await montar(raiz, 'viabilidade-config-benchmarks', { tipoFixo: 'loteamento' });
  return { lidas, itens: el.itens.length, avisos: avisos(el) };
}

export const caso = {
  nome: 'leitura-repetida',
  exigir: [{ seletor: 'viab-fluxo-ver', minimo: 0 }],
  aceitaNaoReproduzido: [
    'urbi-banner.variante', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.min',
    'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-prosa.papel', 'urbi-tabela.colunas', 'urbi-tabela.linhas',
    'urbi-tabela.mensagemVazio', 'urbi-tabela.responsivo',
  ],
  async montar(): Promise<void> {
    const globais = (globalThis as any).urbiVerso;
    globais.notificar = () => {};
    globais.api = async (rota: string) => { rotas.push(rota); return (await responder(rota)) ?? { ...VAZIA }; };
  },
  async medir(raiz: HTMLElement) {
    return {
      graficos: await doisCliques(raiz, 'viab-tela-graficos', {}),
      premissas: await doisCliques(raiz, 'viab-tela-premissas', { editavel: true, secao: 'terreno' }),
      proforma: await doisCliques(raiz, 'viab-tela-proforma', {}),
      lotes: await lotes(raiz),
      conta: await contaQuebrada(raiz),
      estudo: await estudoRelido(raiz),
      regiao: await regiaoTrocada(raiz),
      benchmarks: await benchmarksSemeados(raiz),
    };
  },
};

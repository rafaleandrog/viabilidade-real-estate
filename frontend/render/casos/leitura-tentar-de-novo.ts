// Caso de render: "Tentar de novo" com a pessoa no meio do trabalho. O que ela digitou e não salvou
// atravessa a falha e a releitura; lista de cenário, membro, usuário e coleta que não vieram ficam
// ditos na tela; e a resposta atrasada de outra região não entra na janela aberta.

import '../../tela-estudo.js';
import '../../tela-cenarios.js';
import '../../tela-analise-mercado.js';
import '../../viabilidade-config-mercado.js';
import { cascaDe, esperarAte } from './faixa-apoio.js';
import { abrir, achar, assentar, digitarNumero, estadoDoBotao, estudoAvancado, montarTela, patches, servidor, type Servidor } from './salvar-apoio.js';

const A = 4260;
const ERRO = { erro: 'ERRO_INTERNO', mensagem: 'servidor fora do ar' };
const USUARIOS = '/shell/apps/viabilidade/roles/usuarios';
let el: any;
let s: Servidor;

const avisosEm = (raiz: ParentNode): any[] => [...raiz.querySelectorAll('*')].flatMap((n: any) => [
  ...(n.matches('urbi-banner.falha-leitura') ? [n] : []), ...(n.shadowRoot ? avisosEm(n.shadowRoot) : []),
]);
const textos = (raiz: ParentNode) => [...new Set(avisosEm(raiz).map((n) => n.textContent.replace(/\s+/g, ' ').trim()))];
const tentar = (raiz: ParentNode) => {
  const avisos = avisosEm(raiz);
  if (!avisos.length) throw new Error(`sem aviso para clicar em: ${(raiz as any).textContent?.replace(/\s+/g, ' ').slice(0, 400)}`);
  // Todos: o stub das abas mostra de uma vez as sub-abas que a pessoa vê uma por uma.
  for (const a of avisos) a.querySelector('.tentar-de-novo').click();
};
const cair = (...rotas: string[]) => { s.recusarLeitura = (rota) => (rotas.some((r) => rota.split('?')[0].endsWith(r)) ? ERRO : undefined); };

/** Digita, faz a releitura da página falhar, tenta de novo, e diz o que sobrou do digitado. */
async function comRascunho(aba: string, sub: string, campo: () => any, valor: string, rota: string) {
  await abrir(el, aba, sub);
  await esperarAte(() => !!campo());
  await digitarNumero(el, campo(), valor);
  cair(rota);
  await cascaDe(el).recarregarPaginas();
  await assentar(el);
  const falhou = { avisos: textos(el.shadowRoot), valor: campo()?.valor ?? null, botao: estadoDoBotao(el) };
  s.recusarLeitura = () => undefined;
  tentar(el.shadowRoot);
  await assentar(el, 12);
  return { falhou, depois: { avisos: textos(el.shadowRoot), valor: campo()?.valor ?? null, botao: estadoDoBotao(el) } };
}

export const caso = {
  nome: 'leitura-tentar-de-novo',
  exigir: [{ seletor: 'urbi-modal', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-badge.cor', 'urbi-botao.icone', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.min', 'urbi-kpi.formato',
    'urbi-linha.alinhar', 'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-modal.title', 'urbi-prosa.inline', 'urbi-prosa.papel',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const estudo = estudoAvancado(A);
    estudo.dados.estudo.membros = [{ usuario_id: 1, usuario_nome: 'Pessoa Um', funcao: 'aprovador' }];
    s = servidor({ [A]: estudo });
    el = await montarTela(raiz, A, 'custos', 'financeiro');
  },
  async medir(raiz: HTMLElement) {
    const obra = () => achar(achar(el.shadowRoot, 'viab-fluxo-cronograma')?.shadowRoot, 'viab-num[rotulo-acessivel="Duração de Obra"]');
    const rascunho = {
      custos: await comRascunho('custos', 'financeiro', () => achar(el.shadowRoot, '.ret-box viab-num'), '6', '/avancado/custos'),
      cronograma: await comRascunho('empreendimento', 'cronograma', obra, '30', '/avancado/cronograma'),
    };
    const gravou = patches(s).length;

    // Membros: a lista de usuários não vem, e depois é a releitura dos membros que falha.
    cair(USUARIOS);
    [...el.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Membros').click();
    await assentar(el);
    const janela = () => el.shadowRoot.querySelector('urbi-modal[title="Membros do estudo"]') ?? el.shadowRoot.querySelector('urbi-modal');
    const adicionar = () => !!janela().querySelector('.add-membro');
    const semUsuarios = { avisos: textos(janela()), adicionar: adicionar() };
    s.recusarLeitura = (rota) => (rota === USUARIOS ? { usuarios: [{ id: 7, nome: 'Pessoa Sete', email: 'p7@x' }] } : undefined);
    tentar(janela());
    await assentar(el);
    const comUsuarios = { avisos: textos(janela()), adicionar: adicionar() };
    cair('/membros');
    await el._relerMembros();
    await assentar(el);
    const nomes = () => [...janela().querySelectorAll('.membro > span')].map((n: any) => n.textContent.trim());
    const semMembros = { avisos: textos(janela()), nomes: nomes() };
    s.recusarLeitura = (rota) => (rota.endsWith('/membros') ? { dados: [{ usuario_id: 7, usuario_nome: 'Pessoa Sete', funcao: 'editor' }] } : undefined);
    tentar(janela());
    await assentar(el);
    const membros = { semUsuarios, comUsuarios, semMembros, depois: { avisos: textos(janela()), nomes: nomes() } };

    // Cenários: sem a lista, salvar fica desligado; gravado e não relido, a lista de antes fica.
    raiz.replaceChildren();
    cair('/avancado/cenarios');
    const cen = document.createElement('viab-tela-cenarios') as any;
    Object.assign(cen, { estudo: s.estudos.get(A).dados.estudo, editavel: true });
    raiz.appendChild(cen);
    await assentar(cen, 12);
    const salvar = () => [...cen.shadowRoot.querySelectorAll('urbi-botao')].find((b: any) => b.textContent.trim() === 'Salvar cenário') as any;
    const semLista = { avisos: textos(cen.shadowRoot), desligado: salvar().hasAttribute('desabilitado') };
    await cen._salvar();
    const gravouSemLista = s.escritas.filter((e) => e.rota.endsWith('/cenarios')).length;
    const lista = [{ id: 1, nome: 'Otimista', preco_venda_pct: 5, custo_obra_pct: 0, velocidade_vendas_pct: 0, ordem: 0 }];
    s.recusarLeitura = (rota) => (rota.endsWith('/avancado/cenarios') ? { dados: lista } : undefined);
    tentar(cen.shadowRoot);
    await assentar(cen, 12);
    const comLista = { avisos: textos(cen.shadowRoot), desligado: salvar().hasAttribute('desabilitado') };
    cair('/avancado/cenarios');
    await cen._salvar();
    await assentar(cen);
    const cenarios = {
      semLista, gravouSemLista, comLista,
      depoisDeGravar: { avisos: textos(cen.shadowRoot), nomes: cen.cenarios.map((c: any) => c.nome), aviso: s.avisos.at(-1) },
    };

    // Mercado: lista de regiões que nunca foi lida não tem "última leitura"; lida antes, tem.
    raiz.replaceChildren();
    cair('/mercado/regioes');
    const mer = document.createElement('viab-tela-analise-mercado') as any;
    Object.assign(mer, { estudo: s.estudos.get(A).dados.estudo, editavel: true });
    raiz.appendChild(mer);
    await assentar(mer, 12);
    const mercado = { primeira: textos(mer.shadowRoot), depois: [] as string[] };
    s.recusarLeitura = (rota) => (rota === '/mercado/regioes' ? { dados: [{ id: 1, nome: 'Um', ativa: true }] } : undefined);
    tentar(mer.shadowRoot);
    await assentar(mer, 12);
    cair('/mercado/regioes');
    await mer._carregar();
    await assentar(mer);
    mercado.depois = textos(mer.shadowRoot);

    // Regiões: a curva dos cartões não veio; depois, coletas de duas regiões que chegam trocadas.
    raiz.replaceChildren();
    const regioes = { dados: [{ id: 1, nome: 'Um', ativa: true }, { id: 2, nome: 'Dois', ativa: true }] };
    s.recusarLeitura = (rota) => (rota === '/mercado/coletas-recentes' ? ERRO : rota === '/mercado/regioes' ? regioes : undefined);
    const reg = document.createElement('viabilidade-config-mercado') as any;
    raiz.appendChild(reg);
    await assentar(reg);
    const recentes = { falhou: textos(reg.shadowRoot), depois: [] as string[] };
    const coleta = (id: number) => ({ dados: [{ id, tipo: 'anuncio', titulo: `Coleta da região ${id}` }] });
    s.recusarLeitura = (rota) => {
      if (rota === '/mercado/regioes') return regioes;
      if (rota === '/mercado/coletas-recentes') return { regioes: [], desde: '2026-11-26', ate: '2026-12-26' };
      const r = rota.match(/\/regioes\/(\d+)\/coletas/);
      return r ? coleta(Number(r[1])) : undefined;
    };
    tentar(reg.shadowRoot);
    await assentar(reg);
    recentes.depois = textos(reg.shadowRoot);
    let soltar = () => {};
    const porta = new Promise<void>((ok) => { soltar = ok; });
    s.segurar = (_m, rota) => (/\/regioes\/1\/coletas/.test(rota) ? porta : undefined);
    const primeira = reg._verColetas({ id: 1, nome: 'Um' });
    await reg._verColetas({ id: 2, nome: 'Dois' });
    soltar();
    await primeira;
    await assentar(reg);
    const atrasada = [...reg.shadowRoot.querySelectorAll('.coleta strong')].map((n: any) => n.textContent.trim());
    return { rascunho, gravou, membros, cenarios, mercado, recentes, atrasada };
  },
};

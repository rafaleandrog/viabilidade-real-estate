// Gravação imediata que falha depois de a pessoa trocar de estudo: o aviso é do estudo que
// saiu, e não aparece no que entrou. E dois cliques em "Adicionar Grupo" criam um grupo só.
import { render } from 'lit';
import '../../tela-fluxo-receitas.js';
import '../../tela-fluxo-custos.js';
import '../../tela-empreendimento-tipologias.js';
import '../../data-room-painel.js';
import '../../viab-imagem-principal.js';
import { assentar, estudoAvancado, servidor, type Servidor } from './salvar-apoio.js';
import { esperarAte } from './faixa-apoio.js';

const A = 4242;
const B = 4243;
const DOCS = [{ id: 9, categoria: 'imagem_principal', secao: 'projeto', nome: 'capa.png', nome_arquivo: 'capa.png', documento: 9, url: '/u/9', principal: true }];

const botoes = (el: any): any[] => [...el.shadowRoot.querySelectorAll('urbi-botao')];
const peloTexto = (t: string) => (el: any) => botoes(el).find((b) => b.textContent.trim().startsWith(t));
const confirmar = (estado: string, alvo: (el: any) => any) => async (el: any) => {
  el[estado] = alvo(el);
  await el.updateComplete;
  return [...el.shadowRoot.querySelectorAll('urbi-modal urbi-botao')].find((b: any) => b.textContent.trim() === 'Remover');
};

/** O simulador de `urbi-tabela` não desenha as linhas: a coluna Ações sai à parte. */
const estrela = (el: any) => {
  const tabela = [...el.shadowRoot.querySelectorAll('urbi-tabela')].find((t: any) => t.linhas?.length) as any;
  const celula = document.createElement('div');
  render(tabela.colunas.find((c: any) => c.id === 'acoes').render(tabela.linhas[0]), celula);
  return [...celula.querySelectorAll('urbi-botao')].find((b: any) => /imagem principal/.test(b.title));
};

/** Ação, tela e o botão que a dispara. */
const ACOES: [string, string, Record<string, any>, (el: any) => any][] = [
  ['adicionar grupo', 'viab-fluxo-receitas', {}, peloTexto('Adicionar Grupo')],
  ['adicionar alocação', 'viab-fluxo-receitas', {}, peloTexto('Adicionar tipologia')],
  ['remover grupo', 'viab-fluxo-receitas', {}, confirmar('confirmRemover', (el) => ({ tipo: 'fase', fase: el.fases[0] }))],
  ['adicionar custo', 'viab-fluxo-custos', { grupo: 'obra' }, peloTexto('Adicionar')],
  ['remover custo', 'viab-fluxo-custos', { grupo: 'obra' }, confirmar('removerAlvo', (el) => el.custosSalvos[0])],
  ['adicionar tipologia', 'viab-empreendimento-tipologias', {}, peloTexto('Adicionar')],
  ['remover tipologia', 'viab-empreendimento-tipologias', {}, confirmar('confirmRemover', (el) => el.tipologiasSalvas[0])],
  ['marcar no Data room', 'viab-data-room', { podeEditar: true, ativa: true }, estrela],
  ['remover a imagem', 'viab-imagem-principal', { ativa: true }, (el) => botoes(el)[0]],
];

async function abrir(raiz: HTMLElement, tag: string, props: Record<string, any>): Promise<{ el: any; s: Servidor }> {
  const estudos = { [A]: estudoAvancado(A), [B]: estudoAvancado(B) } as Record<number, any>;
  for (const e of Object.values(estudos)) {
    e.documentos = structuredClone(DOCS);
    // Com unidades livres: sem saldo, a tela não deixa acrescentar a alocação.
    e.dados.tipologias = { dados: [{ id: 77, nome: 'Studio', quantidade: 5, area_privativa_m2: '30.00', preco_m2: '9000.00', dormitorios: 1, vagas: 0 }] };
  }
  const s = servidor(estudos);
  const el = document.createElement(tag) as any;
  Object.assign(el, { estudo: estudos[A].dados.estudo, editavel: true, ...props });
  raiz.replaceChildren(el);
  await assentar(el, 10);
  return { el, s };
}

export const caso = {
  nome: 'aviso-outro-estudo',
  exigir: [{ seletor: 'viab-imagem-principal', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-seletor-arquivo.accept', 'urbi-seletor-arquivo.texto',
  ],
  async montar(raiz: HTMLElement) { await abrir(raiz, 'viab-imagem-principal', { ativa: true }); },
  async medir(raiz: HTMLElement) {
    const caixa = document.createElement('div');
    raiz.appendChild(caixa);
    const avisos: Record<string, string[][]> = {};
    for (const [nome, tag, props, achar] of ACOES) {
      avisos[nome] = [];
      for (const troca of [false, true]) {
        const { el, s } = await abrir(caixa, tag, props);
        const botao = await achar(el);
        if (!botao) throw new Error(`${nome}: não há botão; há ${botoes(el).map((b) => b.textContent.trim() || b.ariaLabel).join(' | ')}`);
        let soltar = () => {};
        const porta = new Promise<void>((ok) => { soltar = ok; });
        const antes = s.escritas.length;
        s.segurar = (m) => (m === 'GET' ? undefined : porta);
        s.recusar = () => Object.assign(new Error('Sem permissão para editar'), { codigo: 'SEM_PERMISSAO', status: 403 });
        botao.click();
        await esperarAte(() => s.escritas.length > antes);
        if (s.escritas.length === antes) throw new Error(`${nome}: o clique não gravou`);
        s.avisos.length = 0;
        if (troca) { el.estudo = s.estudos.get(B).dados.estudo; await assentar(el); }
        soltar();
        await assentar(el, 8);
        avisos[nome].push(s.avisos.map((a) => a.mensagem));
      }
    }

    // Dois cliques antes da resposta; depois dela, o botão volta a valer.
    const { el, s } = await abrir(caixa, 'viab-fluxo-receitas', {});
    let soltar = () => {};
    const porta = new Promise<void>((ok) => { soltar = ok; });
    s.segurar = (m) => (m === 'POST' ? porta : undefined);
    const criados = () => s.escritas.filter((e) => e.metodo === 'POST' && e.rota.endsWith('/avancado/fases')).length;
    const botao = () => peloTexto('Adicionar Grupo')(el);
    botao().click();
    botao().click();
    await assentar(el, 2);
    const cliques: any[] = [criados(), botao().hasAttribute('carregando')];
    soltar();
    await assentar(el, 8);
    cliques.push(botao().hasAttribute('carregando'));
    botao().click();
    await assentar(el, 4);
    cliques.push(criados());
    caixa.remove();
    return { avisos, cliques };
  },
};

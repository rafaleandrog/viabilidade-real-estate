// Caso de render: a Empresa no cabeçalho do estudo. A janela lê a lista, avisa quando o estudo não está
// aprovado e grava na hora; quem só lê vê o nome e não vê o botão. Apagar a chamada de
// `alocarEstudoEmpresa` na tela deixa este caso vermelho.

import { ACEITA_NAO_REPRODUZIDO, ESTUDO_PRELIMINAR, montarEstudo } from './estudo-derivar-botao.js';

const esperar = () => new Promise((r) => setTimeout(r, 0));
const EMPRESAS = [
  { id: 7, nome: 'Norte', estudos_alocados: 2, estudos_aprovados: 1 },
  { id: 8, nome: 'Sul', estudos_alocados: 0, estudos_aprovados: 0 },
];

export const caso = {
  nome: 'estudo-empresa',
  exigir: [{ seletor: '.abrir-empresa', minimo: 1 }, { seletor: 'urbi-modal urbi-select', minimo: 1 }],
  aceitaNaoReproduzido: [
    ...ACEITA_NAO_REPRODUZIDO, 'urbi-banner.variante', 'urbi-modal.title',
    'urbi-select.label', 'urbi-select.opcoes', 'urbi-select.pesquisavel', 'urbi-select.placeholder',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const g = globalThis as any;
    g.__puts = []; g.__falhar = false;
    const base = g.urbiVerso.api;
    g.urbiVerso.api = async (rota: string, op: any = {}) => {
      if (rota === '/empresas') { if (g.__falhar) throw new Error('O servidor não respondeu.'); return { dados: EMPRESAS, total: 2 }; }
      if (/\/empresa$/.test(rota)) { g.__puts.push([op.method, rota, JSON.parse(op.body)]); return { estudo_id: 833, ...JSON.parse(op.body) }; }
      return base(rota, op);
    };
    await montarEstudo(raiz, { estudo: { ...ESTUDO_PRELIMINAR, empresa_id: null } });
    const el = raiz.querySelector('viab-tela-estudo') as any;
    el.shadowRoot.querySelector('.abrir-empresa').click();
    await esperar(); await el.updateComplete;
  },
  async medir(raiz: HTMLElement): Promise<Record<string, unknown>> {
    const g = globalThis as any;
    const el = raiz.querySelector('viab-tela-estudo') as any;
    const sr = el.shadowRoot as ShadowRoot;
    const sub = () => (sr.querySelector('urbi-shell-page') as any).subtitulo as string;
    const assentar = async () => { await esperar(); await esperar(); await el.updateComplete; };
    const clicar = async (s: string) => { (sr.querySelector(s) as HTMLElement).click(); await assentar(); };
    const escolher = async (valor: string) => { sr.querySelector('urbi-modal urbi-select')!.dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor } })); await el.updateComplete; };
    const aviso = () => sr.querySelector('.aviso-consolidado')?.textContent!.trim() ?? null;
    const campo = sr.querySelector('urbi-modal urbi-select') as any;
    const caixa = campo.getBoundingClientRect();
    const salvar = sr.querySelector('.salvar-empresa')!.getBoundingClientRect();
    const dentro = [caixa, salvar].every((r) => r.width > 0 && r.left >= 0 && r.right <= innerWidth + 0.5);
    const botao = sr.querySelector('.abrir-empresa')!.getBoundingClientRect();
    const botaoDentro = botao.width > 0 && botao.left >= 0 && botao.right <= innerWidth + 0.5;
    const opcoes = campo.opcoes.map((o: any) => o.rotulo);
    const antes = { sub: sub(), aviso: aviso(), desabilitado: sr.querySelector('.salvar-empresa')!.hasAttribute('desabilitado') };
    await escolher('7');
    const escolhido = { aviso: aviso(), desabilitado: sr.querySelector('.salvar-empresa')!.hasAttribute('desabilitado') };
    await clicar('.salvar-empresa');
    const alocado = { sub: sub(), janela: !!sr.querySelector('.salvar-empresa'), puts: g.__puts.splice(0) };
    // Aprovado: travado para edição, mas troca de Empresa, e sem o aviso.
    const permissao = (podeEditar: boolean, podeAprovar: boolean, funcao: string, status: string) => {
      el._estudoSalvo = { ...el._estudoSalvo, status, _permissao: { podeEditar, podeAprovar, funcao } }; el._recompor();
    };
    permissao(true, false, 'editor', 'aprovado');
    await el.updateComplete;
    await clicar('.abrir-empresa');
    await escolher('8');
    const aprovado = { aviso: aviso() };
    await escolher('');
    await clicar('.salvar-empresa');
    const tirado = { sub: sub(), puts: g.__puts.splice(0) };
    // Nome que não cabe: cortado no subtítulo, inteiro na dica do botão.
    const lista = el.empresas;
    el.empresas = [{ ...lista[0], nome: 'Incorporadora Parque das Nações Unidas do Setor Noroeste' }];
    el._estudoSalvo = { ...el._estudoSalvo, empresa_id: 7 }; el._recompor();
    await el.updateComplete;
    const longo = { sub: sub(), dica: sr.querySelector('.abrir-empresa')!.getAttribute('title') };
    el.empresas = lista;
    // Quem só lê: o nome, sem o botão.
    el._estudoSalvo = { ...el._estudoSalvo, empresa_id: 8 };
    permissao(false, false, 'leitor', 'rascunho');
    await el.updateComplete;
    const leitor = { sub: sub(), botao: !!sr.querySelector('.abrir-empresa') };
    // A leitura que falha avisa e não oferece uma lista vazia.
    g.__falhar = true; el.empresas = null;
    permissao(true, false, 'editor', 'rascunho');
    await el.updateComplete;
    await clicar('.abrir-empresa');
    const falha = { texto: sr.querySelector('urbi-modal .falha-leitura')?.textContent!.replace(/\s+/g, ' ').trim(), campo: !!sr.querySelector('urbi-modal urbi-select') };
    g.__falhar = false;
    await clicar('urbi-modal .tentar-de-novo');
    // A gravação ficou sem resposta e a releitura também: a escolha que a tela dá como a atual pode ser gravada de novo.
    const parado = () => sr.querySelector('.salvar-empresa')!.hasAttribute('desabilitado');
    const semMudanca = parado();
    el.empresaIncerta = true; await el.updateComplete;
    const incerta = [semMudanca, parado()];
    return { incerta, opcoes, dentro, botaoDentro, antes, escolhido, alocado, aprovado, tirado, longo, leitor, falha, voltou: !!sr.querySelector('urbi-modal urbi-select') };
  },
};

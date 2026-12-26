// Caso de render: a imagem principal (`viab-imagem-principal`) gravando em
// `estudo_documentos`, a mesma lista do Data room, e o que Informações mostra dessa lista.
// Prova a FIAÇÃO: o que cada botão manda ao servidor, no Avançado (que tem Data room) e no
// Preliminar (que não tem).

import '../../viab-imagem-principal.js';
import '../../tela-empreendimento-info.js';
import { ESTUDO } from './dados.js';

const G = globalThis as any;
let docs: any[] = [];
let escritas: string[] = [];

function instalarApi() {
  docs = [
    { id: 1, categoria: 'imagem_principal', nome_arquivo: 'capa.png', documento: 11, url: '/u/1', principal: true },
    { id: 2, categoria: null, secao: 'terreno', nome: 'Mapa', link: 'https://exemplo.com/mapa.png', documento: null, url: null, principal: false },
    { id: 3, categoria: 'planta', nome: 'Planta tipo', nome_arquivo: 'p.pdf', documento: 13, url: '/u/3', principal: false },
  ];
  escritas = [];
  G.urbiVerso.notificar = () => {};
  G.urbiVerso.confirmar = async () => true;
  G.fetch = async () => ({ json: async () => ({ upload_id: 900 }) });
  G.urbiVerso.api = async (rota: string, opts?: any) => {
    const metodo = opts?.method ?? 'GET';
    if (metodo === 'GET') return rota.includes('/documentos') ? { dados: docs } : { dados: [] };
    escritas.push([metodo, rota.replace(/^.*documentos/, ''), opts.body ?? ''].join(' ').trim());
    return metodo === 'POST' ? { ...JSON.parse(opts.body), id: 99, url: '/u/99', principal: true } : { ok: true };
  };
}

async function assentar(el: any) {
  for (let i = 0; i < 5; i++) { await new Promise((r) => setTimeout(r, 0)); await el.updateComplete; }
}

async function montarEm(raiz: HTMLElement, tag: string, nivel: string): Promise<any> {
  instalarApi();
  const el = document.createElement(tag) as any;
  Object.assign(el, { estudo: { ...ESTUDO, id: 1, nivel_analise: nivel }, editavel: true, podeEditar: true });
  raiz.appendChild(el);
  await assentar(el);
  return el;
}

async function subir(el: any, seletor: Element, nome: string): Promise<string[]> {
  seletor.dispatchEvent(new CustomEvent('urbi:seletor-arquivo-change', { detail: { arquivo: new File(['x'], nome) }, bubbles: true, composed: true }));
  await assentar(el);
  return escritas;
}

export const caso = {
  nome: 'imagem-principal',
  exigir: [{ seletor: 'img', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-seletor-arquivo.accept', 'urbi-seletor-arquivo.texto',
  ],
  async montar(raiz: HTMLElement): Promise<void> { await montarEm(raiz, 'viab-imagem-principal', 'avancado'); },
  async medir(raiz: HTMLElement): Promise<Record<string, any>> {
    const saida: Record<string, any> = {
      imagem: (raiz.querySelector('viab-imagem-principal') as any).shadowRoot.querySelector('img')?.getAttribute('src'),
    };
    const caixa = document.createElement('div');
    raiz.appendChild(caixa);
    for (const nivel of ['avancado', 'preliminar']) {
      let el = await montarEm(caixa, 'viab-imagem-principal', nivel);
      saida[`${nivel}-trocar`] = await subir(el, el.shadowRoot.querySelector('urbi-seletor-arquivo'), 'nova.png');
      el = await montarEm(caixa, 'viab-imagem-principal', nivel);
      (el.shadowRoot.querySelector('urbi-botao') as HTMLElement).click();
      await assentar(el);
      saida[`${nivel}-remover`] = escritas;
    }
    // Trocou de estudo e a leitura do novo falhou: a imagem do anterior não fica na tela.
    // E a gravação que termina depois da troca não desenha no estudo novo.
    const imagemDe = (el: any) => el.shadowRoot.querySelector('img')?.getAttribute('src') ?? null;
    let el = await montarEm(caixa, 'viab-imagem-principal', 'avancado');
    G.urbiVerso.api = async () => ({ erro: true, mensagem: 'falhou' });
    el.estudo = { ...el.estudo, id: 2 };
    await assentar(el);
    saida.trocouEstudoComFalha = imagemDe(el);
    const aviso = () => el.shadowRoot.querySelector('p.vazio, urbi-banner.falha-leitura')?.textContent.trim() ?? null;
    saida.semImagem = [aviso()];
    for (const doc of [null, { url_falhou: false }, { url_falhou: true }]) {
      G.urbiVerso.api = async () => ({ dados: doc ? [{ id: 1, documento: 11, url: null, principal: true, ...doc }] : [] });
      el.estudo = { ...el.estudo, id: el.estudo.id + 1 };
      await assentar(el);
      saida.semImagem.push(aviso());
    }
    el = await montarEm(caixa, 'viab-imagem-principal', 'avancado');
    let soltar!: (v: any) => void;
    G.fetch = () => new Promise((r) => { soltar = r; });
    await subir(el, el.shadowRoot.querySelector('urbi-seletor-arquivo'), 'nova.png');
    el.estudo = { ...el.estudo, id: 2 };
    await assentar(el);
    soltar({ json: async () => ({ upload_id: 900 }) });
    await assentar(el);
    saida.gravouDepoisDeTrocar = { imagem: imagemDe(el), carregando: !!el.shadowRoot.querySelector('urbi-loading') };
    const info = await montarEm(caixa, 'viab-empreendimento-info', 'avancado');
    const sr = info.shadowRoot as ShadowRoot;
    saida.infoMostra = {
      imagens: [...sr.querySelectorAll('.fileira .legenda')].map((l: any) => l.textContent.trim()),
      arquivos: ((sr.querySelector('.projetos urbi-tabela') as any)?.linhas ?? []).map((i: any) => i.nome),
      envio: sr.querySelectorAll('urbi-seletor-arquivo, input[type="file"]').length,
    };
    caixa.remove();
    return saida;
  },
};

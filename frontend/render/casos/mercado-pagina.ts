// Caso de render: a página Análise de mercado com o Apelo dentro (Rodada 18,
// fase 12). Monta `viab-tela-analise-mercado` de verdade, com a API trocada por
// respostas de exemplo, e mede o que a página desenhou: a frase de leitura, a
// nota e os fatores do Apelo, as fontes, os botões de escrita e o estado vazio.
// É a prova da FIAÇÃO — cada bloco só existe se a página o monta e passa o que
// está gravado. `frontend/mercado-leitura.test.ts` prova só a leitura pura.

import '../../tela-analise-mercado.js';
import { render } from 'lit';
import { CRONO, RECEITAS, ESTUDO } from './dados.js';

const ANALISE = {
  preco_medio_m2: 8_000, ipca_pct: 4.5,
  abrangencia: 'municipio',
  gerado_em: '2026-12-01T10:00:00Z',
  riscos: [{ eixo: 'concorrencia', severidade: 'media', titulo: 'Concorrentes no raio', descricao: 'Três lançamentos.' }],
  resultado: { indicadores: {
    preco_medio_m2: { origem: 'Coleta da região', confianca: 'alta', observacao: '' },
    ipca_pct: { origem: 'IBGE', confianca: 'alta', observacao: '' },
  } },
};

const APELO = {
  score_geral: 4.2,
  resultado: { fatores: [
    { nome: 'Localização', nota_consolidada: 4.6 },
    { nome: 'Concorrência', nota_consolidada: 3.1 },
    { nome: 'Demanda', nota_consolidada: null },
  ] },
};

const DOCUMENTOS = [
  { id: 7, tipo_dado: 'mercado', nome_arquivo: 'estudo.pdf', documento: 'd7', url: '/u/7?token=t', texto_adicional: null },
  { id: 8, tipo_dado: 'anuncios', nome_arquivo: null, documento: null, texto_adicional: 'Anúncios da região' },
  { id: 9, tipo_dado: 'mercado', nome_arquivo: 'base.xlsx', documento: 'd9', url: '/u/9?token=t', texto_adicional: null },
  { id: 10, tipo_dado: 'mercado', nome_arquivo: 'venceu.pdf', documento: null, url: null, texto_adicional: null },
  { id: 11, tipo_dado: 'mercado', nome_arquivo: 'falhou.pdf', documento: 'd11', url: null, url_falhou: true, texto_adicional: null },
];

/** O que a coluna Arquivo oferece em cada fonte: botões com o endereço aberto, ou o motivo de não abrir. */
function arquivosDasFontes(tabela: any): string[] {
  const coluna = tabela?.colunas.find((c: any) => c.id === 'arquivo');
  return (tabela?.linhas ?? []).map((l: any) => {
    const caixa = document.createElement('div');
    render(coluna.render(l), caixa);
    const original = window.open;
    let aberto = '';
    window.open = ((url: string, alvo: string, opcoes: string) => { aberto = ` > ${url} ${alvo} ${opcoes}`; return null; }) as any;
    try { (caixa.querySelector('urbi-botao') as HTMLElement | null)?.click(); } finally { window.open = original; }
    return (caixa.textContent ?? '').replace(/\s+/g, ' ').trim() + aberto;
  });
}

const COLETAS = [
  { titulo: 'Lançamento na Av. das Águas', tipo: 'anuncio', url: 'https://exemplo.test/1', data_coleta: '2026-12-10' },
  { titulo: 'Novo empreendimento', tipo: 'noticia', url: '', data_coleta: '2026-12-09' },
];

type Modo = 'cheio' | 'vazio' | 'sem-faixa' | 'erro' | 'apelo-ilegivel' | 'coletar' | 'pausada';

const REGIAO = { id: 3, nome: 'Águas Claras', uf: 'DF', ativa: true };
/** Depois de "Coletar agora": o que o servidor passa a devolver. */
const DEPOIS = {
  regiao: { ...REGIAO, ultima_coleta_em: '2026-12-22T12:00:00Z', ultima_coleta_status: 'ok', ultima_coleta_itens: 1, ultima_coleta_msg: '' },
  coletas: [...COLETAS, { titulo: 'Item novo', tipo: 'anuncio', url: '', data_coleta: '2026-12-22', preco_m2: 5_000 }],
  faixa_preco: { menor: 5_000, maior: 9_980, itens: 6 },
};

/** Coletas pedidas e avisos mostrados, para a medida. */
let pedidos: string[] = [];
let avisos: string[] = [];
let soltarColeta: () => void = () => {};
/** Leituras do Apelo que ainda falham no modo `apelo-ilegivel`. */
let apeloFalha = false;

function api(modo: Modo) {
  return async (rota: string, opcoes?: any) => {
    if (rota.endsWith('/analise-mercado/coletar')) {
      pedidos.push(`${opcoes?.method} ${rota}`);
      await new Promise<void>((r) => { soltarColeta = r; });
      return modo === 'cheio'
        ? { status: 'sem_fonte_externa', itens: 0, msg: 'Sem fonte de busca configurada.' }
        : { status: 'ok', itens: 1, msg: '' };
    }
    if (rota.includes('/apelo-comercial')) {
      if (apeloFalha) throw Object.assign(new Error('Sem resposta do servidor'), { status: 500, codigo: 'ERRO_INTERNO' });
      return modo !== 'vazio' ? { apelo: APELO, documentos: DOCUMENTOS } : { apelo: null, documentos: [] };
    }
    if (rota.includes('/analise-mercado')) {
      if (modo === 'coletar' && pedidos.length > 0) return { analise: ANALISE, ...DEPOIS };
      if (modo === 'erro') return { erro: true, status: 500, codigo: 'ERRO_INTERNO', mensagem: 'Falha' };
      return modo !== 'vazio'
        ? { analise: ANALISE, regiao: modo === 'pausada' ? { ...REGIAO, ativa: false } : REGIAO, coletas: COLETAS,
          faixa_preco: modo !== 'sem-faixa' ? { menor: 6_150, maior: 9_980, itens: 5 } : { menor: null, maior: null, itens: 2 } }
        : { analise: null, regiao: null, coletas: [], localidade: 'Setor Leste, Cidade A/DF' };
    }
    if (rota.includes('/receitas')) return { dados: modo !== 'vazio' ? RECEITAS : [] };
    if (rota.includes('/cronograma')) return { dados: CRONO };
    if (rota.includes('/mercado/regioes')) return { dados: [{ id: 3, nome: 'Águas Claras', uf: 'DF' }] };
    return { dados: [] };
  };
}

// O que o stub não reproduz e a página usa. A lista é exata por modo: declaração
// que o caso não usa reprova (`declaracoesOciosas`).
const BASE = [
  'urbi-badge.cor', 'urbi-banner.icone', 'urbi-banner.variante', 'urbi-botao.icone', 'urbi-botao.pequeno',
  'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.min', 'urbi-icone.classe', 'urbi-kpi.formato',
  'urbi-kpi.variante', 'urbi-linha.alinhar', 'urbi-linha.justificar', 'urbi-linha.quebrar',
  'urbi-prosa.inline', 'urbi-prosa.papel', 'urbi-grafico-medidor.faixas', 'urbi-grafico-medidor.formato',
  'urbi-grafico-medidor.max', 'urbi-grafico-medidor.min', 'urbi-tabela.colunas', 'urbi-tabela.linhas',
  'urbi-tabela.responsivo', 'urbi-tabela.mensagemVazio',
];

function aceita(modo: Modo, editavel: boolean): string[] {
  let l = [...BASE];
  const tira = (...x: string[]) => { l = l.filter((p) => !x.includes(p)); };
  if (!editavel) tira('urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante');
  if (modo === 'vazio') {
    tira('urbi-badge.cor', 'urbi-kpi.variante', 'urbi-grafico-medidor.faixas', 'urbi-grafico-medidor.formato',
      'urbi-grafico-medidor.max', 'urbi-grafico-medidor.min');
    l.push('urbi-botao.desabilitado');
  }
  if (modo === 'erro') {
    tira('urbi-badge.cor', 'urbi-tabela.colunas', 'urbi-tabela.linhas', 'urbi-tabela.responsivo', 'urbi-tabela.mensagemVazio');
    return l;
  }
  if (editavel) l.push('urbi-select.opcoes');
  return l;
}

export function casoDe(nome: string, modo: Modo, editavel: boolean) {
  return {
    nome,
    exigir: [
      { seletor: 'viab-tela-analise-mercado', minimo: 1 },
    ],
    aceitaNaoReproduzido: aceita(modo, editavel),
    async montar(raiz: HTMLElement): Promise<void> {
      pedidos = [];
      avisos = [];
      apeloFalha = modo === 'apelo-ilegivel';
      (globalThis as any).urbiVerso.api = api(modo);
      (globalThis as any).urbiVerso.notificar = (texto: string, tipo: string) => { avisos.push(`${tipo}: ${texto}`); };
      const el = document.createElement('viab-tela-analise-mercado') as any;
      el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado' };
      el.editavel = editavel;
      raiz.appendChild(el);
      await el.updateComplete;
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 0));
        await el.updateComplete;
        for (const f of Array.from(el.shadowRoot?.querySelectorAll('viab-apelo-nota, viab-apelo-fontes') ?? []) as any[]) {
          await f.updateComplete;
        }
      }
    },
    /** Roda no navegador: lê o que a página desenhou. */
    async medir(raiz: HTMLElement) {
      const el = raiz.querySelector('viab-tela-analise-mercado') as any;
      const pag = el?.shadowRoot;
      const lidoDoApelo = () => (Array.from(pag?.querySelectorAll('viab-apelo-nota, viab-apelo-fontes') ?? []) as any[]).map((b) => ({
        falha: (b.shadowRoot.querySelector('urbi-banner.falha-leitura')?.textContent ?? '').trim(),
        vazio: !!b.shadowRoot.querySelector('urbi-estado-vazio, urbi-tabela'),
        botoes: (Array.from(b.shadowRoot.querySelectorAll('urbi-botao')) as any[]).map((x) => (x.textContent || '').trim()),
      }));
      const apelo = { antes: lidoDoApelo(), depois: [] as any[] };
      if (modo === 'apelo-ilegivel') {
        apeloFalha = false;
        pag.querySelector('viab-apelo-fontes').shadowRoot.querySelector('.tentar-de-novo')?.click();
        for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 0)); await el.updateComplete; }
        apelo.depois = lidoDoApelo();
      }
      const nota = pag?.querySelector('viab-apelo-nota')?.shadowRoot;
      const fontes = pag?.querySelector('viab-apelo-fontes')?.shadowRoot;
      const botoes = (r: any) => Array.from(r?.querySelectorAll('urbi-botao') ?? [])
        .map((b: any) => (b.textContent || '').trim());
      const cartaoColetas = pag?.querySelector('urbi-card[titulo="Coletado sobre a região"]');
      const textoColetas = () => (Array.from(cartaoColetas?.querySelectorAll('urbi-prosa') ?? []) as any[])
        .map((p) => (p.textContent || '').trim()).filter((t) => /coleta/i.test(t)).join(' | ');
      const coletas = { antes: textoColetas(), depois: '', carregando: false, solto: false, pedidos, avisos };
      const botao = (Array.from(cartaoColetas?.querySelectorAll('urbi-botao') ?? []) as any[])
        .find((b) => /Coletar agora/.test(b.textContent || ''));
      if (botao && (modo === 'coletar' || modo === 'cheio')) {
        botao.click();
        botao.click();
        await el.updateComplete;
        coletas.carregando = botao.hasAttribute('carregando');
        soltarColeta();
        for (let i = 0; i < 50 && el.coletando; i++) await new Promise((r) => setTimeout(r, 5));
        await el.updateComplete;
        coletas.solto = !botao.hasAttribute('carregando');
        coletas.depois = textoColetas();
      }
      const local = pag?.querySelector('urbi-prosa[papel="secao"]')?.textContent?.trim();
      const med = nota?.querySelector('urbi-grafico-medidor') as any;
      const preco = pag?.querySelector('urbi-card[titulo="Projeto × mercado"]');
      const mp = preco?.querySelector('urbi-grafico-medidor') as any;
      return {
        local, apelo,
        falhas: (Array.from(pag?.querySelectorAll('urbi-banner.falha-leitura') ?? []) as any[]).map((b) => b.textContent.trim()),
        medidorPreco: mp ? { rotulo: mp.getAttribute('rotulo'), min: mp.min, max: mp.max, valor: mp.valor, faixas: mp.faixas.length } : null,
        textoPreco: (preco?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        coletar: coletas,
        escala: med ? { min: med.min, max: med.max, faixas: med.faixas.map((f: any) => `${f.ate} ${f.cor}`) } : null,
        frase: (Array.from(pag?.querySelectorAll('urbi-prosa') ?? []) as any[])
          .map((p: any) => (p.textContent || '').trim().replace(/\s+/g, ' '))
          .find((t: string) => t.startsWith('O projeto está') || t.startsWith('O apelo')) ?? null,
        notaGeral: med?.valor ?? null,
        fatores: Array.from(nota?.querySelectorAll('urbi-kpi') ?? [])
          .map((k: any) => `${k.getAttribute('rotulo')}=${k.valor}${k.getAttribute('variante') === 'alerta' ? ' (alerta)' : ''}`),
        vazioApelo: !!nota?.querySelector('urbi-estado-vazio'),
        botoesApelo: botoes(nota), botoesFontes: botoes(fontes),
        botoesPagina: botoes(pag).filter((t) => /Analisar|Refazer|Coletar/.test(t)),
        fontes: ((fontes?.querySelector('urbi-tabela') as any)?.linhas ?? []).map((l: any) => `${l.fonte}|${l.tipo}|${l.arquivo}`),
        abrir: arquivosDasFontes(fontes?.querySelector('urbi-tabela')),
        macro: Array.from(pag?.querySelectorAll('urbi-card[titulo="Indicadores macro"] urbi-kpi') ?? [])
          .map((k: any) => `${k.getAttribute('rotulo')}=${k.valor}`),
        coletas: Array.from(pag?.querySelectorAll('urbi-tabela') ?? []).map((t: any) => t.linhas?.length ?? 0),
      };
    },
  };
}

export const caso = casoDe('mercado-pagina', 'cheio', true);

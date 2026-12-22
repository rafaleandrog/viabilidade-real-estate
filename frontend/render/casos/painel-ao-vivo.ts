// Caso de render: o painel "Resultado ao vivo" sozinho (Rodada 18, fase 5).
//
// `viab-painel-ao-vivo` de verdade, ligado a uma fonte que se comporta como o
// contexto do estudo (`inscrever` devolve o estado na hora e a cada carga). Os
// indicadores são os de `indicadoresAoVivo` sobre a fixture do estudo
// Avançado — os mesmos números que o Resumo mostra, pela paridade da fase 3.
//
// A sonda lê o que o painel DESENHOU: o valor do cartão do Resultado, os
// termos, a curva, o banner, os motivos e o botão. Depois troca o estado (uma
// "gravação") e confere que o painel redesenhou sem ser remontado, e clica em
// "Ver resultados" e confere o evento.
//
// Variantes:
//   · completo        funding efetivo, duas pendências;
//   · sem-pendencia   o mesmo estudo, sem pendência: nenhum banner;
//   · funding-falhou  a leitura do funding falhou: "—" e o motivo, nunca zero;
//   · carregando      a fonte ainda não entregou estado.

import '../../painel-ao-vivo.js';
import { indicadoresAoVivo } from '../../indicadores-ao-vivo.js';
import { respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import type { EstadoEstudoAvancado } from '../../estudo-avancado-contexto.js';
import type { Pendencia } from '../../etapas-estado.js';

/**
 * O que o painel montado na casca do estudo usa e o stub não reproduz. Os
 * casos que montam `viab-tela-avancado` numa página de preenchimento
 * (Empreendimento, Custos, Viabilidade, Funding) acrescentam esta lista à sua.
 */
export const NAO_REPRODUZIDO_PAINEL_NA_CASCA: readonly string[] = [
  'urbi-3-colunas.colapsavelDireita', 'urbi-3-colunas.labelCentro', 'urbi-3-colunas.labelDireita',
  'urbi-3-colunas.larguraDireita', 'urbi-3-colunas.larguraEsquerda',
  'urbi-grafico-area.categorias', 'urbi-grafico-area.formato', 'urbi-grafico-area.legenda',
  'urbi-grafico-area.series', 'urbi-grafico-area.titulo',
  'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-prosa.inline', 'urbi-prosa.papel',
];

/** Junta a lista de um caso com a do painel, sem repetir. */
export const comPainelNaCasca = (lista: readonly string[]): string[] =>
  [...new Set([...lista, ...NAO_REPRODUZIDO_PAINEL_NA_CASCA])].sort();

type Variante = 'completo' | 'sem-pendencia' | 'funding-falhou' | 'carregando';

const PENDENCIAS: Pendencia[] = [
  { etapa: 'viabilidade', codigo: 'ABSORCAO', mensagem: 'Absorção não aplicada no grupo Torre A' },
  { etapa: 'funding', codigo: 'HORIZONTE', mensagem: 'Operação além do horizonte do estudo' },
];

function estadoDe(variante: Variante, versao: number): EstadoEstudoAvancado {
  const dados = respostasEstudoAvancado(true);
  if (variante === 'funding-falhou') (dados as any).operacoesFunding = { erro: true, mensagem: 'falhou' };
  return { estudoId: 1, versao, dados, indicadores: indicadoresAoVivo(dados) };
}

/** Uma fonte com a forma do contexto: guarda os inscritos e entrega o estado. */
function fonte(inicial: EstadoEstudoAvancado | null) {
  const inscritos = new Set<(e: EstadoEstudoAvancado) => void>();
  let atual = inicial;
  return {
    inscrever(fn: (e: EstadoEstudoAvancado) => void) {
      inscritos.add(fn);
      if (atual) fn(atual);
      return () => { inscritos.delete(fn); };
    },
    publicar(e: EstadoEstudoAvancado) {
      atual = e;
      for (const fn of [...inscritos]) fn(e);
    },
    get inscritos() { return inscritos.size; },
  };
}

const texto = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

export function casoPainel(nome: string, variante: Variante) {
  let f: ReturnType<typeof fonte>;
  return {
    nome,
    exigir: [
      { seletor: 'viab-painel-ao-vivo', minimo: 1 },
      { seletor: 'urbi-botao', minimo: 1 },
      ...(variante === 'carregando' ? [] : [{ seletor: 'urbi-kpi', minimo: 1 }]),
    ],
    // Medida de conteúdo e de fiação, não de geometria: o que o stub não
    // reproduz não pesa no que este caso afere. A lista muda com o que cada
    // variante desenha (a declaração ociosa reprova).
    aceitaNaoReproduzido: [
      'urbi-botao.variante', 'urbi-prosa.papel',
      // A variante `carregando` também desenha tudo: a sonda publica o estado.
      'urbi-kpi.formato', 'urbi-kpi.variante', 'urbi-linha.justificar', 'urbi-prosa.inline',
      ...(variante !== 'funding-falhou' ? [
        'urbi-grafico-area.categorias', 'urbi-grafico-area.formato', 'urbi-grafico-area.legenda',
        'urbi-grafico-area.series', 'urbi-grafico-area.titulo',
      ] : []),
      ...(variante === 'completo' || variante === 'funding-falhou' ? ['urbi-banner.variante'] : []),
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      f = fonte(variante === 'carregando' ? null : estadoDe(variante, 1));
      const el = document.createElement('viab-painel-ao-vivo') as any;
      el.contexto = f;
      el.pendencias = variante === 'completo' || variante === 'funding-falhou' ? PENDENCIAS : [];
      raiz.appendChild(el);
      await el.updateComplete;
    },
    async medir(raiz: HTMLElement) {
      const el = raiz.querySelector('viab-painel-ao-vivo') as any;
      await el.updateComplete;
      const sr = el.shadowRoot as ShadowRoot;
      const ler = () => ({
        resultado: (sr.querySelector('urbi-kpi') as any)?.valor ?? null,
        variante: sr.querySelector('urbi-kpi')?.getAttribute('variante') ?? null,
        termos: [...sr.querySelectorAll('urbi-linha')].map((l) => [...l.querySelectorAll('urbi-prosa')].map(texto)),
        dicas: [...sr.querySelectorAll('urbi-prosa[papel="dica"]')].map(texto),
        erros: [...sr.querySelectorAll('urbi-prosa[papel="erro"]')].map(texto),
        banners: [...sr.querySelectorAll('urbi-banner')].map((b) => ({ variante: b.getAttribute('variante'), texto: texto(b) })),
        curva: (() => {
          const g = sr.querySelector('urbi-grafico-area') as any;
          return g ? { pontos: g.series?.[0]?.valores?.length ?? 0, categorias: g.categorias?.length ?? 0, altura: g.getAttribute('altura'),
            titulo: g.getAttribute('titulo'), formato: g.getAttribute('formato'), valores: g.series?.[0]?.valores ?? [] } : null;
        })(),
        botao: texto(sr.querySelector('urbi-botao')),
      });
      const antes = ler();
      const ind = variante === 'carregando' ? null : estadoDe(variante, 1).indicadores;
      // Uma "gravação": o contexto publica um estado novo; o painel redesenha.
      const novo = estadoDe(variante === 'carregando' ? 'completo' : variante, 2);
      novo.indicadores = { ...novo.indicadores, resultado: novo.indicadores.resultado === null ? null : 1_234_567 };
      f.publicar(novo);
      await el.updateComplete;
      const depois = ler();
      let eventos = 0;
      document.addEventListener('viab:painel-ver-resultados', () => { eventos += 1; });
      (sr.querySelector('urbi-botao') as HTMLElement).click();
      // Ao sair da árvore, a inscrição é cancelada; ao voltar, refeita.
      const pai = el.parentNode as Node;
      el.remove();
      const inscritosDepoisDeRemover = f.inscritos;
      pai.appendChild(el);
      await el.updateComplete;
      return {
        antes, depois, eventos, inscritosDepoisDeRemover,
        inscritosDepoisDeVoltar: f.inscritos,
        aposVoltar: ler(),
        indicadores: ind,
      };
    },
  };
}

export const caso = casoPainel('painel-ao-vivo', 'completo');

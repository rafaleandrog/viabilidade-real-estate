// Caso de render: Custos grava, e o consolidado e o painel ao vivo mudam, de
// ponta a ponta (Rodada 18, fase 8). `viab-tela-avancado` de verdade, na
// página Custos › Terreno (a sub-aba de entrada), com o painel "Resultado ao vivo" à direita; a tela
// Custos de verdade muda o orçamento de uma linha; a gravação aceita emite
// `viab:estudo-alterado` com `custos`, o contexto relê o estudo e refaz o
// cálculo, e o painel redesenha com o resultado novo.
//
// `contexto-estudo-alterado` prova a mesma cadeia saindo do Financeiro do
// empreendimento; este prova que ela sai de Custos e chega até o PAINEL, que
// é o critério da fase. Apagar `avisarSeGravou` em `_salvar` de
// `tela-fluxo-custos.ts` deixa este caso vermelho (nenhum evento, nenhuma
// recarga, o painel com o resultado antigo).

import '../../tela-avancado.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

/** A linha editada (Terreno › Preço, 9.000.000) e o orçamento novo. */
const LINHA = 1;
const NOVO = 12_000_000;

export const caso = {
  nome: 'contexto-custos-alterado',
  exigir: [
    { seletor: 'viab-fluxo-custos', minimo: 1 },
    { seletor: 'viab-painel-ao-vivo', minimo: 1 },
  ],
  // Medida de fiação, não de geometria: a página é montada inteira.
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-banner.variante', 'urbi-botao.desabilitado',
    'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo',
    'urbi-grid.min', 'urbi-linha.justificar', 'urbi-prosa.inline', 'urbi-prosa.papel',
    'urbi-select.label', 'urbi-select.opcoes',
    'urbi-grafico-colunas.categorias', 'urbi-grafico-colunas.series', 'urbi-grafico-colunas.formato',
    'urbi-grafico-colunas.legenda',
    'urbi-grafico-area.categorias', 'urbi-grafico-area.series', 'urbi-grafico-area.formato',
    'urbi-grafico-area.legenda',
  ]),
  chamadas: [] as { metodo: string; rota: string }[],
  async montar(raiz: HTMLElement): Promise<void> {
    const dados = respostasEstudoAvancado(true);
    const chamadas = caso.chamadas;
    let gravado = false;
    const rotaCustos = `/estudos/${ESTUDO_AVANCADO.id}/avancado/custos`;
    (globalThis as any).urbiVerso.api = async (rota: string, opcoes: { method?: string; body?: string } = {}) => {
      const metodo = opcoes.method ?? 'GET';
      chamadas.push({ metodo, rota });
      if (metodo !== 'GET') {
        // A semeadura das linhas obrigatórias também grava (POST); só a edição
        // da linha medida muda o que o servidor devolve depois.
        if (metodo === 'PATCH' && rota === `${rotaCustos}/${LINHA}`) gravado = true;
        const id = Number(rota.split('/').pop());
        return { ...(Number.isFinite(id) ? { id } : {}), ...JSON.parse(opcoes.body ?? '{}') };
      }
      const r = respostaDaRota(rota, dados);
      const copia = r === undefined ? { dados: [] } : structuredClone(r);
      // Depois da gravação, o servidor devolve a linha com o orçamento novo.
      if (gravado && rota === rotaCustos) {
        (copia as any).dados = (copia as any).dados.map((c: any) => (c.id === LINHA
          ? { ...c, orcamento_valor: NOVO, orcamento_valor_canonico: NOVO } : c));
      }
      return copia;
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO_AVANCADO };
    el.podeEditar = true;
    el.status = 'em_elaboracao';
    el.aba = 'obra';
    raiz.appendChild(el);
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-tela-avancado') as any;
    const esperar = async (cond: () => boolean) => {
      for (let i = 0; i < 300 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
    };
    const versoes: number[] = [];
    el.contexto.inscrever((e: any) => versoes.push(e.versao));
    await esperar(() => versoes.length >= 1);
    const custos = el.shadowRoot.querySelector('viab-fluxo-custos') as any;
    await esperar(() => custos.shadowRoot?.querySelector('urbi-card.consolidado')
      ?.getAttribute('titulo') === 'Consolidado — Terreno');
    const painel = el.shadowRoot.querySelector('viab-painel-ao-vivo') as any;
    await esperar(() => !!painel.shadowRoot?.querySelector('urbi-kpi'));
    const totalDoGrupo = () => {
      const c = custos.shadowRoot.querySelector('urbi-card.consolidado');
      const l = [...(c?.querySelectorAll('urbi-linha') ?? [])][0];
      return l ? (([...l.querySelectorAll('urbi-prosa')][1] as HTMLElement)?.textContent ?? '').trim() : null;
    };
    const resultado = () => (painel.shadowRoot.querySelector('urbi-kpi') as any)?.valor ?? null;
    // A montagem também grava (semeadura e sincronização de linhas) e cada
    // gravação recarrega o contexto: espera as escritas pararem e as recargas
    // assentarem; a medida é relativa à última versão antes da edição.
    const escritas = () => caso.chamadas.filter((c) => c.metodo !== 'GET').length;
    for (let n = -1, i = 0; i < 100 && n !== escritas(); i++) {
      n = escritas();
      await new Promise((r) => setTimeout(r, 100));
    }
    await esperar(() => el.contexto.estado?.versao === versoes[versoes.length - 1]);
    const v0 = versoes[versoes.length - 1];
    const antes = { total: totalDoGrupo(), resultado: resultado() };

    const emDocumento: string[][] = [];
    document.addEventListener('viab:estudo-alterado', (e: any) => emDocumento.push(e.detail.partes));
    const marca = caso.chamadas.length;
    const linha = custos.custos.find((c: any) => c.id === LINHA);
    custos._editarOrcamento(linha, NOVO);
    await esperar(() => versoes[versoes.length - 1] > v0);
    await custos.updateComplete;
    await painel.updateComplete;
    await new Promise((r) => setTimeout(r, 50));
    const depoisChamadas = caso.chamadas.slice(marca);
    return {
      antes,
      depois: { total: totalDoGrupo(), resultado: resultado() },
      recargas: versoes.filter((v) => v > v0).length,
      gravou: depoisChamadas.filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.rota}`),
      releuCustos: depoisChamadas.some((c) => c.metodo === 'GET' && c.rota === `/estudos/${ESTUDO_AVANCADO.id}/avancado/custos`),
      eventosNoDocumento: emDocumento,
    };
  },
};

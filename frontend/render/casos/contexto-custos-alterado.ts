// Caso de render: Custos grava, e o consolidado e a faixa de indicadores mudam, de
// ponta a ponta (Rodada 18, fase 8). `viab-tela-avancado` de verdade, na
// página Custos › Terreno (a sub-aba de entrada), com a faixa no topo; a tela
// Custos de verdade muda o orçamento de uma linha; a gravação do rascunho emite
// `viab:estudo-alterado` com `custos`, o contexto relê o estudo e refaz o
// cálculo, e a faixa redesenha com o resultado novo.
//
// `contexto-estudo-alterado` prova a mesma cadeia saindo do Financeiro do
// empreendimento; este prova que ela sai de Custos e chega até a FAIXA, que
// é o critério da fase. O clique no botão do cabeçalho, com `viab-tela-estudo`
// inteira, está em `custos-tipologias-salvar`.

import '../../tela-avancado.js';
import { avisarSeGravou } from '../../estudo-alterado.js';
import { RascunhoEstudo } from '../../premissas-rascunho.js';
import { gravarRascunho } from '../../rascunho-gravacao.js';
import { ESTUDO_AVANCADO, respostaDaRota, respostasEstudoAvancado } from '../../fixtures/estudo-avancado-respostas.js';
import { comFaixa, lerFaixa } from './faixa-apoio.js';

/** A linha editada (Terreno › Preço, 9.000.000) e o orçamento novo. */
const LINHA = 1;
const NOVO = 12_000_000;

export const caso = {
  nome: 'contexto-custos-alterado',
  exigir: [
    { seletor: 'viab-fluxo-custos', minimo: 1 },
    { seletor: '.faixa-indicadores urbi-kpi', minimo: 4 },
  ],
  // Medida de fiação, não de geometria: a página é montada inteira.
  aceitaNaoReproduzido: comFaixa([
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-botao.desabilitado',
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
        // Criação (POST na coleção) ganha um id novo; edição devolve o da rota.
        const id = Number(rota.split('/').pop());
        return { id: Number.isFinite(id) ? id : 9000 + chamadas.length, ...JSON.parse(opcoes.body ?? '{}') };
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
    el.rascunho = new RascunhoEstudo(ESTUDO_AVANCADO.id);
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
    const resultado = () => lerFaixa(el).valores.resultado;
    await esperar(() => resultado() !== '—');
    const totalDoGrupo = () => {
      const c = custos.shadowRoot.querySelector('urbi-card.consolidado');
      const l = [...(c?.querySelectorAll('urbi-linha') ?? [])][0];
      return l ? (([...l.querySelectorAll('urbi-prosa')][1] as HTMLElement)?.textContent ?? '').trim() : null;
    };
    // Espera a montagem sossegar; a medida é relativa à última versão publicada
    // antes da edição.
    const escritas = () => caso.chamadas.filter((c) => c.metodo !== 'GET').length;
    for (let n = -1, i = 0; i < 100 && n !== escritas(); i++) {
      n = escritas();
      await new Promise((r) => setTimeout(r, 100));
    }
    const v0 = versoes[versoes.length - 1];
    const antes = { total: totalDoGrupo(), resultado: resultado() };

    const emDocumento: string[][] = [];
    document.addEventListener('viab:estudo-alterado', (e: any) => emDocumento.push(e.detail.partes));
    const marca = caso.chamadas.length;
    const linha = custos.custos.find((c: any) => c.id === LINHA);
    custos._editarOrcamento(linha, NOVO);
    const antesDeSalvar = caso.chamadas.length - marca;
    avisarSeGravou(el, (await gravarRascunho(el.rascunho, el.estudo)).partes as ['custos'], null);
    await esperar(() => versoes[versoes.length - 1] > v0);
    await custos.updateComplete;
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 50));
    const depoisChamadas = caso.chamadas.slice(marca);
    return {
      antes,
      antesDeSalvar,
      depois: { total: totalDoGrupo(), resultado: resultado() },
      recargas: versoes.filter((v) => v > v0).length,
      gravou: depoisChamadas.filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.rota}`),
      releuCustos: depoisChamadas.some((c) => c.metodo === 'GET' && c.rota === `/estudos/${ESTUDO_AVANCADO.id}/avancado/custos`),
      eventosNoDocumento: emDocumento,
    };
  },
};

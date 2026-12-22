// Caso de render (R18 · fase 14.2): a aba Benchmark, com um cartão por indicador
// de meta, o medidor ao lado dos campos e a tabela de sensibilidade embaixo.
//
// `medir()` exercita a FIAÇÃO que teste de função pura não vê: mudar um limite
// redesenha o medidor com a gravação ainda PENDENTE, cada campo grava só a própria
// coluna, gravação recusada devolve o desenho ao que está gravado, e a troca de
// tipo não vaza para o `urbi-abas` do Painel.

import '../../viabilidade-config-benchmarks.js';

const limites = (min: number, f1: number, f2: number, max: number) => ({
  medidor_min: min, medidor_faixa1_ate: f1, medidor_faixa2_ate: f2, medidor_max: max,
});
const META = { variacao_positiva_pct: 10, variacao_negativa_pct: 10 };
const SENS = { valor: 0, regra_comparacao: 'atingir_ou_superar', variacao_positiva_pct: 10, variacao_negativa_pct: 10 };

export const BENCHMARKS = [
  { id: 1, campo: 'margem_liquida', valor: 18, regra_comparacao: 'atingir_ou_superar', ...limites(0, 12, 20, 40), ...META },
  { id: 2, campo: 'custo_obras_vgv', valor: 35, regra_comparacao: 'nao_exceder', ...limites(0, 30, 45, 60), ...META },
  // Meta fora da escala gravada.
  { id: 3, campo: 'roi', valor: 15, regra_comparacao: 'atingir_ou_superar', ...limites(18, 25, 32, 40), ...META },
  // Sem limites: só os números.
  { id: 4, campo: 'resultado_final', valor: 25, regra_comparacao: 'atingir_ou_superar', ...META },
  ...['preco', 'permuta_fisica', 'permuta_financeira', 'custo_obras', 'velocidade'].map((campo, i) => ({ id: 10 + i, campo, ...SENS })),
];

export function criarCaso(nome: string, somenteLeitura: boolean) {
  return {
    nome,
    exigir: [
      { seletor: 'urbi-card', minimo: 4 },
      { seletor: 'urbi-grafico-medidor', minimo: 3 },
      // `urbi-tabela` fica fora: o stub não desenha linhas e mede altura 0. As
      // linhas que ela recebe são conferidas em `medir()`.
      ...(somenteLeitura ? [] : [{ seletor: 'viab-num', minimo: 20 }]),
    ],
    aceitaNaoReproduzido: [
      'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-abas.formatoDesktop', 'urbi-badge.cor', 'urbi-card.titulo',
      'urbi-grafico-medidor.faixas', 'urbi-grafico-medidor.formato', 'urbi-grafico-medidor.max', 'urbi-grafico-medidor.min',
      'urbi-grid.min', 'urbi-linha.justificar', 'urbi-linha.quebrar', 'urbi-prosa.papel',
      ...(somenteLeitura ? ['urbi-prosa.inline'] : ['urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-select.label', 'urbi-select.opcoes']),
    ],
    async montar(raiz: HTMLElement): Promise<void> {
      const g = globalThis as any;
      g.__gravacoes = [];
      g.__leituras = [];
      g.urbiVerso.notificar = () => {};
      g.urbiVerso.api = (rota: string, op?: any) => {
        if (op?.method === 'PATCH') {
          // Fica pendurada: `medir()` decide quando (e como) o servidor responde.
          return new Promise((resolver) => { g.__gravacoes.push({ rota, corpo: JSON.parse(op.body), resolver }); });
        }
        g.__leituras.push(rota);
        return Promise.resolve({ dados: rota.includes('loteamento') ? [] : BENCHMARKS.map((b) => ({ ...b })) });
      };
      const el = document.createElement('viabilidade-config-benchmarks') as any;
      el.somenteLeitura = somenteLeitura;
      raiz.appendChild(el);
      await el.updateComplete;
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
    },
    async medir(): Promise<Record<string, unknown>> {
      const g = globalThis as any;
      const el = document.querySelector('viabilidade-config-benchmarks') as any;
      const raiz = el.shadowRoot as ShadowRoot;
      const cartao = (i: number) => raiz.querySelectorAll('urbi-card')[i];
      const ler = (i: number) => {
        const m = cartao(i).querySelector('urbi-grafico-medidor') as any;
        return m && { rotulo: m.getAttribute('rotulo'), min: m.min, max: m.max, valor: m.valor, faixas: m.faixas, formato: m.getAttribute('formato') };
      };
      const inicial = [0, 1, 2, 3].map((i) => ({
        titulo: cartao(i).getAttribute('titulo'), medidor: ler(i),
        aviso: cartao(i).querySelector('urbi-badge')?.textContent!.trim() ?? null, texto: cartao(i).textContent!.replace(/\s+/g, ' ').trim(),
      }));
      const linhasSensibilidade = (raiz.querySelector('urbi-tabela') as any).linhas.map((l: any) => l.campo);
      const escrita = { campos: raiz.querySelectorAll('viab-num, urbi-select').length, botoes: raiz.querySelectorAll('urbi-botao').length };
      if (somenteLeitura) return { inicial, linhasSensibilidade, escrita };

      const mudar = async (i: number, rotulo: string, valor: number | null) => {
        cartao(i).querySelector(`viab-num[label="${rotulo}"]`)!.dispatchEvent(
          new CustomEvent('urbi:input-numero-change', { detail: { valor }, bubbles: true, composed: true }));
        await el.updateComplete;
      };
      const responder = async (resposta: unknown) => {
        g.__gravacoes[g.__gravacoes.length - 1].resolver(resposta);
        await new Promise((r) => setTimeout(r, 0));
        await el.updateComplete;
      };

      await mudar(0, 'Faixa 1 até', 15);
      const antesDeSalvar = ler(0);
      await responder({ id: 1 });
      await mudar(0, 'Faixa 1 até', 99);
      const foraDeOrdem = ler(0);
      await responder({ erro: true, mensagem: 'recusado' });
      const depoisDaRecusa = ler(0);

      for (const [rotulo, valor] of [['Meta', 1], ['Mín', 2], ['Faixa 2 até', 3], ['Máx', null]] as const) await mudar(1, rotulo, valor);
      cartao(1).querySelector('urbi-select')!.dispatchEvent(
        new CustomEvent('urbi:select-change', { detail: { valor: 'atingir_ou_superar' }, bubbles: true, composed: true }));
      await el.updateComplete;
      const gravacoes = g.__gravacoes.map((x: any) => ({ rota: x.rota, corpo: x.corpo }));
      // A troca de tipo espera as gravações pendentes.
      for (const x of g.__gravacoes) x.resolver({ id: 2 });

      let vazou = false;
      document.addEventListener('urbi:aba-selecionar', () => { vazou = true; });
      const trocarTipo = async (id: string) => {
        raiz.querySelector('urbi-abas')!.dispatchEvent(
          new CustomEvent('urbi:aba-selecionar', { detail: { id }, bubbles: true, composed: true }));
        await new Promise((r) => setTimeout(r, 0));
        await el.updateComplete;
      };
      await trocarTipo('loteamento');
      const troca = { leituras: [...g.__leituras], vazou, cartoes: raiz.querySelectorAll('urbi-card').length, vazio: !!raiz.querySelector('urbi-estado-vazio') };
      // A geometria é medida DEPOIS daqui: volta à lista com cartões.
      await trocarTipo('incorporacao');
      // O stub do `urbi-abas` só relê o nome do slot ao se repintar.
      (raiz.querySelector('urbi-abas') as any)._pintar?.();
      return { inicial, linhasSensibilidade, escrita, antesDeSalvar, foraDeOrdem, depoisDaRecusa, gravacoes, troca };
    },
  };
}

export const caso = criarCaso('benchmark-cartoes', false);

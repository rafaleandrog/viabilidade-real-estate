// Caso de render: aba Terrenos do Painel — marcar o terreno à mão, voltar ao automático, e o leitor, que
// não vê nenhum dos dois controles. O servidor é o de `painel-terrenos-situacao`.

import '../../tela-dashboard.js';
import { aceitaNaoReproduzidoComFiltros, aceitaNaoReproduzidoDetalhe } from './painel-terrenos-regularizacao.js';
import { assentar, botaoDe, selecionarTerreno } from './painel-terrenos-parametros.js';
import { aceitaDosFieis, coluna, montar, servidor, tela } from './painel-terrenos-situacao.js';

const limpo = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

export const caso = {
  nome: 'painel-terrenos-situacao-marcar',
  exigir: [{ seletor: '#ancora-painel', minimo: 1 }],
  aceitaNaoReproduzido: [
    ...aceitaNaoReproduzidoComFiltros, ...aceitaNaoReproduzidoDetalhe, 'urbi-banner.variante', 'urbi-botao.pequeno', 'urbi-prosa.pre',
    ...aceitaDosFieis,
  ],
  montar,
  async medir(raiz: HTMLElement) {
    const el = tela(raiz);
    const u = (globalThis as any).urbiVerso;
    const avisos: [string, string][] = [];
    u.notificar = (m: string, t: string) => { avisos.push([m, t]); };
    const botoes = (d: HTMLElement) => [...d.querySelector('urbi-card')!.querySelectorAll('urbi-botao')].map(limpo);
    const janela = (): any => el.shadowRoot.querySelector('viab-situacao-terreno');
    const naJanela = (s: string): any => janela().shadowRoot.querySelector(s);
    const escritas = () => servidor.chamadas.filter(([m]) => m !== 'GET');
    const salvar = async () => { botaoDe(janela().shadowRoot, /Salvar/).click(); await assentar(el); };

    // Terreno marcado à mão: observação inteira no detalhe e os dois botões.
    let d = await selecionarTerreno(el, 'GLEBA-A');
    const manual = { observacao: limpo(d.querySelector('.observacao')), botoes: botoes(d), selo: coluna(el)['GLEBA-A'] };
    botaoDe(d, /Editar marcação/).click();
    await assentar(el);
    const abreCom = [naJanela('urbi-modal').getAttribute('title'), naJanela('urbi-select').valor, naJanela('urbi-textarea').valor,
      naJanela('urbi-select').opcoes.map((o: any) => o.rotulo)];
    botaoDe(janela().shadowRoot, /Cancelar/).click();
    await assentar(el);
    const cancelou = !janela() && escritas().length === 0;

    // Terreno automático: marca. A primeira tentativa falha e não perde o que foi digitado.
    d = await selecionarTerreno(el, 'LOTE-NORMAL');
    const automatico = botoes(d);
    botaoDe(d, /Marcar situação/).click();
    await assentar(el);
    naJanela('urbi-select').dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: 'usado' } }));
    naJanela('urbi-textarea').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'Reservado' } }));
    servidor.falharGravacao = 'O módulo imobiliário não respondeu; nada foi gravado';
    servidor.chamadas.length = 0;
    await salvar();
    const falhou = { erro: limpo(naJanela('urbi-banner')), digitado: [naJanela('urbi-select').valor, naJanela('urbi-textarea').valor], avisos: [...avisos],
      releu: servidor.chamadas.filter(([m]) => m === 'GET').length };
    servidor.falharGravacao = '';
    servidor.chamadas.length = 0;
    await salvar();
    const marcou = { fechou: !janela(), chamadas: [...servidor.chamadas], selo: coluna(el)['LOTE-NORMAL'], gleba: coluna(el)['GLEBA-A'], avisos: avisos.splice(0) };

    // Volta ao automático: só depois da confirmação. Abrir, cancelar e fechar não chamam o servidor.
    const confirmacao = (): any => el.shadowRoot.querySelector('urbi-modal.confirmar-volta');
    const texto = (campo: string) => limpo(confirmacao()?.querySelector(`[data-campo="${campo}"]`));
    const pedirVolta = async (nome: string) => {
      const detalhe = await selecionarTerreno(el, nome);
      botaoDe(detalhe, /Voltar ao automático/).click();
      await assentar(el);
      return { aviso: texto('aviso'), autor: texto('autor') };
    };
    servidor.chamadas.length = 0;
    const deOutro = await pedirVolta('GLEBA-A');
    botaoDe(confirmacao(), /Cancelar/).click();
    await assentar(el);
    const cancelada = !confirmacao();
    await pedirVolta('GLEBA-A');
    confirmacao().dispatchEvent(new CustomEvent('urbi-modal:close'));
    await assentar(el);
    const semConfirmar = { deOutro, cancelada, fechada: !confirmacao(), chamadas: [...servidor.chamadas], selo: coluna(el)['GLEBA-A'], avisos: avisos.splice(0) };
    const minha = await pedirVolta('LOTE-NORMAL');

    // Falha: a janela fica com o erro e a marca continua; depois desfaz.
    d = el.shadowRoot.querySelector('#detalhe-terreno');
    servidor.falharGravacao = 'Outra gravação aconteceu ao mesmo tempo. Tente de novo.';
    const confirmar = async () => { botaoDe(confirmacao(), /Apagar marcação/).click(); await assentar(el); };
    await confirmar();
    const naoVoltou = { erro: limpo(confirmacao().querySelector('urbi-banner')), selo: coluna(el)['LOTE-NORMAL'], avisos: avisos.splice(0) };
    servidor.falharGravacao = '';
    servidor.chamadas.length = 0;
    await confirmar();
    const voltou = { fechou: !confirmacao(), chamadas: [...servidor.chamadas], selo: coluna(el)['LOTE-NORMAL'], botoes: botoes(d), avisos: avisos.splice(0) };

    // A resposta se perdeu depois de gravar: a releitura sem a marca encerra a janela.
    const api = u.api;
    u.api = async (rota: string, opts?: any) => {
      const r = await api(rota, opts);
      return opts?.method === 'PATCH' ? { erro: true, mensagem: 'sem resposta' } : r;
    };
    const antes = structuredClone(servidor.situacoes);
    await pedirVolta('GLEBA-A');
    await confirmar();
    const respostaPerdida = { fechou: !confirmacao(), selo: coluna(el)['GLEBA-A'], avisos: avisos.splice(0) };
    u.api = api;
    servidor.situacoes = antes;
    await el._carregarSituacoes();

    // Leitor: a situação e a observação aparecem; os controles, não.
    u.contexto = () => ({ nivel: 'leitura', roles: [] });
    el.requestUpdate();
    d = await selecionarTerreno(el, 'GLEBA-A');
    const leitor = { observacao: limpo(d.querySelector('.observacao')), botoes: botoes(d) };
    return { manual, abreCom, cancelou, automatico, falhou, marcou, semConfirmar, minha, naoVoltou, voltou, respostaPerdida, leitor };
  },
};

// Caso de render: toda ação que deixaria a mudança não salva para trás pergunta
// antes, e quem só lê não vê o botão.
//
// Monta a app inteira (`app-viabilidade`), porque quem impede a troca de rota é ela:
// o SDK não tem como barrar a navegação, então a URL muda, a app pergunta e, se a
// pessoa desiste, a repõe.

import '../../index';
import { esperarAte, pausa } from './faixa-apoio.js';
import {
  achar, assentar, botaoSalvar, digitarNumero, emitir, estadoDoBotao, estudoAvancado, estudoPreliminar, patches, pergunta, repintarAbas,
  responder, servidor, type Servidor,
} from './salvar-apoio.js';

const A = 4242;
const P = 4250;
let app: any;
let s: Servidor;
let mudarRota: (sub: string) => void = () => {};

const tela = () => app.renderRoot.querySelector('viab-tela-estudo') as any;
const matricula = () => achar(achar(tela()?.shadowRoot, 'viab-empreendimento-info')?.shadowRoot, '.campo.matricula urbi-input');
const botao = (texto: string) => [...tela().shadowRoot.querySelectorAll('urbi-shell-page > urbi-botao')]
  .find((b: any) => b.textContent.trim() === texto) as any;

async function ir(sub: string): Promise<void> { mudarRota(sub); await pausa(20); if (tela()) await assentar(tela()); }

export const caso = {
  nome: 'salvar-alteracoes-saidas',
  exigir: [{ seletor: 'viab-tela-estudo', minimo: 1 }],
  // Lista MEDIDA (o harness reprova a que falta e a declarada à toa).
  aceitaNaoReproduzido: [
    'urbi-abas.abas', 'urbi-abas.ativa', 'urbi-badge.ativo', 'urbi-badge.cor', 'urbi-badge.interativo', 'urbi-botao.icone',
    'urbi-botao.pequeno', 'urbi-botao.variante', 'urbi-card.titulo', 'urbi-grid.gap', 'urbi-grid.min', 'urbi-kpi.formato',
    'urbi-kpi.variante', 'urbi-shell-page.subtitulo', 'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({ [A]: estudoAvancado(A), [P]: estudoPreliminar(P) });
    const uv = (globalThis as any).urbiVerso;
    uv.subRota = () => `/detalhe/${A}/empreendimento/informacoes`;
    uv.escutarRota = (cb: (sub: string) => void) => { mudarRota = cb; return () => {}; };
    uv.navegarSub = (sub: string) => { s.navegou.push(sub); mudarRota(sub); };
    app = document.createElement('app-viabilidade');
    raiz.appendChild(app);
    await app.updateComplete;
    await esperarAte(() => !!matricula());
    await assentar(tela());
  },
  async medir() {
    const sujar = (valor = '45.300') => emitir(tela(), matricula(), 'urbi:input-change', { valor });
    const semMudanca: Record<string, number> = {};
    const comMudanca: Record<string, unknown> = {};
    const saiu = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };

    const fecharLimpo = saiu();
    await sujar();
    const fecharSujo = saiu();

    // Cada ação: pergunta, e "Cancelar" não faz nada e mantém o digitado.
    for (const texto of ['Submeter para análise', 'Exportar', 'Duplicar']) {
      const antes = s.escritas.length;
      const b = botao(texto);
      if (!b) { comMudanca[texto] = 'sem botão'; continue; }
      b.click();
      await assentar(tela());
      const abriu = pergunta(tela());
      if (abriu.length) await responder(tela(), 'Cancelar');
      comMudanca[texto] = { abriu, fechou: pergunta(tela()).length === 0, escritas: s.escritas.length - antes, valor: matricula().valor };
    }

    // Trocar de página do mesmo estudo não pergunta.
    await ir(`/detalhe/${A}/custos/terreno`);
    const mesmaTela = pergunta(tela()).length;
    await ir(`/detalhe/${A}/empreendimento/informacoes`);

    // Sair do estudo pela rota (voltar do navegador): cancelar repõe a URL.
    s.navegou = [];
    mudarRota('/');
    await pausa(30);
    const aoSair = pergunta(tela());
    await responder(tela(), 'Cancelar');
    const cancelou = { navegou: [...s.navegou], botao: estadoDoBotao(tela()), valor: matricula().valor };

    // Ir para outro estudo, com o voltar do cabeçalho já testado pela mesma função.
    mudarRota(`/detalhe/${P}`);
    await pausa(30);
    const paraOutro = pergunta(tela()).length;
    await responder(tela(), 'Cancelar');

    // Voltar duas vezes: a segunda pergunta fica na tela e responde.
    s.navegou = [];
    mudarRota('/');
    await pausa(30);
    mudarRota(`/detalhe/${P}`);
    await pausa(30);
    const duasVezes: Record<string, unknown> = { pergunta: pergunta(tela()).length };
    if (duasVezes.pergunta) await responder(tela(), 'Cancelar');
    await pausa(30);
    Object.assign(duasVezes, { navegou: [...s.navegou], pergunta2: pergunta(tela()).length, valor: matricula().valor });

    // "Salvar e continuar" com falha não sai; sem falha sai com tudo gravado.
    s.recusar = () => ({ erro: 'ERRO_INTERNO', mensagem: 'Erro interno' });
    mudarRota('/');
    await pausa(30);
    const rotuloSalvar = pergunta(tela()).at(-1)!;
    await responder(tela(), rotuloSalvar);
    await assentar(tela());
    const salvarFalhou = { ficou: !!tela(), botao: estadoDoBotao(tela()) };
    s.recusar = () => undefined;

    // "Submeter" salvando antes: a gravação sai antes do status.
    const marca = s.escritas.length;
    botao('Submeter para análise').click();
    await assentar(tela());
    await responder(tela(), rotuloSalvar);
    await esperarAte(() => s.escritas.length >= marca + 2);
    await assentar(tela());
    const submeteu = s.escritas.slice(marca).map((e) => `${e.metodo} ${e.rota}`);

    // Aprovar e reprovar perguntam antes da confirmação.
    await esperarAte(() => !!matricula());
    Object.assign(s.estudos.get(A).dados.estudo, { status: 'em_analise', _permissao: { podeEditar: true, podeAprovar: true, funcao: 'aprovador' } });
    await tela()._carregar();
    await assentar(tela());
    await sujar('45.301');
    const decidir: Record<string, string[]> = {};
    for (const texto of ['Aprovar', 'Reprovar']) {
      botao(texto).click();
      await assentar(tela());
      decidir[texto] = pergunta(tela());
      if (decidir[texto].length) await responder(tela(), 'Cancelar');
      tela().confirmarStatus = null;
    }

    // Estudo aprovado: o botão some e o digitado antigo não volta como se fosse do estudo.
    await esperarAte(() => !!matricula());
    await sujar('nunca gravado');
    s.estudos.get(A).dados.estudo.status = 'aprovado';
    await tela()._carregar();
    await assentar(tela());
    // Só leitura: o campo vira texto.
    const matriculaLida = () => achar(achar(tela()?.shadowRoot, 'viab-empreendimento-info')?.shadowRoot, '.dado.matricula .valor')?.textContent;
    await esperarAte(() => !!matriculaLida());
    const aprovado = { botao: estadoDoBotao(tela()), valor: matriculaLida(), aviso: s.avisos.at(-1)?.tipo };
    // Travado por submissão, para um editor; e para quem só lê.
    const papeis: Record<string, string> = {};
    for (const [nome, status, permissao] of [
      ['editor em rascunho', 'rascunho', { podeEditar: true, podeAprovar: false, funcao: 'editor' }],
      ['editor em análise', 'em_analise', { podeEditar: true, podeAprovar: false, funcao: 'editor' }],
      ['leitor', 'rascunho', { podeEditar: false, podeAprovar: false, funcao: 'leitor' }],
    ] as const) {
      Object.assign(s.estudos.get(A).dados.estudo, { status, _permissao: permissao });
      await tela()._carregar();
      await assentar(tela());
      papeis[nome] = estadoDoBotao(tela());
    }

    // "Sair sem salvar" descarta: ao reabrir, o estudo está como foi salvo.
    Object.assign(s.estudos.get(A).dados.estudo, { status: 'rascunho', _permissao: { podeEditar: true, podeAprovar: false, funcao: 'editor' } });
    await tela()._carregar();
    await assentar(tela());
    const salvoAgora = matricula().valor;
    await emitir(tela(), matricula(), 'urbi:input-change', { valor: 'descartar' });
    const escritasAntes = patches(s).length;
    mudarRota('/');
    await pausa(30);
    await responder(tela(), 'Sair sem salvar');
    await esperarAte(() => !tela());
    const saiuSemSalvar = { saiu: !tela(), escritas: patches(s).length - escritasAntes, fechar: saiu() };
    mudarRota(`/detalhe/${A}/empreendimento/informacoes`);
    await esperarAte(() => !!matricula());
    await assentar(tela());
    const reaberto = { valor: matricula().valor === salvoAgora, botao: estadoDoBotao(tela()) };

    // Digitar com a gravação em curso e sair por "Salvar e continuar": o Esc não
    // desiste no meio, e o que foi digitado depois do clique também é gravado.
    let soltar = () => {};
    const porta = new Promise<void>((ok) => { soltar = ok; });
    s.segurar = (metodo) => (metodo === 'PATCH' ? porta : undefined);
    const marcaVoo = s.escritas.length;
    await sujar('46.001');
    botaoSalvar(tela()).click();
    await assentar(tela());
    await sujar('46.002');
    mudarRota('/');
    await pausa(30);
    await responder(tela(), rotuloSalvar);
    [...tela().shadowRoot.querySelectorAll('urbi-modal')].at(-1)!.dispatchEvent(new CustomEvent('urbi-modal:close', { bubbles: true, composed: true }));
    await assentar(tela());
    const noMeio = { pergunta: pergunta(tela()).length, escritas: s.escritas.length - marcaVoo };
    soltar();
    await esperarAte(() => !tela());
    s.segurar = () => undefined;
    const salvarComGravacao = { noMeio, saiu: !tela(), corpos: s.escritas.slice(marcaVoo).map((e) => e.corpo) };

    // "Sair sem salvar" com o primeiro pedido já enviado: ele fica gravado, o resto não vai, e o
    // aviso diz isso. Recusado o pedido, nada foi salvo e não há o que avisar.
    const abandonadas: any[] = [];
    for (const recusa of [undefined, { erro: 'ERRO_INTERNO', mensagem: 'fora do ar' }]) {
      mudarRota(`/detalhe/${A}/empreendimento/informacoes`);
      await esperarAte(() => !!matricula());
      await assentar(tela());
      let soltarEnvio = () => {};
      const envio = new Promise<void>((ok) => { soltarEnvio = ok; });
      s.segurar = (metodo) => (metodo === 'PATCH' ? envio : undefined);
      s.recusar = () => recusa;
      await sujar(`47.00${abandonadas.length}`);
      s.avisos.length = 0;
      botaoSalvar(tela()).click();
      await assentar(tela());
      mudarRota('/');
      await pausa(30);
      await responder(tela(), 'Sair sem salvar');
      await esperarAte(() => !tela());
      soltarEnvio();
      await pausa(60);
      abandonadas.push(s.avisos.map((a) => `${a.tipo}: ${a.mensagem}`));
      s.segurar = () => undefined;
      s.recusar = () => undefined;
    }

    // Preliminar: criar o Avançado também pergunta.
    mudarRota(`/detalhe/${P}/premissas/custos`);
    await esperarAte(() => !!achar(tela()?.shadowRoot, 'viab-tela-premissas'));
    await assentar(tela());
    semMudanca.derivar = pergunta(tela()).length;
    const premissas = achar(tela().shadowRoot, 'viab-tela-premissas');
    const campo = achar(premissas.shadowRoot, 'viab-num:not([desabilitado])');
    await digitarNumero(tela(), campo, '7');
    const sujoNoPreliminar = estadoDoBotao(tela());
    (botao('Criar estudo Avançado a partir deste') ?? { click() {} }).click();
    await assentar(tela());
    const derivar = pergunta(tela());
    if (derivar.length) await responder(tela(), 'Cancelar');
    const derivarFechado = !tela().derivarAberto;
    repintarAbas(app.renderRoot);

    return {
      fecharLimpo, fecharSujo, comMudanca, mesmaTela, aoSair, cancelou, paraOutro, duasVezes, salvarFalhou, salvarComGravacao, abandonadas, submeteu, aprovado, papeis, decidir,
      saiuSemSalvar, reaberto, semMudanca, sujoNoPreliminar, derivar, derivarFechado,
    };
  },
};

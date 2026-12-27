import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { customElement, property, state } from 'lit/decorators.js';
import { STATUS_LABEL, TIPO_LABEL, NIVEL_LABEL, COR_STATUS } from './viab-shared.js';
import { estiloPrimitivo, estiloConteudo } from './estilos.js';
import { nomeEstudoLimpo, LIMITE_NOME_ESTUDO, podeEditarEstudo, premissasSoLeitura, acoesDoEstudo, nomeDoEstudo } from './estudo-status.js';
import { ViabFluxoVer } from './tela-fluxo-ver.js';
import { ViabTelaProforma } from './tela-proforma.js';
import './tela-preliminar.js';
import './tela-avancado.js';
import type { ViabTelaAvancado } from './tela-avancado.js';
import {
  urbiVerso, buscarEstudo, transicaoStatus, atualizarEstudo,
  listarMembros, adicionarMembro, alterarFuncaoMembro, removerMembro, listarUsuarios, derivarAvancado, duplicarEstudo,
  listarEmpresas, alocarEstudoEmpresa,
} from './viabilidade-api.js';
import { avisoLeitura, falhaDe, falhaNaConta, LEITURA_ANTERIOR, semLancar, type FalhaLeitura } from './leitura.js';
import {
  guardarRelatorio, consumirRelatorio, ordenarAlertasPrimeiro, resumirRelatorio, podeCriarAvancado,
  type ItemRelatorioDerivacao,
} from './relatorio-derivacao.js';

import { algumRascunhoPendente, avisarSaidaSeNaoSalvo, rascunhoDoEstudo, REGISTRO_UNICO, type EventoRascunho, type RascunhoEstudo } from './premissas-rascunho.js';
import { avisoDaGravacao, avisoDaGravacaoAbandonada, gravacaoEmCurso, gravarRascunho, type ResultadoGravacao } from './rascunho-gravacao.js';
import { LigacaoRascunho } from './rascunho-ligacao.js';
import type { DetalheAntesDeExportar } from './exportacao-pergunta.js';
import { avisarSeGravou, type ParteEstudo } from './estudo-alterado.js';
import { SequenciaDeCargas, semAcessoAoEstudo } from './estudo-carga.js';
import { nomeCurto, nomeDaEmpresa, opcoesDeAlocacao, SEM_EMPRESA, type Empresa } from './empresas.js';
import { acoesDoMembro, opcoesDeFuncao, podeGerirMembros, formNovoMembro } from './membros-regras.js';

/** Resposta à pergunta feita quando uma ação encontra alterações não salvas. */
type RespostaPergunta = 'salvar' | 'seguir' | 'cancelar';

/** A altura do Avançado, lida pela tabela do Fluxo de Caixa (`.fx-wrap`). */
const ALTURA_DO_ESTUDO = '--viab-altura-estudo';

interface Pergunta {
  /** O que acontece com o que não foi salvo se a pessoa seguir sem salvar. */
  texto: string;
  rotuloSeguir: string;
  responder: (r: RespostaPergunta) => void;
}

@customElement('viab-tela-estudo')
export class ViabTelaEstudo extends LitElement {
  @property({ type: Number }) estudoId = 0;
  // Guia ativa vem da URL (/detalhe/:id/:aba). O conjunto válido depende do
  // nível — cada um normaliza dentro do seu próprio componente
  // (viab-tela-preliminar / viab-tela-avancado). Aqui só guardamos o valor cru.
  @property({ type: String })
  set aba(v: string) {
    const antigo = this._aba;
    this._aba = v || 'premissas';
    this.requestUpdate('aba', antigo);
  }
  get aba(): string { return this._aba; }
  private _aba = 'premissas';

  // #251: subaba (2º nível) vinda da URL /detalhe/:id/:aba/:subaba — Avançado e
  // Preliminar (desde a reestruturação de 2026-08-03) usam. Valor cru; cada
  // ramo do render normaliza (viab-tela-avancado / viab-tela-preliminar).
  @property({ type: String }) subAba = '';

  // `_estudoSalvo` é a linha do servidor: só muda quando ele confirma (carga,
  // "Salvar alterações", renomear). `estudo` é ela com o rascunho por cima, para
  // o Resultado e os Gráficos do Preliminar refletirem a edição ao vivo.
  @state() private estudo: any = null;
  @state() private _estudoSalvo: any = null;
  @state() private _pergunta: Pergunta | null = null;
  @state() private _salvandoPergunta = false;
  /** A saída já foi decidida por uma ação daqui: a troca de rota não pergunta de novo. */
  private _saidaLiberada = false;

  /** O rascunho deste estudo. Sai do id da linha carregada, nunca do da URL, que muda antes dela. */
  private get _rascunho(): RascunhoEstudo | null {
    const id = this._estudoSalvo?.id;
    return id == null ? null : rascunhoDoEstudo(Number(id), urbiVerso.usuario?.()?.id);
  }
  private readonly _ligacao = new LigacaoRascunho(this, () => this._rascunho, (e) => this._aoEventoDoRascunho(e));
  @state() private carregando = true;
  /** A leitura do estudo falhou: não se sabe se ele existe. */
  @state() private falha: FalhaLeitura | null = null;
  @state() private membros: any[] = [];
  @state() private usuarios: any[] = [];
  @state() private falhaUsuarios: FalhaLeitura | null = null;
  /** A lista de membros não foi relida depois de uma mudança: a da tela é a de antes. */
  @state() private falhaMembros: FalhaLeitura | null = null;
  @state() private mostrarMembros = false;
  @state() private novoMembroUsuario = '';
  @state() private novoMembroFuncao = 'leitor';
  @state() private _versaoMembros = 0;
  @state() private confirmarStatus: { novo: string; label: string } | null = null;
  // #678: renomear virou ação do cabeçalho do estudo (saiu do Painel).
  @state() private editarAlvo = false;
  @state() private editarNome = '';
  @state() private editarErro = '';
  @state() private salvandoNome = false;
  /** A renomeação pelo lápis ainda sem resposta: "Salvar alterações" espera por ela. */
  private _nomeEmCurso: Promise<void> | null = null;
  // A Empresa do estudo: o nome vai no subtítulo e a janela grava na hora, fora do rascunho.
  /** `null` = ainda não lidas. */
  @state() private empresas: Empresa[] | null = null;
  @state() private falhaEmpresas: FalhaLeitura | null = null;
  @state() private empresaAberta = false;
  /** A escolha na janela: o id em texto, vazio para "Sem Empresa". */
  @state() private empresaEscolha = '';
  @state() private empresaErro = '';
  @state() private salvandoEmpresa = false;
  /** Uma gravação ficou sem resposta e a releitura também: a Empresa na tela pode não ser a gravada. */
  @state() private empresaIncerta = false;
  private _leituraEmpresas = 0;
  @state() private duplicando = false;
  // Criar um estudo Avançado a partir deste Preliminar: modal de confirmação e, no estudo NOVO, o
  // relatório da derivação (guardado por `guardarRelatorio` e consumido uma vez em `_carregar`).
  @state() private derivarAberto = false;
  @state() private derivando = false;
  @state() private derivarErro = '';
  @state() private relatorioDerivacao: ItemRelatorioDerivacao[] | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, css`
    .membros-lista { display: flex; flex-direction: column; gap: 8px; }
    .membro { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .membro-acoes { display: flex; gap: 8px; align-items: center; }
    .add-membro { display: flex; gap: 8px; flex-wrap: wrap; align-items: flex-end; margin-top: 16px; }
    .add-membro urbi-select { min-width: 180px; }
    .form-campos { display: flex; flex-direction: column; gap: 12px; }
    .form-acoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; }
    .apoio-nome { font-size: var(--texto-rotulo, 0.75rem); color: var(--cor-texto-sec); }
    .derivar-lista { margin: 4px 0 12px; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
    .relatorio-derivacao { margin-bottom: 16px; }
    .relatorio-itens { margin: 8px 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
    .relatorio-alerta { font-weight: 600; }
    .relatorio-nota { color: var(--cor-texto-sec); }
    /* Até a primeira medida (_medirAltura): a janela com um topo de uma linha. */
    viab-tela-avancado { --viab-altura-estudo: calc(100vh - 193px); }
  `];

  /**
   * A altura do Avançado abaixo do topo do estudo, para a tabela do Fluxo de Caixa caber na
   * área que rola (`.fx-wrap`, em `fluxo-tabela.ts`). No computador ela vem da janela e do
   * topo, nunca do conteúdo, então medir não realimenta a medida; até 900px ninguém a lê.
   */
  private _observador: ResizeObserver | null = null;
  private _observado: HTMLElement | null = null;

  private _medirAltura() {
    if (typeof ResizeObserver === 'undefined') return;
    const alvo = this.renderRoot.querySelector<HTMLElement>('viab-tela-avancado');
    if (alvo === this._observado) return;
    this._observador ??= new ResizeObserver(([e]) => {
      (e.target as HTMLElement).style.setProperty(ALTURA_DO_ESTUDO, `${Math.floor(e.contentRect.height)}px`);
    });
    this._observador.disconnect();
    if (alvo) this._observador.observe(alvo);
    this._observado = alvo;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('beforeunload', this._antesDeSair);
    // Na PRIMEIRA conexão a carga é do `updated` (que vê `estudoId` mudar); aqui
    // só a RECONEXÃO recarrega. Duas cargas do mesmo id na montagem faziam a
    // última — se falhasse — descartar o sucesso da primeira (#907).
    if (this.hasUpdated) this._carregar();
  }

  disconnectedCallback() {
    window.removeEventListener('beforeunload', this._antesDeSair);
    this._observador?.disconnect();
    this._observado = null;
    this.cancelarPergunta();
    super.disconnectedCallback();
  }

  /**
   * Recarregar ou fechar a página com alteração não salva pede a
   * confirmação nativa do navegador. Arrow de instância: a MESMA referência é
   * registrada e removida, então desmontar o estudo não deixa listener vivo.
   */
  private _antesDeSair = (e: BeforeUnloadEvent) => {
    avisarSaidaSeNaoSalvo(e, algumRascunhoPendente());
  };

  private _aoEventoDoRascunho(e: EventoRascunho) {
    this._estudoSalvo = this._comGravado(this._estudoSalvo, e);
    this._recompor();
  }

  /** A linha do estudo depois de uma gravação confirmada. */
  private _comGravado(estudo: any, e: EventoRascunho): any {
    if (e.tipo !== 'gravado' || (e.registro.tipo !== 'estudo' && e.registro.tipo !== 'parametros')) return estudo;
    // A linha devolvida pelo servidor vence o que foi enviado (arredondamento da
    // coluna, por exemplo); os membros e a permissão, que ela não traz, ficam.
    const linha = Number(e.resposta?.id) === Number(estudo.id) ? e.resposta : {};
    return { ...estudo, ...e.dados, ...linha };
  }

  private _recompor() {
    this.estudo = this._rascunho?.aplicar('estudo', this._estudoSalvo) ?? this._estudoSalvo;
  }

  /** Quem pode gravar algum campo deste estudo agora: é para quem o botão aparece. */
  private get _podeSalvar(): boolean {
    const p = this.estudo?._permissao || {};
    const st = this.estudo?.status;
    return podeEditarEstudo(st, this._funcaoEfetiva(p)) && !premissasSoLeitura(st);
  }

  // MESMA elevação que o backend aplica em `funcaoEfetiva`
  // (`backend/rotas/estudos.ts`, PATCH /estudos/:id): admin de app age como
  // aprovador mesmo sem ser membro do estudo, e `_permissao.funcao` (que o
  // GET devolve cru, de `estudo_membros`) não carrega essa elevação;
  // `p.podeAprovar` sim (`perm.ehAprovador || perm.ehAdminApp`). Usar
  // `p.funcao` puro aqui esconderia o botão de um admin não-membro num
  // estudo travado, mesmo o PATCH permitindo.
  private _funcaoEfetiva(p: any): string {
    return p.podeAprovar ? 'aprovador' : (p.funcao === 'editor' ? 'editor' : 'leitor');
  }

  /**
   * Grava tudo o que está pendente, de todas as páginas, e avisa na tela. Devolve
   * se não sobrou nada por salvar. Um segundo clique espera a gravação em curso.
   */
  private _salvarAlteracoes = async (): Promise<boolean> => {
    const r = this._rascunho;
    if (!r) return true;
    if (this._nomeEmCurso) {
      await this._nomeEmCurso;
      if (this._rascunho !== r) return !r.pendente;
    }
    const emCurso = gravacaoEmCurso(r);
    if (emCurso) { await emCurso; return !r.pendente; }
    if (!r.pendente) return true;
    const gravacao = gravarRascunho(r, this._estudoSalvo);
    this.requestUpdate();
    const res = await gravacao;
    this.requestUpdate();
    const aviso = this._abandonadas.has(gravacao) ? avisoDaGravacaoAbandonada(res) : avisoDaGravacao(res);
    if (aviso) urbiVerso.notificar(aviso.mensagem, aviso.tipo);
    // Um aviso só para o contexto do Avançado, depois de tudo: a faixa relê uma vez.
    // Sai da casca, que é quem escuta; daqui ele não chegaria a ela.
    const casca = this.renderRoot.querySelector('viab-tela-avancado') as ViabTelaAvancado | null;
    if (casca && res.partes.length > 0 && this._rascunho === r) {
      avisarSeGravou(casca, res.partes as [ParteEstudo, ...ParteEstudo[]], null);
      // As páginas recebem a linha nova do estudo antes de relerem.
      await this.updateComplete;
      await casca.recarregarPaginas().catch((e) => console.error('Erro ao reler a página aberta:', e));
    }
    return res.falhas.length === 0 && !r.pendente;
  };

  /** Sem mudança pendente segue direto; com mudança, abre a pergunta e espera a resposta. */
  private async _perguntar(texto: string, rotuloSeguir: string): Promise<'limpo' | RespostaPergunta> {
    if (!this._rascunho?.pendente) return 'limpo';
    this.cancelarPergunta();
    let minha: Pergunta | null = null;
    const resposta = await new Promise<RespostaPergunta>((responder) => { this._pergunta = minha = { texto, rotuloSeguir, responder }; });
    // Cancelada por outra pergunta, a janela que está na tela já é a da outra.
    if (this._pergunta === minha) this._pergunta = null;
    return resposta;
  }

  /** Fecha a pergunta aberta como se a pessoa tivesse cancelado. */
  cancelarPergunta(): void { this._pergunta?.responder('cancelar'); }

  /** Esc, X e clique fora. Com a gravação em andamento, a ação pedida espera por ela. */
  private _fecharPergunta = () => { if (!this._salvandoPergunta) this.cancelarPergunta(); };

  private _responderSalvar = async () => {
    const pergunta = this._pergunta;
    if (!pergunta || this._salvandoPergunta) return;
    this._salvandoPergunta = true;
    // Uma gravação já em curso não leva o que foi digitado depois dela: espera e grava o resto.
    if (this._rascunho) await gravacaoEmCurso(this._rascunho);
    const tudoSalvo = await this._salvarAlteracoes();
    this._salvandoPergunta = false;
    // Falhou algum item: o aviso já disse qual, e a ação não segue.
    pergunta.responder(tudoSalvo ? 'salvar' : 'cancelar');
  };

  /** Gravações que ainda corriam quando a pessoa escolheu "Sair sem salvar". */
  private _abandonadas = new WeakSet<Promise<ResultadoGravacao>>();

  /**
   * Pode sair deste estudo? `index.ts` pergunta antes de aplicar uma rota que troca
   * de estudo ou de tela. "Sair sem salvar" descarta o rascunho.
   */
  async podeSair(): Promise<boolean> {
    if (this._saidaLiberada) return true;
    const r = this._rascunho;
    const resposta = await this._perguntar('Se você sair sem salvar, elas serão descartadas.', 'Sair sem salvar');
    if (resposta === 'cancelar') return false;
    if (resposta === 'seguir' && r) {
      const emCurso = gravacaoEmCurso(r);
      if (emCurso) this._abandonadas.add(emCurso);
      r.descartarTudo();
    }
    return true;
  }

  /** Todo arquivo exportado, daqui ou de um botão das páginas, sai com o que está salvo. */
  private async _podeExportar(): Promise<boolean> {
    const resposta = await this._perguntar('O arquivo sai com o que está salvo, sem elas.', 'Exportar sem salvar');
    // Salvou agora: a página aberta recebe a linha nova antes de montar o arquivo.
    if (resposta === 'salvar') {
      await this.updateComplete;
      await (this.renderRoot.querySelector('viab-tela-preliminar') as LitElement | null)?.updateComplete;
    }
    return resposta !== 'cancelar';
  }

  private _navegarSemPerguntar(sub: string) {
    this._saidaLiberada = true;
    urbiVerso.navegarSub(sub);
  }

  private _voltar = async () => { if (await this.podeSair()) this._navegarSemPerguntar('/'); };

  private _renderPergunta(): TemplateResult {
    const p = this._pergunta!;
    return html`
      <urbi-modal title="Há alterações não salvas" maxWidth="520px" @urbi-modal:close=${this._fecharPergunta}>
        <p>${p.texto}</p>
        <div class="form-acoes">
          <urbi-botao variante="fantasma" ?desabilitado=${this._salvandoPergunta}
            @click=${() => this.cancelarPergunta()}>Cancelar</urbi-botao>
          <urbi-botao variante="secundario" ?desabilitado=${this._salvandoPergunta}
            @click=${() => p.responder('seguir')}>${p.rotuloSeguir}</urbi-botao>
          <urbi-botao variante="primario" ?carregando=${this._salvandoPergunta}
            @click=${this._responderSalvar}>Salvar e continuar</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  updated(changed: Map<string, unknown>) {
    this._medirAltura();
    if (changed.has('estudoId')) {
      this.relatorioDerivacao = null;
      this._saidaLiberada = false;
      this.cancelarPergunta();
      // A janela do lápis é do estudo que saiu: aberta, gravaria o nome dele no que entrou.
      this.editarAlvo = false;
      this.salvandoNome = false;
      this._nomeEmCurso = null;
      this.empresaAberta = false;
      this.salvandoEmpresa = false;
      this.empresaIncerta = false;
      this._carregar();
    }
  }

  private _cargas = new SequenciaDeCargas();

  private async _carregar() {
    if (!this.estudoId) return;
    const id = this.estudoId;
    this.carregando = true;
    this.falha = null;
    // Só o ÚLTIMO pedido é aplicado (resposta, erro e `carregando`): resposta
    // velha — de outro estudo ou do mesmo, recarregado depois — é descartada.
    const r = rascunhoDoEstudo(id, urbiVerso.usuario?.()?.id);
    const desde = r.versao;
    const carga = await this._cargas.carregar(() => buscarEstudo(id));
    if (!carga.ultimo) return;
    if ('erro' in carga) {
      console.error('Erro ao carregar estudo:', carga.erro);
      this._semEstudo(id, carga.erro);
    } else {
      let estudo = carga.resposta;
      try {
        if (estudo?.erro) { urbiVerso.notificar(estudo.mensagem || 'Sem acesso', 'erro'); this._semEstudo(id, estudo); }
        else {
          // O rascunho é do estudo, não da carga: recarregar (terreno do módulo
          // alterado, troca de status, volta ao estudo) o reencontra.
          // O que foi gravado enquanto a leitura viajava pode não estar nela.
          estudo = r.gravadosDesde(desde).reduce((linha, e) => this._comGravado(linha, e), estudo);
          this._estudoSalvo = estudo;
          this.estudo = estudo;
          r.conciliar('estudo', estudo);
          r.conciliar('parametros', estudo);
          // Não há mais como salvar nem desfazer: mostrar o digitado seria mostrar
          // como do estudo um número que nunca foi gravado.
          if (r.pendente && !this._podeSalvar) {
            r.descartarTudo();
            urbiVerso.notificar('O estudo está só para leitura: as alterações não salvas foram descartadas.', 'alerta');
          }
          this._recompor();
          this.membros = estudo.membros || [];
          this.falhaMembros = null;
          // O nome da Empresa só faz falta no estudo alocado; a janela lê a lista ao abrir.
          if (estudo.empresa_id != null) void this._carregarEmpresas();
          // Estudo recém-criado por "Criar estudo Avançado a partir deste": o relatório vem de
          // `guardarRelatorio` e só a primeira abertura o mostra.
          const relatorio = consumirRelatorio(id);
          if (relatorio) this.relatorioDerivacao = relatorio;
        }
      } catch (e) {
        console.error('Erro ao carregar estudo:', e);
        this.falha = falhaNaConta('os dados do estudo');
      }
    }
    this.carregando = false;
  }

  /** A leitura do estudo falhou. O anterior não fica na tela no endereço de outro, nem o que a pessoa deixou de poder ver. */
  private _semEstudo(id: number | string, causa: any) {
    this.falha = semAcessoAoEstudo(causa) ? null : falhaDe('o estudo', causa);
    if (this.estudo && (!this.falha || Number(this.estudo.id) !== Number(id))) { this.estudo = null; this._estudoSalvo = null; }
  }

  render() {
    if (this.carregando) {
      return html`<urbi-shell-page><urbi-loading mensagem="Carregando estudo..."></urbi-loading></urbi-shell-page>`;
    }
    if (!this.estudo) {
      return html`
        <urbi-shell-page titulo="Estudo">
          <urbi-botao-voltar slot="voltar" rotulo="Voltar aos estudos"
            @urbi:voltar=${() => urbiVerso.navegarSub('/')}></urbi-botao-voltar>
          ${this.falha ? html`
            <urbi-estado-vazio icone="fa-solid fa-triangle-exclamation"
              mensagem="Não foi possível abrir o estudo agora."
              submensagem=${this.falha.motivo || 'Tente de novo em instantes.'}></urbi-estado-vazio>
            <urbi-linha justificar="centro">
              <urbi-botao class="tentar-de-novo" variante="secundario" @click=${() => this._carregar()}>Tentar de novo</urbi-botao>
            </urbi-linha>` : html`
            <urbi-estado-vazio icone="fa-solid fa-file-circle-xmark"
              mensagem="Estudo não encontrado ou sem acesso."></urbi-estado-vazio>`}
        </urbi-shell-page>`;
    }

    const p = this.estudo._permissao || {};
    const st = this.estudo.status;
    const funcaoEfetiva = this._funcaoEfetiva(p);
    // Rodada 18, fase 4: o status vai ao lado do título (slot `header-extra`),
    // com o lápis de renomear; nível, tipo, UF e a função de quem abriu viram o
    // subtítulo. Antes os quatro ficavam numa linha própria, sob o título.
    const subtitulo = [
      NIVEL_LABEL[this.estudo.nivel_analise] || 'Preliminar',
      TIPO_LABEL[this.estudo.tipo_empreendimento] || this.estudo.tipo_empreendimento,
      // Título e UF do cabeçalho são os gravados: o digitado em Informações ainda não vale.
      this._estudoSalvo?.uf || '',
      p.funcao ? `sua função: ${p.funcao}` : '',
      this._textoEmpresa(nomeCurto),
    ].filter(Boolean).join(' · ');
    return html`
      <urbi-shell-page dashboard .titulo=${nomeDoEstudo(this._estudoSalvo)}
        .subtitulo=${subtitulo}
        @viab:terreno-alterado=${() => this._carregar()}
        @viab:antes-de-exportar=${(e: CustomEvent<DetalheAntesDeExportar>) => { e.detail.resposta = this._podeExportar(); }}>
        <urbi-botao-voltar slot="voltar" rotulo="Voltar aos estudos"
          @urbi:voltar=${this._voltar}></urbi-botao-voltar>
        <urbi-badge slot="header-extra" cor=${COR_STATUS[st] ?? 'padrao'}>${STATUS_LABEL[st] || st}</urbi-badge>
        ${podeEditarEstudo(st, funcaoEfetiva) ? html`
          <urbi-botao slot="header-extra" variante="fantasma" pequeno icone="fa-solid fa-pen" .ariaLabel=${'Renomear estudo'}
            @click=${this._abrirEditarNome}
            title="Renomear estudo"></urbi-botao>` : nothing}
        ${this._renderAcoesStatus(p, st, funcaoEfetiva)}

        ${this.falha ? avisoLeitura(this.falha, () => this._carregar(), LEITURA_ANTERIOR) : nothing}
        ${this.falhaEmpresas && !this.empresaAberta && this._estudoSalvo?.empresa_id != null
          ? avisoLeitura(this.falhaEmpresas, () => this._carregarEmpresas()) : nothing}
        ${this._renderRelatorioDerivacao()}

        ${this.estudo.nivel_analise === 'avancado'
          ? html`
            <viab-tela-avancado expandir
              .estudo=${this._estudoSalvo}
              .rascunho=${this._rascunho}
              .podeEditar=${!!p.podeEditar}
              .podeAprovar=${!!p.podeAprovar}
              .status=${st}
              .aba=${this.aba}
              .subAba=${this.subAba}
              @viab:aba-topo=${(e: CustomEvent) => urbiVerso.navegarSub(`/detalhe/${this.estudoId}/${e.detail.id}`)}
              @viab:subaba-topo=${(e: CustomEvent) => urbiVerso.navegarSub(`/detalhe/${this.estudoId}/${e.detail.aba}/${e.detail.sub}`)}
            ></viab-tela-avancado>`
          : html`
            <viab-tela-preliminar expandir
              .estudo=${this.estudo}
              .estudoSalvo=${this._estudoSalvo}
              .rascunho=${this._rascunho}
              .podeEditar=${!!p.podeEditar}
              .podeAprovar=${!!p.podeAprovar}
              .status=${st}
              .aba=${this.aba}
              .subAba=${this.subAba}
              @viab:aba-topo=${(e: CustomEvent) => urbiVerso.navegarSub(`/detalhe/${this.estudoId}/${e.detail.id}`)}
              @viab:subaba-topo=${(e: CustomEvent) => urbiVerso.navegarSub(`/detalhe/${this.estudoId}/${e.detail.aba}/${e.detail.sub}`)}
            ></viab-tela-preliminar>`}
      </urbi-shell-page>

      ${this.mostrarMembros ? this._renderMembros(p) : nothing}
      ${this.confirmarStatus ? this._renderConfirmStatus() : nothing}
      ${this.editarAlvo ? this._renderEditarNome() : nothing}
      ${this.empresaAberta ? this._renderEmpresa(st) : nothing}
      ${this.derivarAberto ? this._renderDerivarAvancado() : nothing}
      ${this._pergunta ? this._renderPergunta() : nothing}
    `;
  }

  // #1028: cada botão vai DIRETO no slot `actions` do `urbi-shell-page`, sem `div`
  // em volta. O primitivo quebra a linha dos filhos do slot quando falta espaço; a
  // `div` intermediária (com `display:flex` inline) crescia até caber todos numa linha
  // só e o topo do primitivo cortava o excesso — no celular, "Membros" e "Criar
  // estudo Avançado" ficavam fora da tela, inalcançáveis.
  private _renderAcoesStatus(p: any, st: string, funcaoEfetiva: string): TemplateResult {
    const gravando = !!this._rascunho && !!gravacaoEmCurso(this._rascunho);
    // Desligado, o primário só clareia e ainda parece ligado: sem mudança, o botão é secundário.
    const destacar = gravando || !!this._rascunho?.pendente;
    return html`
      ${this._podeSalvar
        ? html`<urbi-botao slot="actions" pequeno variante=${destacar ? 'primario' : 'secundario'} icone="fa-solid fa-floppy-disk" class="salvar-alteracoes"
            ?carregando=${gravando} ?desabilitado=${!destacar}
            @click=${this._salvarAlteracoes}>Salvar alterações</urbi-botao>`
        : nothing}
      ${p.podeEditar && st === 'rascunho'
        ? html`<urbi-botao slot="actions" pequeno variante="secundario" @click=${() => this._pedirStatus('em_analise')}>Submeter para análise</urbi-botao>`
        : nothing}
      ${p.podeAprovar && st === 'em_analise'
        ? html`
            <urbi-botao slot="actions" pequeno variante="sucesso" @click=${() => this._pedirConfirmacao('aprovado', 'aprovar')}>Aprovar</urbi-botao>
            <urbi-botao slot="actions" pequeno variante="perigo" @click=${() => this._pedirConfirmacao('reprovado', 'reprovar')}>Reprovar</urbi-botao>
            <urbi-botao slot="actions" pequeno variante="fantasma" @click=${() => this._pedirStatus('rascunho')}>Devolver ao rascunho</urbi-botao>`
        : nothing}
      ${p.podeAprovar && st === 'arquivado'
        ? html`<urbi-botao slot="actions" pequeno variante="secundario" @click=${() => this._pedirStatus('rascunho')}>Reabrir</urbi-botao>`
        : nothing}
      ${podeCriarAvancado(this.estudo, p)
        ? html`<urbi-botao slot="actions" pequeno variante="secundario" icone="fa-solid fa-diagram-project"
            @click=${this._abrirDerivar}>Criar estudo Avançado a partir deste</urbi-botao>`
        : nothing}
      <urbi-botao slot="actions" pequeno variante="secundario" icone="fa-solid fa-download"
        @click=${this._exportar}>Exportar</urbi-botao>
      ${acoesDoEstudo(st, funcaoEfetiva).duplicar
        ? html`<urbi-botao slot="actions" pequeno variante="secundario" icone="fa-solid fa-copy"
            ?desabilitado=${this.duplicando} @click=${this._duplicar}>Duplicar</urbi-botao>`
        : nothing}
      ${this._podeAlocar
        ? html`<urbi-botao slot="actions" pequeno variante="secundario" icone="fa-solid fa-building" class="abrir-empresa"
            title=${[this._textoEmpresa(), 'Escolher, trocar ou tirar a Empresa do estudo'].filter(Boolean).join(' · ')} @click=${this._abrirEmpresa}>Empresa</urbi-botao>`
        : nothing}
      <urbi-botao slot="actions" pequeno variante="secundario" icone="fa-solid fa-users"
        @click=${() => { this.mostrarMembros = true; this._carregarUsuarios(); }}>Membros</urbi-botao>
    `;
  }

  /**
   * Rodada 18, fase 4 (D16): "Exportar" abre o mesmo Dossiê do projeto que
   * Resultados oferece, montado pela mesma tela (`ViabFluxoVer.exportarDossie`).
   * Fase 15 (D16): o Preliminar ganha o mesmo botão, e ele abre o Dossiê
   * do Preliminar (o da Proforma dele, `ViabTelaProforma.exportarDossie`).
   */
  private _exportar = async () => {
    if (!(await this._podeExportar())) return;
    if (this._estudoSalvo.nivel_analise === 'avancado') void ViabFluxoVer.exportarDossie(this._estudoSalvo);
    else void ViabTelaProforma.exportarDossie(this._estudoSalvo);
  };

  /** "Duplicar": a mesma ação do Painel — duplica no servidor e abre a cópia. */
  private _duplicar = async () => {
    if (this.duplicando) return;
    if (await this._perguntar('A cópia sai com o que está salvo, sem elas.', 'Duplicar sem salvar') === 'cancelar') return;
    this.duplicando = true;
    try {
      const res = await duplicarEstudo(this.estudo.id);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro ao duplicar', 'erro'); return; }
      urbiVerso.notificar('Estudo duplicado.', 'sucesso');
      if (res?.id) this._navegarSemPerguntar(`/detalhe/${res.id}`);
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro ao duplicar', 'erro');
    } finally {
      this.duplicando = false;
    }
  };

  /** Modal de confirmação de "Criar estudo Avançado a partir deste" (só Preliminar, só editor). */
  private _renderDerivarAvancado(): TemplateResult {
    return html`
      <urbi-modal title="Criar estudo Avançado a partir deste" maxWidth="560px"
        @urbi-modal:close=${this._fecharDerivar}>
        <div class="form-campos">
          <div>
            <strong>O que vai para o Avançado</strong>
            <ul class="derivar-lista">
              <li>O catálogo de produtos vira tipologias, com um grupo de receita.</li>
              <li>Os custos das Premissas, o imposto e a data de início.</li>
              <li>O retrato de análise de mercado (projeto × mercado), quando o estudo tiver um.</li>
            </ul>
          </div>
          <div>
            <strong>O que fica a completar no Avançado</strong>
            <ul class="derivar-lista">
              <li>Cronograma, absorção e plano de pagamento.</li>
              <li>Juros de tabela, funding e cenários.</li>
            </ul>
          </div>
          <div class="apoio-nome">
            Este estudo Preliminar não muda. A área privativa aberta fica como referência: ela continua
            registrada nas Premissas e não entra no valor das tipologias do Avançado.
          </div>

          ${this._rascunho?.pendente ? html`<urbi-banner variante="alerta" class="derivar-nao-salvo">
            Há alterações não salvas. O estudo Avançado é criado a partir do que está salvo, e elas ficam de fora.
          </urbi-banner>` : nothing}
          ${this.derivarErro ? html`<urbi-banner variante="erro">${this.derivarErro}</urbi-banner>` : nothing}

          <div class="form-acoes">
            <urbi-botao variante="fantasma" ?desabilitado=${this.derivando}
              @click=${this._fecharDerivar}>Cancelar</urbi-botao>
            <urbi-botao variante="primario"
              ?carregando=${this.derivando}
              ?desabilitado=${this.derivando}
              @click=${this._criarAvancado}>Criar</urbi-botao>
          </div>
        </div>
      </urbi-modal>
    `;
  }

  /** Relatório da derivação, no estudo NOVO: alertas primeiro, com botão para fechar. */
  private _renderRelatorioDerivacao(): TemplateResult | typeof nothing {
    const itens = this.relatorioDerivacao;
    if (!itens || itens.length === 0) return nothing;
    const { total, alertas } = resumirRelatorio(itens);
    return html`
      <div class="relatorio-derivacao">
        <urbi-banner variante=${alertas > 0 ? 'alerta' : 'info'}>
          <strong>Estudo criado a partir de um Preliminar:</strong>
          ${total} ${total === 1 ? 'item' : 'itens'} no relatório,
          ${alertas} ${alertas === 1 ? 'alerta' : 'alertas'}.
          <ul class="relatorio-itens">
            ${ordenarAlertasPrimeiro(itens).map((i) => html`
              <li>
                ${i.alerta ? html`<span class="relatorio-alerta">Alerta: </span>` : nothing}
                <strong>${i.origem}</strong> → ${i.destino}: ${i.regra}.
                ${i.nota ? html`<span class="relatorio-nota">${i.nota}</span>` : nothing}
              </li>`)}
          </ul>
          <div class="relatorio-nota">
            Este relatório aparece só agora, ao abrir o estudo novo: depois de fechado, ou ao recarregar a
            página, ele não volta à tela.
          </div>
          <urbi-botao slot="acao" pequeno variante="fantasma"
            @click=${() => { this.relatorioDerivacao = null; }}>Entendi, fechar</urbi-botao>
        </urbi-banner>
      </div>
    `;
  }

  private _abrirDerivar = async () => {
    if (await this._perguntar('O estudo Avançado é criado do que está salvo, sem elas.', 'Continuar sem salvar') === 'cancelar') return;
    this.derivarErro = '';
    this.derivarAberto = true;
  };

  private _fecharDerivar = () => {
    if (this.derivando) return;
    this.derivarAberto = false;
  };

  private _criarAvancado = async () => {
    if (this.derivando) return;
    this.derivando = true;
    this.derivarErro = '';
    try {
      const res = await derivarAvancado(this.estudoId);
      if (res?.erro) { this.derivarErro = res.mensagem || 'Erro ao criar o estudo Avançado'; return; }
      const novoId = Number(res?.estudo?.id);
      if (!Number.isFinite(novoId) || novoId <= 0) {
        this.derivarErro = 'O servidor não devolveu o estudo criado.';
        return;
      }
      guardarRelatorio(novoId, res.relatorio);
      this.derivarAberto = false;
      urbiVerso.notificar('Estudo Avançado criado (rascunho).', 'sucesso');
      this._navegarSemPerguntar(`/detalhe/${novoId}`);
    } catch (e: any) {
      this.derivarErro = e?.message || 'Erro ao criar o estudo Avançado';
    } finally {
      this.derivando = false;
    }
  };

  private _renderMembros(p: any): TemplateResult {
    // As regras moram em `membros-regras.ts`, as mesmas que o servidor aplica
    // (`recusaAlteracaoMembro` e o teto pelo nível do alvo no app), para a tela
    // não oferecer o que ele recusa. O nível de cada pessoa vem da lista de
    // usuários do app; enquanto ela não carrega, o teto não corta (o servidor
    // segue sendo o portão).
    const st = this.estudo?.status;
    const podeGerir = podeGerirMembros(p, st);
    const nivelDe = (id: unknown) => this._nivelDe(id);
    const opcoesNovo = opcoesDeFuncao(p, this.novoMembroUsuario ? nivelDe(this.novoMembroUsuario) : undefined);
    const formNovo = this._formNovo(p);
    return html`
      <urbi-modal title="Membros do estudo" @urbi-modal:close=${() => this.mostrarMembros = false}>
        ${this.falhaMembros ? avisoLeitura(this.falhaMembros, () => this._relerMembros(), 'A lista abaixo pode estar desatualizada.') : nothing}
        <div class="membros-lista">
          ${this.membros.length === 0 ? html`<span class="sec">Nenhum membro.</span>` : nothing}
          ${this.membros.map((m) => {
            const a = acoesDoMembro(p, st, this.membros, m, nivelDe(m.usuario_id));
            return html`
            <div class="membro">
              <span>${m.usuario_nome || `Usuário ${m.usuario_id}`}</span>
              <div class="membro-acoes">
                ${a.podeTrocarFuncao ? html`
                  ${keyed(`${m.usuario_id}:${this._versaoMembros}`, html`<urbi-select
                    .valor=${m.funcao}
                    .opcoes=${a.opcoes}
                    @urbi:select-change=${(e: CustomEvent) => this._alterarFuncao(m.usuario_id, e.detail.valor, m.funcao)}
                  ></urbi-select>`)}
                ` : html`<urbi-badge cor="padrao">${m.funcao}</urbi-badge>`}
                ${a.podeRemover ? html`
                  <urbi-botao variante="perigo" pequeno icone="fa-solid fa-trash" title="Remover"
                    .ariaLabel=${'Remover membro'}
                    @click=${() => this._removerMembro(m.usuario_id)}></urbi-botao>` : nothing}
              </div>
            </div>
          `;
          })}
        </div>
        ${this.falhaUsuarios ? avisoLeitura(this.falhaUsuarios, () => this._carregarUsuarios(),
          podeGerir ? 'Sem ela não dá para adicionar membros.' : '') : nothing}
        ${podeGerir && !this.falhaUsuarios ? html`
          <div class="add-membro">
            <urbi-select
              label="Usuário"
              placeholder="Selecionar usuário…"
              .valor=${this.novoMembroUsuario}
              .opcoes=${this.usuarios.map((u) => ({ valor: String(u.id), rotulo: u.nome }))}
              pesquisavel
              @urbi:select-change=${(e: CustomEvent) => this._escolherNovoMembro(p, e.detail.valor, nivelDe(e.detail.valor))}
            ></urbi-select>
            <urbi-select
              label="Função"
              .valor=${this.novoMembroFuncao}
              .opcoes=${opcoesNovo}
              @urbi:select-change=${(e: CustomEvent) => this.novoMembroFuncao = e.detail.valor}
            ></urbi-select>
            <urbi-botao variante="primario" icone="fa-solid fa-plus" ?desabilitado=${!formNovo.podeAdicionar}
              @click=${this._adicionarMembro}>Adicionar</urbi-botao>
          </div>
          ${this.novoMembroUsuario && formNovo.semFuncaoPossivel ? html`
            <span class="sec">Esta pessoa não tem nível no app para nenhuma função que você pode conceder.</span>` : nothing}` : nothing}
      </urbi-modal>
    `;
  }

  private _renderConfirmStatus(): TemplateResult {
    const c = this.confirmarStatus!;
    return html`
      <urbi-modal title="Confirmar" maxWidth="420px" @urbi-modal:close=${() => this.confirmarStatus = null}>
        <p>Confirma <strong>${c.label}</strong> este estudo?</p>
        ${this._rascunho?.pendente && premissasSoLeitura(c.novo) ? html`
          <urbi-banner variante="alerta">
            Há alterações não salvas. Com este status o estudo fica só para leitura, e elas serão
            descartadas. Para mantê-las, cancele e clique em “Salvar alterações”.
          </urbi-banner>` : nothing}
        <div class="form-acoes">
          <urbi-botao variante="fantasma" @click=${() => this.confirmarStatus = null}>Cancelar</urbi-botao>
          <urbi-botao variante=${c.novo === 'reprovado' ? 'perigo' : 'sucesso'}
            @click=${() => { const n = c.novo; this.confirmarStatus = null; this._status(n); }}>Confirmar</urbi-botao>
        </div>
      </urbi-modal>
    `;
  }

  /**
   * #678 — modal de renomear, movido do Painel (#660) para o cabeçalho do
   * estudo. O campo edita `nome`, que é o que a tela mostra (`nomeDoEstudo`).
   */
  private _renderEditarNome(): TemplateResult {
    const limpo = nomeEstudoLimpo(this.editarNome);
    return html`
      <urbi-modal title="Editar nome do estudo" maxWidth="480px"
        @urbi-modal:close=${() => this.editarAlvo = false}>
        <div class="form-campos">
          <urbi-input
            label="Nome do estudo"
            obrigatorio
            placeholder="Ex: Pátio Urbitá 1"
            .valor=${this.editarNome}
            @urbi:input-change=${(e: CustomEvent) => {
              this.editarNome = String(e.detail?.valor ?? '');
              this.editarErro = '';
            }}
          ></urbi-input>
          <div class="apoio-nome">
            É assim que o estudo aparece nas telas e nas exportações.
          </div>

          ${this.editarErro ? html`<urbi-banner variante="erro">${this.editarErro}</urbi-banner>` : nothing}

          <div class="form-acoes">
            <urbi-botao variante="fantasma" @click=${() => this.editarAlvo = false}>Cancelar</urbi-botao>
            <urbi-botao variante="primario"
              ?carregando=${this.salvandoNome}
              ?desabilitado=${limpo === null}
              @click=${this._salvarNome}>Salvar</urbi-botao>
          </div>
        </div>
      </urbi-modal>
    `;
  }

  /** Alocar é de quem edita o estudo, em qualquer status: o aprovado, travado para edição, também muda de Empresa. */
  private get _podeAlocar(): boolean {
    const p = this._estudoSalvo?._permissao || {};
    return !!(p.podeEditar || p.podeAprovar);
  }

  /** "Empresa: <nome>", ou vazio no estudo sem Empresa. O subtítulo corta o nome longo; a dica do botão o traz inteiro. */
  private _textoEmpresa(encurtar = (nome: string) => nome): string {
    const id = this._estudoSalvo?.empresa_id;
    if (id == null) return '';
    return `Empresa: ${this.empresas || this.falhaEmpresas ? encurtar(nomeDaEmpresa(id, this.empresas)) : '…'}`;
  }

  private async _carregarEmpresas(): Promise<void> {
    const leitura = ++this._leituraEmpresas;
    const res = await semLancar(listarEmpresas());
    if (leitura !== this._leituraEmpresas) return;
    if (res?.erro || !Array.isArray(res?.dados)) { this.falhaEmpresas = falhaDe('as Empresas', res); return; }
    this.falhaEmpresas = null;
    this.empresas = res.dados;
  }

  private _abrirEmpresa = () => {
    this.empresaEscolha = String(this._estudoSalvo?.empresa_id ?? '');
    this.empresaErro = '';
    this.empresaAberta = true;
    void this._carregarEmpresas();
  };

  private _fecharEmpresa = () => { if (!this.salvandoEmpresa) this.empresaAberta = false; };

  private _renderEmpresa(st: string): TemplateResult {
    const lista = this.empresas;
    const mudou = this.empresaIncerta || this.empresaEscolha !== String(this._estudoSalvo?.empresa_id ?? '');
    return html`
      <urbi-modal title="Empresa do estudo" maxWidth="480px" @urbi-modal:close=${this._fecharEmpresa}>
        <div class="form-campos">
          ${this.falhaEmpresas ? avisoLeitura(this.falhaEmpresas, () => this._carregarEmpresas(), lista ? LEITURA_ANTERIOR : '') : nothing}
          ${lista ? html`
            <urbi-select label="Empresa" pesquisavel .valor=${this.empresaEscolha} .opcoes=${opcoesDeAlocacao(lista)}
              placeholder=${SEM_EMPRESA} ?desabilitado=${this.salvandoEmpresa}
              @urbi:select-change=${(e: CustomEvent) => { this.empresaEscolha = String(e.detail?.valor ?? ''); this.empresaErro = ''; }}></urbi-select>
            ${lista.length === 0 ? html`<urbi-prosa papel="dica">Nenhuma Empresa ainda. Crie a primeira na aba Empresas da tela inicial.</urbi-prosa>` : nothing}`
            : this.falhaEmpresas ? nothing : html`<urbi-loading mensagem="Carregando Empresas..."></urbi-loading>`}
          ${this.empresaEscolha && st !== 'aprovado' ? html`
            <urbi-banner variante="alerta" class="aviso-consolidado">Este estudo não está aprovado: só entra no consolidado depois de aprovado.</urbi-banner>` : nothing}
          ${this.empresaErro ? html`<urbi-banner variante="erro">${this.empresaErro}</urbi-banner>` : nothing}
          <div class="form-acoes">
            <urbi-botao variante="fantasma" ?desabilitado=${this.salvandoEmpresa} @click=${this._fecharEmpresa}>Cancelar</urbi-botao>
            <urbi-botao class="salvar-empresa" variante="primario" ?carregando=${this.salvandoEmpresa}
              ?desabilitado=${!lista || !mudou} @click=${this._salvarEmpresa}>Salvar</urbi-botao>
          </div>
        </div>
      </urbi-modal>`;
  }

  /** Grava a Empresa na hora. Não passa pelo rascunho: o que falta salvar no estudo continua pendente. */
  private _salvarEmpresa = async () => {
    if (this.salvandoEmpresa || !this._estudoSalvo) return;
    // O estudo da tela, nunca o da URL, que muda antes dele.
    const id = Number(this._estudoSalvo.id);
    const empresaId = this.empresaEscolha ? Number(this.empresaEscolha) : null;
    this.salvandoEmpresa = true;
    this.empresaErro = '';
    // Uma gravação do estudo em curso devolve a linha com a Empresa de antes: espera por ela.
    if (this._nomeEmCurso) await this._nomeEmCurso;
    if (this._rascunho) await gravacaoEmCurso(this._rascunho);
    const res = await semLancar(alocarEstudoEmpresa(id, empresaId));
    // Outro estudo aberto no meio do caminho: a janela e a linha já são dele.
    if (Number(this._estudoSalvo?.id) !== id) return;
    if (res?.erro) {
      // A gravação sem resposta pode ter valido, e a Empresa pode ter sido excluída depois de a lista ser lida:
      // relê as duas coisas antes de liberar a janela.
      const [atual] = await Promise.all([semLancar(buscarEstudo(id)), this._carregarEmpresas()]);
      if (Number(this._estudoSalvo?.id) !== id) return;
      this.empresaIncerta = !!atual?.erro;
      const gravou = !atual?.erro && String(atual.empresa_id ?? '') === String(empresaId ?? '');
      if (!atual?.erro && !gravou) {
        this._estudoSalvo = { ...this._estudoSalvo, empresa_id: atual.empresa_id ?? null };
        this._recompor();
      }
      if (!gravou) {
        this.empresaErro = res.mensagem || 'Não foi possível gravar a Empresa.';
        this.salvandoEmpresa = false;
        return;
      }
    }
    this.salvandoEmpresa = false;
    this.empresaIncerta = false;
    this._estudoSalvo = { ...this._estudoSalvo, empresa_id: empresaId };
    this._recompor();
    this.empresaAberta = false;
    urbiVerso.notificar(empresaId === null ? 'O estudo ficou sem Empresa.' : `Estudo alocado em ${nomeDaEmpresa(empresaId, this.empresas)}.`, 'sucesso');
  };

  private _abrirEditarNome = () => {
    this.editarAlvo = true;
    this.editarNome = String(this._estudoSalvo?.nome ?? '');
    this.editarErro = '';
  };

  private _salvarNome = async () => {
    if (this._nomeEmCurso) return;
    // O SALVO: o nome digitado em Informações e ainda não gravado não é o nome do estudo.
    const estudo = this._estudoSalvo;
    if (!estudo) return;
    const id = this.estudoId;
    // MESMO parser do portão (`montarPatchEstudo`), importado do módulo
    // compartilhado — não uma segunda regra de validação escrita aqui.
    const limpo = nomeEstudoLimpo(this.editarNome);
    if (limpo === null) {
      this.editarErro = `Informe um nome de 1 a ${LIMITE_NOME_ESTUDO} caracteres.`;
      return;
    }
    if (limpo === String(estudo.nome ?? '')) { this.editarAlvo = false; return; }
    this.salvandoNome = true;
    this.editarErro = '';
    const pedido = this._renomear(id, limpo);
    this._nomeEmCurso = pedido;
    await pedido;
    // Outro estudo aberto no meio do caminho: a janela e o pedido em curso já são dele.
    if (this._nomeEmCurso !== pedido) return;
    this._nomeEmCurso = null;
    this.salvandoNome = false;
  };

  /** Grava o nome e atualiza a tela, se ela ainda for a deste estudo. Não lança. */
  private async _renomear(id: number, limpo: string): Promise<void> {
    const falhou = (motivo?: string) => { if (this.estudoId === id) this.editarErro = motivo || 'Erro ao renomear'; };
    const rascunho = this._rascunho;
    const digitado = rascunho?.dados('estudo').nome;
    try {
      // Uma gravação em curso pode estar levando o nome digitado em Informações: o lápis vai depois.
      if (rascunho) await gravacaoEmCurso(rascunho);
      const res = await atualizarEstudo(id, { nome: limpo });
      if (res?.erro) { falhou(res.mensagem); return; }
      // O gravado pelo lápis vale: o nome que estava por salvar sai do rascunho. O digitado depois do clique fica.
      if (rascunho && rascunho.dados('estudo').nome === digitado) rascunho.descartar('estudo', REGISTRO_UNICO, ['nome']);
      // A resposta do PATCH é a linha gravada. Espalhar sobre o que já foi
      // carregado preserva o que ela não devolve (ex.: `membros`, `_permissao`),
      // e recompor mantém por cima o que ainda não foi salvo.
      // Outro estudo aberto no meio do caminho: a resposta não é dele.
      if (this.estudoId === id) {
        this._estudoSalvo = { ...this._estudoSalvo, ...res };
        this._recompor();
        this.editarAlvo = false;
      }
      urbiVerso.notificar('Nome do estudo atualizado.', 'sucesso');
    } catch (e: any) {
      falhou(e?.message);
    }
  }

  private async _pedirConfirmacao(novo: string, label: string) {
    if (await this._perguntar('Com este status o estudo fica só para leitura, e elas serão descartadas.', 'Continuar sem salvar') === 'cancelar') return;
    this.confirmarStatus = { novo, label };
  }

  /** Submeter, devolver e reabrir: o estudo segue editável, e o que não foi salvo continua pendente. */
  private async _pedirStatus(novo: string) {
    if (await this._perguntar('O status muda com o que está salvo, sem elas; elas continuam pendentes aqui.', 'Continuar sem salvar') === 'cancelar') return;
    await this._status(novo);
  }

  private async _carregarUsuarios() {
    if (this.usuarios.length > 0) return;
    try {
      const usuarios = await listarUsuarios();
      this.usuarios = usuarios;
      // Quem abriu a tela é usuário do app: lista vazia é resposta que não trouxe a lista.
      this.falhaUsuarios = usuarios.length === 0 ? falhaDe('a lista de usuários do app') : null;
    } catch (e) {
      console.error(e);
      this.falhaUsuarios = falhaDe('a lista de usuários do app', e);
    }
  }

  /** Relê os membros depois de uma mudança. A gravação já deu certo: a falha daqui é só de leitura. */
  private async _relerMembros() {
    const id = this.estudoId;
    const res = await semLancar(listarMembros(id));
    if (this.estudoId !== id) return;
    this.falhaMembros = !res || res.erro || !Array.isArray(res.dados) ? falhaDe('os membros do estudo', res) : null;
    if (!this.falhaMembros) this.membros = res.dados;
  }

  private async _status(novo: string) {
    try {
      const res = await transicaoStatus(this.estudoId, novo);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Transição não permitida', 'erro'); return; }
      urbiVerso.notificar(`Status alterado para ${STATUS_LABEL[novo] || novo}.`, 'sucesso');
      this._carregar();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro na transição', 'erro');
    }
  }

  /** Nível no app de uma pessoa, pela lista de usuários; `undefined` enquanto ela não carrega. */
  private _nivelDe(id: unknown): string | undefined {
    if (this.usuarios.length === 0) return undefined;
    return this.usuarios.find((u) => Number(u.id) === Number(id))?.nivel ?? 'nenhuma';
  }

  /**
   * Estado do formulário de adicionar membro — o MESMO no render (que habilita o
   * botão) e no handler (que manda o pedido), para o botão nunca enviar uma função
   * diferente da que o habilitou.
   */
  private _formNovo(p: any) {
    return formNovoMembro(p, !!this.novoMembroUsuario, this._nivelDe(this.novoMembroUsuario), this.novoMembroFuncao);
  }

  private async _adicionarMembro() {
    const usuarioId = parseInt(this.novoMembroUsuario || '');
    if (!usuarioId) { urbiVerso.notificar('Selecione um usuário.', 'alerta'); return; }
    const form = this._formNovo(this.estudo?._permissao || {});
    if (!form.podeAdicionar || !form.funcao) return;
    try {
      const res = await adicionarMembro(this.estudoId, usuarioId, form.funcao);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro', 'erro'); return; }
      await this._relerMembros();
      this.novoMembroUsuario = '';
      urbiVerso.notificar('Membro adicionado.', 'sucesso');
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro', 'erro');
    }
  }

  /**
   * Escolher a pessoa a adicionar recorta as funções pelo nível dela no app; se a
   * função escolhida antes não cabe mais, volta para a primeira que cabe — senão
   * o Adicionar mandaria uma função que o servidor recusa (`NIVEL_INSUFICIENTE`).
   * Se nenhuma cabe, o Adicionar fica desabilitado (`formNovoMembro`).
   */
  private _escolherNovoMembro(p: any, usuario: string, nivel: string | undefined) {
    this.novoMembroUsuario = usuario;
    const f = formNovoMembro(p, !!usuario, nivel, this.novoMembroFuncao).funcao;
    if (f) this.novoMembroFuncao = f;
  }

  private async _alterarFuncao(usuarioId: number, funcao: string, atual?: string) {
    // Escolher de novo a função atual (ela fica no seletor só para ser mostrada)
    // não é troca: nenhum pedido sai.
    if (funcao === atual) return;
    try {
      const res = await alterarFuncaoMembro(this.estudoId, usuarioId, funcao);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro', 'erro'); }
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro', 'erro');
    }
    // Relê sempre — inclusive na recusa — e RECRIA os seletores: sem isto o
    // seletor segue mostrando a função que o servidor recusou, porque `m.funcao`
    // não mudou e o lit não reaplica um `.valor` igual ao último que gravou. A
    // versão entra na chave do `keyed`, que descarta o elemento e monta outro.
    await this._relerMembros();
    this._versaoMembros++;
  }

  private async _removerMembro(usuarioId: number) {
    try {
      const res = await removerMembro(this.estudoId, usuarioId);
      if (res?.erro) { urbiVerso.notificar(res.mensagem || 'Erro', 'erro'); return; }
      await this._relerMembros();
    } catch (e: any) {
      urbiVerso.notificar(e?.message || 'Erro', 'erro');
    }
  }
}

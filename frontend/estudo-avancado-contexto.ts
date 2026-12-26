// ─────────────────────────────────────────────────────────────────────────
// Contexto do estudo Avançado: uma carga e um cálculo por edição.
//
// Hoje cada tela do Avançado busca o que precisa e remonta o cálculo por
// conta própria. Este controlador (sem tela) guarda, para o estudo aberto, as
// leituras que as telas compartilham — receitas, custos, curvas, cronograma,
// parâmetros, benchmarks, operações de funding e tipologias —, calcula os
// indicadores da faixa do topo (`indicadores-ao-vivo.ts`) uma vez por carga e
// avisa quem estiver inscrito.
//
// Quem o cria é `viab-tela-avancado`. Ele escuta `viab:estudo-alterado`
// (`estudo-alterado.ts`) no próprio hospedeiro — as telas filhas emitem o
// evento depois de gravar, e ele atravessa as shadow roots até lá — e refaz a
// carga do estudo.
//
// ⚠️ Toda gravação relê TODAS as leituras do estudo, não só a parte que a tela
// avisou. O evento diz o que a tela gravou, mas o servidor muda mais do que
// isso: gravar o cronograma reancora as linhas de custo presas a eventos;
// remover um grupo de receita solta as linhas de custo e as operações de
// funding ancoradas nele; editar uma tipologia muda as linhas de receita, que
// o servidor monta com o catálogo. Um mapa
// "parte → leituras" teria de acompanhar cada efeito cruzado das rotas, e
// enumerar não converge — a primeira versão deste arquivo tinha o mapa e
// esqueceu os custos do cronograma (achado do App do Codex). Reler tudo é o
// caminho que não depende de saber o que o servidor faz. Só as curvas, que são
// cadastro global do Painel e nenhuma tela do estudo grava, não são relidas.
//
// A carga é PREGUIÇOSA: nada é buscado enquanto ninguém se inscreve. Sem
// inscrito, uma gravação só marca o estado como vencido, e a inscrição
// seguinte relê. Assim, criar o contexto não acrescenta nenhuma leitura ao que
// o app já faz.
//
// Falha de uma leitura não zera o estado: a leitura fica guardada com o
// `erro` que a API devolveu, e os indicadores que dependem dela saem `null`
// com o motivo (ver `indicadoresAoVivo`).
// ─────────────────────────────────────────────────────────────────────────

import type { ReactiveController, ReactiveControllerHost } from 'lit';
import {
  buscarEstudo, listarReceitasAvancado, listarCustosAvancado, listarCurvas,
  buscarCronogramaAvancado, buscarParametrosAvancado, listarBenchmarks,
  listarFundingOperacoes, listarTipologiasCatalogo,
} from './viabilidade-api.js';
import {
  EVENTO_ESTUDO_ALTERADO, PARTES_ESTUDO,
  type DetalheEstudoAlterado, type ParteEstudo,
} from './estudo-alterado.js';
import {
  indicadoresAoVivo, indicadoresSemCalculo, type DadosEstudoAvancado, type IndicadoresAoVivo,
} from './indicadores-ao-vivo.js';

/** Uma leitura do estudo, por nome do campo em `DadosEstudoAvancado`. */
export type Leitura = Exclude<keyof DadosEstudoAvancado, 'estudoIlegivel'>;

/** Quem busca cada leitura. Injetável para teste; o padrão é a API do app. */
export type Leitores = Record<Leitura, (estudo: Record<string, any>) => Promise<any>>;

export const LEITORES_API: Leitores = {
  estudo: (e) => buscarEstudo(e.id),
  receitas: (e) => listarReceitasAvancado(e.id),
  custos: (e) => listarCustosAvancado(e.id),
  curvas: () => listarCurvas(),
  cronograma: (e) => buscarCronogramaAvancado(e.id),
  parametros: (e) => buscarParametrosAvancado(e.id),
  benchmarks: (e) => listarBenchmarks(e.tipo_empreendimento),
  operacoesFunding: (e) => listarFundingOperacoes(e.id),
  tipologias: (e) => listarTipologiasCatalogo(e.id),
};

/** A resposta guardada é de uma leitura que falhou (ou não existe). */
const leituraFalhou = (r: any): boolean => !r || !!r.erro;

/**
 * A primeira carga: tudo, inclusive a linha do estudo no servidor. O objeto
 * que o hospedeiro recebeu não basta — a tela de Informações grava campos
 * que entram no cálculo (a área do terreno) sem devolvê-los a ele, e uma
 * gravação antes da primeira inscrição deixaria o contexto com a linha velha
 * (achado do App do Codex). O do hospedeiro fica só como reserva, se a
 * leitura falhar.
 */
export const CARGA_INICIAL: Leitura[] = [
  'estudo', 'receitas', 'custos', 'curvas', 'cronograma', 'parametros', 'benchmarks', 'operacoesFunding', 'tipologias',
];

/**
 * A recarga depois de uma gravação: tudo o que é do estudo, inclusive a linha
 * dele (o que foi gravado, não o rascunho da tela). Fora só as curvas.
 */
export const RECARGA: Leitura[] = [
  'estudo', 'receitas', 'custos', 'cronograma', 'parametros', 'benchmarks', 'operacoesFunding', 'tipologias',
];

export interface EstadoEstudoAvancado {
  /** Id do estudo a que o estado se refere. */
  estudoId: number;
  dados: DadosEstudoAvancado;
  indicadores: IndicadoresAoVivo;
  /** Sobe a cada carga aplicada; o inscrito pode usar para saber se mudou. */
  versao: number;
}

type Inscrito = (estado: EstadoEstudoAvancado) => void;

/** O mínimo do hospedeiro que o contexto usa: Lit, e um alvo de eventos. */
type Hospedeiro = ReactiveControllerHost & EventTarget;

export class EstudoAvancadoContexto implements ReactiveController {
  private _estudo: Record<string, any> | null = null;
  private _estado: EstadoEstudoAvancado | null = null;
  private _inscritos = new Set<Inscrito>();
  /**
   * Houve gravação (ou falha de carga) que o estado ainda não reflete. Fica
   * marcado sem inscrito; a inscrição seguinte relê.
   */
  private _vencido = false;
  /** Fila: uma carga por vez, para uma resposta velha nunca sobrescrever uma nova. */
  private _fila: Promise<void> = Promise.resolve();
  /** Já há uma carga na fila que ainda não começou: uma rajada de gravações vira uma carga só. */
  private _agendada = false;
  private _versao = 0;
  /**
   * Houve gravação na linha do estudo que nenhuma leitura confirmou. Só nesse
   * caso a falha ao relê-la tira os números da tela: gravar custos ou receitas
   * não muda a linha, e a que já se tem continua boa.
   */
  private _linhaEmDuvida = false;
  /**
   * O objeto que o hospedeiro tinha quando a linha foi confirmada pela última
   * vez. Se ele já passou outro, passou a linha devolvida pela gravação (a tela
   * do estudo só troca o objeto quando o servidor confirma), e ela serve.
   */
  private _linhaConfirmada: Record<string, any> | null = null;

  constructor(private readonly host: Hospedeiro, private readonly leitores: Leitores = LEITORES_API) {
    host.addController(this);
  }

  hostConnected(): void {
    this.host.addEventListener(EVENTO_ESTUDO_ALTERADO, this._aoAlterar);
  }

  hostDisconnected(): void {
    this.host.removeEventListener(EVENTO_ESTUDO_ALTERADO, this._aoAlterar);
  }

  private _aoAlterar = (e: Event): void => {
    const partes = (e as CustomEvent<DetalheEstudoAlterado>).detail?.partes ?? [];
    void this.recarregar(partes);
  };

  /** O estado atual, ou `null` antes da primeira carga. */
  get estado(): EstadoEstudoAvancado | null { return this._estado; }

  /**
   * O hospedeiro passa o estudo que recebeu. Trocar de estudo descarta o que
   * estava guardado; o mesmo estudo com outro objeto (a tela do estudo refaz o
   * objeto a cada mudança) não dispara nada sozinho — o que foi gravado chega
   * pelo evento.
   */
  definirEstudo(estudo: Record<string, any> | null | undefined): void {
    const novoId = estudo?.id ?? null;
    const atualId = this._estudo?.id ?? null;
    this._estudo = estudo ?? null;
    if (novoId === atualId) {
      // A linha gravada chegou depois de a releitura dela ter falhado.
      if (this._estado?.dados.estudoIlegivel && this._estudo !== this._linhaConfirmada) this._adotarLinhaDoHospedeiro();
      return;
    }
    this._linhaEmDuvida = false;
    this._linhaConfirmada = null;
    this._estado = null;
    this._vencido = false;
    if (novoId != null && this._inscritos.size > 0) void this._enfileirar();
  }

  /**
   * Inscreve quem quer o estado. Recebe o estado atual na hora, se houver, e
   * a cada carga aplicada. A primeira inscrição dispara a carga; uma inscrição
   * sobre estado vencido dispara a recarga. Devolve a função que cancela a
   * inscrição.
   */
  inscrever(fn: Inscrito): () => void {
    this._inscritos.add(fn);
    if (this._estado) fn(this._estado);
    if (this._estudo?.id != null && (!this._estado || this._vencido)) void this._enfileirar();
    return () => { this._inscritos.delete(fn); };
  }

  /**
   * Uma gravação aconteceu: relê o estudo e refaz o cálculo uma vez. `partes`
   * diz o que a tela gravou; ao menos uma parte conhecida é exigida, mas a
   * releitura é sempre inteira (ver o topo do arquivo). Sem inscrito, só marca
   * o estado como vencido. Devolve quando a carga termina.
   */
  recarregar(partes: readonly ParteEstudo[]): Promise<void> {
    if (!partes.some((p) => PARTES_ESTUDO.includes(p))) return this._fila;
    // Os parâmetros são colunas da linha do estudo.
    if (partes.includes('estudo') || partes.includes('parametros')) this._linhaEmDuvida = true;
    if (this._inscritos.size === 0 || this._estudo?.id == null) {
      this._vencido = true;
      return this._fila;
    }
    return this._enfileirar();
  }

  /**
   * Põe uma carga na fila, a menos que já haja uma que ainda não começou — ela
   * vai ler o estado do servidor depois desta gravação também. Uma gravação
   * que chega com uma carga EM ANDAMENTO enfileira outra: a que está correndo
   * pode ter lido antes da gravação.
   */
  private _enfileirar(): Promise<void> {
    if (this._agendada) return this._fila;
    this._agendada = true;
    this._fila = this._fila.then(() => {
      this._agendada = false;
      return this._carregar();
    }).catch((e) => {
      // Uma carga que falhou não trava a fila nem apaga o estado anterior; o
      // estado fica vencido, e a próxima gravação ou inscrição relê.
      this._vencido = true;
      console.error('Erro ao carregar o contexto do estudo:', e);
    });
    return this._fila;
  }

  private async _carregar(): Promise<void> {
    const estudo = this._estudo;
    if (!estudo?.id) return;
    const id = estudo.id;
    const atual = this._estado;
    const base = atual && atual.estudoId === id ? atual.dados : null;
    // Sem estado deste estudo, é a primeira carga. Na recarga, toda leitura
    // que está guardada com erro é refeita também, inclusive a que a recarga
    // normalmente pula (as curvas): uma falha passageira não fica para sempre
    // (achado do App do Codex).
    const lista = base
      ? [...RECARGA, ...CARGA_INICIAL.filter((l) => !RECARGA.includes(l) && leituraFalhou(base[l]))]
      : CARGA_INICIAL;
    this._vencido = false;
    // Uma gravação durante a leitura volta a marcar a dúvida: a resposta pode ser de antes dela.
    const duvidaAntes = this._linhaEmDuvida;
    this._linhaEmDuvida = false;
    const respostas = await Promise.all(lista.map((l) => this.leitores[l](estudo).catch((e: any) => ({
      erro: true, mensagem: e?.message || 'Falha de leitura',
    }))));
    // O estudo mudou enquanto a carga corria: a resposta é de outro estudo.
    if (this._estudo?.id !== id) return;
    const dados: DadosEstudoAvancado = base ? { ...base } : { estudo } as DadosEstudoAvancado;
    lista.forEach((l, i) => {
      const r = respostas[i];
      if (l === 'estudo') {
        if (!leituraFalhou(r)) {
          dados.estudo = r;
          dados.estudoIlegivel = false;
          this._linhaConfirmada = this._linhaEmDuvida ? estudo : this._estudo;
          return;
        }
        // A linha que falhou não substitui a que já se tinha. Se a gravação foi
        // nela, a do hospedeiro serve quando ele já recebeu a nova; se não
        // recebeu, a que se tem pode estar velha: fica marcada, e os
        // indicadores saem com o motivo em vez do número anterior.
        const duvida = duvidaAntes || this._linhaEmDuvida;
        if (!base || (duvida && this._estudo !== this._linhaConfirmada)) {
          dados.estudo = this._estudo!;
          dados.estudoIlegivel = false;
          this._linhaConfirmada = this._estudo;
        } else {
          dados.estudoIlegivel = duvida;
          this._linhaEmDuvida = duvida;
        }
        return;
      }
      (dados as any)[l] = r;
    });
    this._aplicar(id, dados);
  }

  /**
   * Refaz o cálculo com a linha que o hospedeiro acabou de passar, sem nova
   * leitura. Sai do ciclo de atualização dele antes de avisar os inscritos.
   */
  private _adotarLinhaDoHospedeiro(): void {
    this._fila = this._fila.then(() => {
      const atual = this._estado;
      const estudo = this._estudo;
      // Uma carga que correu nesse meio tempo já resolveu, ou o estudo é outro.
      if (!atual?.dados.estudoIlegivel || !estudo || atual.estudoId !== estudo.id) return;
      this._linhaEmDuvida = false;
      this._linhaConfirmada = estudo;
      this._aplicar(estudo.id, { ...atual.dados, estudo: estudo as DadosEstudoAvancado['estudo'], estudoIlegivel: false });
    }).catch((e) => { console.error('Erro ao refazer os indicadores do estudo:', e); });
  }

  private _aplicar(id: number, dados: DadosEstudoAvancado): void {
    this._versao += 1;
    let indicadores: IndicadoresAoVivo;
    try {
      indicadores = indicadoresAoVivo(dados);
    } catch (e) {
      // A conta que quebra também é um estado: sem ele a faixa ficava em "Calculando…"
      // para sempre, ou com o número de antes. Vencido: a próxima inscrição relê.
      this._vencido = true;
      console.error('Erro ao calcular os indicadores do estudo:', e);
      indicadores = indicadoresSemCalculo();
    }
    this._estado = { estudoId: id, dados, indicadores, versao: this._versao };
    for (const fn of [...this._inscritos]) fn(this._estado);
  }
}

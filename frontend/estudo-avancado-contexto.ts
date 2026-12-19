// ─────────────────────────────────────────────────────────────────────────
// Contexto do estudo Avançado: uma carga e um cálculo por edição.
//
// Hoje cada tela do Avançado busca o que precisa e remonta o cálculo por
// conta própria. Este controlador (sem tela) guarda, para o estudo aberto, as
// leituras que as telas compartilham — receitas, custos, curvas, cronograma,
// parâmetros, benchmarks, operações de funding e tipologias —, calcula os
// indicadores do painel ao vivo (`indicadores-ao-vivo.ts`) uma vez por carga e
// avisa quem estiver inscrito.
//
// Quem o cria é `viab-tela-avancado`. Ele escuta `viab:estudo-alterado`
// (`estudo-alterado.ts`) no próprio hospedeiro — as telas filhas emitem o
// evento depois de gravar, e ele atravessa as shadow roots até lá — e
// recarrega só as partes que mudaram.
//
// A carga é PREGUIÇOSA: nada é buscado enquanto ninguém se inscreve. Sem
// inscrito, uma gravação só marca as partes como vencidas, e a primeira
// inscrição faz a carga inteira. Assim, criar o contexto não acrescenta
// nenhuma leitura ao que o app já faz.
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
  indicadoresAoVivo, type DadosEstudoAvancado, type IndicadoresAoVivo,
} from './indicadores-ao-vivo.js';

/** Uma leitura do estudo, por nome do campo em `DadosEstudoAvancado`. */
export type Leitura = Exclude<keyof DadosEstudoAvancado, 'estudo'> | 'estudo';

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

/** As leituras da carga inteira. O estudo vem do hospedeiro, não da API. */
const CARGA_INTEIRA: Exclude<Leitura, 'estudo'>[] = [
  'receitas', 'custos', 'curvas', 'cronograma', 'parametros', 'benchmarks', 'operacoesFunding', 'tipologias',
];

/**
 * O que recarregar quando uma parte muda. As linhas de receita trazem a área
 * da tipologia (o servidor as monta com o catálogo), então mexer numa
 * tipologia também vence as receitas.
 */
export const LEITURAS_DA_PARTE: Record<ParteEstudo, Leitura[]> = {
  estudo: ['estudo'],
  cronograma: ['cronograma'],
  parametros: ['parametros'],
  tipologias: ['tipologias', 'receitas'],
  receitas: ['receitas'],
  custos: ['custos'],
  funding: ['operacoesFunding'],
};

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
  /** Leituras vencidas que ainda não foram buscadas (sem inscrito, ou durante uma carga). */
  private _vencidas = new Set<Leitura>();
  /** Fila: uma carga por vez, para uma resposta velha nunca sobrescrever uma nova. */
  private _fila: Promise<void> = Promise.resolve();
  private _versao = 0;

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
    if (novoId === atualId) return;
    this._estado = null;
    this._vencidas.clear();
    if (novoId != null && this._inscritos.size > 0) void this._enfileirar(null);
  }

  /**
   * Inscreve quem quer o estado. Recebe o estado atual na hora, se houver, e
   * a cada carga aplicada. A primeira inscrição dispara a carga. Devolve a
   * função que cancela a inscrição.
   */
  inscrever(fn: Inscrito): () => void {
    this._inscritos.add(fn);
    if (this._estado) fn(this._estado);
    else if (this._inscritos.size === 1 && this._estudo?.id != null) void this._enfileirar(null);
    if (this._estado && this._vencidas.size > 0) void this._enfileirar([...this._vencidas]);
    return () => { this._inscritos.delete(fn); };
  }

  /**
   * Recarrega as leituras das partes que mudaram e refaz o cálculo uma vez.
   * Sem inscrito (ou antes da primeira carga), só marca as leituras como
   * vencidas. Devolve quando a carga termina.
   */
  recarregar(partes: readonly ParteEstudo[]): Promise<void> {
    const leituras = new Set<Leitura>();
    for (const p of partes) {
      if (!PARTES_ESTUDO.includes(p)) continue;
      for (const l of LEITURAS_DA_PARTE[p]) leituras.add(l);
    }
    if (leituras.size === 0) return this._fila;
    if (!this._estado || this._inscritos.size === 0) {
      for (const l of leituras) this._vencidas.add(l);
      return this._fila;
    }
    return this._enfileirar([...leituras]);
  }

  /** `null` = carga inteira. */
  private _enfileirar(leituras: Leitura[] | null): Promise<void> {
    this._fila = this._fila.then(() => this._carregar(leituras)).catch((e) => {
      // Uma carga que falhou não trava a fila nem apaga o estado anterior.
      console.error('Erro ao carregar o contexto do estudo:', e);
    });
    return this._fila;
  }

  private async _carregar(pedidas: Leitura[] | null): Promise<void> {
    const estudo = this._estudo;
    if (!estudo?.id) return;
    const id = estudo.id;
    const atual = this._estado;
    const base = atual && atual.estudoId === id ? atual.dados : null;
    // Sem base, a carga é inteira mesmo que tenham pedido só uma parte.
    const leituras = new Set<Leitura>(base && pedidas ? pedidas : CARGA_INTEIRA);
    for (const l of this._vencidas) leituras.add(l);
    this._vencidas.clear();
    const lista = [...leituras];
    const respostas = await Promise.all(lista.map((l) => this.leitores[l](estudo).catch((e: any) => ({
      erro: true, mensagem: e?.message || 'Falha de leitura',
    }))));
    // O estudo mudou enquanto a carga corria: a resposta é de outro estudo.
    if (this._estudo?.id !== id) return;
    const dados: DadosEstudoAvancado = base ? { ...base } : { estudo } as DadosEstudoAvancado;
    dados.estudo = base?.estudo ?? estudo;
    lista.forEach((l, i) => {
      const r = respostas[i];
      // A linha do estudo que falhou não substitui a que já se tinha.
      if (l === 'estudo') { if (r && !r.erro) dados.estudo = r; return; }
      (dados as any)[l] = r;
    });
    this._versao += 1;
    this._estado = { estudoId: id, dados, indicadores: indicadoresAoVivo(dados), versao: this._versao };
    for (const fn of [...this._inscritos]) fn(this._estado);
  }
}

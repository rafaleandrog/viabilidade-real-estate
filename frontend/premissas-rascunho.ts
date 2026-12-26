// O rascunho do estudo: o que foi digitado e ainda não foi gravado, sem DOM.
//
// Nasceu como o "não salvo" das Premissas do Preliminar; hoje é a base única do
// botão "Salvar alterações". `viab-tela-estudo` guarda um `RascunhoEstudo` por
// estudo aberto e o entrega às telas. Trocar de página DESMONTA a tela de edição,
// então nada do que foi digitado pode morar nela: mora aqui.
//
// CONTRATO, para a tela que adota:
//
//  1. LIGAR. Receba `rascunho` por propriedade, da tela do estudo, e crie
//     `new LigacaoRascunho(this, () => this.rascunho, aoEvento)`. Ela redesenha a
//     cada mudança e troca de inscrição quando o estudo muda.
//  2. DESENHAR. Guarde só o que está SALVO (a resposta do servidor) e desenhe
//     `aplicar(tipo, linhaSalva, id)` ou `aplicarLista(tipo, linhasSalvas)`, o salvo
//     com o digitado por cima. O digitado nunca fica na tela.
//  3. EDITAR. Cada edição chama `mudar({ tipo, id, rotulo }, campo, valor, valorSalvo)`.
//     Só o campo mudado entra; voltar ao valor salvo o tira, e o botão desliga.
//     `valorSalvo` é o da linha salva, nunca o da linha desenhada. Campo apagado é
//     `null`, e não zero. `rotulo` é o nome que o aviso de falha mostra. Campo que o
//     servidor preenche sozinho por causa de outro (o preço, na troca de tipologia) vai
//     com `presoA`, o nome do outro: enquanto ele for mudança, este vai junto, mesmo igual ao salvo.
//  4. GRAVAR. A tela nunca chama a API para gravar campo. Acrescente o gravador do
//     tipo em `GRAVADORES` (`rascunho-gravacao.ts`), com a conferência dos campos, feita
//     sobre o que o clique leva (`r.dados`), nunca sobre o rascunho do momento; a
//     ordem está em `ORDEM_GRAVACAO` e o que cada tipo muda no cálculo, em `PARTES`.
//  5. OUVIR. No evento `gravado` do seu tipo, junte `dados` e a `resposta` do servidor
//     à cópia salva. No `falhou`, `campos` traz o motivo por campo.
//  6. LER. Guarde `versao` antes de pedir a leitura. Na resposta, nesta ordem: monte a
//     cópia salva, reaplique nela `gravadosDesde(versao)`, porque a leitura pode ter
//     saído antes de uma gravação terminar, e chame `conciliarLista` (ou `conciliar`,
//     no registro único). `conciliarLista` só com a lista inteira e lida sem erro: a
//     linha que não veio é dada como removida, e o rótulo volta para a tela avisar.
//  7. CRIAR E REMOVER linha gravam na hora, com aviso. Depois de remover, `esquecer`.
//  8. Se a página tem leitura própria que depende do que OUTRA grava, ela entra em
//     `PAGINAS_QUE_RELEEM` (`tela-avancado.ts`), que refaz `_carregar` depois de salvar.
//     Botão que exporta de dentro da página pergunta antes por `podeExportar`
//     (`exportacao-pergunta.ts`).
//
// O valor é guardado como a tela o entregou (número do `viab-num`, texto do
// `urbi-input`); a conversão para o corpo do pedido é do gravador.

/** Os registros que o rascunho conhece, NA ORDEM em que são gravados. */
export const ORDEM_GRAVACAO = [
  'estudo', 'parametros', 'cronograma', 'fase', 'tipologia', 'produto', 'receita', 'alocacao', 'custo', 'funding',
] as const;
export type TipoRegistro = typeof ORDEM_GRAVACAO[number];

/** Registro único do estudo (o próprio estudo, os parâmetros, o cronograma inteiro): id fixo. */
export const REGISTRO_UNICO = 0;

/** Quem mudou. `rotulo` é como o aviso de falha chama o item: "Fase Obra 2", "Juros de tabela". */
export interface RefRegistro {
  tipo: TipoRegistro; id: number; rotulo: string;
  /** O id do dono da linha, quando a rota de gravação o pede (o grupo de uma alocação). */
  pai?: number;
}

/** Um registro com mudança pendente, como estava no momento do pedido. */
export interface RegistroPendente {
  tipo: TipoRegistro;
  id: number;
  pai?: number;
  dados: Record<string, any>;
  /** O rótulo de cada campo de `dados`. */
  rotulos: Record<string, string>;
}

export type EventoRascunho =
  | { tipo: 'mudou' }
  /** O pedido (ou a conferência antes dele) recusou o registro; `campos` traz o motivo por campo, se houver. */
  | { tipo: 'falhou'; registro: { tipo: TipoRegistro; id: number }; motivo: string; campos: Record<string, string>; semConfirmacao?: true }
  /** O servidor confirmou `dados` de um registro; `resposta` é o que ele devolveu. */
  | { tipo: 'gravado'; registro: { tipo: TipoRegistro; id: number }; dados: Record<string, any>; resposta: any };

/**
 * Número decimal escrito na forma canônica (`4`, `4.00`, `-0.5`). Zero à
 * esquerda (`0123`) fica de fora: não é a forma em que o Postgres devolve um
 * `decimal`.
 */
const DECIMAL = /^-?(0|[1-9]\d*)(\.\d+)?$/;

const vazio = (v: unknown): boolean => v === '' || v === null || v === undefined;

/** O lado vale como número: número finito, ou decimal canônico em string. */
function comoNumero(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && DECIMAL.test(v)) return Number(v);
  return null;
}

/**
 * Os dois valores são o mesmo dado? É o que decide se uma edição é mudança.
 *
 * `''`, `null` e ausente são o mesmo vazio (um input limpo devolve `''` onde o
 * registro trazia `null`). Zero e `false` NÃO são vazio.
 *
 * Campo numérico compara como número; texto, como texto. O que diz que o campo é
 * numérico é um dos lados SER `number`: o `viab-num` entrega `number` e o Postgres
 * devolve a mesma coluna `decimal` como `"4.00"`. Com texto dos dois lados, `"10"`
 * e `"10.0"` são nomes diferentes. Objeto e lista comparam pelo conteúdo.
 */
export function mesmoValor(a: unknown, b: unknown): boolean {
  if (vazio(a) || vazio(b)) return vazio(a) === vazio(b);
  if (typeof a === 'number' || typeof b === 'number') {
    const an = comoNumero(a);
    const bn = comoNumero(b);
    if (an !== null && bn !== null) return an === bn;
  }
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return String(a) === String(b);
}

interface Mudanca { valor: any; salvo: any; rotulo: string; presoA?: string }
interface Registro {
  tipo: TipoRegistro;
  id: number;
  pai?: number;
  campos: Map<string, Mudanca>;
  /** O que está viajando num pedido agora, por campo. */
  emVoo: Map<string, any>;
}

/**
 * Tira o campo cujo digitado é o salvo. O preso a outro só sai depois dele, e por isso é
 * visto por último. `campos` limita a conferência. Devolve se tirou algum.
 */
function podar(r: Registro, campos: readonly string[] = [...r.campos.keys()]): boolean {
  const antes = r.campos.size;
  for (const presos of [false, true]) {
    for (const c of campos) {
      const m = r.campos.get(c);
      if (!m || (m.presoA !== undefined) !== presos || !mesmoValor(m.valor, m.salvo)) continue;
      if (!presos || !r.campos.has(m.presoA!)) r.campos.delete(c);
    }
  }
  return r.campos.size !== antes;
}

const chaveDe = (tipo: TipoRegistro, id: number): string => `${tipo}:${id}`;

export class RascunhoEstudo {
  private _registros = new Map<string, Registro>();
  private _ouvintes = new Set<(e: EventoRascunho) => void>();

  /** As gravações confirmadas, para quem leu do servidor enquanto elas viajavam. */
  private _gravados: { versao: number; evento: EventoRascunho }[] = [];

  /** Sobe a cada mudança: serve de chave para quem guarda um cálculo feito sobre o rascunho. */
  versao = 0;

  constructor(readonly estudoId: number) {}

  /** Há mudança não gravada, em qualquer página? */
  get pendente(): boolean {
    for (const r of this._registros.values()) if (r.campos.size > 0) return true;
    return false;
  }

  /** O registro (ou algum do tipo) tem mudança pendente? */
  tem(tipo: TipoRegistro, id?: number): boolean {
    for (const r of this._registros.values()) {
      if (r.tipo === tipo && (id === undefined || r.id === id) && r.campos.size > 0) return true;
    }
    return false;
  }

  /** Só os campos mudados de um registro (objeto novo). */
  dados(tipo: TipoRegistro, id: number = REGISTRO_UNICO): Record<string, any> {
    const r = this._registros.get(chaveDe(tipo, id));
    return r ? Object.fromEntries([...r.campos].map(([k, m]) => [k, m.valor])) : {};
  }

  /** A linha salva com o digitado por cima. Sem mudança, devolve a própria linha. */
  aplicar<T extends Record<string, any>>(tipo: TipoRegistro, linha: T, id: number = REGISTRO_UNICO): T {
    return this.tem(tipo, id) ? { ...linha, ...this.dados(tipo, id) } : linha;
  }

  /** `aplicar` em cada linha de uma lista, pelo `id` dela. */
  aplicarLista<T extends Record<string, any>>(tipo: TipoRegistro, linhas: T[]): T[] {
    return this.tem(tipo) ? linhas.map((l) => this.aplicar(tipo, l, Number(l.id))) : linhas;
  }

  /**
   * Registra uma edição. `salvo` é o valor gravado que a tela conhece: digitar de
   * volta esse valor apaga a mudança. Exceção: enquanto o campo viaja num pedido,
   * o salvo está para mudar, então a volta ao valor antigo é uma edição nova e
   * fica guardada até a resposta decidir. `presoA` nomeia outro campo do registro:
   * enquanto ele for mudança, este fica mesmo igual ao salvo, porque sem ele no
   * pedido o servidor gravaria outro valor.
   */
  mudar(ref: RefRegistro, campo: string, valor: any, salvo: any, presoA?: string): void {
    const chave = chaveDe(ref.tipo, ref.id);
    let r = this._registros.get(chave);
    const antes = r?.campos.get(campo);
    const preso = presoA !== undefined && r?.campos.has(presoA);
    if (!preso && mesmoValor(valor, salvo) && !r?.emVoo.has(campo)) {
      if (!antes) return;
      r!.campos.delete(campo);
      podar(r!, [...r!.campos].filter(([c, m]) => m.presoA === campo && !r!.emVoo.has(c)).map(([c]) => c));
      this._limpar(chave);
      this._avisar({ tipo: 'mudou' });
      return;
    }
    if (!r) {
      r = { tipo: ref.tipo, id: ref.id, pai: ref.pai, campos: new Map(), emVoo: new Map() };
      this._registros.set(chave, r);
    }
    r.campos.set(campo, { valor, salvo, rotulo: ref.rotulo, presoA });
    this._avisar({ tipo: 'mudou' });
  }

  /** Tira do rascunho os campos dados, ou o registro inteiro. */
  descartar(tipo: TipoRegistro, id: number, campos?: readonly string[]): void {
    const chave = chaveDe(tipo, id);
    const r = this._registros.get(chave);
    if (!r) return;
    const antes = r.campos.size;
    if (campos) for (const c of campos) r.campos.delete(c);
    else r.campos.clear();
    this._limpar(chave);
    if (antes !== (this._registros.get(chave)?.campos.size ?? 0)) this._avisar({ tipo: 'mudou' });
  }

  /** O registro deixou de existir (removido aqui ou por outra pessoa): a mudança dele sai junto. */
  esquecer(tipo: TipoRegistro, id: number): void {
    this._registros.get(chaveDe(tipo, id))?.emVoo.clear();
    this.descartar(tipo, id);
  }

  /** A pessoa escolheu sair sem salvar, ou o estudo ficou só de leitura. */
  descartarTudo(): void {
    if (this._registros.size === 0) return;
    for (const r of this._registros.values()) { r.campos.clear(); r.emVoo.clear(); }
    this._registros.clear();
    this._avisar({ tipo: 'mudou' });
  }

  /**
   * Chegou do servidor uma leitura nova de um registro. O digitado fica; o campo
   * cujo valor gravado passou a ser o digitado deixa de ser mudança.
   */
  conciliar(tipo: TipoRegistro, linha: Record<string, any>, id: number = REGISTRO_UNICO): void {
    const chave = chaveDe(tipo, id);
    const r = this._registros.get(chave);
    if (!r) return;
    const lidos = [...r.campos.keys()].filter((c) => c in linha && !r.emVoo.has(c));
    for (const c of lidos) r.campos.get(c)!.salvo = linha[c];
    const mudou = podar(r, lidos);
    this._limpar(chave);
    if (mudou) this._avisar({ tipo: 'mudou' });
  }

  /**
   * Concilia a lista INTEIRA de um tipo, lida do servidor sem erro. Linha que não
   * veio não existe mais: a mudança dela sai, e o rótulo volta para a tela avisar.
   */
  conciliarLista(tipo: TipoRegistro, linhas: readonly Record<string, any>[]): string[] {
    const vivos = new Set(linhas.map((l) => Number(l.id)));
    const perdidos: string[] = [];
    for (const r of [...this._registros.values()]) {
      if (r.tipo !== tipo || vivos.has(r.id)) continue;
      const rotulo = [...r.campos.values()][0]?.rotulo;
      if (rotulo) perdidos.push(rotulo);
      this.esquecer(tipo, r.id);
    }
    for (const l of linhas) this.conciliar(tipo, l, Number(l.id));
    return perdidos;
  }

  /** O que há para gravar, na ordem de dependência. Cópia: o digitado depois não entra nela. */
  pendentes(): RegistroPendente[] {
    return [...this._registros.values()]
      .filter((r) => r.campos.size > 0)
      .sort((a, b) => ORDEM_GRAVACAO.indexOf(a.tipo) - ORDEM_GRAVACAO.indexOf(b.tipo) || a.id - b.id)
      .map((r) => ({
        tipo: r.tipo,
        id: r.id,
        ...(r.pai === undefined ? {} : { pai: r.pai }),
        dados: Object.fromEntries([...r.campos].map(([k, m]) => [k, m.valor])),
        rotulos: Object.fromEntries([...r.campos].map(([k, m]) => [k, m.rotulo])),
      }));
  }

  /** Um pedido com estes valores está saindo. */
  marcarEnvio(tipo: TipoRegistro, id: number, dados: Record<string, any>): void {
    const chave = chaveDe(tipo, id);
    const r = this._registros.get(chave);
    if (!r) return;
    r.emVoo = new Map(Object.entries(dados));
    this._limpar(chave);
  }

  /**
   * O servidor gravou `dados`. Sai do rascunho só o campo que continua com o valor
   * enviado: o que foi digitado durante o pedido segue pendente, agora sobre o novo
   * valor salvo. `extras` são colunas que o gravador mandou além do digitado.
   */
  confirmar(tipo: TipoRegistro, id: number, dados: Record<string, any>, resposta: any = null, extras: Record<string, any> = {}): void {
    const chave = chaveDe(tipo, id);
    const r = this._registros.get(chave);
    if (r) {
      for (const [campo, enviado] of Object.entries(dados)) {
        const m = r.campos.get(campo);
        if (m) m.salvo = enviado;
      }
      podar(r);
      r.emVoo.clear();
      this._limpar(chave);
    }
    this._avisar({ tipo: 'gravado', registro: { tipo, id }, dados: { ...dados, ...extras }, resposta });
  }

  /**
   * O pedido falhou: tudo segue pendente, menos o que voltou ao valor salvo durante ele. `semConfirmacao`: o
   * servidor não respondeu, e o pedido pode ter gravado.
   */
  falhar(tipo: TipoRegistro, id: number, motivo: string, campos: Record<string, string> = {}, semConfirmacao = false): void {
    const chave = chaveDe(tipo, id);
    const r = this._registros.get(chave);
    if (r) {
      r.emVoo.clear();
      podar(r);
      this._limpar(chave);
    }
    this._avisar({ tipo: 'falhou', registro: { tipo, id }, motivo, campos, ...(semConfirmacao ? { semConfirmacao } : {}) });
  }

  /**
   * O que foi gravado depois de `versao`. Uma leitura do servidor que começou antes
   * de a gravação terminar pode voltar com o valor antigo: a tela guarda a `versao`
   * ao pedir e aplica estes eventos sobre a resposta.
   */
  gravadosDesde(versao: number): EventoRascunho[] {
    return this._gravados.filter((g) => g.versao > versao).map((g) => g.evento);
  }

  /** Avisa a cada mudança e a cada gravação. Devolve a função que cancela. */
  assinar(fn: (e: EventoRascunho) => void): () => void {
    this._ouvintes.add(fn);
    return () => { this._ouvintes.delete(fn); };
  }

  private _limpar(chave: string): void {
    const r = this._registros.get(chave);
    if (r && r.campos.size === 0 && r.emVoo.size === 0) this._registros.delete(chave);
  }

  private _avisar(e: EventoRascunho): void {
    this.versao += 1;
    if (e.tipo === 'gravado') this._gravados.push({ versao: this.versao, evento: e });
    for (const fn of [...this._ouvintes]) fn(e);
  }
}

/**
 * Um rascunho por pessoa e estudo, na memória da página. O de um estudo nunca é
 * entregue a outro. Sair do app pelo menu da instância não passa por pergunta
 * nenhuma (a plataforma não oferece o bloqueio): quem volta ao estudo na mesma
 * página do navegador reencontra aqui o que digitou.
 */
const _abertos = new Map<string, RascunhoEstudo>();
export function rascunhoDoEstudo(estudoId: number, usuarioId: unknown = ''): RascunhoEstudo {
  const chave = `${String(usuarioId)}:${estudoId}`;
  let r = _abertos.get(chave);
  if (!r) { r = new RascunhoEstudo(estudoId); _abertos.set(chave, r); }
  return r;
}

/** Algum estudo aberto nesta página tem mudança não gravada? */
export function algumRascunhoPendente(): boolean {
  return [..._abertos.values()].some((r) => r.pendente);
}

/**
 * Tratador de `beforeunload`: com rascunho, pede ao navegador a confirmação
 * nativa de saída. Devolve se pediu.
 */
export function avisarSaidaSeNaoSalvo(e: Pick<BeforeUnloadEvent, 'preventDefault'> & { returnValue?: any }, naoSalvo: boolean): boolean {
  if (!naoSalvo) return false;
  e.preventDefault();
  // Navegadores antigos só mostram a confirmação com `returnValue` atribuído.
  e.returnValue = '';
  return true;
}

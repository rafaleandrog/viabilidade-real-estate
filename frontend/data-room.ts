// Data room do estudo — agrupamento puro, por seção, dos documentos do estudo
// (`estudo_documentos`: arquivo ou link) e das fontes do Apelo Comercial, que aparecem só
// para leitura. Sem lit, sem rede, sem banco: não muta as entradas.
import { ehSecao, SECAO_PADRAO, SECOES_DATA_ROOM, tipoDoArquivo, type FamiliaArquivo, type SecaoDataRoom } from './documento-regras.js';

/** As seções em que se adiciona, mais Outros, que só recebe fonte do Apelo sem tipo próprio. */
export type CategoriaDataRoom = SecaoDataRoom | 'outros';

export const CATEGORIAS_DATA_ROOM: { id: CategoriaDataRoom; rotulo: string }[] = [
  ...SECOES_DATA_ROOM,
  { id: 'outros', rotulo: 'Outros' },
];

export type OrigemDataRoom = 'empreendimento' | 'apelo';

export type FamiliaItem = FamiliaArquivo | 'link' | 'texto' | 'arquivo';

export interface ItemDataRoom {
  origem: OrigemDataRoom;
  id: number;
  nome: string;
  tipo: string;
  rotuloTipo: string;
  categoria: CategoriaDataRoom;
  /** Que ícone e que ações o item tem. */
  familia: FamiliaItem;
  /** Endereço temporário do arquivo. Nulo em link e em arquivo que não está mais disponível. */
  url: string | null;
  link: string | null;
  data: string | null;
  principal: boolean;
  /** Falso quando o arquivo venceu ou sumiu: a linha continua, sem nada para abrir. */
  disponivel: boolean;
  /** O arquivo existe, mas a plataforma não devolveu o endereço nesta leitura. */
  falhouAgora: boolean;
  soTexto: boolean;
}

const CATEGORIA_APELO: Record<string, CategoriaDataRoom> = {
  anuncios: 'comercial',
  populacao: 'comercial',
  mercado: 'comercial',
  outro: 'outros',
};

const ROTULO_APELO: Record<string, string> = {
  anuncios: 'Anúncios',
  populacao: 'População',
  mercado: 'Mercado',
  outro: 'Outro',
};

const ROTULO_FAMILIA: Record<FamiliaItem, string> = {
  pdf: 'PDF', imagem: 'Imagem', word: 'Word', excel: 'Excel', powerpoint: 'PowerPoint',
  link: 'Link', texto: 'Só texto', arquivo: 'Arquivo',
};

export const ICONE_FAMILIA: Record<FamiliaItem, string> = {
  pdf: 'fa-solid fa-file-pdf',
  imagem: 'fa-solid fa-file-image',
  word: 'fa-solid fa-file-word',
  excel: 'fa-solid fa-file-excel',
  powerpoint: 'fa-solid fa-file-powerpoint',
  link: 'fa-solid fa-link',
  texto: 'fa-solid fa-align-left',
  arquivo: 'fa-solid fa-file',
};

function texto(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function rotuloDe(tipo: string): string {
  return Object.prototype.hasOwnProperty.call(ROTULO_APELO, tipo) ? ROTULO_APELO[tipo] : 'Outro';
}

function categoriaDe(mapa: Record<string, CategoriaDataRoom>, tipo: string): CategoriaDataRoom {
  return Object.prototype.hasOwnProperty.call(mapa, tipo) ? mapa[tipo] : 'outros';
}

function vazio<T>(): Record<CategoriaDataRoom, T[]> {
  return { terreno: [], juridico: [], projeto: [], comercial: [], financeiro: [], outros: [] };
}

/** Guardado, com endereço ou sem ele só por uma falha de agora (`url_falhou`, do servidor). */
function arquivoExiste(d: any): boolean {
  return d.documento != null && (texto(d.url) !== '' || d.url_falhou === true);
}

function semEnderecoAgora(d: any): boolean {
  return arquivoExiste(d) && texto(d.url) === '';
}

/** Uma fonte do Apelo Comercial (`apelo_comercial_documentos`) como item, só para leitura. */
export function itemDoApelo(doc: any): ItemDataRoom {
  const tipo = texto(doc.tipo_dado);
  const categoria = categoriaDe(CATEGORIA_APELO, tipo);
  const arquivo = texto(doc.nome_arquivo);
  const semArquivo = !arquivo && !doc.documento;
  const familia: FamiliaItem = semArquivo ? 'texto' : tipoDoArquivo(arquivo)?.familia ?? 'arquivo';
  const adicional = texto(doc.texto_adicional).trim();
  const nome = arquivo || (adicional ? `Texto: ${adicional.slice(0, 60)}` : 'Texto');
  return {
    origem: 'apelo',
    id: Number(doc.id),
    nome,
    tipo,
    rotuloTipo: `Apelo Comercial · ${rotuloDe(tipo)}`,
    categoria,
    familia,
    url: texto(doc.url) || null,
    link: null,
    data: texto(doc.criado_em) || null,
    principal: false,
    disponivel: semArquivo || arquivoExiste(doc),
    falhouAgora: semEnderecoAgora(doc),
    soTexto: semArquivo,
  };
}

export function agruparDataRoom(
  docsEmpreendimento: any[] | null | undefined,
  docsApelo: any[] | null | undefined,
): Record<CategoriaDataRoom, ItemDataRoom[]> {
  const grupos = vazio<ItemDataRoom>();

  for (const d of Array.isArray(docsEmpreendimento) ? docsEmpreendimento : []) {
    if (d == null) continue;
    const tipo = texto(d.categoria);
    // Documento anterior às seções não tem `secao` nem `nome`: vai para Projeto com o nome
    // do arquivo. Resolvido aqui, na leitura; a linha gravada não muda.
    const secao: unknown = d.secao;
    const categoria: CategoriaDataRoom = ehSecao(secao) ? secao : SECAO_PADRAO;
    const link = texto(d.link) || null;
    const familia: FamiliaItem = link ? 'link' : tipoDoArquivo(d.nome_arquivo)?.familia ?? 'arquivo';
    grupos[categoria].push({
      origem: 'empreendimento',
      id: Number(d.id),
      nome: texto(d.nome) || texto(d.nome_arquivo) || (link ? 'Link' : 'Arquivo'),
      tipo,
      rotuloTipo: ROTULO_FAMILIA[familia],
      categoria,
      familia,
      url: link ? null : texto(d.url) || null,
      link,
      data: texto(d.criado_em) || null,
      principal: d.principal === true,
      // Sem endereço o arquivo não abre, tenha a plataforma já limpado a coluna ou não.
      disponivel: link != null || arquivoExiste(d),
      falhouAgora: link == null && semEnderecoAgora(d),
      soTexto: false,
    });
  }

  for (const d of Array.isArray(docsApelo) ? docsApelo : []) {
    if (d == null) continue;
    const item = itemDoApelo(d);
    grupos[item.categoria].push(item);
  }

  return grupos;
}

/** O que o botão "Abrir" abre: o link, ou o arquivo que o navegador mostra (PDF e imagem). Os demais só baixam. */
export function enderecoParaAbrir(i: ItemDataRoom): string | null {
  return i.link ?? (i.familia === 'pdf' || i.familia === 'imagem' ? i.url : null);
}

/** O endereço assinado do arquivo, pedindo para baixar em vez de abrir. */
export function enderecoParaBaixar(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}download=true`;
}

/**
 * O que a lista de pendências pede. Em Projeto, a imagem principal (em qualquer seção) e
 * algum outro arquivo ou link. As demais seções não pedem nada: vazias, não são pendência.
 */
export const CHECKLIST_DATA_ROOM: Record<
  CategoriaDataRoom,
  { tipo: string; rotulo: string; origem: OrigemDataRoom }[]
> = {
  terreno: [],
  juridico: [],
  projeto: [
    { tipo: 'imagem_principal', rotulo: 'Imagem principal', origem: 'empreendimento' },
    { tipo: 'documento', rotulo: 'Documento de projeto', origem: 'empreendimento' },
  ],
  comercial: [
    { tipo: 'anuncios', rotulo: 'Anúncios', origem: 'apelo' },
    { tipo: 'populacao', rotulo: 'População', origem: 'apelo' },
    { tipo: 'mercado', rotulo: 'Mercado', origem: 'apelo' },
  ],
  financeiro: [],
  outros: [],
};

export type EstadoChecklist = 'presente' | 'pendente' | 'indisponivel';

/** Fontes que não carregaram: o item que depende delas não é "pendente", é não verificado. */
export type FontesIndisponiveis = { empreendimento?: boolean; apelo?: boolean };

function atende(c: { tipo: string; origem: OrigemDataRoom }, i: ItemDataRoom): boolean {
  // A fonte do Apelo conta por ter sido anexada: a nota já foi tirada dela, mesmo que o arquivo vença.
  if (i.origem !== c.origem || (i.origem === 'empreendimento' && !i.disponivel)) return false;
  if (c.tipo === 'imagem_principal') return i.principal;
  if (c.tipo === 'documento') return !i.principal;
  return i.tipo === c.tipo;
}

export function checklistDataRoom(
  grupos: Record<CategoriaDataRoom, ItemDataRoom[]>,
  indisponiveis: FontesIndisponiveis = {},
): Record<CategoriaDataRoom, { rotulo: string; presente: boolean; estado: EstadoChecklist }[]> {
  const saida = vazio<{ rotulo: string; presente: boolean; estado: EstadoChecklist }>();
  const todos = Object.values(grupos ?? {}).flat();
  for (const { id } of CATEGORIAS_DATA_ROOM) {
    const itens = grupos?.[id] ?? [];
    saida[id] = CHECKLIST_DATA_ROOM[id].map((c) => {
      const presente = (c.tipo === 'imagem_principal' ? todos : itens).some((i) => atende(c, i));
      const estado: EstadoChecklist = presente
        ? 'presente'
        : indisponiveis[c.origem] ? 'indisponivel' : 'pendente';
      return { rotulo: c.rotulo, presente, estado };
    });
  }
  return saida;
}

/**
 * Origens cujos itens o PAINEL do data room do Avançado não cobra: a página do Apelo Comercial
 * saiu do Avançado, e cobrar Anúncios, População e Mercado como pendentes pediria algo que não
 * há onde anexar. Os documentos dessas origens continuam LISTADOS na categoria. O modelo
 * (`CHECKLIST_DATA_ROOM`) e `checklistDataRoom` não mudam: o estado das etapas os lê, e conta
 * esses itens como pendência da etapa Análise de mercado, onde as fontes do apelo voltarão a ser
 * anexadas.
 */
export const ORIGENS_FORA_DO_PAINEL: readonly OrigemDataRoom[] = ['apelo'];

/** O checklist que o painel exibe: o de `checklistDataRoom`, sem os itens de `ORIGENS_FORA_DO_PAINEL`. */
export function checklistDoPainel(
  grupos: Record<CategoriaDataRoom, ItemDataRoom[]>,
  indisponiveis: FontesIndisponiveis = {},
): Record<CategoriaDataRoom, { rotulo: string; presente: boolean; estado: EstadoChecklist }[]> {
  const completo = checklistDataRoom(grupos, indisponiveis);
  const saida = vazio<{ rotulo: string; presente: boolean; estado: EstadoChecklist }>();
  for (const { id } of CATEGORIAS_DATA_ROOM) {
    // `checklistDataRoom` devolve um item por entrada do modelo, na mesma ordem.
    saida[id] = completo[id].filter((_, i) => !ORIGENS_FORA_DO_PAINEL.includes(CHECKLIST_DATA_ROOM[id][i].origem));
  }
  return saida;
}

/** Recarrega ao VOLTAR à sub-aba (inativa -> ativa) quando já houve carga: Informações e Data
 *  room gravam na mesma lista, e uma muda enquanto a outra está montada e oculta. */
export function deveRecarregarDataRoom(ativaAntes: boolean, ativaAgora: boolean, jaCarregou: boolean): boolean {
  return !ativaAntes && ativaAgora && jaCarregou;
}

/** De que fontes cada categoria depende: a que não carregou a deixa incompleta. */
export const FONTES_DA_CATEGORIA: Record<CategoriaDataRoom, OrigemDataRoom[]> = {
  terreno: ['empreendimento'],
  juridico: ['empreendimento'],
  projeto: ['empreendimento'],
  comercial: ['empreendimento', 'apelo'],
  financeiro: ['empreendimento'],
  outros: ['apelo'],
};

/** A categoria depende de alguma fonte que não carregou. */
export function categoriaIncompleta(c: CategoriaDataRoom, indisponiveis: FontesIndisponiveis): boolean {
  return FONTES_DA_CATEGORIA[c].some((f) => indisponiveis[f] === true);
}

/** Outros não recebe nada pela tela: só aparece com fonte do Apelo dentro, ou se ela não carregou. */
export function categoriaVisivel(
  c: CategoriaDataRoom, itens: ItemDataRoom[], indisponiveis: FontesIndisponiveis,
): boolean {
  return c !== 'outros' || itens.length > 0 || categoriaIncompleta(c, indisponiveis);
}

/** A resposta de uma carga só vale se for a mais recente (`seq === seqAtual`) e o estudo
 *  não tiver trocado. Duas cargas do mesmo estudo podem se sobrepor; a mais velha, ao
 *  terminar por último, não pode sobrescrever a lista nova. */
export function respostaDaCargaVale(
  seq: number, seqAtual: number, idPedido: number | undefined, idAtual: number | undefined,
): boolean {
  return seq === seqAtual && idPedido === idAtual;
}

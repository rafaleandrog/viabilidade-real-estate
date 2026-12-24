// Regras dos itens do Data room (`estudo_documentos`): seção, nome, link e tipos de
// arquivo. Puro, sem lit nem rede, porque o SERVIDOR (`backend/rotas/empreendimento.ts`)
// e a tela usam as mesmas funções. Quem decide é o servidor; a tela as chama antes só
// para avisar mais cedo. Não crie um segundo validador para nenhum destes campos.

export type SecaoDataRoom = 'terreno' | 'juridico' | 'projeto' | 'comercial' | 'financeiro';

/** A lista fixa de seções, na ordem da tela. Os ids são as `opcoes` de `estudo_documentos.secao`. */
export const SECOES_DATA_ROOM: { id: SecaoDataRoom; rotulo: string }[] = [
  { id: 'terreno', rotulo: 'Terreno' },
  { id: 'juridico', rotulo: 'Jurídico' },
  { id: 'projeto', rotulo: 'Projeto' },
  { id: 'comercial', rotulo: 'Comercial' },
  { id: 'financeiro', rotulo: 'Financeiro' },
];

/** Onde aparece o documento anterior à escolha de seção. Resolvido na leitura, nunca gravado. */
export const SECAO_PADRAO: SecaoDataRoom = 'projeto';

export const LIMITE_NOME = 120;
export const LIMITE_LINK = 2000;
export const LIMITE_ARQUIVO_MB = 25;

export type Resultado<T> = { valor: T } | { erro: string };

export function ehSecao(v: unknown): v is SecaoDataRoom {
  return typeof v === 'string' && SECOES_DATA_ROOM.some((s) => s.id === v);
}

// Controle, substituto solto e marcas que invertem a direção do texto: não são
// nome, e as últimas fazem um `.exe` parecer `.pdf` na lista.
const PROIBIDO_NO_NOME = /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/u;

/** Nome obrigatório, sem espaço nas pontas, até `LIMITE_NOME` caracteres. */
export function validarNome(v: unknown): Resultado<string> {
  if (typeof v !== 'string') return { erro: 'Informe o nome.' };
  const nome = v.trim();
  // Só caracteres invisíveis também é nome vazio.
  if (nome.replace(/[\p{C}\p{Z}]/gu, '') === '') return { erro: 'Informe o nome.' };
  if (nome.length > LIMITE_NOME) return { erro: `O nome passa de ${LIMITE_NOME} caracteres.` };
  if (PROIBIDO_NO_NOME.test(nome)) return { erro: 'O nome tem caracteres que não são aceitos.' };
  return { valor: nome };
}

/** O nome que um arquivo ganha quando ninguém digitou um: o do próprio arquivo, dentro das regras. */
export function nomeDeArquivo(nomeArquivo: unknown): string {
  const limpo = (typeof nomeArquivo === 'string' ? nomeArquivo : '')
    .replace(new RegExp(PROIBIDO_NO_NOME.source, 'gu'), ' ').trim().slice(0, LIMITE_NOME)
    // O corte pode partir um par substituto ao meio.
    .replace(/\p{Cs}/gu, '').trim();
  const r = validarNome(limpo);
  return 'valor' in r ? r.valor : 'Arquivo';
}

// O endereço inteiro, por LISTA DO QUE É ACEITO: protocolo, `//`, autoridade sem `@`
// (credencial embutida) e o resto só com os caracteres de um endereço, mais letras e
// algarismos de qualquer língua. Espaço, controle, aspas, `<`, `>` e barra invertida
// ficam de fora por não estarem na lista.
const FORMA_DO_LINK = /^https?:\/\/[\p{L}\p{N}\-._~!$&'()*+,;=:%[\]]+(?:[/?#][\p{L}\p{N}\-._~:/?#[\]@!$&'()*+,;=%]*)?$/iu;
const HOST = /^(?:[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.?|\[[0-9a-f:.]+\])$/;

const LINK_INVALIDO = 'Informe um endereço completo, começando com http:// ou https://.';

/** O parser único de link: só `http` e `https`; o que ele não reconhece, recusa. */
export function validarLink(v: unknown): Resultado<string> {
  if (typeof v !== 'string' || v === '') return { erro: 'Informe o endereço do link.' };
  if (v.length > LIMITE_LINK) return { erro: `O endereço passa de ${LIMITE_LINK} caracteres.` };
  if (!FORMA_DO_LINK.test(v)) return { erro: LINK_INVALIDO };
  let url: URL;
  try { url = new URL(v); } catch { return { erro: LINK_INVALIDO }; }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:')
    || url.username !== '' || url.password !== '' || !HOST.test(url.hostname)) {
    return { erro: LINK_INVALIDO };
  }
  // O navegador lê "12345" ou "1.2" como número de IP e o reescreve (0.0.48.57): o link abriria
  // um lugar que ninguém digitou. IP só passa escrito por inteiro.
  if (/^\d+(\.\d+){3}$/.test(url.hostname)) {
    const digitado = v.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].replace(/:\d*$/, '');
    if (digitado !== url.hostname) return { erro: LINK_INVALIDO };
  }
  // `href` é a forma que o navegador vai abrir, já codificada (e por isso pode crescer).
  if (url.href.length > LIMITE_LINK) return { erro: `O endereço passa de ${LIMITE_LINK} caracteres.` };
  return { valor: url.href };
}

export type FamiliaArquivo = 'pdf' | 'imagem' | 'word' | 'excel' | 'powerpoint';

/** Extensões aceitas e o tipo de cada uma. Os `mime` são os de `estudo_documentos.documento`. */
export const TIPOS_DE_ARQUIVO: { ext: string; mime: string; familia: FamiliaArquivo }[] = [
  { ext: 'pdf', mime: 'application/pdf', familia: 'pdf' },
  { ext: 'png', mime: 'image/png', familia: 'imagem' },
  { ext: 'jpg', mime: 'image/jpeg', familia: 'imagem' },
  { ext: 'jpeg', mime: 'image/jpeg', familia: 'imagem' },
  { ext: 'webp', mime: 'image/webp', familia: 'imagem' },
  { ext: 'doc', mime: 'application/msword', familia: 'word' },
  { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', familia: 'word' },
  { ext: 'xls', mime: 'application/vnd.ms-excel', familia: 'excel' },
  { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', familia: 'excel' },
  { ext: 'ppt', mime: 'application/vnd.ms-powerpoint', familia: 'powerpoint' },
  { ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', familia: 'powerpoint' },
];

export const ACCEPT_ARQUIVO = TIPOS_DE_ARQUIVO.map((t) => `.${t.ext}`).join(',');

export function tipoDoArquivo(nomeArquivo: unknown): { ext: string; mime: string; familia: FamiliaArquivo } | null {
  if (typeof nomeArquivo !== 'string') return null;
  const ponto = nomeArquivo.lastIndexOf('.');
  if (ponto < 0) return null;
  const ext = nomeArquivo.slice(ponto + 1).toLowerCase();
  return TIPOS_DE_ARQUIVO.find((t) => t.ext === ext) ?? null;
}

/** Recusa cedo, na tela, o arquivo que a plataforma recusaria depois de subir. */
export function validarArquivo(arquivo: { name: string; size: number }): Resultado<string> {
  const tipo = tipoDoArquivo(arquivo.name);
  if (!tipo) return { erro: 'Tipo de arquivo não aceito. Use PDF, imagem, Word, Excel ou PowerPoint.' };
  if (arquivo.size > LIMITE_ARQUIVO_MB * 1024 * 1024) return { erro: `O arquivo passa de ${LIMITE_ARQUIVO_MB} MB.` };
  if (arquivo.size === 0) return { erro: 'O arquivo está vazio.' };
  return { valor: tipo.mime };
}

/** Entre dois documentos marcados como imagem principal, `a` vem antes de `b`: menor `ordem`, depois menor `id`. */
export function capaVemAntes(a: any, b: any): boolean {
  const oa = Number(a.ordem) || 0, ob = Number(b.ordem) || 0;
  return oa < ob || (oa === ob && Number(a.id) < Number(b.id));
}

/** A imagem principal entre os documentos de UM estudo. Sem arquivo (vencido) não é capa. */
export function capaDoEstudo(docs: any[]): any | null {
  let capa: any = null;
  for (const d of docs) {
    if (d?.categoria !== 'imagem_principal' || d.documento == null) continue;
    if (!capa || capaVemAntes(d, capa)) capa = d;
  }
  return capa;
}

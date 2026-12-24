import type { Request } from 'express';

/** Quanto vale o endereço de um arquivo, em segundos. */
const VALIDADE = 3600;

/**
 * Anexa a URL assinada do arquivo da coluna `documento`. As tabelas de documentos são
 * `restrito`: o download direto por sessão responde 403, e a URL de `req.arquivos.url`
 * libera por token. Sem arquivo na linha → `url` null.
 *
 * `url_falhou` separa os dois motivos de um arquivo sair sem endereço: a plataforma disse que
 * ele não existe mais (`ARQUIVOS_NAO_ENCONTRADO`), ou ela não respondeu agora. No segundo o
 * arquivo continua lá, e a tela não pode dizer que ele sumiu.
 */
export async function comUrl(req: Request, d: any): Promise<any> {
  let url: string | null = null;
  let falhou = false;
  if (d.documento != null) {
    try {
      if (!req.arquivos) throw new Error('arquivos da plataforma fora do ar');
      url = await req.arquivos.url(Number(d.documento), VALIDADE);
    } catch (e: any) {
      falhou = e?.codigo !== 'ARQUIVOS_NAO_ENCONTRADO';
      if (falhou) console.error(`Erro ao gerar o endereço do arquivo ${d.documento}:`, e);
    }
  }
  return { ...d, url, url_falhou: falhou };
}

import { Router, type Request, type Response } from 'express';
import { acessoLeituraEstudo, acessoEscritaEstudo, acessoNegado } from '../permissoes-estudo.js';
import { publicarEvento, payloadApeloConcluido } from '../eventos-viabilidade.js';
import { produtosDoEstudo, type ProformaInput } from '../../frontend/proforma.js';
import { idDeRota } from './coercao-numerica.js';
import {
  FATORES, SCHEMA_RESPOSTA, instrucoesSistema, calcularScores,
  montarContextoApeloDoEstudo, normalizarRespostaApelo, contarNotasValidas,
} from '../apelo-comercial.js';
import { localidadeDoEstudo } from './localidade-estudo.js';
import { comUrl } from './url-arquivo.js';

export const rotasApelo: ReturnType<typeof Router> = Router();

function erro(res: Response, http: number, codigo: string, mensagem: string) {
  res.status(http).json({ erro: true, codigo, mensagem });
}

/** Garante uma linha de apelo_comercial para o estudo (cria vazia se não existir). */
async function garantirApelo(req: Request, estudoId: number): Promise<any> {
  const existente = await req.dados!.listar('apelo_comercial', { filtros: { estudo_id: estudoId }, por_pagina: 1 });
  if (existente.dados.length > 0) return existente.dados[0];
  return req.dados!.criar('apelo_comercial', { estudo_id: estudoId });
}

// GET /estudos/:id/apelo-comercial — resultado + documentos
rotasApelo.get('/estudos/:id/apelo-comercial', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const acesso = await acessoLeituraEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    const apeloRes = await req.dados!.listar('apelo_comercial', { filtros: { estudo_id: estudoId }, por_pagina: 1 });
    const apelo = apeloRes.dados[0] || null;
    let documentos: any[] = [];
    if (apelo) {
      const d = await req.dados!.listar('apelo_comercial_documentos', { filtros: { apelo_id: apelo.id }, por_pagina: 100 });
      documentos = await Promise.all(d.dados.map((doc: any) => comUrl(req, doc)));
    }
    res.json({ apelo, documentos, fatores: FATORES });
  } catch (e: any) {
    console.error('Erro em GET apelo-comercial:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// POST /estudos/:id/apelo-comercial/documentos — associar upload + metadados
rotasApelo.post('/estudos/:id/apelo-comercial/documentos', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const acesso = await acessoEscritaEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    const { upload_id, tipo_dado, texto_adicional, nome_arquivo } = req.body;
    if (!upload_id && !texto_adicional) {
      erro(res, 400, 'NADA_A_ANEXAR', 'Informe um arquivo (upload_id) ou texto_adicional');
      return;
    }
    const apelo = await garantirApelo(req, estudoId);
    const doc = await req.dados!.criar('apelo_comercial_documentos', {
      apelo_id: apelo.id,
      documento: upload_id || null,
      nome_arquivo: (upload_id && nome_arquivo) ? String(nome_arquivo).slice(0, 255) : null,
      tipo_dado: tipo_dado || null,
      texto_adicional: texto_adicional || null,
    });
    res.status(201).json(doc);
  } catch (e: any) {
    console.error('Erro em POST apelo documentos:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

// PATCH …/remover (e DELETE) /estudos/:id/apelo-comercial/documentos/:docId
async function removerDocumentoApelo(req: Request, res: Response): Promise<void> {
  try {
    const estudoId = idDeRota(req.params.id);
    const docId = idDeRota(req.params.docId);
    if (isNaN(estudoId) || isNaN(docId)) { erro(res, 400, 'ID_INVALIDO', 'IDs devem ser números'); return; }
    const acesso = await acessoEscritaEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }

    // O documento pertence ao `apelo_comercial` do estudo, não ao estudo direto:
    // sem esta conferência, o `:docId` de OUTRO estudo era apagado por uma URL que
    // nomeia este (os ids são sequenciais). Desde que a remoção também é
    // `PATCH …/remover` (#860), quem chega aqui pode ser um EDITOR, não só o admin —
    // e sem esta conferência ele apagaria documento de outro estudo. Mesma resposta
    // 404 do gêmeo `empreendimento/documentos/:docId`.
    const doc = await req.dados!.buscar('apelo_comercial_documentos', docId);
    const apelo = doc ? await req.dados!.buscar('apelo_comercial', Number(doc.apelo_id)) : null;
    if (!doc || !apelo || Number(apelo.estudo_id) !== estudoId) {
      erro(res, 404, 'DOCUMENTO_NAO_ENCONTRADO', 'Documento não encontrado neste estudo');
      return;
    }
    await req.dados!.deletar('apelo_comercial_documentos', docId);
    res.json({ ok: true });
  } catch (e: any) {
    console.error('Erro ao remover (PATCH …/remover ou DELETE) apelo documento:', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
}
// #860: remover é PATCH …/remover, porque o shell só deixa `admin` usar DELETE
// (SDK, permissoes.md § Contrato uniforme método→nível) e o editor precisa remover.
// O DELETE fica como alias (admin e clientes antigos); as guardas são as mesmas.
rotasApelo.patch('/estudos/:id/apelo-comercial/documentos/:docId/remover', removerDocumentoApelo);
rotasApelo.delete('/estudos/:id/apelo-comercial/documentos/:docId', removerDocumentoApelo);

// POST /estudos/:id/apelo-comercial — dispara a análise de IA
rotasApelo.post('/estudos/:id/apelo-comercial', async (req: Request, res: Response) => {
  try {
    const estudoId = idDeRota(req.params.id);
    if (isNaN(estudoId)) { erro(res, 400, 'ID_INVALIDO', 'ID deve ser um número'); return; }
    const acesso = await acessoEscritaEstudo(req, estudoId);
    if (acessoNegado(acesso)) { erro(res, acesso.http, acesso.codigo, acesso.mensagem); return; }
    if (!req.ia) { erro(res, 422, 'IA_INDISPONIVEL', 'Framework de IA não disponível para esta app/instância'); return; }

    const estudo = acesso.estudo;

    const apelo = await garantirApelo(req, estudoId);
    const docsRes = await req.dados!.listar('apelo_comercial_documentos', { filtros: { apelo_id: apelo.id }, por_pagina: 100 });
    const documentos = docsRes.dados;
    if (documentos.length === 0) {
      erro(res, 422, 'SEM_DOCUMENTOS', 'Anexe ao menos um documento ou texto antes de analisar');
      return;
    }

    // BUG7-15: localidade é a causa dominante do diagnóstico — os 6 fatores são
    // todos geográficos, e sem ela o modelo não tem o que avaliar (nota null em
    // tudo). Região monitorada > terreno > UF do estudo, mesma prioridade de analise-mercado.ts.
    const regiaoId = estudo.regiao_mercado_id ?? null;
    const regiao = regiaoId ? await req.dados!.buscar('mercado_regioes', Number(regiaoId)) : null;
    const localidade = await localidadeDoEstudo(req.dados!, estudo, regiao);

    // Extrair conteúdo dos arquivos + reunir textos adicionais. Falha de
    // extração não é mais engolida em silêncio (só console.warn) — vira `falha`
    // reportada na resposta, para o usuário saber que aquele documento não
    // contribuiu nada.
    const partes: string[] = [];
    const falhas: { doc_id: number; nome_arquivo: string | null; erro: string }[] = [];
    for (const doc of documentos) {
      if (doc.texto_adicional) partes.push(`[${doc.tipo_dado || 'texto'}] ${doc.texto_adicional}`);
      if (doc.documento) {
        try {
          const ext = await req.ia.extrairConteudo({ arquivo_id: Number(doc.documento) },
            { instrucao: 'Extraia o texto e as tabelas relevantes deste documento imobiliário.' });
          const conteudo = typeof ext.conteudo === 'string' ? ext.conteudo : JSON.stringify(ext.conteudo);
          partes.push(`[${doc.tipo_dado || 'documento'}] ${conteudo}`);
        } catch (err: any) {
          console.warn('Falha ao extrair documento', doc.id, err);
          falhas.push({ doc_id: doc.id, nome_arquivo: doc.nome_arquivo ?? null, erro: err?.message || 'Falha na extração' });
        }
      }
    }
    // Gate movido para DEPOIS da extração (era só documentos.length > 0, antes):
    // com todo documento falhando e nenhum texto_adicional, `partes` fica vazio
    // e mandar a IA avaliar sem NENHUM conteúdo real é o mesmo problema de raiz
    // — o modelo devolve nota null porque não tem o que avaliar, só que agora
    // por falta de conteúdo em vez de falta de localidade.
    if (partes.length === 0) {
      erro(res, 422, 'CONTEUDO_INSUFICIENTE',
        'Nenhuma fonte anexada teve conteúdo extraível. Anexe um documento legível ou um texto.');
      return;
    }

    // #588: área média, unidades e preço/m² vêm do catálogo EFETIVO de
    // Produtos (`preliminar_produtos`), mesmo padrão de `anexarProdutos` em
    // `backend/rotas/estudos.ts` — não mais dos campos legados congelados
    // (`area_media_lote_m2`, `num_unidades*`, `preco_venda_m2*`), que a UI
    // não escreve mais desde a #315 e que `calcularProforma` não lê mais
    // desde a #563. Vale para os dois padrões (Loteamento e Incorporação):
    // os dois usam `preliminar_produtos` como catálogo do Preliminar.
    // `montarContextoApeloDoEstudo` recebe a lista crua — não um resumo já
    // calculado — de propósito (ver o comentário na definição).
    const produtosRes = await req.dados!.listar('preliminar_produtos', {
      filtros: { estudo_id: estudoId }, por_pagina: 500,
    });

    const contexto = montarContextoApeloDoEstudo({
      localidade,
      tipoEmpreendimento: String(estudo.tipo_empreendimento ?? ''),
      // #781: no Loteamento a área média é derivada da ALV (`pct_alv`), não o
      // campo legado — `produtosDoEstudo` resolve nos dois tipos.
      produtos: produtosDoEstudo({ ...estudo, produtos: produtosRes.dados } as unknown as ProformaInput),
      partes,
    });

    const resposta = await req.ia.consultar({
      contexto,
      schema: SCHEMA_RESPOSTA,
      instrucoes_sistema: instrucoesSistema(estudo.tipo_empreendimento),
    });
    // A normalização é a trava real (mesmo padrão de mercado-ia.ts): reconstrói
    // os 6 fatores × 4 perguntas na ordem canônica e descarta nota fora de 1–5.
    const dados = normalizarRespostaApelo(resposta?.dados);
    const { porFator, geral } = calcularScores(dados.fatores);

    // #862: nenhuma nota utilizável não é análise concluída. Antes, o handler
    // gravava 24 notas nulas por cima do resultado anterior e publicava o evento
    // com score 0. Agora responde 422 sem tocar no registro e sem evento; a
    // resposta bruta vai para o log do servidor, que é onde dá para lê-la sem
    // sobrescrever o resultado bom.
    if (contarNotasValidas(dados) === 0 || geral === null) {
      console.warn('[viabilidade] Apelo: IA sem notas utilizáveis; resposta bruta:',
        JSON.stringify(resposta?.dados ?? null).slice(0, 4000));
      erro(res, 422, 'IA_SEM_NOTAS', 'A IA não devolveu notas utilizáveis; tente de novo.');
      return;
    }

    // #862: `bruto` guarda a resposta da IA como veio (mesmo padrão de
    // `analise_mercado.resultado.bruto`), para comparar bruto × normalizado.
    const atualizado = await req.dados!.atualizar('apelo_comercial', apelo.id, {
      resultado: { ...dados, bruto: resposta?.dados ?? null },
      ...porFator,
      score_geral: geral,
    });

    // Score ausente é ausente, não zero: o 422 acima garante `geral` numérico aqui.
    await publicarEvento(req, 'apelo_comercial_concluido', payloadApeloConcluido(estudo, geral));
    res.json({ ...atualizado, falhas });
  } catch (e: any) {
    console.error('Erro em POST apelo-comercial (IA):', e);
    erro(res, 500, 'ERRO_INTERNO', e.message);
  }
});

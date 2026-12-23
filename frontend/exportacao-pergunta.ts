// Os botões de exportar que moram dentro das páginas perguntam pelo que não foi
// salvo à tela do estudo, que guarda o rascunho e a pergunta. O arquivo sai sempre
// com o que está salvo.

export const EVENTO_ANTES_DE_EXPORTAR = 'viab:antes-de-exportar';

export interface DetalheAntesDeExportar { resposta?: Promise<boolean> }

/** Pode exportar? `true` direto quando nada está pendente ou a página está fora de um estudo. */
export function podeExportar(origem: EventTarget): Promise<boolean> {
  const detail: DetalheAntesDeExportar = {};
  origem.dispatchEvent(new CustomEvent<DetalheAntesDeExportar>(EVENTO_ANTES_DE_EXPORTAR, { detail, bubbles: true, composed: true }));
  return detail.resposta ?? Promise.resolve(true);
}

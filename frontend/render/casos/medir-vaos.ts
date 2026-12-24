// O vão vertical entre os blocos de primeiro nível de uma tela: do fim de um ao
// começo do seguinte, e do topo da tela ao primeiro. Dois cartões colados dão 0.

export interface Vao { bloco: string; vao: number }

/** Roda no navegador. */
export function medirVaos(tela: HTMLElement): Vao[] {
  let fim = tela.getBoundingClientRect().top;
  return Array.from(tela.shadowRoot!.children).flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (el.localName === 'style' || r.height === 0) return [];
    const vao = Math.round((r.top - fim) * 100) / 100;
    fim = r.bottom;
    return [{ bloco: el.getAttribute('titulo') ?? el.querySelector('[titulo]')?.getAttribute('titulo') ?? el.localName, vao }];
  });
}

import { html, nothing, type TemplateResult } from 'lit';
import { enderecoParaAbrir, enderecoParaBaixar, type ItemDataRoom } from './data-room.js';

// Os botões de um arquivo ou link do estudo e, sem endereço, o motivo. Um lugar só para o Data
// room, Informações e as fontes do Apelo Comercial.

/** Abre o endereço em outra aba, sem dar a ela acesso a esta. */
export function abrirEmOutraAba(endereco: string): void {
  window.open(endereco, '_blank', 'noopener,noreferrer');
}

/**
 * É botão, e não `<a>`: a célula é desenhada dentro da `urbi-tabela`, onde o estilo da página não
 * chega, e o `href` do `urbi-botao` abriria nesta aba. A variante `texto` traz a cor de link do tema.
 */
function botao(rotulo: 'Abrir' | 'Baixar', i: ItemDataRoom, endereco: string): TemplateResult {
  return html`<urbi-botao variante="texto" pequeno compacto .ariaLabel=${`${rotulo} ${i.nome}`}
    @click=${() => abrirEmOutraAba(endereco)}>${rotulo}</urbi-botao>`;
}

/** Abrir e Baixar; com `soUm`, Baixar só aparece no que o navegador não abre. */
export function acoesDoArquivo(i: ItemDataRoom, soUm = false): TemplateResult {
  const abre = enderecoParaAbrir(i);
  return html`
    ${abre ? botao('Abrir', i, abre) : nothing}
    ${i.url && !(soUm && abre) ? botao('Baixar', i, enderecoParaBaixar(i.url)) : nothing}
    ${i.disponivel ? nothing : html`<urbi-badge cor="alerta">Arquivo indisponível</urbi-badge>`}
    ${i.falhouAgora ? html`<urbi-badge cor="alerta" title="O arquivo continua guardado. Saia desta página do estudo e volte para tentar de novo.">Não abriu agora</urbi-badge>` : nothing}`;
}

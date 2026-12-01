// Caso de render: a lista "Reconciliação do estudo" com os códigos mais longos
// do motor, num celular (#1031). Sem quebra dentro da palavra, o código
// (`CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING`) saía da borda do card; e o item de
// alerta saía num corpo de texto diferente do de erro.

import { html, render } from 'lit';
import { relatorioReconciliacao } from '../../fluxo-tabela.js';
import { estiloFluxoTabela } from '../../fluxo-tabela.js';
import { estiloConteudo } from '../../estilos.js';

export const caso = {
  nome: 'reconciliacao-celular',
  exigir: [
    { seletor: 'ol.reconciliacao-lista li', minimo: 2 },
  ],
  aceitaNaoReproduzido: [
    'urbi-badge.cor',
    'urbi-card.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const estilo = document.createElement('style');
    // As duas folhas que o shadow root real de `viab-fluxo-ver` carrega: sem o
    // `.erro` de `estiloConteudo`, o li.erro não herdaria o corpo menor e a
    // asserção de corpo único seria trivial.
    estilo.textContent = estiloConteudo.cssText + estiloFluxoTabela.cssText;
    raiz.appendChild(estilo);
    const alvo = document.createElement('div');
    // Corpo herdado de 16px, o que o card recebe na instância: com o corpo
    // pequeno do harness, erro e alerta coincidiriam por acaso e a asserção de
    // corpo único passaria mesmo sem o conserto.
    alvo.style.fontSize = '16px';
    raiz.appendChild(alvo);
    render(html`${relatorioReconciliacao([
      { codigo: 'DIVIDA_FINAL_NAO_ZERA', severidade: 'erro', mes: 41, esperado: 0, encontrado: 15_000_000, diferenca: 15_000_000,
        mensagem: 'CCB Banco XP para capital de giro: dívida termina o horizonte com saldo 15000000.' },
      { codigo: 'CAIXA_ACUMULADO_NEGATIVO_APOS_FUNDING', severidade: 'alerta', mes: 11, esperado: 0, encontrado: -401_798.14, diferenca: -401_798.14,
        mensagem: 'O caixa acumulado fica negativo depois do funding.' },
    ] as any)}`, alvo);
  },
  /** Roda no navegador: corpo de texto de cada item. */
  async medir(raiz: HTMLElement): Promise<{ fontes: string[] }> {
    const itens = [...raiz.querySelectorAll('ol.reconciliacao-lista li')] as HTMLElement[];
    return { fontes: itens.map((li) => getComputedStyle(li).fontSize) };
  },
};

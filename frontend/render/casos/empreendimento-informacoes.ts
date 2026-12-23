// Caso de render: Empreendimento › Informações na casca do estudo Avançado
// (Rodada 18, fase 7). Monta a `viab-tela-avancado` — e não o componente solto —
// porque o que se prova é a FIAÇÃO: os quatro cartões chegam à tela dentro de
// um `urbi-grid` (duas colunas no desktop, uma no celular), na ordem de sempre,
// e o botão de salvar continua depois da grade.

import '../../tela-avancado.js';
import { ESTUDO } from './dados.js';
import { comPainelNaCasca } from './painel-ao-vivo.js';

export const caso = {
  nome: 'empreendimento-informacoes',
  exigir: [
    { seletor: 'viab-tela-avancado', minimo: 1 },
  ],
  aceitaNaoReproduzido: comPainelNaCasca([
    'urbi-abas.abas',
    'urbi-abas.ativa',
    'urbi-botao.desabilitado',
    'urbi-botao.variante',
    'urbi-grid.min',
    'urbi-card.titulo',
    'urbi-banner.variante',
    'urbi-botao.ariaLabel',
    'urbi-botao.icone',
    'urbi-botao.pequeno',
    'urbi-linha.justificar',
  ]),
  async montar(raiz: HTMLElement): Promise<void> {
    (globalThis as any).urbiVerso.api = async (rota: string) => {
      if (rota.includes('/empreendimento/documentos')) {
        return { dados: [{ id: 3, categoria: 'planta', nome_arquivo: 'planta-tipo.pdf' }] };
      }
      return { dados: [] };
    };
    const el = document.createElement('viab-tela-avancado') as any;
    el.estudo = { ...ESTUDO, id: 1, nivel_analise: 'avancado', status: 'rascunho' };
    el.aba = 'empreendimento';
    el.podeEditar = true;
    raiz.appendChild(el);
    await el.updateComplete;
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const info = el.shadowRoot?.querySelector('viab-empreendimento-info') as any;
      if (info) await info.updateComplete;
    }
  },
  /** Roda no navegador: lê o que a página desenhou. */
  async medir(raiz: HTMLElement): Promise<{
    titulos: string[]; filhosDaGrade: string[]; min: string | null; botaoDepoisDaGrade: boolean; botaoDentroDaGrade: boolean;
  }> {
    const av = raiz.querySelector('viab-tela-avancado') as any;
    const info = av?.shadowRoot?.querySelector('viab-empreendimento-info') as any;
    const sr: ShadowRoot | null = info?.shadowRoot ?? null;
    const grade = sr?.querySelector('urbi-grid') as HTMLElement | null;
    const filhos = Array.from(grade?.children ?? []) as HTMLElement[];
    const botao = Array.from(sr?.querySelectorAll('urbi-botao') ?? [])
      .find((b: any) => /Salvar informações/.test(b.textContent || '')) as HTMLElement | undefined;
    const g = grade?.getBoundingClientRect();
    // O stub de `urbi-grid` do harness não desenha colunas: quantas cabem por
    // linha só se mede com o primitivo real (smoke em `scripts/celular`). Aqui
    // vale o que a tela declara: a largura mínima de cada célula.
    return {
      titulos: filhos.map((f) => f.getAttribute('titulo') || ''),
      filhosDaGrade: filhos.map((f) => f.tagName.toLowerCase()),
      min: grade?.getAttribute('min') ?? null,
      botaoDentroDaGrade: !!botao && !!grade && grade.contains(botao),
      botaoDepoisDaGrade: !!botao && !!g && botao.getBoundingClientRect().top >= g.bottom - 1,
    };
  },
};

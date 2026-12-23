// Caso de render: o modal de "Criar estudo Avançado a partir deste" com alteração NÃO SALVA no estudo, depois
// de a pessoa escolher continuar sem salvar. O aviso de que o Avançado sai do que está SALVO tem de estar na
// tela — sem ele, a derivação omitiria em silêncio o que a tela mostra —, e o botão Criar continua valendo.

import { ACEITA_NAO_REPRODUZIDO, ESTUDO_PRELIMINAR, montarEstudo } from './estudo-derivar-botao.js';
import { rascunhoDoEstudo } from '../../premissas-rascunho.js';

export const caso = {
  nome: 'estudo-derivar-modal-nao-salvo',
  exigir: [
    { seletor: 'urbi-modal', minimo: 1 },
    { seletor: 'urbi-banner.derivar-nao-salvo', minimo: 1 },
  ],
  aceitaNaoReproduzido: [...ACEITA_NAO_REPRODUZIDO.filter((p) => p !== 'urbi-botao.desabilitado'), 'urbi-modal.title', 'urbi-banner.variante'],
  async montar(raiz: HTMLElement): Promise<void> {
    const pessoa = (globalThis as any).urbiVerso.usuario().id;
    rascunhoDoEstudo(ESTUDO_PRELIMINAR.id, pessoa).mudar({ tipo: 'estudo', id: 0, rotulo: 'UF' }, 'uf', 'GO', 'DF');
    const el = await montarEstudo(raiz, { derivarAberto: true, derivarErro: '' });
    const sr = el.shadowRoot;
    const banner = sr?.querySelector('urbi-banner.derivar-nao-salvo');
    if (!banner || banner.getAttribute('variante') !== 'alerta') throw new Error('falta o aviso de alterações não salvas');
    const criar = [...(sr?.querySelectorAll('urbi-modal urbi-botao') ?? [])].find((b) => (b.textContent ?? '').trim() === 'Criar');
    if (!criar || criar.hasAttribute('desabilitado')) throw new Error('o botão Criar tem de estar no modal e valer');
  },
};

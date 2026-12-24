// Caso de render: abrir um estudo com o servidor em erro não diz que ele não existe,
// e o estudo que estava na tela não fica no endereço de outro.

import '../../tela-estudo';
import { esperarAte } from './faixa-apoio.js';
import { assentar, estudoPreliminar, servidor, type Servidor } from './salvar-apoio.js';

const A = 4250;
const B = 4251;
let el: any;
let s: Servidor;

const estado = () => ({
  mensagem: el.renderRoot.querySelector('urbi-estado-vazio')?.getAttribute('mensagem') ?? null,
  tentar: !!el.renderRoot.querySelector('urbi-botao.tentar-de-novo'),
  titulo: el.renderRoot.querySelector('urbi-shell-page')?.getAttribute('titulo') ?? null,
});
async function abrir(id: number) {
  el.estudoId = id;
  await el.updateComplete;
  await esperarAte(() => !el.carregando);
  await el.updateComplete;
}

export const caso = {
  nome: 'estudo-falha-leitura',
  exigir: [{ seletor: 'urbi-botao.tentar-de-novo', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-botao.variante', 'urbi-estado-vazio.icone', 'urbi-estado-vazio.mensagem', 'urbi-estado-vazio.submensagem', 'urbi-linha.justificar',
    'urbi-shell-page.titulo',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    s = servidor({ [A]: estudoPreliminar(A), [B]: estudoPreliminar(B) });
    s.recusarLeitura = (rota) => (rota === `/estudos/${B}` ? { erro: 'ERRO_INTERNO', mensagem: 'Falha' } : undefined);
    el = document.createElement('viab-tela-estudo');
    raiz.appendChild(el);
    await abrir(B);
  },
  async medir() {
    const falhou = estado();
    s.recusarLeitura = () => undefined;
    el.renderRoot.querySelector('urbi-botao.tentar-de-novo')?.click();
    await esperarAte(() => !el.carregando && !!el.estudo);
    await assentar(el);
    const abriu = estado();

    s.recusarLeitura = (rota) => (rota === `/estudos/${A}` ? { erro: 'ERRO_INTERNO', mensagem: 'Falha' } : undefined);
    await abrir(A);
    const trocou = estado();
    s.recusarLeitura = () => undefined;
    await abrir(999);
    const semAcesso = estado();

    s.recusarLeitura = (rota) => (rota === `/estudos/${B}` ? { erro: 'ERRO_INTERNO', mensagem: 'Falha' } : undefined);
    await abrir(B);
    return { falhou, abriu, trocou, semAcesso };
  },
};

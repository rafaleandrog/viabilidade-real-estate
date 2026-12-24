// A leitura que saiu antes e chega depois não vence a mais nova, em cada página que relê
// depois de "Salvar alterações" e tem leitura própria.
import '../../tela-analise-mercado.js';
import '../../tela-fluxo-ver.js';
import '../../tela-cenarios.js';
import { assentar, estudoAvancado, estudoPreliminar, servidor } from './salvar-apoio.js';
import { pausa } from './faixa-apoio.js';

const A = 4242;
const P = 4250;
const precoNovo = (e: any) => { for (const f of e.dados.receitas.dados) for (const t of [...(f.tipologias ?? []), ...(f.alocacoes ?? [])]) t.preco_m2 = 31_234; };
/** Página, estudo e a mudança que o servidor recebe entre as duas leituras. */
const PAGINAS: [string, string, number, (e: any) => void][] = [
  ['Análise de mercado', 'viab-tela-analise-mercado', A, precoNovo],
  ['Resultados', 'viab-fluxo-ver', A, precoNovo],
  ['Cenários', 'viab-tela-cenarios', A, precoNovo],
  ['Análise de mercado (Preliminar)', 'viab-tela-analise-mercado', P, (e) => { for (const p of e.produtos) p.preco_venda_m2 = 31_234; }],
];

export const caso = {
  nome: 'carga-antiga',
  exigir: [{ seletor: 'div', minimo: 1 }],
  aceitaNaoReproduzido: [] as string[],
  async montar(raiz: HTMLElement) { raiz.appendChild(document.createElement('div')).textContent = 'medido à parte'; },
  async medir(raiz: HTMLElement) {
    const saida: Record<string, any> = {};
    for (const [nome, tag, id, mudar] of PAGINAS) {
      const s = servidor({ [A]: estudoAvancado(A), [P]: estudoPreliminar(P) });
      const estudo = s.estudos.get(id).dados.estudo;
      const montar = async () => {
        const el = document.createElement(tag) as any;
        Object.assign(el, { estudo, editavel: true });
        raiz.appendChild(el);
        await pausa(5);
        return el;
      };
      const ler = (el: any) => el.shadowRoot.textContent.replace(/\s+/g, ' ') + JSON.stringify([...el.shadowRoot.querySelectorAll('*')].map((x: any) => [x.valor, x.series]).filter(([v, g]: any) => typeof v === 'number' || g));
      const antigo = await montar();
      await assentar(antigo, 8);
      const textoAntigo = ler(antigo);
      antigo.remove();

      let soltar = () => {};
      const porta = new Promise<void>((ok) => { soltar = ok; });
      s.segurar = () => porta;
      const el = await montar();
      s.segurar = () => undefined;
      mudar(s.estudos.get(id));
      await el._carregar();
      await assentar(el, 8);
      const novo = ler(el);
      soltar();
      await assentar(el, 8);
      saida[nome] = { mudou: novo !== textoAntigo, ficou: ler(el) === novo, carregando: el.carregando };
      el.remove();
    }
    return saida;
  },
};

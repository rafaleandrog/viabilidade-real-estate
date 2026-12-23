// Caso de render: leitura de um imóvel vinculado falha. A soma parcial não pode
// ser gravada, a tela avisa e o botão "Refazer soma" grava quando a leitura
// volta. A conta pura está em `terreno-soma.test.ts`; aqui se mede a fiação.

import '../../tela-terreno-nucleo.js';
import { ESTUDO } from './dados.js';

export const caso = {
  nome: 'terreno-nucleo-soma-falha',
  exigir: [{ seletor: 'viab-terreno-nucleo', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-banner.variante',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const mundo = {
      // Imóvel 2 falha; o 3 é lido e não tem área cadastrada.
      falha: new Map<number, 'resolvida' | 'lancada'>([[2, 'resolvida']]),
      patches: [] as unknown[],
      avisos: [] as [string, string][],
      recargas: 0,
    };
    (globalThis as any).__mundo = mundo;
    (globalThis as any).urbiVerso.notificar = (m: string, t: string) => { mundo.avisos.push([m, t]); };
    const areas: Record<number, number | null> = { 1: 300, 2: 200, 3: null, 4: 50 };
    (globalThis as any).urbiVerso.api = async (rota: string, opts?: any) => {
      const m = rota.match(/^\/terrenos\/imoveis\/(\d+)/);
      if (m) {
        const id = Number(m[1]);
        if (mundo.falha.get(id) === 'lancada') throw new Error('rede');
        if (mundo.falha.get(id) === 'resolvida') return { erro: true, mensagem: 'sem acesso' };
        return { id, id_legivel: `L${id}`, area: areas[id] };
      }
      if (rota.startsWith('/terrenos/lotes')) {
        return { dados: [{ id: 4, id_legivel: 'L4' }], total: 1, paginas: 1 };
      }
      if (rota.startsWith('/terrenos/')) return { dados: [], total: 0, paginas: 1 };
      if (opts?.method === 'PATCH' && rota === `/estudos/${ESTUDO.id}`) mundo.patches.push(JSON.parse(opts.body));
      return { ok: true };
    };

    const el = document.createElement('viab-terreno-nucleo') as any;
    el.estudo = {
      ...ESTUDO, tipo_empreendimento: 'incorporacao', origem_terreno: 'nucleo', status: 'rascunho',
      area_terreno_nucleo: '300.00',
      imoveis: [1, 2, 3].map((id) => ({ id: id + 10, imovel_nucleo_id: id, tipo_imovel: 'lote' })),
    };
    el.editavel = true;
    el.addEventListener('viab:terreno-alterado', () => { mundo.recargas += 1; });
    raiz.appendChild(el);
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 30));
    await el.updateComplete;
  },
  async medir(raiz: HTMLElement) {
    const el = raiz.querySelector('viab-terreno-nucleo') as any;
    const mundo = (globalThis as any).__mundo;
    const sr = () => el.shadowRoot!;
    const assentar = async () => { await new Promise((r) => setTimeout(r, 30)); await el.updateComplete; };
    const texto = (s: string) => (sr().querySelector(s)?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const botao = () => [...sr().querySelectorAll('urbi-botao')]
      .find((b: any) => /Refazer soma/.test(b.textContent ?? '')) as HTMLElement | undefined;
    const foto = () => ({
      areas: [...sr().querySelectorAll('.item .area')].map((e: any) => e.textContent.trim()),
      total: texto('.total'),
      aviso: texto('urbi-banner[variante="alerta"]'),
      botao: !!botao(),
    });
    const zerar = () => { mundo.patches.length = 0; mundo.avisos.length = 0; mundo.recargas = 0; };

    const comFalha = foto();

    // Refazer com a leitura ainda falhando (agora lançada): nada se grava.
    mundo.falha.set(2, 'lancada');
    zerar();
    botao()!.click();
    await assentar();
    const refazerFalho = { patches: [...mundo.patches], avisos: [...mundo.avisos] };

    // A leitura volta: o botão grava a soma completa (300 + 200 + 0).
    mundo.falha.clear();
    zerar();
    botao()!.click();
    await assentar();
    const refazerOk = { patches: [...mundo.patches], avisos: [...mundo.avisos], recargas: mundo.recargas };

    // Vincular com falha em um: vincula, não grava, avisa e pede recarga.
    mundo.falha.set(2, 'resolvida');
    zerar();
    sr().querySelector('urbi-lista')!.dispatchEvent(
      new CustomEvent('urbi:lista-click', { detail: { item: { valor: '4' } } }),
    );
    await assentar();
    const vincular = { patches: [...mundo.patches], avisos: [...mundo.avisos], recargas: mundo.recargas };

    // Desvincular o imóvel 1 com o 2 falhando: idem.
    zerar();
    const remover = [...sr().querySelectorAll('.item urbi-botao')][0] as HTMLElement;
    remover.click();
    await assentar();
    const desvincular = { patches: [...mundo.patches], avisos: [...mundo.avisos], recargas: mundo.recargas };

    // Recarga da página com a soma pendente: leituras boas, área gravada antiga.
    mundo.falha.clear();
    el.estudo = { ...el.estudo };
    await assentar();
    const pendente = foto();

    el.estudo = { ...el.estudo, area_terreno_nucleo: '500.00' };
    await assentar();
    const emDia = foto();

    // Fora do rascunho: avisa a soma incompleta, sem botão.
    mundo.falha.set(2, 'resolvida');
    el.editavel = false;
    el.estudo = { ...el.estudo };
    await assentar();
    const soLeitura = foto();

    return { comFalha, refazerFalho, refazerOk, vincular, desvincular, pendente, emDia, soLeitura };
  },
};

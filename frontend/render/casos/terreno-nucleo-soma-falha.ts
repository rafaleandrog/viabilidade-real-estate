// Caso de render: leitura de um imóvel vinculado falha. A soma parcial não pode
// ser gravada, a tela avisa e o botão "Refazer soma" grava quando a leitura
// volta. A conta pura está em `terreno-soma.test.ts`; aqui se mede a fiação.

import '../../tela-terreno-nucleo.js';
import { ESTUDO } from './dados.js';

export const caso = {
  nome: 'terreno-nucleo-soma-falha',
  exigir: [{ seletor: 'viab-terreno-nucleo', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-badge.cor', 'urbi-banner.variante', 'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-linha.quebrar', 'urbi-prosa.papel',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    const mundo = {
      // Imóvel 2 falha; o 3 é lido e não tem área cadastrada.
      falha: new Map<number, 'resolvida' | 'lancada'>([[2, 'resolvida']]),
      patches: [] as unknown[],
      avisos: [] as [string, string][],
      recargas: 0,
      // Vínculos no "servidor", por estudo: é deles que sai a soma gravada.
      vinculos: new Map<number, { id: number; imovel_nucleo_id: number }[]>([
        [ESTUDO.id, [1, 2, 3].map((id) => ({ id: id + 10, imovel_nucleo_id: id }))],
      ]),
      // Leitura de imóvel segurada até o teste soltar, por ordem de chegada.
      segurar: false,
      seguradas: [] as (() => void)[],
      rotasPatch: [] as string[],
      falhaLista: null as null | 'resolvida' | 'lancada' | 'cortada',
    };
    (globalThis as any).__mundo = mundo;
    (globalThis as any).urbiVerso.notificar = (m: string, t: string) => { mundo.avisos.push([m, t]); };
    const areas: Record<number, number | null> = { 1: 300, 2: 200, 3: null, 4: 50 };
    (globalThis as any).urbiVerso.api = async (rota: string, opts?: any) => {
      const m = rota.match(/^\/terrenos\/imoveis\/(\d+)/);
      if (m) {
        const id = Number(m[1]);
        if (mundo.segurar) await new Promise<void>((r) => { mundo.seguradas.push(r); });
        if (mundo.falha.get(id) === 'lancada') throw new Error('rede');
        if (mundo.falha.get(id) === 'resolvida') return { erro: true, mensagem: 'sem acesso' };
        return { id, id_legivel: `L${id}`, area: areas[id] };
      }
      if (rota.startsWith('/terrenos/lotes')) {
        return { dados: [{ id: 4, id_legivel: 'L4' }], total: 1, paginas: 1 };
      }
      if (rota.startsWith('/terrenos/')) return { dados: [], total: 0, paginas: 1 };
      if (rota.startsWith('/lote-parametros') || rota === '/imoveis/situacao') return { dados: [] };
      const v = rota.match(/^\/estudos\/(\d+)\/imoveis(?:\/(\d+)\/remover)?$/);
      if (v) {
        const lista = mundo.vinculos.get(Number(v[1])) ?? [];
        if (opts?.method === 'POST') {
          const imovel = JSON.parse(opts.body).imovel_nucleo_id;
          mundo.vinculos.set(Number(v[1]), [...lista, { id: imovel + 10, imovel_nucleo_id: imovel }]);
          return { ok: true };
        }
        if (v[2]) {
          mundo.vinculos.set(Number(v[1]), lista.filter((x) => x.id !== Number(v[2])));
          return { ok: true };
        }
        if (mundo.falhaLista === 'lancada') throw new Error('rede');
        if (mundo.falhaLista === 'resolvida') return { erro: true, mensagem: 'sem acesso' };
        return { dados: lista, total: lista.length + (mundo.falhaLista === 'cortada' ? 1 : 0) };
      }
      if (opts?.method === 'PATCH' && /^\/estudos\/\d+$/.test(rota)) {
        mundo.rotasPatch.push(rota);
        mundo.patches.push(JSON.parse(opts.body));
      } else if (/^\/estudos\/\d+$/.test(rota)) return { ...ESTUDO, id: Number(rota.split('/')[2]) };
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
      .find((b: any) => /Refazer soma|Atualizar do terreno/.test(b.textContent ?? '')) as HTMLElement | undefined;
    const foto = () => ({
      areas: [...sr().querySelectorAll('.item .area')].map((e: any) => e.textContent.trim()),
      total: texto('.total'),
      aviso: texto('urbi-banner[variante="alerta"]'),
      botao: !!botao(),
    });
    const zerar = () => {
      mundo.patches.length = 0; mundo.avisos.length = 0; mundo.recargas = 0; mundo.rotasPatch.length = 0;
    };
    const vincularLote4 = (alvo: any) => alvo.shadowRoot!.querySelector('urbi-lista')!.dispatchEvent(
      new CustomEvent('urbi:lista-click', { detail: { item: { valor: '4' } } }),
    );
    const soltarTudo = async () => {
      mundo.segurar = false;
      while (mundo.seguradas.length) { mundo.seguradas.shift()!(); await new Promise((r) => setTimeout(r, 5)); }
      await assentar();
    };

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
    vincularLote4(el);
    await assentar();
    const vincular = { patches: [...mundo.patches], avisos: [...mundo.avisos], recargas: mundo.recargas };

    // Desvincular o imóvel 1 com o 2 falhando: idem.
    zerar();
    const remover = [...sr().querySelectorAll('.imovel urbi-botao[variante="perigo"]')][0] as HTMLElement;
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

    // Retrato velho: a tela ainda mostra 1, 2 e 3, e o servidor já tem 2, 3 e 4
    // (recarga do pai que falhou). A soma sai do servidor: 200 + 0 + 50.
    mundo.falha.clear();
    el.editavel = true;
    await assentar();
    const refazer = async () => { el.estudo = { ...el.estudo, area_terreno_nucleo: '1.00' }; await assentar(); botao()!.click(); };
    zerar();
    await refazer();
    await assentar();
    const retratoVelho = [...mundo.patches];

    // Lista de vínculos que não veio inteira: nada se grava.
    const semLista: unknown[][] = [];
    for (const modo of ['resolvida', 'lancada', 'cortada'] as const) {
      mundo.falhaLista = modo;
      zerar();
      await refazer();
      await assentar();
      semLista.push([modo, mundo.patches.length, mundo.avisos.at(-1)?.[1]]);
    }
    mundo.falhaLista = null;

    // Clique duplo: uma gravação só.
    zerar();
    await refazer();
    botao()!.click();
    await assentar();
    const cliqueDuplo = mundo.patches.length;

    // Troca de estudo com as leituras em voo: grava no estudo em que começou.
    zerar();
    el.estudo = { ...el.estudo, area_terreno_nucleo: '1.00' };
    await assentar();
    mundo.segurar = true;
    botao()!.click();
    await assentar();
    el.estudo = { ...el.estudo, id: ESTUDO.id + 1, imoveis: [] };
    await soltarTudo();
    const trocaDeEstudo = { rotas: [...mundo.rotasPatch], patches: [...mundo.patches] };

    // Soma antiga ainda lendo numa instância que saiu da página, e um vínculo
    // novo feito na instância que a substituiu: a última gravação é a completa.
    mundo.vinculos.set(ESTUDO.id, [{ id: 11, imovel_nucleo_id: 1 }]);
    const doEstudo = { ...el.estudo, id: ESTUDO.id, area_terreno_nucleo: '1.00', imoveis: [{ id: 11, imovel_nucleo_id: 1 }] };
    el.estudo = doEstudo;
    await assentar();
    zerar();
    mundo.segurar = true;
    botao()!.click();
    await assentar();
    const antigas = mundo.seguradas.splice(0);
    mundo.segurar = false;
    const novo = document.createElement('viab-terreno-nucleo') as any;
    novo.estudo = doEstudo;
    novo.editavel = true;
    el.replaceWith(novo);
    await assentar();
    await novo.updateComplete;
    vincularLote4(novo);
    await assentar();
    for (const solta of antigas) solta();
    await assentar();
    const leituraAtrasada = [...mundo.patches];

    // Deixa na página o estado que `aceitaNaoReproduzido` descreve: só leitura, com aviso.
    mundo.falha.set(1, 'resolvida');
    novo.editavel = false;
    novo.estudo = { ...doEstudo };
    await assentar();

    return {
      comFalha, refazerFalho, refazerOk, vincular, desvincular, pendente, emDia, soLeitura,
      retratoVelho, semLista, cliqueDuplo, trocaDeEstudo, leituraAtrasada, idEstudo: ESTUDO.id,
    };
  },
};

// Caso de render: o terreno real dentro do estudo (#1200). O que grava ao vincular, o
// aviso de terreno que mudou, "Atualizar do terreno" e o que aparece de cada imóvel. A conta
// pura está em `terreno-estudo.test.ts`; aqui se mede a fiação com o servidor e com o rascunho.

import '../../tela-terreno-nucleo.js';
import { REGISTRO_UNICO, RascunhoEstudo } from '../../premissas-rascunho.js';
import { ESTUDO } from './dados.js';

const CARIMBO = { numero_lote: '10', quadra: '5', conjunto: null, rua: 'Rua das Acácias', parcelamento_id: 1 };
const cadastro = (id: number, mais: Record<string, any> = {}) => ({
  id: id + 100, imovel_nucleo_id: id, ...CARIMBO, cidade: 'Cidade A', uf: 'DF', localizacao: 'Setor Leste',
  area_lote: '300.00', coef_minimo: '1.00', coef_maximo: '3.50', gabarito_maximo: '12.00', uos: 'CSIIR 2', uso: 'Misto', ...mais,
});

export const caso = {
  nome: 'terreno-real',
  exigir: [{ seletor: 'viab-terreno-nucleo', minimo: 1 }],
  aceitaNaoReproduzido: [
    'urbi-badge.cor', 'urbi-banner.variante', 'urbi-botao.ariaLabel', 'urbi-botao.icone', 'urbi-botao.pequeno', 'urbi-botao.variante',
    'urbi-linha.quebrar', 'urbi-prosa.papel', 'urbi-input.label', 'urbi-input.placeholder', 'urbi-lista.clicavel', 'urbi-lista.itens',
    'urbi-lista.mensagemVazio', 'urbi-lista.render_item', 'urbi-lista.separador',
  ],
  async montar(raiz: HTMLElement): Promise<void> {
    raiz.appendChild(document.createElement('div'));
  },
  async medir(raiz: HTMLElement) {
    const uv = (globalThis as any).urbiVerso;
    const texto = (e: any) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const pausa = (ms = 30) => new Promise((r) => setTimeout(r, ms));

    /** Uma página nova: servidor próprio, rascunho próprio e o componente montado. */
    async function pagina(o: {
      estudo?: Record<string, any>; imoveis?: Record<number, any>; cadastros?: any[] | 'erro'; vinculos?: number[];
      editavel?: boolean; podeRefazer?: boolean; tipo?: 'lote' | 'gleba'; foraDoAr?: boolean; pendente?: Record<string, any>;
    }) {
      const tipo = o.tipo ?? 'lote';
      const w = {
        patches: [] as [string, any][], avisos: [] as [string, string][], rota: '', cidades: undefined as any, consultas: [] as string[],
        segurar: null as null | Promise<void>,
        /** Roda uma vez, depois de o servidor ler o estudo e antes de a tela receber a resposta. */
        aoLerEstudo: null as null | (() => void),
      };
      const imoveis: Record<number, any> = o.imoveis ?? { 1: { area: '300.00' } };
      const ids = o.vinculos ?? [1];
      const vinculos = ids.map((id) => ({ id: id + 10, imovel_nucleo_id: id, tipo_imovel: tipo }));
      const servidor: any = {
        ...ESTUDO, tipo_empreendimento: tipo === 'gleba' ? 'loteamento' : 'incorporacao', origem_terreno: 'nucleo', status: 'rascunho', uf: 'DF',
        area_terreno_nucleo: '300.00', coef_aproveitamento_basico: '1.00', coef_aproveitamento_maximo: '3.50', ...o.estudo,
      };
      uv.notificar = (m: string, t: string) => { w.avisos.push([m, t]); };
      uv.navegarSub = (r: string) => { w.rota = r; };
      uv.api = async (rota: string, opts?: any) => {
        const m = rota.match(/^\/terrenos\/imoveis\/(\d+)/);
        if (rota.startsWith('/terrenos/') && o.foraDoAr) throw Object.assign(new Error('Módulo imobiliário indisponível'), { status: 502 });
        if (m) {
          if (w.segurar) await w.segurar;
          const im = imoveis[Number(m[1])];
          if (!im) throw Object.assign(new Error('Imóvel não encontrado'), { status: 404, codigo: 'NAO_ENCONTRADO' });
          if (im === 'recusado') throw Object.assign(new Error('Sem permissão'), { status: 403 });
          return { id: Number(m[1]), tipo, id_legivel: `Q5-L${m[1]}`, ...CARIMBO, ...im };
        }
        if (rota === '/imoveis/situacao') return { dados: [] };
        if (rota.startsWith('/lote-parametros')) {
          w.consultas.push(rota);
          if (o.cadastros === 'erro') throw new Error('sem resposta');
          const pedidos = new URLSearchParams(rota.split('?')[1]).get('imoveis')!.split(',').map(Number);
          const dados = (o.cadastros ?? [cadastro(1)]).filter((c) => pedidos.includes(c.imovel_nucleo_id));
          return { dados, total: dados.length };
        }
        if (rota.startsWith('/terrenos/lotes')) return { dados: Object.keys(imoveis).map((id) => ({ id: Number(id), id_legivel: `Q5-L${id}` })), total: 9, paginas: 1 };
        if (rota.startsWith('/terrenos/')) return { dados: [], total: 0, paginas: 1 };
        const v = rota.match(/^\/estudos\/(\d+)\/imoveis(?:\/(\d+)\/remover)?$/);
        if (v && opts?.method === 'POST') {
          const id = JSON.parse(opts.body).imovel_nucleo_id;
          vinculos.push({ id: id + 10, imovel_nucleo_id: id, tipo_imovel: tipo });
          return { id: id + 10 };
        }
        if (v?.[2]) { vinculos.splice(vinculos.findIndex((x) => x.id === Number(v[2])), 1); return { ok: true }; }
        if (v) return { dados: [...vinculos], total: vinculos.length };
        if (opts?.method === 'PATCH') {
          const corpo = JSON.parse(opts.body);
          w.patches.push([rota, corpo]);
          Object.assign(servidor, corpo);
          return { ...servidor };
        }
        const lido = { ...servidor };
        const depois = w.aoLerEstudo;
        w.aoLerEstudo = null;
        depois?.();
        return lido;
      };
      const rascunho = new RascunhoEstudo(servidor.id);
      for (const [campo, valor] of Object.entries(o.pendente ?? {})) {
        rascunho.mudar({ tipo: 'estudo', id: REGISTRO_UNICO, rotulo: 'Premissas' }, campo, valor, servidor[campo]);
      }
      const el = document.createElement('viab-terreno-nucleo') as any;
      const doPai = () => ({ ...servidor, imoveis: [...vinculos] });
      el.estudo = doPai();
      el.rascunho = rascunho;
      el.editavel = o.editavel ?? true;
      el.podeRefazer = o.podeRefazer ?? false;
      el.addEventListener('viab:imoveis-lidos', (e: CustomEvent) => { w.cidades = e.detail.cidades; });
      el.addEventListener('viab:terreno-alterado', () => { el.estudo = doPai(); });
      raiz.replaceChildren(el);
      const assentar = async () => { for (let i = 0; i < 4; i++) { await pausa(); await el.updateComplete; } };
      await assentar();
      const sr = () => el.shadowRoot as ShadowRoot;
      const botao = (re: RegExp) => [...sr().querySelectorAll('urbi-botao')].find((b) => re.test(texto(b))) as HTMLElement | undefined;
      return {
        w, el, rascunho, assentar, botao, doPai, servidor,
        digitar: (campo: string, valor: any) => rascunho.mudar({ tipo: 'estudo', id: REGISTRO_UNICO, rotulo: 'Premissas' }, campo, valor, servidor[campo]),
        foto: () => ({
          aviso: texto(sr().querySelector('urbi-banner')), atualizar: !!botao(/Atualizar do terreno/), refazer: !!botao(/Refazer soma/),
          detalhes: [...sr().querySelectorAll('.imovel')].map((i) => [...i.querySelectorAll('urbi-prosa')].map(texto)),
          areas: [...sr().querySelectorAll('.item .area')].map(texto), selos: [...sr().querySelectorAll('.item urbi-badge')].map(texto),
          faltas: texto(sr().querySelector('.faltas')),
        }),
        clicar: async (re: RegExp) => { botao(re)!.click(); await assentar(); },
        vincular: async (id: number) => {
          sr().querySelector('urbi-lista')!.dispatchEvent(new CustomEvent('urbi:lista-click', { detail: { item: { valor: String(id) } } }));
          await assentar();
        },
        remover: async (i = 0) => { ([...sr().querySelectorAll('.imovel urbi-botao[variante="perigo"]')][i] as HTMLElement).click(); await assentar(); },
      };
    }

    // ── O que aparece, em dia, e o atalho ──────────────────────────────────
    let p = await pagina({});
    const emDia = { ...p.foto(), cidades: p.w.cidades, consultas: p.w.consultas };
    await p.clicar(/Ver em Terrenos/);
    const atalho = p.w.rota;

    // ── O terreno mudou depois ─────────────────────────────────────────────
    const mudou = { imoveis: { 1: { area: 400 } }, cadastros: [cadastro(1, { coef_maximo: '4.00' })] };
    p = await pagina({ ...mudou, pendente: { coef_aproveitamento_maximo: 5, descricao: 'texto por salvar' } });
    const comDigitado = p.foto().aviso;
    const semGravar = p.w.patches.length;
    await p.clicar(/Atualizar do terreno/);
    const atualizado = { patches: p.w.patches, avisos: p.w.avisos, sobrou: p.rascunho.dados('estudo'), depois: p.foto().aviso };

    p = await pagina({ ...mudou, editavel: false });
    const leitor = p.foto();
    p = await pagina({ ...mudou, editavel: false, podeRefazer: true });
    const fechado = p.foto();

    // ── O que muda depois do clique fica: digitado com a leitura no ar, e salvo durante a leitura ──
    const comLeituraNoAr = async (meio: () => void) => {
      let soltar = () => {};
      p.w.segurar = new Promise<void>((r) => { soltar = r; });
      p.botao(/Atualizar do terreno/)!.click();
      await pausa();
      meio();
      p.w.segurar = null;
      soltar();
      await p.assentar();
    };
    p = await pagina(mudou);
    await comLeituraNoAr(() => p.digitar('coef_aproveitamento_maximo', 9));
    const digitouDepois = { patches: p.w.patches, avisos: p.w.avisos, rascunho: p.rascunho.dados('estudo'), aviso: p.foto().aviso };
    p = await pagina(mudou);
    p.w.aoLerEstudo = () => {
      p.digitar('coef_aproveitamento_maximo', 5);
      p.servidor.coef_aproveitamento_maximo = 5;
      p.rascunho.confirmar('estudo', REGISTRO_UNICO, { coef_aproveitamento_maximo: 5 });
    };
    await p.clicar(/Atualizar do terreno/);
    const salvouDepois = { patches: p.w.patches, gravado: p.servidor.coef_aproveitamento_maximo };

    // ── UF: outra no estudo ou nenhuma ─────────────────────────────────────
    p = await pagina({ estudo: { uf: 'GO' } });
    const ufDiferente = p.foto().aviso;
    await p.clicar(/Atualizar do terreno/);
    const ufAtualizada = { patches: p.w.patches, depois: p.foto().aviso };
    p = await pagina({ estudo: { uf: null } });
    const ufVazia = p.foto().aviso;

    // ── Vincular e desvincular: só a área; o coeficiente vai para o aviso, inclusive o 3 ──
    const dois = { imoveis: { 1: { area: 300 }, 2: { area: '100.00' } }, cadastros: [cadastro(1), cadastro(2, { coef_minimo: 2, coef_maximo: 1.5 })] };
    p = await pagina({ ...dois, vinculos: [], estudo: { area_terreno_nucleo: null, coef_aproveitamento_basico: null, coef_aproveitamento_maximo: '3.00' } });
    await p.vincular(1);
    const primeiro = { patches: [...p.w.patches], aviso: p.w.avisos.at(-1), depois: p.foto().aviso };
    await p.clicar(/Atualizar do terreno/);
    const trouxe = p.w.patches.at(-1);
    await p.vincular(2);
    const segundo = { patch: p.w.patches.at(-1), depois: p.foto().aviso };
    await p.remover(1);
    const saiu = { patch: p.w.patches.at(-1), depois: p.foto().aviso };

    p = await pagina({ ...dois, vinculos: [], pendente: { coef_aproveitamento_basico: 2 }, estudo: { area_terreno_nucleo: null, coef_aproveitamento_basico: null, coef_aproveitamento_maximo: '3.00' } });
    await p.vincular(1);
    const porSalvar = { patch: p.w.patches.at(-1), rascunho: p.rascunho.dados('estudo') };

    // ── "Refazer soma": só a área, mesmo com coeficiente diferente ─────────
    const voltou: Record<number, any> = { 1: 'recusado' };
    p = await pagina({ imoveis: voltou, estudo: { coef_aproveitamento_maximo: '3.00' } });
    voltou[1] = { area: 350 };
    await p.clicar(/Refazer soma/);
    const refez = { patches: p.w.patches, aviso: p.w.avisos.at(-1) };

    // ── Sem coeficiente: lote sem cadastro, a conferir ─────────────────────
    p = await pagina({ ...dois, vinculos: [1, 2], cadastros: [cadastro(1)], estudo: { area_terreno_nucleo: '400.00' } });
    const semCadastro = p.foto();
    p = await pagina({ imoveis: { 1: { area: 300, quadra: '99' } }, cadastros: [cadastro(1, { coef_maximo: '9.00' })] });
    const aConferir = p.foto();

    // ── Gleba: só a área, mesmo com parâmetro importado nela ───────────────
    p = await pagina({ tipo: 'gleba', imoveis: { 1: { area: '90000.00' } }, cadastros: [cadastro(1, { coef_maximo: '9.00' })] });
    const gleba = p.foto();
    await p.clicar(/Atualizar do terreno/);
    const glebaGravou = p.w.patches;

    // ── Não deu para ler ───────────────────────────────────────────────────
    p = await pagina({ imoveis: {} });
    const removido = p.foto();
    p = await pagina({ imoveis: { 1: 'recusado' } });
    const recusado = p.foto();
    p = await pagina({ foraDoAr: true });
    const foraDoAr = { ...p.foto(), cidades: p.w.cidades, patches: p.w.patches.length };
    p = await pagina({ cadastros: 'erro' });
    const semLerCadastro = { ...p.foto(), cidades: p.w.cidades };

    // ── Troca de estudo com a leitura no ar ────────────────────────────────
    p = await pagina(mudou);
    await comLeituraNoAr(() => {
      p.el.estudo = { ...p.doPai(), id: ESTUDO.id + 1, imoveis: [] };
      p.el.rascunho = new RascunhoEstudo(ESTUDO.id + 1);
    });
    const troca = p.w.patches;

    // Deixa na página o estado com selo, aviso e detalhes, que é o que as lentes medem.
    p = await pagina({ ...mudou, vinculos: [1, 2], imoveis: { 1: { area: 400 }, 2: { area: 100, quadra: '99' } }, cadastros: [cadastro(1), cadastro(2)] });

    return {
      idEstudo: ESTUDO.id, emDia, atalho, comDigitado, semGravar, atualizado, leitor, fechado, digitouDepois, salvouDepois,
      ufDiferente, ufAtualizada, ufVazia, primeiro, trouxe, segundo, saiu, porSalvar, refez,
      semCadastro, aConferir, gleba, glebaGravou, removido, recusado, foraDoAr, semLerCadastro, troca,
    };
  },
};

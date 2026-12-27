import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { consolidarEmpresa, type EmpresaConsolidada } from './empresa-consolidado.js';
import { carregarEmpresa, entradaDoConsolidado, type EmpresaCarregada, type EstudoCarregado } from './empresa-carga.js';
import { estiloGraficosEmpresa, graficoCaixaEmpresa, linhaDoTempo } from './empresa-graficos.js';
import { celulaConsolidada, csvEmpresa, linhasDaEmpresa, type LinhaConsolidada, type Visao } from './empresa-tabela.js';
import { estiloConteudo, estiloPrimitivo } from './estilos.js';
import { nomeArquivoDoEstudo } from './estudo-status.js';
import { baixar } from './exportar.js';
import { fileiraKpis, type KpiFileira } from './fileira-kpis.js';
import { avisoSaldoEmAberto, controlesFluxo, estiloFluxoTabela } from './fluxo-tabela.js';
import { avisoLeitura, falhaDasLeituras, falhaDe, falhaNaConta, LEITURA_ANTERIOR, type FalhaLeitura } from './leitura.js';
import { terrenoReal, type ImovelDoTerreno } from './terreno-estudo.js';
import { lerImoveisDoTerreno } from './terreno-leitura.js';
import { lerSituacoesDosTerrenos, seloSituacao, situacaoDe, type Situacoes } from './terrenos-situacao.js';
import { fmtR$, fmtR$Kpi, inteiroExibido } from './viab-format.js';
import { urbiVerso } from './viabilidade-api.js';
import { COR_STATUS, NIVEL_LABEL, STATUS_LABEL, TIPO_LABEL } from './viab-shared.js';

// A página de uma Empresa (`/empresas/{id}`): os estudos aprovados somados no calendário.
//
// A carga e o cálculo de cada estudo são de `empresa-carga.ts`; a soma, de `consolidarEmpresa`. A página
// só mostra o que a pessoa pode abrir e diz o que ficou de fora. Estudo que não pôde ser lido ou calculado
// deixa todo total marcado como parcial, e o CSV não sai: o arquivo não levaria o aviso.
//
// Base: antes do funding, a mesma da faixa do estudo. O caixa depois do funding está na tabela.

const SEM_VALOR = '—';
/** Lotes por linha da lista de estudos; o resto vira contagem. */
const TERRENOS_NA_LISTA = 3;

const lista = (nomes: readonly string[]): string =>
  (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`);

const chaveTerreno = (tipo: string, id: unknown): string => `${tipo}:${Number(id)}`;

@customElement('viab-tela-empresa')
export class ViabTelaEmpresa extends LitElement {
  @property({ type: Number }) empresaId = 0;

  @state() private dados: EmpresaCarregada | null = null;
  @state() private consolidado: EmpresaConsolidada | null = null;
  @state() private carregando = true;
  /** A Empresa não existe (ou foi excluída). */
  @state() private inexistente = false;
  @state() private falha: FalhaLeitura | null = null;
  /** `null` = situação não lida: aparece "—", nunca "Livre". */
  @state() private situacoes: Situacoes | null = null;
  @state() private imoveis: ReadonlyMap<string, ImovelDoTerreno> = new Map();
  @state() private falhaTerrenos: FalhaLeitura | null = null;
  @state() private visao: Visao = 'anual';
  @state() private abertas: ReadonlySet<string> = new Set();
  @state() private larguraGrafico = 1100;
  private _carga = 0;
  private _observador: ResizeObserver | null = null;
  private _observado: Element | null = null;

  static styles = [estiloPrimitivo, estiloConteudo, estiloFluxoTabela, estiloGraficosEmpresa, css`
    /* O nome da linha quebra em vez de ser cortado: na coluna estreita do celular ele não cabe inteiro. */
    table.fx td.c1 { white-space: normal; overflow-wrap: anywhere; vertical-align: top; }
    /* Seta e nome lado a lado: a linha que quebra começa embaixo do texto, não da seta. */
    .toggle { display: flex; align-items: baseline; text-align: left; }
    .toggle .seta { flex: none; }
    /* Aqui só a linha e o total ficam presos: o total fecha o bloco. */
    .c4 { width: 132px; min-width: 132px; max-width: 132px; border-right: 2px solid var(--cor-borda); }
    @media (max-width: 900px) { .c4 { border-right: 0; } }
  `];

  willUpdate(mudou: Map<string, unknown>) {
    if (mudou.has('empresaId')) {
      this.dados = null; this.consolidado = null; this.situacoes = null; this.imoveis = new Map();
      this.falhaTerrenos = null; this.abertas = new Set(); this.inexistente = false;
      void this._carregar();
    }
  }

  disconnectedCallback() {
    this._observador?.disconnect();
    this._observado = null;
    super.disconnectedCallback();
  }

  /** O desenho sai na largura medida; abaixo da mínima, rola por dentro do cartão. */
  updated() {
    const alvo = this.renderRoot.querySelector('.graf-wrap');
    if (alvo === this._observado || typeof ResizeObserver === 'undefined') return;
    this._observador ??= new ResizeObserver(([e]) => {
      const largura = Math.round(e.contentRect.width);
      if (largura > 0 && largura !== this.larguraGrafico) this.larguraGrafico = largura;
    });
    this._observador.disconnect();
    if (alvo) this._observador.observe(alvo);
    this._observado = alvo;
  }

  private async _carregar(): Promise<void> {
    const carga = ++this._carga;
    this.carregando = true;
    const r = await carregarEmpresa(this.empresaId);
    // Outra Empresa, ou outra tentativa, começou no meio: a resposta velha não entra.
    if (carga !== this._carga) return;
    this.carregando = false;
    this.inexistente = r === null;
    if (r === null) return;
    if ('falha' in r) { this.falha = r.falha; return; }
    this.falha = null;
    this.dados = r;
    this.consolidado = consolidarEmpresa(entradaDoConsolidado(r));
    await this._carregarTerrenos();
  }

  /** O nome dos terrenos e a situação chegam depois: os números não dependem deles. */
  private async _carregarTerrenos(): Promise<void> {
    const carga = this._carga;
    const vinculos = new Map<string, any>();
    for (const { estudo } of this.dados!.estudos) for (const v of this._vinculos(estudo)) vinculos.set(chaveTerreno(v.tipo_imovel, v.imovel_nucleo_id), v);
    if (vinculos.size === 0) { this.falhaTerrenos = null; return; }
    const [imoveis, situacoes] = await Promise.all([
      lerImoveisDoTerreno([...vinculos.values()]),
      lerSituacoesDosTerrenos().catch((e) => ({ erro: true, mensagem: falhaDe('', e).motivo })),
    ]);
    if (carga !== this._carga) return;
    // A chave é a do vínculo, e não a do cadastro do módulo, que pode ter outro tipo.
    this.imoveis = new Map([...vinculos.keys()].map((k, i) => [k, imoveis[i]]));
    this.situacoes = 'erro' in situacoes ? null : situacoes;
    this.falhaTerrenos = falhaDasLeituras('os terrenos', [
      ['o nome dos terrenos no módulo imobiliário', imoveis.some((i) => i.situacao === 'falhou') ? { erro: true } : null],
      ['a situação dos terrenos', situacoes],
    ]);
  }

  /** Os imóveis do terreno real, com o tipo. Vínculo antigo sem tipo: o que o empreendimento exige. */
  private _vinculos(estudo: any): { imovel_nucleo_id: number; tipo_imovel: string }[] {
    if (!terrenoReal(estudo)) return [];
    const padrao = estudo.tipo_empreendimento === 'loteamento' ? 'gleba' : 'lote';
    return (estudo.imoveis ?? []).map((v: any) => ({ ...v, tipo_imovel: v.tipo_imovel ?? padrao }));
  }

  private _nomeDoTerreno(tipo: string, id: unknown): string {
    const lido = this.imoveis.get(chaveTerreno(tipo, id));
    return lido && lido.situacao !== 'falhou' ? lido.rotulo : `${tipo} nº ${Number(id)}`;
  }

  /** Aprovados cujos números não chegaram: enquanto houver um, todo total é parcial. */
  private get _semNumeros(): EstudoCarregado[] {
    const ids = new Set(this.consolidado?.foraDaSoma.filter((e) => e.motivo === 'sem_calculo').map((e) => e.id));
    return (this.dados?.estudos ?? []).filter((e) => ids.has(e.estudo.id));
  }

  /** Só dos estudos cujo fluxo está na tabela. */
  private get _saldoEmAberto(): number {
    const noFluxo = new Set(this.consolidado?.estudosNoFluxo.map((e) => e.id));
    return (this.dados?.estudos ?? []).reduce((s, e) => s + (noFluxo.has(e.estudo.id) ? e.saldoEmAberto : 0), 0);
  }

  render(): TemplateResult {
    const voltar = html`
      <urbi-botao-voltar slot="voltar" rotulo="Voltar às Empresas"
        @urbi:voltar=${() => urbiVerso.navegarSub('/empresas')}></urbi-botao-voltar>`;
    const tentar = () => this._carregar();
    if (!this.dados || !this.consolidado || this.inexistente) {
      return html`
        <urbi-shell-page dashboard titulo="Empresa">${voltar}
          ${this.inexistente ? html`<urbi-estado-vazio icone="fa-solid fa-building" mensagem="Empresa não encontrada."></urbi-estado-vazio>`
            : this.carregando ? html`<urbi-loading mensagem="Calculando os estudos da Empresa..."></urbi-loading>`
              : this.falha ? avisoLeitura(this.falha, tentar) : nothing}
        </urbi-shell-page>`;
    }
    const r = this.consolidado;
    const comFluxo = r.estudosNoFluxo.length > 0;
    return html`
      <urbi-shell-page dashboard .titulo=${this.dados.nome} .subtitulo=${this.dados.empresa.descricao ?? ''}>
        ${voltar}
        <urbi-grid class="blocos" sem-expandir min="100%" gap="16px">
          ${this.falha ? avisoLeitura(this.falha, tentar, LEITURA_ANTERIOR) : nothing}
          ${this._renderSemNumeros(tentar)}
          ${fileiraKpis(this._kpis(r))}
          ${this._renderAvisos(r)}
          ${comFluxo ? html`
            <urbi-card titulo="Linha do tempo dos estudos">${linhaDoTempo(r)}</urbi-card>
            <urbi-card titulo=${`Caixa mensal por estudo, antes do funding${this._sufixo}`}>${graficoCaixaEmpresa(r, this.larguraGrafico)}</urbi-card>
            <urbi-card titulo=${`Fluxo de caixa consolidado${this._sufixo}`}>${this._renderTabela(r)}</urbi-card>` : nothing}
          <urbi-card titulo="Estudos da Empresa">${this._renderEstudos(r)}</urbi-card>
        </urbi-grid>
      </urbi-shell-page>`;
  }

  /** O que marca um total a que falta estudo. */
  private get _sufixo(): string {
    return this._semNumeros.length > 0 ? ' (parcial)' : '';
  }

  private _kpis(r: EmpresaConsolidada): KpiFileira[] {
    // Com "(parcial)", o rótulo da exposição encurta: ele ocupa uma linha só do cartão.
    const t = r.totais;
    const somados = r.estudosNoFluxo.length + r.foraDoFluxoMensal.length;
    const faltam = this._semNumeros;
    const semSoma = faltam.length > 0 ? 'Os números dos estudos aprovados não puderam ser calculados.' : 'Nenhum estudo aprovado entra na soma.';
    const parcial = faltam.length > 0 ? ` Parcial: sem ${lista(faltam.map((e) => e.estudo.nome))}.` : '';
    const reais = (chave: string, rotulo: string, v: number, dica: string, variante: KpiFileira['variante'] = ''): KpiFileira => (somados === 0
      ? { chave, rotulo: rotulo + this._sufixo, valor: SEM_VALOR, title: semSoma }
      : { chave, rotulo: rotulo + this._sufixo, valor: fmtR$Kpi(v), variante, title: `${fmtR$(v)}. ${dica}${parcial}` });
    const exp = t.exposicaoMaxima;
    const comFluxo = r.estudosNoFluxo.length > 0;
    const semFluxo = 'Nenhum estudo Avançado aprovado entra no fluxo mensal.';
    const visiveis = this.dados!.estudos.filter((e) => e.estudo.status === 'aprovado').length;
    const todos = Math.max(visiveis, Number(this.dados!.empresa.estudos_aprovados) || 0);
    return [
      reais('vgv', 'VGV', t.vgv, 'Soma do VGV da Proforma de cada estudo aprovado.'),
      reais('custo', 'Custo', t.custo, 'Soma do custo total da Proforma de cada estudo aprovado.'),
      reais('resultado', 'Resultado', t.resultado, 'Soma do resultado da Proforma de cada estudo aprovado, antes do funding.',
        Math.abs(t.resultado) < 0.5 ? '' : t.resultado > 0 ? 'sucesso' : 'erro'),
      comFluxo ? reais('exposicao', this._sufixo ? 'Exposição' : 'Exposição máxima', Math.abs(exp.valor), 'Pior saldo do caixa somado de todos os estudos, antes do funding.')
        : { chave: 'exposicao', rotulo: 'Exposição máxima', valor: SEM_VALOR, title: semFluxo },
      {
        chave: 'exposicao-mes', rotulo: this._sufixo ? 'Mês (parcial)' : 'Mês da exposição', valor: exp.data ?? SEM_VALOR,
        title: comFluxo ? 'O mês em que o caixa somado dos estudos fica mais negativo, antes do funding.' : semFluxo,
      },
      {
        chave: 'aprovados', rotulo: 'Aprovados', valor: visiveis === todos ? String(todos) : `${visiveis} de ${todos}`,
        title: visiveis === todos ? 'Só eles entram na soma.' : todos === 1 ? 'Você não acessa o único estudo aprovado desta Empresa.' : `Você acessa ${visiveis} dos ${todos} estudos aprovados desta Empresa.`,
      },
    ];
  }

  /** Os estudos que faltam na soma por falha, sempre pelo nome. */
  private _renderSemNumeros(tentar: () => unknown): TemplateResult | typeof nothing {
    const faltam = this._semNumeros;
    if (faltam.length === 0) return nothing;
    const nome = (e: EstudoCarregado) => `o estudo “${e.estudo.nome}”`;
    const deLeitura = faltam.filter((e) => e.falha && !e.falha.naConta);
    const deConta = faltam.filter((e) => !deLeitura.includes(e));
    const efeito = 'Os totais, o gráfico e a tabela estão sem ele' + (faltam.length > 1 ? 's' : '') + ': são parciais.';
    return html`
      ${deLeitura.length ? avisoLeitura(
        { oQue: lista(deLeitura.map(nome)), motivo: deLeitura.map((e) => e.falha!.motivo).find(Boolean) ?? '' }, tentar, efeito) : nothing}
      ${deConta.length ? avisoLeitura(falhaNaConta(lista(deConta.map(nome))), tentar, efeito) : nothing}`;
  }

  private _renderAvisos(r: EmpresaConsolidada): TemplateResult {
    const nomes = (motivo: string) => r.foraDaSoma.filter((e) => e.motivo === motivo).map((e) => `“${e.nome}”`);
    const aviso = (chave: string, variante: 'info' | 'alerta', texto: string) => html`<urbi-banner data-aviso=${chave} variante=${variante}>${texto}</urbi-banner>`;
    const preliminares = r.foraDoFluxoMensal.map((e) => `“${e.nome}”`);
    const semData = nomes('sem_data_inicio');
    const semProdutos = nomes('sem_produtos');
    const n = r.foraDaSoma.filter((e) => e.motivo === 'sem_acesso').length;
    const plural = (l: readonly unknown[], um: string, varios: string) => (l.length === 1 ? um : varios);
    return html`
      ${preliminares.length ? aviso('preliminares', 'info', `Só nos totais: ${lista(preliminares)}. ${plural(preliminares, 'É Preliminar e não tem', 'São Preliminares e não têm')} fluxo mensal, então não ${plural(preliminares, 'entra', 'entram')} na exposição, no gráfico nem na tabela.`) : nothing}
      ${semData.length ? aviso('sem-data', 'alerta', `Fora da soma: ${lista(semData)}. ${plural(semData, 'Está aprovado, mas sem', 'Estão aprovados, mas sem')} a data de início do projeto, e sem ela não há onde pôr o fluxo no calendário.`) : nothing}
      ${semProdutos.length ? aviso('sem-produtos', 'alerta', `Fora da soma: ${lista(semProdutos)}. ${plural(semProdutos, 'Está aprovado, mas não tem', 'Estão aprovados, mas não têm')} produto com preço.`) : nothing}
      ${n > 0 ? aviso('sem-acesso', 'info', `${n === 1 ? '1 estudo desta Empresa não entra' : `${n} estudos desta Empresa não entram`} na sua visão, porque você não ${n === 1 ? 'o' : 'os'} acessa.`) : nothing}
      ${r.terrenosRepetidos.map((t) => aviso('terreno-repetido', 'alerta',
        `O terreno ${this._nomeDoTerreno(t.tipo, t.imovelId)} é citado por mais de um estudo aprovado: ${lista(t.estudos.map((e) => `“${this._nomeDoEstudo(e.id)}”`))}. Se são alternativas para o mesmo terreno, a soma conta ${t.estudos.length === 2 ? 'os dois' : 'todos'}.`))}
      ${avisoSaldoEmAberto(this._saldoEmAberto, 'o conjunto dos estudos', 'As linhas de depois do funding da tabela')}
      ${this.falhaTerrenos ? avisoLeitura(this.falhaTerrenos, () => this._carregarTerrenos()) : nothing}`;
  }

  private _nomeDoEstudo(id: unknown): string {
    return this.dados!.estudos.find((e) => Number(e.estudo.id) === Number(id))?.estudo.nome ?? '';
  }

  private _renderTabela(r: EmpresaConsolidada): TemplateResult {
    const linhas = linhasDaEmpresa(r, this.visao);
    const grupos = linhas.filter((l) => !l.pai).map((l) => l.chave);
    const nenhuma = this.abertas.size === 0;
    const alternar = (chave: string) => {
      const novas = new Set(this.abertas);
      if (!novas.delete(chave)) novas.add(chave);
      this.abertas = novas;
    };
    // Verde e vermelho só no caixa: receita e custo já têm a cor da linha. A cor segue o número publicado.
    const sinal = (l: LinhaConsolidada, v: number) => (l.tipo === 'receita' || l.tipo === 'custo' || inteiroExibido(v) === 0 ? '' : v > 0 ? 'pos' : 'neg');
    const classe = (l: LinhaConsolidada) => [l.pai ? 'item' : l.tipo === 'fluxo' || l.tipo === 'acumulado' ? 'resultado' : 'grupo',
      l.tipo === 'receita' || l.tipo === 'custo' ? l.tipo : ''].join(' ').trim();
    return html`
      ${controlesFluxo({
        tudoRecolhido: nenhuma, onToggleTudo: () => { this.abertas = new Set(nenhuma ? grupos : []); },
        visao: this.visao, onVisao: (v) => { this.visao = v; }, fases: [], faseFiltro: '', onFase: () => {},
        extra: html`<urbi-botao class="exportar-csv" variante="secundario" pequeno icone="fa-solid fa-file-csv" @click=${this._csv}>CSV</urbi-botao>`,
      })}
      <div class="fx-wrap">
        <table class="fx" aria-label="Fluxo de caixa consolidado">
          <thead><tr><th class="c1" scope="col">Linha</th><th class="c4" scope="col">Total</th>${r[this.visao].rotulos.map((m) => html`<th scope="col">${m}</th>`)}</tr></thead>
          <tbody>
            ${linhas.filter((l) => !l.pai || this.abertas.has(l.pai)).map((l) => html`
              <tr class=${classe(l)} data-linha=${l.chave}>
                <td class="c1" title=${l.nome}>${l.pai ? l.nome : html`
                  <button class="toggle" type="button" aria-expanded=${this.abertas.has(l.chave) ? 'true' : 'false'} @click=${() => alternar(l.chave)}>
                    <urbi-icone class="seta" classe=${this.abertas.has(l.chave) ? 'fa-solid fa-caret-down' : 'fa-solid fa-caret-right'}></urbi-icone>${l.nome}</button>`}</td>
                <td class="c4 num ${sinal(l, l.total ?? 0)}">${celulaConsolidada(l.total, l.tipo, true)}</td>
                ${l.valores.map((v) => html`<td class="num ${sinal(l, v)}">${celulaConsolidada(v, l.tipo, true)}</td>`)}
              </tr>`)}
          </tbody>
        </table>
      </div>`;
  }

  private _csv = () => {
    const faltam = this._semNumeros;
    if (faltam.length > 0) {
      urbiVerso.notificar(`O arquivo sairia sem ${lista(faltam.map((e) => `“${e.estudo.nome}”`))}. Use “Tentar de novo” antes de exportar.`, 'alerta');
      return;
    }
    const nome = nomeArquivoDoEstudo({ nome: this.dados!.nome });
    baixar(`${nome}_fluxo-consolidado-${this.visao}.csv`, csvEmpresa(this.consolidado!, this.visao, {
      empresa: this.dados!.nome, semAcesso: this.dados!.semAcesso, saldoEmAberto: this._saldoEmAberto,
    }), 'text/csv;charset=utf-8');
    urbiVerso.notificar('CSV do fluxo consolidado exportado.', 'sucesso');
  };

  private _renderEstudos(r: EmpresaConsolidada): TemplateResult {
    const estudos = this.dados!.estudos;
    if (estudos.length === 0) {
      return html`<urbi-estado-vazio icone="fa-solid fa-folder-open"
        mensagem=${this.dados!.semAcesso > 0 ? 'Você não acessa nenhum estudo desta Empresa.' : 'Nenhum estudo nesta Empresa.'}
        submensagem=${this.dados!.semAcesso > 0 ? '' : 'Escolha a Empresa no cabeçalho de cada estudo.'}></urbi-estado-vazio>`;
    }
    const soTotais = new Set(r.foraDoFluxoMensal.map((e) => e.id));
    const noFluxo = new Set(r.estudosNoFluxo.map((e) => e.id));
    // Sem `colapsarMobile`: numa coluna só, ele põe as outras lado a lado no celular, e o nome sai cortado.
    const colunas = [
      {
        id: 'nome', label: 'Estudo',
        // O botão de texto tem 4px de respiro por dentro: a margem o alinha ao cabeçalho e às outras linhas.
        render: (e: any) => html`<div style="margin-inline-start:-4px"><urbi-botao variante="texto" pequeno href=${urbiVerso.href(`/detalhe/${e.id}`)} title=${e.nome}>${e.nome}</urbi-botao></div>`,
      },
      { id: 'tipo', label: 'Tipo', valor: (e: any) => `${TIPO_LABEL[e.tipo_empreendimento] ?? SEM_VALOR} · ${NIVEL_LABEL[e.nivel_analise] ?? 'Preliminar'}` },
      { id: 'status', label: 'Status', render: (e: any) => html`<urbi-badge cor=${COR_STATUS[e.status] ?? 'padrao'}>${STATUS_LABEL[e.status] ?? e.status}</urbi-badge>` },
      { id: 'terreno', label: 'Terreno e situação', render: (e: any) => this._celulaTerreno(e) },
      {
        id: 'soma', label: 'No consolidado',
        render: (e: any) => (noFluxo.has(e.id) ? html`<span data-soma="sim">Soma</span>`
          : soTotais.has(e.id) ? html`<span data-soma="totais">Só nos totais</span>`
            : html`<urbi-badge data-soma="nao" cor="padrao">Não soma</urbi-badge>`),
      },
    ];
    return html`<urbi-tabela responsivo="multiline" .colunas=${colunas} .linhas=${estudos.map((e) => e.estudo)}></urbi-tabela>`;
  }

  private _celulaTerreno(estudo: any): TemplateResult {
    if (!terrenoReal(estudo)) return html`<span>${estudo.terreno_manual_nome ? `${estudo.terreno_manual_nome} (digitado)` : SEM_VALOR}</span>`;
    const vinculos = this._vinculos(estudo);
    if (vinculos.length === 0) return html`<span>${SEM_VALOR}</span>`;
    const resto = vinculos.slice(TERRENOS_NA_LISTA);
    return html`
      ${vinculos.slice(0, TERRENOS_NA_LISTA).map((v) => html`
        <urbi-linha quebrar data-terreno=${chaveTerreno(v.tipo_imovel, v.imovel_nucleo_id)}>
          <span>${this._nomeDoTerreno(v.tipo_imovel, v.imovel_nucleo_id)}</span>${seloSituacao(situacaoDe(this.situacoes, v.tipo_imovel, v.imovel_nucleo_id))}</urbi-linha>`)}
      ${resto.length ? html`<urbi-prosa papel="dica" title=${resto.map((v) => this._nomeDoTerreno(v.tipo_imovel, v.imovel_nucleo_id)).join(', ')}>e mais ${resto.length}</urbi-prosa>` : nothing}`;
  }
}

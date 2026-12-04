import type OrquestradorEquipe from "../models/classes/abstracts/orquestradorEquipe.ts";
import type { ResultadoOrquestracao } from "../models/classes/abstracts/orquestradorEquipe.ts";
import type BarramentoEventos from "../models/classes/concretes/barramentoEventos.ts";
import CalculadorCompatibilidade from "../models/classes/concretes/calculadorCompatibilidade.ts";
import { criarEstrategia } from "../models/classes/concretes/estrategias.ts";
import EstrategiaComCache, { type ArmazenamentoRankings } from "../models/classes/concretes/estrategiaComCache.ts";
import EventoRecomendacao from "../models/classes/concretes/eventoRecomendacao.ts";
import GeradorRelatorio from "../models/classes/concretes/geradorRelatorio.ts";
import MembroEquipe from "../models/classes/concretes/membroEquipe.ts";
import type Profissional from "../models/classes/concretes/profissional.ts";
import Projeto from "../models/classes/concretes/projeto.ts";
import type { AcoesEquipe } from "../models/classes/concretes/reatorConvites.ts";
import ValidadorConsistencia from "../models/classes/concretes/validadorConsistencia.ts";
import type { Candidato } from "../models/interfaces/recomendacaoStrategy.ts";
import type { Papel } from "../models/enums/papel.ts";
import { StatusConvite, StatusProjeto, StatusRecomendacao } from "../models/enums/status.ts";
import { ErroDominio } from "../models/erros.ts";
import type { NovoProfissional, ProfissionalRepositorio } from "../repositorios/profissionalRepositorio.ts";
import {
  STATUS_ATIVOS,
  type NovoProjeto,
  type ProjetoRepositorio,
} from "../repositorios/projetoRepositorio.ts";

export interface ItemEquipe {
  papel: Papel;
  recomendacaoId: number;
  conviteId: number;
  score: number;
  profissional: { id: number; nome: string; precoMedio: number; local: string };
}

export interface Sugestao {
  ordem: number;
  equipe: { papel: Papel; score: number; profissional: { id: number; nome: string; precoMedio: number; local: string } }[];
  custoTotal: number;
  compatibilidade: number;
}

export interface ResultadoRecomendacao {
  projetoId: number;
  estrategia: string;
  parametros: Record<string, number>;
  parcial: boolean;
  aviso?: string;
  equipe: ItemEquipe[];
  compatibilidade: number;
  sugestoes: Sugestao[];
  alternativas: Partial<Record<Papel, { id: number; nome: string; score: number }[]>>;
  papeisSemCandidato: Papel[];
}

export interface OpcoesSistema {
  ttlCacheMs?: number;
  maxSugestoes?: number;
}

const resumo = (p: Profissional) => ({ id: p.id, nome: p.nome, precoMedio: p.precoMedio, local: p.local });

export default class SistemaRecomendacao implements AcoesEquipe {
  private readonly profissionais: ProfissionalRepositorio;
  private readonly projetos: ProjetoRepositorio;
  private readonly barramento: BarramentoEventos;
  private readonly orquestrador: OrquestradorEquipe;
  private readonly ttlCacheMs: number;
  private readonly maxSugestoes: number;
  private cache: { lista: Profissional[]; em: number } | undefined;
  private carregando: Promise<Profissional[]> | undefined;
  private readonly rankings: ArmazenamentoRankings = new WeakMap();

  constructor(
    profissionais: ProfissionalRepositorio,
    projetos: ProjetoRepositorio,
    barramento: BarramentoEventos,
    orquestrador: OrquestradorEquipe,
    opcoes: OpcoesSistema = {},
  ) {
    this.profissionais = profissionais;
    this.projetos = projetos;
    this.barramento = barramento;
    this.orquestrador = orquestrador;
    this.ttlCacheMs = opcoes.ttlCacheMs ?? 30_000;
    this.maxSugestoes = opcoes.maxSugestoes ?? 3;
  }

  public async cadastrarProfissional(dados: NovoProfissional): Promise<Profissional> {
    const profissional = await this.profissionais.criar(dados);
    this.cache = undefined;
    this.publicar("Profissional Cadastrado", { profissionalId: profissional.id }, "cadastro");
    return profissional;
  }

  public async listarProfissionais(): Promise<Profissional[]> {
    return this.profissionais.listar();
  }

  public async recomendar(dados: NovoProjeto): Promise<ResultadoRecomendacao> {
    criarEstrategia(dados.estrategia, dados.parametros);
    this.orquestrador.validar(this.montarProjeto(0, dados));

    const projeto = await this.projetos.criar(dados);
    this.publicar(
      "Projeto Recebido",
      {
        projetoId: projeto.id,
        estrategia: projeto.estrategia,
        parametros: projeto.parametros,
        orcamento: projeto.orcamento,
      },
      "produtor",
    );
    return this.gerar(projeto);
  }

  public async substituir(projetoId: number, papel: Papel): Promise<ResultadoRecomendacao> {
    const projeto = await this.obterProjetoAberto(projetoId);
    if (!projeto.papeis.some((p) => p.papel === papel)) {
      throw new ErroDominio(`O papel ${papel} nao faz parte do projeto`, 400);
    }

    const ativas = await this.projetos.listarRecomendacoes(projetoId, STATUS_ATIVOS);
    const substituidos = ativas.filter((r) => r.papel === papel);
    for (const rec of substituidos) await this.projetos.rejeitarRecomendacao(rec.id);

    const excluidos = new Set<number>([
      ...(await this.projetos.profissionaisJaRecomendados(projetoId, papel)),
      ...ativas.filter((r) => r.papel !== papel).map((r) => r.profissionalId),
    ]);

    const resultado = await this.gerar(projeto, [papel], excluidos);
    this.publicar(
      "Membro Substituido",
      {
        projetoId,
        papel,
        substituidos: substituidos.map((r) => r.profissionalId),
        novo: resultado.equipe[0]?.profissional.id ?? null,
      },
      "produtor",
    );
    return resultado;
  }

  public async reavaliar(
    projetoId: number,
    alteracoes: { orcamento?: number; prazo?: Date },
  ): Promise<ResultadoRecomendacao> {
    if (alteracoes.orcamento === undefined && alteracoes.prazo === undefined) {
      throw new ErroDominio("Informe orcamento e/ou prazo para a reavaliacao", 400);
    }
    const projeto = await this.obterProjetoAberto(projetoId);
    projeto.solicitarReavaliacao(alteracoes.orcamento, alteracoes.prazo);
    this.orquestrador.validar(projeto);

    await this.projetos.atualizar(projetoId, alteracoes);
    const ativas = await this.projetos.listarRecomendacoes(projetoId, STATUS_ATIVOS);
    for (const rec of ativas) await this.projetos.rejeitarRecomendacao(rec.id);

    this.publicar(
      "Reavaliacao Solicitada",
      { projetoId, orcamento: projeto.orcamento, prazo: projeto.prazo },
      "produtor",
    );
    return this.gerar(projeto);
  }

  public async responderConvite(conviteId: number, aceito: boolean) {
    const convite = await this.projetos.buscarConvite(conviteId);
    if (!convite) throw new ErroDominio("Convite nao encontrado", 404);
    if (convite.status !== StatusConvite.PENDENTE) {
      throw new ErroDominio(`Convite ja respondido ou cancelado (${convite.status})`, 409);
    }
    const projeto = await this.obterProjetoAberto(convite.projetoId);

    await this.projetos.responderConvite(conviteId, aceito);
    this.publicar(
      aceito ? "Convite Aceito" : "Convite Recusado",
      { conviteId, projetoId: convite.projetoId, papel: convite.papel, profissionalId: convite.profissionalId },
      "profissional",
    );
    await this.barramento.aguardar();

    if (!aceito) {
      const sugeridas = await this.projetos.listarRecomendacoes(convite.projetoId, [StatusRecomendacao.SUGERIDA]);
      const nova = sugeridas.filter((r) => r.papel === convite.papel).at(-1);
      const [profissional] = nova ? await this.profissionais.buscarPorIds([nova.profissionalId]) : [];
      return {
        conviteId,
        status: StatusConvite.RECUSADO,
        substituicao: {
          papel: convite.papel,
          semCandidato: !nova,
          novoMembro:
            nova && profissional
              ? { conviteId: nova.conviteId, score: Number(nova.score.toFixed(4)), profissional: resumo(profissional) }
              : null,
        },
      };
    }

    const aceitas = await this.projetos.listarRecomendacoes(convite.projetoId, [StatusRecomendacao.ACEITA]);
    const equipeCompleta = projeto.papeis.every((p) => aceitas.some((r) => r.papel === p.papel));
    return { conviteId, status: StatusConvite.ACEITO, equipeCompleta };
  }

  public async reporMembro(projetoId: number, papel: Papel): Promise<void> {
    await this.substituir(projetoId, papel);
  }

  public async avaliarConsenso(projetoId: number): Promise<void> {
    const projeto = await this.obterProjeto(projetoId);
    const aceitas = await this.projetos.listarRecomendacoes(projetoId, [StatusRecomendacao.ACEITA]);
    if (projeto.papeis.every((p) => aceitas.some((r) => r.papel === p.papel))) {
      this.publicar("Equipe Consensual", { projetoId }, "recomendacao");
    }
  }

  public async finalizar(projetoId: number) {
    const projeto = await this.obterProjetoAberto(projetoId);
    const aceitas = await this.projetos.listarRecomendacoes(projetoId, [StatusRecomendacao.ACEITA]);
    const profissionais = await this.profissionais.buscarPorIds(aceitas.map((r) => r.profissionalId));

    for (const rec of aceitas) {
      const profissional = profissionais.find((p) => p.id === rec.profissionalId);
      if (profissional) projeto.aceitarRecomendacao(rec.papel, profissional, rec.score);
    }

    const validacao = projeto.aceitar(new ValidadorConsistencia());
    if (!validacao.valido) {
      throw new ErroDominio("Equipe incompleta ou inconsistente", 409, validacao.erros);
    }

    const membros = projeto.equipe.membros.map((m) => ({ profissionalId: m.profissional.id, papel: m.papel }));
    await this.projetos.salvarEquipe(projetoId, membros);
    this.cache = undefined;

    this.publicar(
      "Equipe Finalizada",
      { projetoId, equipe: membros, destinos: ["gerenciamento-projetos", "processamento-financeiro"] },
      "recomendacao",
    );
    return { projetoId, status: StatusProjeto.FINALIZADO, equipe: membros };
  }

  public async relatorio(projetoId: number) {
    const projeto = await this.obterProjeto(projetoId);
    const ativas = await this.projetos.listarRecomendacoes(projetoId, STATUS_ATIVOS);
    const profissionais = await this.profissionais.buscarPorIds(ativas.map((r) => r.profissionalId));

    for (const rec of ativas) {
      const profissional = profissionais.find((p) => p.id === rec.profissionalId);
      if (profissional) {
        const confirmado = rec.status === StatusRecomendacao.ACEITA;
        projeto.equipe.membros.push(new MembroEquipe(rec.papel, confirmado, profissional, rec.score));
      }
    }

    return {
      status: projeto.status,
      validacao: projeto.aceitar(new ValidadorConsistencia()),
      compatibilidade: projeto.aceitar(new CalculadorCompatibilidade()),
      relatorio: projeto.aceitar(new GeradorRelatorio()),
    };
  }

  public async metricasProjeto(projetoId: number) {
    const projeto = await this.obterProjeto(projetoId);
    const todas = await this.projetos.listarRecomendacoes(projetoId);

    const porPapel = projeto.papeis.map(({ papel }) => {
      const doPapel = todas.filter((r) => r.papel === papel).sort((a, b) => a.id - b.id);
      return {
        papel,
        tentativas: doPapel.length,
        primeiraSugestao: doPapel[0]?.status ?? null,
        aceita: doPapel.some((r) => r.status === StatusRecomendacao.ACEITA),
      };
    });

    const decididas = porPapel.filter((p) => p.primeiraSugestao && p.primeiraSugestao !== StatusRecomendacao.SUGERIDA);
    const acertos = decididas.filter((p) => p.primeiraSugestao === StatusRecomendacao.ACEITA).length;
    const aceitas = todas.filter((r) => r.status === StatusRecomendacao.ACEITA).length;
    const rejeitadas = todas.filter((r) => r.status === StatusRecomendacao.REJEITADA).length;

    return {
      projetoId,
      estrategia: projeto.estrategia,
      parametros: projeto.parametros,
      recomendacoes: todas.length,
      aceitas,
      rejeitadas,
      taxaAceitacao: aceitas + rejeitadas === 0 ? null : Number((aceitas / (aceitas + rejeitadas)).toFixed(4)),
      precisaoPrimeiraSugestao: decididas.length === 0 ? null : Number((acertos / decididas.length).toFixed(4)),
      porPapel,
    };
  }

  public async metricasEstrategias() {
    const metricas = await this.projetos.metricasPorEstrategia();
    return metricas.map((m) => ({
      ...m,
      taxaAceitacao: m.aceitas + m.rejeitadas === 0 ? null : Number((m.aceitas / (m.aceitas + m.rejeitadas)).toFixed(4)),
    }));
  }

  private async gerar(
    projeto: Projeto,
    papeis?: readonly Papel[],
    excluidos: Set<number> = new Set(),
  ): Promise<ResultadoRecomendacao> {
    const carregado = await this.carregarProfissionais();
    const disponiveis = excluidos.size === 0 ? carregado.lista : carregado.lista.filter((p) => !excluidos.has(p.id));
    let parcial = carregado.parcial;
    const avisos: string[] = carregado.aviso ? [carregado.aviso] : [];

    let estrategia = criarEstrategia(projeto.estrategia, projeto.parametros);
    let orquestracao: ResultadoOrquestracao;
    try {
      const comCache = new EstrategiaComCache(estrategia, this.rankings, projeto.parametros);
      orquestracao = this.orquestrador.orquestrar(projeto, disponiveis, comCache, papeis);
    } catch (erro) {
      if (erro instanceof ErroDominio) throw erro;
      this.publicar("Fallback Estrategia", { projetoId: projeto.id, erro: String(erro) }, "sistema");
      estrategia = criarEstrategia("cosseno");
      const comCache = new EstrategiaComCache(estrategia, this.rankings, {});
      orquestracao = this.orquestrador.orquestrar(projeto, disponiveis, comCache, papeis);
      parcial = true;
      avisos.push(`Estrategia ${projeto.estrategia} falhou: usando cosseno como fallback`);
    }
    const { recomendacoes, equipe } = orquestracao;

    const resultado: ResultadoRecomendacao = {
      projetoId: projeto.id,
      estrategia: estrategia.nome,
      parametros: projeto.parametros,
      parcial,
      equipe: [],
      compatibilidade: 0,
      sugestoes: [],
      alternativas: {},
      papeisSemCandidato: [],
    };
    if (avisos.length > 0) resultado.aviso = avisos.join("; ");

    const escolhas: { papel: Papel; candidatos: Candidato[]; escolhido: Candidato }[] = [];
    for (const [papel, candidatos] of recomendacoes) {
      const escolhido = candidatos[0];
      if (!escolhido) resultado.papeisSemCandidato.push(papel);
      else escolhas.push({ papel, candidatos, escolhido });
    }
    const criadas = await this.projetos.criarRecomendacoes(
      projeto.id,
      escolhas.map((e) => ({ papel: e.papel, profissionalId: e.escolhido.profissional.id, score: e.escolhido.score })),
    );

    for (const [indice, { papel, candidatos, escolhido }] of escolhas.entries()) {
      const { recomendacaoId, conviteId } = criadas[indice]!;
      resultado.equipe.push({
        papel,
        recomendacaoId,
        conviteId,
        score: Number(escolhido.score.toFixed(4)),
        profissional: resumo(escolhido.profissional),
      });
      resultado.alternativas[papel] = candidatos.slice(1).map((c) => ({
        id: c.profissional.id,
        nome: c.profissional.nome,
        score: Number(c.score.toFixed(4)),
      }));

      this.publicar(
        "Convite Enviado",
        { projetoId: projeto.id, papel, profissionalId: escolhido.profissional.id, conviteId, score: escolhido.score },
        "recomendacao",
      );
    }

    resultado.compatibilidade = this.compatibilidade(projeto, equipe.membros);
    if (!papeis) resultado.sugestoes = this.montarSugestoes(projeto, recomendacoes);

    this.publicar(
      "Recomendacao Gerada",
      {
        projetoId: projeto.id,
        estrategia: estrategia.nome,
        parcial,
        papeis: [...recomendacoes.keys()],
        semCandidato: resultado.papeisSemCandidato,
        compatibilidade: resultado.compatibilidade,
      },
      "orquestrador",
    );
    return resultado;
  }

  private montarSugestoes(projeto: Projeto, recomendacoes: Map<Papel, Candidato[]>): Sugestao[] {
    const sugestoes: Sugestao[] = [];
    const vistas = new Set<string>();
    const papeisComCandidato = [...recomendacoes.entries()].filter(([, c]) => c.length > 0);

    for (let i = 0; i < this.maxSugestoes; i++) {
      const usados = new Set<number>();
      const membros: MembroEquipe[] = [];

      for (const [papel, candidatos] of papeisComCandidato) {
        const escolhido = [candidatos[i], ...candidatos].find((c) => c && !usados.has(c.profissional.id));
        if (!escolhido) continue;
        usados.add(escolhido.profissional.id);
        membros.push(new MembroEquipe(papel, false, escolhido.profissional, escolhido.score));
      }

      const chave = membros.map((m) => `${m.papel}:${m.profissional.id}`).sort().join("|");
      if (membros.length === 0 || vistas.has(chave)) continue;
      vistas.add(chave);

      sugestoes.push({
        ordem: sugestoes.length + 1,
        equipe: membros.map((m) => ({
          papel: m.papel,
          score: Number(m.score.toFixed(4)),
          profissional: resumo(m.profissional),
        })),
        custoTotal: membros.reduce((soma, m) => soma + m.profissional.precoMedio, 0),
        compatibilidade: this.compatibilidade(projeto, membros),
      });
    }
    return sugestoes;
  }

  private compatibilidade(projeto: Projeto, membros: MembroEquipe[]): number {
    const copia = this.montarProjeto(projeto.id, {
      genero: projeto.genero,
      duracao: projeto.duracao,
      orcamento: projeto.orcamento,
      prazo: projeto.prazo,
      captacao: projeto.captacao,
      localizacaoDasFilmagens: projeto.localizacaoDasFilmagens,
      papeis: projeto.papeis,
      estrategia: projeto.estrategia,
      parametros: projeto.parametros,
    });
    copia.equipe.membros = membros;
    return copia.aceitar(new CalculadorCompatibilidade());
  }

  private async carregarProfissionais(): Promise<{ lista: Profissional[]; parcial: boolean; aviso?: string }> {
    if (this.cache && Date.now() - this.cache.em < this.ttlCacheMs) {
      return { lista: this.cache.lista, parcial: false };
    }
    try {
      this.carregando ??= this.profissionais.listar().finally(() => {
        this.carregando = undefined;
      });
      const lista = await this.carregando;
      this.cache = { lista, em: Date.now() };
      return { lista, parcial: false };
    } catch (erro) {
      this.publicar("Falha Repositorio Profissionais", { erro: String(erro) }, "sistema");
      const emCache = this.cache?.lista ?? [];
      const aviso =
        emCache.length > 0
          ? "Repositorio de profissionais indisponivel: usando ultimo cadastro em cache"
          : "Repositorio de profissionais indisponivel: recomendacao parcial sem candidatos";
      return { lista: emCache, parcial: true, aviso };
    }
  }

  private async obterProjeto(id: number): Promise<Projeto> {
    const projeto = await this.projetos.buscar(id);
    if (!projeto) throw new ErroDominio("Projeto nao encontrado", 404);
    return projeto;
  }

  private async obterProjetoAberto(id: number): Promise<Projeto> {
    const projeto = await this.obterProjeto(id);
    if (projeto.status === StatusProjeto.FINALIZADO) {
      throw new ErroDominio("Projeto ja finalizado", 409);
    }
    return projeto;
  }

  private montarProjeto(id: number, dados: NovoProjeto): Projeto {
    return new Projeto(
      id,
      dados.genero,
      dados.duracao,
      dados.orcamento,
      dados.prazo,
      dados.captacao,
      dados.localizacaoDasFilmagens,
      dados.papeis,
      dados.estrategia,
      dados.parametros ?? {},
    );
  }

  private publicar(tipo: string, dados: Record<string, unknown>, origem: string): void {
    this.barramento.publicar(new EventoRecomendacao(tipo, dados, origem));
  }
}

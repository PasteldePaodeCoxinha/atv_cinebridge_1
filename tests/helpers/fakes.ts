import AuditoriaRecomendacao from "../../src/models/classes/concretes/auditoriaRecomendacao.ts";
import Avaliacao from "../../src/models/classes/concretes/avaliacao.ts";
import BarramentoEventos from "../../src/models/classes/concretes/barramentoEventos.ts";
import type EventoRecomendacao from "../../src/models/classes/concretes/eventoRecomendacao.ts";
import OrquestradorPadrao from "../../src/models/classes/concretes/orquestradorPadrao.ts";
import Profissional, { type ParticipacaoAnterior } from "../../src/models/classes/concretes/profissional.ts";
import Projeto from "../../src/models/classes/concretes/projeto.ts";
import ReatorConvites from "../../src/models/classes/concretes/reatorConvites.ts";
import { PAPEIS, type Papel } from "../../src/models/enums/papel.ts";
import { StatusConvite, StatusProjeto, StatusRecomendacao } from "../../src/models/enums/status.ts";
import type { Observador } from "../../src/models/interfaces/observador.ts";
import type { AuditoriaRepositorio, RegistroAuditoria } from "../../src/repositorios/auditoriaRepositorio.ts";
import type { NovoProfissional, ProfissionalRepositorio } from "../../src/repositorios/profissionalRepositorio.ts";
import type {
  ConviteRegistro,
  MetricaEstrategia,
  NovaRecomendacao,
  NovoProjeto,
  ProjetoRepositorio,
  RecomendacaoRegistro,
} from "../../src/repositorios/projetoRepositorio.ts";
import SistemaRecomendacao, { type OpcoesSistema } from "../../src/servicos/sistemaRecomendacao.ts";
import { construirApp } from "../../src/app.ts";

export const FUTURO = new Date("2030-06-30T00:00:00Z");

export interface ConfigProfissional {
  id: number;
  nome?: string;
  preco?: number;
  local?: string;
  niveis: Partial<Record<Papel, number>>;
  notas?: number[];
  historico?: ParticipacaoAnterior[];
  disponivelAPartirDe?: Date;
}

export function criarProfissional(c: ConfigProfissional): Profissional {
  return new Profissional(
    c.id,
    c.nome ?? `Profissional ${c.id}`,
    PAPEIS.map((p) => c.niveis[p] ?? 0),
    (c.notas ?? []).map((n) => new Avaliacao(n, "", new Date())),
    c.disponivelAPartirDe ?? new Date("2020-01-01T00:00:00Z"),
    c.preco ?? 1000,
    c.local ?? "Sao Paulo",
    c.historico ?? [],
  );
}

export function criarProjeto(sobrescrever: Partial<NovoProjeto> = {}, id = 1): Projeto {
  const d = dadosProjeto(sobrescrever);
  return new Projeto(
    id,
    d.genero,
    d.duracao,
    d.orcamento,
    d.prazo,
    d.captacao,
    d.localizacaoDasFilmagens,
    d.papeis,
    d.estrategia,
    d.parametros ?? {},
  );
}

export function dadosProjeto(sobrescrever: Partial<NovoProjeto> = {}): NovoProjeto {
  return {
    genero: "drama",
    duracao: 90,
    orcamento: 100000,
    prazo: FUTURO,
    captacao: "ficcao",
    localizacaoDasFilmagens: "Sao Paulo",
    estrategia: "cosseno",
    papeis: [
      { papel: "DIRETOR", peso: 5 },
      { papel: "EDITOR", peso: 3 },
    ],
    ...sobrescrever,
  };
}

export class ProfissionalRepositorioFake implements ProfissionalRepositorio {
  public lista: Profissional[];
  public indisponivel = false;
  public leituras = 0;
  private proximoId: number;

  constructor(lista: Profissional[] = []) {
    this.lista = lista;
    this.proximoId = Math.max(0, ...lista.map((p) => p.id)) + 1;
  }

  async listar(): Promise<Profissional[]> {
    this.leituras++;
    if (this.indisponivel) throw new Error("banco indisponivel");
    return [...this.lista];
  }

  async buscarPorIds(ids: number[]): Promise<Profissional[]> {
    if (this.indisponivel) throw new Error("banco indisponivel");
    return this.lista.filter((p) => ids.includes(p.id));
  }

  async criar(dados: NovoProfissional): Promise<Profissional> {
    const niveis: Partial<Record<Papel, number>> = {};
    for (const c of dados.competencias) niveis[c.papel] = c.nivel;
    const profissional = criarProfissional({
      id: this.proximoId++,
      nome: dados.nome,
      preco: dados.faixaPreco,
      local: dados.localizacao,
      niveis,
      notas: (dados.avaliacoes ?? []).map((a) => a.nota),
      ...(dados.disponivelAPartirDe ? { disponivelAPartirDe: dados.disponivelAPartirDe } : {}),
    });
    this.lista.push(profissional);
    return profissional;
  }

  registrarHistorico(projetoId: number, membros: { profissionalId: number; papel: Papel }[]): void {
    for (const m of membros) {
      this.lista
        .find((p) => p.id === m.profissionalId)
        ?.historico.push({ projetoId, papel: m.papel, data: new Date() });
    }
  }
}

export class AuditoriaRepositorioFake implements AuditoriaRepositorio {
  public registros: RegistroAuditoria[] = [];

  async registrar(evento: EventoRecomendacao): Promise<void> {
    this.registros.push({
      id: this.registros.length + 1,
      tipo: evento.tipo,
      origem: evento.origem,
      dados: evento.dados,
      criadoEm: evento.data,
    });
  }

  async listar(limite = 100): Promise<RegistroAuditoria[]> {
    return [...this.registros].reverse().slice(0, limite);
  }
}

interface ProjetoArmazenado extends NovoProjeto {
  id: number;
  status: string;
}

export class ProjetoRepositorioFake implements ProjetoRepositorio {
  public projetos: ProjetoArmazenado[] = [];
  public recomendacoes: (RecomendacaoRegistro & { projetoId: number })[] = [];
  public convites: ConviteRegistro[] = [];
  public equipes: { projetoId: number; membros: { profissionalId: number; papel: Papel }[] }[] = [];
  private readonly aoSalvarEquipe: ((projetoId: number, m: { profissionalId: number; papel: Papel }[]) => void) | undefined;

  constructor(aoSalvarEquipe?: (projetoId: number, m: { profissionalId: number; papel: Papel }[]) => void) {
    this.aoSalvarEquipe = aoSalvarEquipe;
  }

  async criar(dados: NovoProjeto): Promise<Projeto> {
    const armazenado = { ...dados, id: this.projetos.length + 1, status: StatusProjeto.EM_RECOMENDACAO };
    this.projetos.push(armazenado);
    return (await this.buscar(armazenado.id))!;
  }

  async buscar(id: number): Promise<Projeto | undefined> {
    const p = this.projetos.find((x) => x.id === id);
    if (!p) return undefined;
    const projeto = criarProjeto(p, p.id);
    projeto.status = p.status;
    return projeto;
  }

  async atualizar(id: number, alteracoes: { orcamento?: number; prazo?: Date }): Promise<void> {
    const p = this.projetos.find((x) => x.id === id);
    if (!p) return;
    if (alteracoes.orcamento !== undefined) p.orcamento = alteracoes.orcamento;
    if (alteracoes.prazo !== undefined) p.prazo = alteracoes.prazo;
  }

  async criarRecomendacoes(projetoId: number, itens: NovaRecomendacao[]) {
    return itens.map((i) => this.criarUma(projetoId, i.papel, i.profissionalId, i.score));
  }

  private criarUma(projetoId: number, papel: Papel, profissionalId: number, score: number) {
    const convite: ConviteRegistro = {
      id: this.convites.length + 1,
      projetoId,
      profissionalId,
      papel,
      status: StatusConvite.PENDENTE,
    };
    this.convites.push(convite);
    const rec = {
      id: this.recomendacoes.length + 1,
      projetoId,
      conviteId: convite.id,
      papel,
      profissionalId,
      score,
      status: StatusRecomendacao.SUGERIDA as string,
    };
    this.recomendacoes.push(rec);
    return { recomendacaoId: rec.id, conviteId: convite.id };
  }

  async listarRecomendacoes(projetoId: number, status?: string[]): Promise<RecomendacaoRegistro[]> {
    return this.recomendacoes
      .filter((r) => r.projetoId === projetoId && (!status || status.includes(r.status)))
      .map(({ projetoId: _ignorado, ...resto }) => resto);
  }

  async profissionaisJaRecomendados(projetoId: number, papel: Papel): Promise<number[]> {
    return this.recomendacoes.filter((r) => r.projetoId === projetoId && r.papel === papel).map((r) => r.profissionalId);
  }

  async rejeitarRecomendacao(recomendacaoId: number): Promise<void> {
    const rec = this.recomendacoes.find((r) => r.id === recomendacaoId);
    if (!rec) return;
    rec.status = StatusRecomendacao.REJEITADA;
    const convite = this.convites.find((c) => c.id === rec.conviteId);
    if (convite && convite.status === StatusConvite.PENDENTE) convite.status = StatusConvite.CANCELADO;
  }

  async buscarConvite(id: number): Promise<ConviteRegistro | undefined> {
    return this.convites.find((c) => c.id === id);
  }

  async responderConvite(conviteId: number, aceito: boolean): Promise<void> {
    const convite = this.convites.find((c) => c.id === conviteId);
    if (convite) convite.status = aceito ? StatusConvite.ACEITO : StatusConvite.RECUSADO;
    const rec = this.recomendacoes.find((r) => r.conviteId === conviteId);
    if (rec) rec.status = aceito ? StatusRecomendacao.ACEITA : StatusRecomendacao.REJEITADA;
  }

  async salvarEquipe(projetoId: number, membros: { profissionalId: number; papel: Papel }[]): Promise<void> {
    this.equipes.push({ projetoId, membros });
    const p = this.projetos.find((x) => x.id === projetoId);
    if (p) p.status = StatusProjeto.FINALIZADO;
    this.aoSalvarEquipe?.(projetoId, membros);
  }

  async metricasPorEstrategia(): Promise<MetricaEstrategia[]> {
    const mapa = new Map<string, MetricaEstrategia>();
    for (const r of this.recomendacoes) {
      const estrategia = this.projetos.find((p) => p.id === r.projetoId)?.estrategia ?? "?";
      const m = mapa.get(estrategia) ?? { estrategia, recomendacoes: 0, aceitas: 0, rejeitadas: 0, pendentes: 0 };
      m.recomendacoes++;
      if (r.status === StatusRecomendacao.ACEITA) m.aceitas++;
      else if (r.status === StatusRecomendacao.REJEITADA) m.rejeitadas++;
      else m.pendentes++;
      mapa.set(estrategia, m);
    }
    return [...mapa.values()];
  }
}

export class ObservadorGravador implements Observador {
  public eventos: EventoRecomendacao[] = [];
  atualizar(evento: EventoRecomendacao): void {
    this.eventos.push(evento);
  }
  tipos(): string[] {
    return this.eventos.map((e) => e.tipo);
  }
}

export function montarSistema(
  profissionais: Profissional[],
  opcoes: OpcoesSistema = {},
  orquestrador: OrquestradorPadrao = new OrquestradorPadrao(),
) {
  const repoProfissionais = new ProfissionalRepositorioFake(profissionais);
  const repoProjetos = new ProjetoRepositorioFake((id, m) => repoProfissionais.registrarHistorico(id, m));
  const auditoria = new AuditoriaRepositorioFake();
  const barramento = new BarramentoEventos();
  const gravador = new ObservadorGravador();
  barramento.inscrever(gravador);
  barramento.inscrever(new AuditoriaRecomendacao(auditoria));
  const sistema = new SistemaRecomendacao(repoProfissionais, repoProjetos, barramento, orquestrador, opcoes);
  barramento.inscrever(new ReatorConvites(sistema));
  const app = construirApp({ sistema, auditoria }, false);
  return { sistema, app, barramento, gravador, repoProfissionais, repoProjetos, auditoria };
}

export function cadastroPadrao(): Profissional[] {
  return [
    criarProfissional({ id: 1, nome: "Dir Top", preco: 20000, niveis: { DIRETOR: 9 }, notas: [5, 5, 4] }),
    criarProfissional({ id: 2, nome: "Dir Medio", preco: 12000, niveis: { DIRETOR: 6 }, notas: [4, 3] }),
    criarProfissional({ id: 3, nome: "Dir Barato", preco: 6000, niveis: { DIRETOR: 4 }, notas: [3] }),
    criarProfissional({ id: 4, nome: "Ed Top", preco: 9000, niveis: { EDITOR: 9 }, notas: [5, 5] }),
    criarProfissional({ id: 5, nome: "Ed Medio", preco: 6000, niveis: { EDITOR: 6 }, notas: [4] }),
    criarProfissional({ id: 6, nome: "Ed Barato", preco: 3000, niveis: { EDITOR: 5 }, notas: [3, 3] }),
  ];
}

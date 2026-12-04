import { and, count, eq, inArray } from "drizzle-orm";
import type { Banco } from "../db/client.ts";
import {
  conviteTable,
  equipeTable,
  historicoProfissionalProjetoTable,
  membroEquipeTable,
  papeisProjetoTable,
  projetoTable,
  recomendacaoTable,
} from "../db/schema.ts";
import Projeto, { type PapelPeso } from "../models/classes/concretes/projeto.ts";
import type { Papel } from "../models/enums/papel.ts";
import { StatusConvite, StatusProjeto, StatusRecomendacao } from "../models/enums/status.ts";

export interface NovoProjeto {
  genero: string;
  duracao: number;
  orcamento: number;
  prazo: Date;
  captacao: string;
  localizacaoDasFilmagens: string;
  papeis: PapelPeso[];
  estrategia: string;
  parametros?: Record<string, number>;
}

export interface RecomendacaoRegistro {
  id: number;
  conviteId: number | null;
  papel: Papel;
  profissionalId: number;
  score: number;
  status: string;
}

export interface ConviteRegistro {
  id: number;
  projetoId: number;
  profissionalId: number;
  papel: Papel;
  status: string;
}

export interface NovaRecomendacao {
  papel: Papel;
  profissionalId: number;
  score: number;
}

export interface RecomendacaoCriada {
  recomendacaoId: number;
  conviteId: number;
}

export interface MetricaEstrategia {
  estrategia: string;
  recomendacoes: number;
  aceitas: number;
  rejeitadas: number;
  pendentes: number;
}

export interface ProjetoRepositorio {
  criar(dados: NovoProjeto): Promise<Projeto>;
  buscar(id: number): Promise<Projeto | undefined>;
  atualizar(id: number, alteracoes: { orcamento?: number; prazo?: Date }): Promise<void>;
  criarRecomendacoes(projetoId: number, itens: NovaRecomendacao[]): Promise<RecomendacaoCriada[]>;
  listarRecomendacoes(projetoId: number, status?: string[]): Promise<RecomendacaoRegistro[]>;
  profissionaisJaRecomendados(projetoId: number, papel: Papel): Promise<number[]>;
  rejeitarRecomendacao(recomendacaoId: number): Promise<void>;
  buscarConvite(id: number): Promise<ConviteRegistro | undefined>;
  responderConvite(conviteId: number, aceito: boolean): Promise<void>;
  salvarEquipe(projetoId: number, membros: { profissionalId: number; papel: Papel }[]): Promise<void>;
  metricasPorEstrategia(): Promise<MetricaEstrategia[]>;
}

export const STATUS_ATIVOS: string[] = [StatusRecomendacao.SUGERIDA, StatusRecomendacao.ACEITA];

export class ProjetoRepositorioDrizzle implements ProjetoRepositorio {
  private readonly db: Banco;

  constructor(db: Banco) {
    this.db = db;
  }

  async criar(dados: NovoProjeto): Promise<Projeto> {
    const id = await this.db.transaction(async (tx) => {
      const [criado] = await tx
        .insert(projetoTable)
        .values({
          genero: dados.genero,
          duracao: dados.duracao,
          orcamento: dados.orcamento,
          captacao: dados.captacao,
          localizacaoFilmagens: dados.localizacaoDasFilmagens,
          prazo: dados.prazo,
          estrategia: dados.estrategia,
          parametros: dados.parametros ?? {},
        })
        .returning({ id: projetoTable.id });
      if (!criado) throw new Error("falha ao inserir projeto");

      await tx.insert(papeisProjetoTable).values(
        dados.papeis.map((p) => ({ projetoId: criado.id, papelProjeto: p.papel, peso: p.peso })),
      );
      return criado.id;
    });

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

  async buscar(id: number): Promise<Projeto | undefined> {
    const [linha] = await this.db.select().from(projetoTable).where(eq(projetoTable.id, id));
    if (!linha) return undefined;

    const papeis = await this.db
      .select()
      .from(papeisProjetoTable)
      .where(eq(papeisProjetoTable.projetoId, id))
      .orderBy(papeisProjetoTable.id);
    
    const projeto = new Projeto(
      linha.id,
      linha.genero,
      linha.duracao,
      linha.orcamento,
      linha.prazo,
      linha.captacao,
      linha.localizacaoFilmagens,
      papeis.map((p) => ({ papel: p.papelProjeto, peso: p.peso })),
      linha.estrategia,
      linha.parametros ?? {},
    );
    projeto.status = linha.status;
    return projeto;
  }

  async atualizar(id: number, alteracoes: { orcamento?: number; prazo?: Date }): Promise<void> {
    const valores: { orcamento?: number; prazo?: Date } = {};
    if (alteracoes.orcamento !== undefined) valores.orcamento = alteracoes.orcamento;
    if (alteracoes.prazo !== undefined) valores.prazo = alteracoes.prazo;
    if (Object.keys(valores).length === 0) return;
    await this.db.update(projetoTable).set(valores).where(eq(projetoTable.id, id));
  }

  async criarRecomendacoes(projetoId: number, itens: NovaRecomendacao[]): Promise<RecomendacaoCriada[]> {
    if (itens.length === 0) return [];

    return this.db.transaction(async (tx) => {
      const convites = await tx
        .insert(conviteTable)
        .values(itens.map((i) => ({ profissionalId: i.profissionalId, projetoId, papel: i.papel })))
        .returning({ id: conviteTable.id, profissionalId: conviteTable.profissionalId, papel: conviteTable.papel });
      const conviteDe = new Map(convites.map((c) => [`${c.papel}:${c.profissionalId}`, c.id]));

      const comConvite = itens.map((i) => {
        const conviteId = conviteDe.get(`${i.papel}:${i.profissionalId}`);
        if (conviteId === undefined) throw new Error("falha ao inserir convite");
        return { item: i, conviteId };
      });
      const recomendacoes = await tx
        .insert(recomendacaoTable)
        .values(
          comConvite.map(({ item, conviteId }) => ({
            profissionalId: item.profissionalId,
            projetoId,
            conviteId,
            papelProfissional: item.papel,
            score: item.score,
          })),
        )
        .returning({ id: recomendacaoTable.id, conviteId: recomendacaoTable.conviteId });
      const recDe = new Map(recomendacoes.map((r) => [r.conviteId, r.id]));

      return comConvite.map(({ conviteId }) => ({ conviteId, recomendacaoId: recDe.get(conviteId)! }));
    });
  }

  async listarRecomendacoes(projetoId: number, status?: string[]): Promise<RecomendacaoRegistro[]> {
    const condicao = status
      ? and(eq(recomendacaoTable.projetoId, projetoId), inArray(recomendacaoTable.status, status))
      : eq(recomendacaoTable.projetoId, projetoId);
    const linhas = await this.db.select().from(recomendacaoTable).where(condicao).orderBy(recomendacaoTable.id);
    return linhas.map((l) => ({
      id: l.id,
      conviteId: l.conviteId,
      papel: l.papelProfissional,
      profissionalId: l.profissionalId,
      score: l.score,
      status: l.status,
    }));
  }

  async profissionaisJaRecomendados(projetoId: number, papel: Papel): Promise<number[]> {
    const linhas = await this.db
      .select({ id: recomendacaoTable.profissionalId })
      .from(recomendacaoTable)
      .where(and(eq(recomendacaoTable.projetoId, projetoId), eq(recomendacaoTable.papelProfissional, papel)));
    return linhas.map((l) => l.id);
  }

  async rejeitarRecomendacao(recomendacaoId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [rec] = await tx
        .update(recomendacaoTable)
        .set({ status: StatusRecomendacao.REJEITADA })
        .where(eq(recomendacaoTable.id, recomendacaoId))
        .returning({ conviteId: recomendacaoTable.conviteId });
      if (rec?.conviteId) {
        await tx
          .update(conviteTable)
          .set({ status: StatusConvite.CANCELADO, respondidoEm: new Date() })
          .where(and(eq(conviteTable.id, rec.conviteId), eq(conviteTable.status, StatusConvite.PENDENTE)));
      }
    });
  }

  async buscarConvite(id: number): Promise<ConviteRegistro | undefined> {
    const [linha] = await this.db.select().from(conviteTable).where(eq(conviteTable.id, id));
    if (!linha) return undefined;
    return {
      id: linha.id,
      projetoId: linha.projetoId,
      profissionalId: linha.profissionalId,
      papel: linha.papel,
      status: linha.status,
    };
  }

  async responderConvite(conviteId: number, aceito: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(conviteTable)
        .set({ status: aceito ? StatusConvite.ACEITO : StatusConvite.RECUSADO, respondidoEm: new Date() })
        .where(eq(conviteTable.id, conviteId));
      await tx
        .update(recomendacaoTable)
        .set({ status: aceito ? StatusRecomendacao.ACEITA : StatusRecomendacao.REJEITADA })
        .where(eq(recomendacaoTable.conviteId, conviteId));
    });
  }

  async salvarEquipe(projetoId: number, membros: { profissionalId: number; papel: Papel }[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [equipe] = await tx
        .insert(equipeTable)
        .values({ projetoId, status: "FORMADA" })
        .returning({ id: equipeTable.id });
      if (!equipe) throw new Error("falha ao inserir equipe");

      if (membros.length > 0) {
        await tx.insert(membroEquipeTable).values(
          membros.map((m) => ({ equipeId: equipe.id, profissionalId: m.profissionalId, papel: m.papel })),
        );
        await tx.insert(historicoProfissionalProjetoTable).values(
          membros.map((m) => ({ profissionalId: m.profissionalId, projetoId, papelProfissional: m.papel })),
        );
      }
      await tx.update(projetoTable).set({ status: StatusProjeto.FINALIZADO }).where(eq(projetoTable.id, projetoId));
    });
  }

  async metricasPorEstrategia(): Promise<MetricaEstrategia[]> {
    const linhas = await this.db
      .select({ estrategia: projetoTable.estrategia, status: recomendacaoTable.status, total: count() })
      .from(recomendacaoTable)
      .innerJoin(projetoTable, eq(recomendacaoTable.projetoId, projetoTable.id))
      .groupBy(projetoTable.estrategia, recomendacaoTable.status);

    const porEstrategia = new Map<string, MetricaEstrategia>();
    for (const l of linhas) {
      const m = porEstrategia.get(l.estrategia) ?? {
        estrategia: l.estrategia,
        recomendacoes: 0,
        aceitas: 0,
        rejeitadas: 0,
        pendentes: 0,
      };
      m.recomendacoes += l.total;
      if (l.status === StatusRecomendacao.ACEITA) m.aceitas += l.total;
      else if (l.status === StatusRecomendacao.REJEITADA) m.rejeitadas += l.total;
      else m.pendentes += l.total;
      porEstrategia.set(l.estrategia, m);
    }
    return [...porEstrategia.values()];
  }
}

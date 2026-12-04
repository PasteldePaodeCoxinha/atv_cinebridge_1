import { inArray } from "drizzle-orm";
import type { Banco } from "../db/client.ts";
import {
  avaliacaoTable,
  competenciaTable,
  historicoProfissionalProjetoTable,
  profissionalTable,
} from "../db/schema.ts";
import Avaliacao from "../models/classes/concretes/avaliacao.ts";
import Profissional, { type ParticipacaoAnterior } from "../models/classes/concretes/profissional.ts";
import { PAPEIS, type Papel } from "../models/enums/papel.ts";

export interface NovoProfissional {
  nome: string;
  faixaPreco: number;
  localizacao: string;
  disponivelAPartirDe?: Date;
  competencias: { papel: Papel; nivel: number }[];
  avaliacoes?: { nota: number; comentario?: string }[];
}

export interface ProfissionalRepositorio {
  listar(): Promise<Profissional[]>;
  buscarPorIds(ids: number[]): Promise<Profissional[]>;
  criar(dados: NovoProfissional): Promise<Profissional>;
}

export class ProfissionalRepositorioDrizzle implements ProfissionalRepositorio {
  private readonly db: Banco;

  constructor(db: Banco) {
    this.db = db;
  }

  async listar(): Promise<Profissional[]> {
    return this.carregar();
  }

  async buscarPorIds(ids: number[]): Promise<Profissional[]> {
    if (ids.length === 0) return [];
    return this.carregar(ids);
  }

  async criar(dados: NovoProfissional): Promise<Profissional> {
    const id = await this.db.transaction(async (tx) => {
      const [criado] = await tx
        .insert(profissionalTable)
        .values({
          nome: dados.nome,
          faixaPreco: dados.faixaPreco,
          localizacao: dados.localizacao,
          ...(dados.disponivelAPartirDe ? { disponivelAPartirDe: dados.disponivelAPartirDe } : {}),
        })
        .returning({ id: profissionalTable.id });
      if (!criado) throw new Error("falha ao inserir profissional");

      if (dados.competencias.length > 0) {
        await tx.insert(competenciaTable).values(
          dados.competencias.map((c) => ({ profissionalId: criado.id, papel: c.papel, nivel: c.nivel })),
        );
      }
      if (dados.avaliacoes && dados.avaliacoes.length > 0) {
        await tx.insert(avaliacaoTable).values(
          dados.avaliacoes.map((a) => ({
            profissionalId: criado.id,
            nota: a.nota,
            comentario: a.comentario ?? null,
          })),
        );
      }
      return criado.id;
    });

    const [profissional] = await this.carregar([id]);
    if (!profissional) throw new Error("profissional nao encontrado apos insercao");
    return profissional;
  }

  private async carregar(ids?: number[]): Promise<Profissional[]> {
    const linhas = ids
      ? await this.db.select().from(profissionalTable).where(inArray(profissionalTable.id, ids))
      : await this.db.select().from(profissionalTable);
    const competencias = ids
      ? await this.db.select().from(competenciaTable).where(inArray(competenciaTable.profissionalId, ids))
      : await this.db.select().from(competenciaTable);
    const avaliacoes = ids
      ? await this.db.select().from(avaliacaoTable).where(inArray(avaliacaoTable.profissionalId, ids))
      : await this.db.select().from(avaliacaoTable);
    const participacoes = ids
      ? await this.db.select().from(historicoProfissionalProjetoTable).where(inArray(historicoProfissionalProjetoTable.profissionalId, ids))
      : await this.db.select().from(historicoProfissionalProjetoTable);

    const historicos = new Map<number, ParticipacaoAnterior[]>();
    for (const h of participacoes) {
      const lista = historicos.get(h.profissionalId) ?? [];
      lista.push({ projetoId: h.projetoId, papel: h.papelProfissional, data: h.dataAceitacao });
      historicos.set(h.profissionalId, lista);
    }

    const vetores = new Map<number, number[]>();
    for (const c of competencias) {
      const vetor = vetores.get(c.profissionalId) ?? PAPEIS.map(() => 0);
      const indice = PAPEIS.indexOf(c.papel);
      if (indice >= 0) vetor[indice] = c.nivel;
      vetores.set(c.profissionalId, vetor);
    }

    const notas = new Map<number, Avaliacao[]>();
    for (const a of avaliacoes) {
      const lista = notas.get(a.profissionalId) ?? [];
      lista.push(new Avaliacao(a.nota, a.comentario ?? "", a.dataAvaliacao));
      notas.set(a.profissionalId, lista);
    }

    return linhas.map(
      (l) =>
        new Profissional(
          l.id,
          l.nome,
          vetores.get(l.id) ?? PAPEIS.map(() => 0),
          notas.get(l.id) ?? [],
          l.disponivelAPartirDe,
          l.faixaPreco,
          l.localizacao,
          historicos.get(l.id) ?? [],
        ),
    );
  }
}

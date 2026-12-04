import { desc } from "drizzle-orm";
import type { Banco } from "../db/client.ts";
import { auditoriaTable } from "../db/schema.ts";
import type EventoRecomendacao from "../models/classes/concretes/eventoRecomendacao.ts";

export interface RegistroAuditoria {
  id: number;
  tipo: string;
  origem: string;
  dados: unknown;
  criadoEm: Date;
}

export interface AuditoriaRepositorio {
  registrar(evento: EventoRecomendacao): Promise<void>;
  listar(limite?: number): Promise<RegistroAuditoria[]>;
}

const JANELA_LOTE_MS = 10;

export class AuditoriaRepositorioDrizzle implements AuditoriaRepositorio {
  private readonly db: Banco;

  constructor(db: Banco) {
    this.db = db;
  }

  private fila: { evento: EventoRecomendacao; resolver: () => void; rejeitar: (erro: unknown) => void }[] = [];
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  registrar(evento: EventoRecomendacao): Promise<void> {
    return new Promise((resolver, rejeitar) => {
      this.fila.push({ evento, resolver, rejeitar });
      this.temporizador ??= setTimeout(() => void this.descarregar(), JANELA_LOTE_MS);
    });
  }

  private async descarregar(): Promise<void> {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = undefined;
    const lote = this.fila.splice(0);
    if (lote.length === 0) return;
    try {
      await this.db.insert(auditoriaTable).values(
        lote.map(({ evento }) => ({
          tipo: evento.tipo,
          origem: evento.origem,
          dados: evento.dados,
          criadoEm: evento.data,
        })),
      );
      for (const item of lote) item.resolver();
    } catch (erro) {
      for (const item of lote) item.rejeitar(erro);
    }
  }

  async listar(limite = 100): Promise<RegistroAuditoria[]> {
    await this.descarregar();
    return this.db.select().from(auditoriaTable).orderBy(desc(auditoriaTable.id)).limit(limite);
  }
}

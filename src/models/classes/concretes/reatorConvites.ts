import type { Observador } from "../../interfaces/observador.ts";
import type { Papel } from "../../enums/papel.ts";
import type EventoRecomendacao from "./eventoRecomendacao.ts";

export interface AcoesEquipe {
  reporMembro(projetoId: number, papel: Papel): Promise<void>;
  avaliarConsenso(projetoId: number): Promise<void>;
}

export default class ReatorConvites implements Observador {
  private readonly acoes: AcoesEquipe;

  constructor(acoes: AcoesEquipe) {
    this.acoes = acoes;
  }

  async atualizar(evento: EventoRecomendacao): Promise<void> {
    const { projetoId, papel } = evento.dados as { projetoId?: number; papel?: Papel };
    if (projetoId === undefined) return;

    if (evento.tipo === "Convite Recusado" && papel) {
      await this.acoes.reporMembro(projetoId, papel);
    } else if (evento.tipo === "Convite Aceito") {
      await this.acoes.avaliarConsenso(projetoId);
    }
  }
}

import type EventoRecomendacao from "../classes/concretes/eventoRecomendacao.ts";

export interface Observador {
  atualizar(evento: EventoRecomendacao): void | Promise<void>;
}

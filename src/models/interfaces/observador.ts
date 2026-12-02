import type EventoRecomendacao from "../classes/concretes/eventoRecomendacao.js";

export interface Observador {
    atualizar(evento: EventoRecomendacao): void
}
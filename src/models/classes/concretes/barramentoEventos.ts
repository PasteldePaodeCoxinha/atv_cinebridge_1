import { EventEmitter } from "node:events";
import type { Observador } from "../../interfaces/observador.ts";
import type EventoRecomendacao from "./eventoRecomendacao.ts";

export default class BarramentoEventos {
  private readonly emitter = new EventEmitter();
  private readonly pendentes = new Set<Promise<void>>();

  public inscrever(observador: Observador): void {
    this.emitter.on("evento", (evento: EventoRecomendacao) => {
      try {
        const resultado = observador.atualizar(evento);
        if (resultado instanceof Promise) this.acompanhar(observador, resultado);
      } catch (erro) {
        this.registrarFalha(observador, erro);
      }
    });
  }

  public publicar(evento: EventoRecomendacao): void {
    this.emitter.emit("evento", evento);
  }

  public async aguardar(): Promise<void> {
    while (this.pendentes.size > 0) {
      await Promise.allSettled([...this.pendentes]);
    }
  }

  private acompanhar(observador: Observador, resultado: Promise<void>): void {
    const tratada: Promise<void> = resultado
      .catch((erro) => this.registrarFalha(observador, erro))
      .finally(() => {
        this.pendentes.delete(tratada);
      });
    this.pendentes.add(tratada);
  }

  private registrarFalha(observador: Observador, erro: unknown): void {
    console.error(
      JSON.stringify({ canal: "barramento", erro: String(erro), observador: observador.constructor.name }),
    );
  }
}

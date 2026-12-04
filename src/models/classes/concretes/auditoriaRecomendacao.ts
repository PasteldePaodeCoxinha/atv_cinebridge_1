import type { Observador } from "../../interfaces/observador.ts";
import type { AuditoriaRepositorio } from "../../../repositorios/auditoriaRepositorio.ts";
import { escreverLinha } from "../../../saidaBufferizada.ts";
import type EventoRecomendacao from "./eventoRecomendacao.ts";

export default class AuditoriaRecomendacao implements Observador {
  private readonly repositorio: AuditoriaRepositorio;

  constructor(repositorio: AuditoriaRepositorio) {
    this.repositorio = repositorio;
  }

  async atualizar(evento: EventoRecomendacao): Promise<void> {
    escreverLinha(
      JSON.stringify({ canal: "auditoria", tipo: evento.tipo, origem: evento.origem, data: evento.data, dados: evento.dados }),
    );
    await this.repositorio.registrar(evento);
  }
}

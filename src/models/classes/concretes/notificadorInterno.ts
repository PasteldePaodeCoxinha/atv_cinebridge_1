import type { Observador } from "../../interfaces/observador.ts";
import { escreverLinha } from "../../../saidaBufferizada.ts";
import type EventoRecomendacao from "./eventoRecomendacao.ts";

export default class NotificadorInterno implements Observador {
  atualizar(evento: EventoRecomendacao): void {
    escreverLinha(
      JSON.stringify({ canal: "interno", tipo: evento.tipo, origem: evento.origem, data: evento.data, dados: evento.dados }),
    );
  }
}

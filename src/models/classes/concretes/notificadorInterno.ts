import type { Observador } from "../../interfaces/observador.ts";
import type EventoRecomendacao from "./eventoRecomendacao.ts";

export default class NotificadorInterno implements Observador {
  atualizar(evento: EventoRecomendacao): void {
    const dados: string[] = []
    evento.dados.forEach((v, k) => dados.push(`${k}: ${JSON.stringify(v)}`))

    console.log(
      `Notificação Tipo: ${evento.tipo}, Dados: ${dados.join("; ")}, origem: ${evento.origem}`,
    );
  }
}

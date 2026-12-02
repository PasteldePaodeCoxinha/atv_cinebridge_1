import type { Observador } from "../../interfaces/observador.js";
import type EventoRecomendacao from "./eventoRecomendacao.js";

export default class AuditoriaRecomendacao implements Observador {
  atualizar(evento: EventoRecomendacao): void {
    const dados: string[] = []
    evento.dados.forEach((v, k) => dados.push(`${k}: ${JSON.stringify(v)}`))
    
    console.log(
      `Audit Tipo: ${evento.tipo}, Dados: ${dados.join("; ")}, origem: ${evento.origem}, data: ${new Date()}`,
    );
  }
}

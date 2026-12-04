import type { Observador } from "../../interfaces/observador.ts";
import { escreverLinha } from "../../../saidaBufferizada.ts";
import type EventoRecomendacao from "./eventoRecomendacao.ts";

const DESTINATARIOS: Record<string, string> = {
  "Convite Enviado": "profissional",
  "Convite Aceito": "produtor",
  "Convite Recusado": "produtor",
  "Membro Substituido": "produtor",
  "Equipe Consensual": "produtor",
  "Recomendacao Gerada": "produtor",
  "Equipe Finalizada": "produtor",
};

export default class NotificadorEmail implements Observador {
  atualizar(evento: EventoRecomendacao): void {
    const destinatario = DESTINATARIOS[evento.tipo];
    if (!destinatario) return;
    escreverLinha(
      JSON.stringify({
        canal: "email",
        destinatario,
        tipo: evento.tipo,
        origem: evento.origem,
        data: evento.data,
        dados: evento.dados,
      }),
    );
  }
}

import type { Papel } from "../../enums/papel.ts";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type Profissional from "./profissional.ts";
import type Projeto from "./projeto.ts";

export default class MembroEquipe {
  public papel: Papel;
  public confirmado: boolean;
  public profissional: Profissional;
  public score: number;

  constructor(papel: Papel, confirmado: boolean, profissional: Profissional, score = 0) {
    this.papel = papel;
    this.confirmado = confirmado;
    this.profissional = profissional;
    this.score = score;
  }

  public aceitar<R, M>(visitante: VisitanteProjeto<R, M>, projeto: Projeto): M {
    return visitante.visitarMembro(this, projeto);
  }
}

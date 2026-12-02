import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.js";
import type Profissional from "./profissional.js";
import type Projeto from "./projeto.js";

export default class ValidadorConsistencia implements VisitanteProjeto {
  visitarProjeto(projeto: Projeto): boolean {
    return true
  }
  visitarProfissional(profissional: Profissional): boolean {
    return true
  }
}

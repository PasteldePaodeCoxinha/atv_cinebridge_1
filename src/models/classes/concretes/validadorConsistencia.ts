import { Projeto } from "./projeto.js";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.js";
import type Profissional from "./profissional.js";

export default class ValidadorConsistencia implements VisitanteProjeto {
  visitarProjeto(projeto: Projeto): boolean {
    return true
  }
  visitarProfissional(profissional: Profissional): boolean {
    return true
  }
}

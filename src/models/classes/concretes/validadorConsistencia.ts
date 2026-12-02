import Projeto from "./projeto.ts";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type Profissional from "./profissional.ts";

export default class ValidadorConsistencia implements VisitanteProjeto {
  visitarProjeto(projeto: Projeto): boolean {
    return true
  }
  visitarProfissional(profissional: Profissional): boolean {
    return true
  }
}

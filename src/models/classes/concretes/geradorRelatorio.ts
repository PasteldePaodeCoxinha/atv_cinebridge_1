import { Projeto } from "./projeto.js";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.js";
import type Profissional from "./profissional.js";

export default class GeradorRelatorio implements VisitanteProjeto {
    visitarProjeto(projeto: Projeto): string {
        return ""
    }

    visitarProfissional(profissional: Profissional): string {
        return ""
    }
}
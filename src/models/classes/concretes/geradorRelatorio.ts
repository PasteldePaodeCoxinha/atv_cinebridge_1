import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.js";
import type Profissional from "./profissional.js";
import type Projeto from "./projeto.js";

export default class GeradorRelatorio implements VisitanteProjeto {
    visitarProjeto(projeto: Projeto): string {
        return ""
    }

    visitarProfissional(profissional: Profissional): string {
        return ""
    }
}
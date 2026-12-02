import Projeto from "./projeto.ts";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type Profissional from "./profissional.ts";

export default class GeradorRelatorio implements VisitanteProjeto {
    visitarProjeto(projeto: Projeto): string {
        return ""
    }

    visitarProfissional(profissional: Profissional): string {
        return ""
    }
}
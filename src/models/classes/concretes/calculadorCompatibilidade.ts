import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.js";
import type Profissional from "./profissional.js";
import type Projeto from "./projeto.js";

export default class CalculadorCompatibilidade implements VisitanteProjeto{
    visitarProjeto(projeto: Projeto): number {
        return 0
    }

    visitarProfissional(profissional: Profissional): number {
        return 0
    }
}
import Projeto from "./projeto.ts";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type Profissional from "./profissional.ts";

export default class CalculadorCompatibilidade implements VisitanteProjeto{
    visitarProjeto(projeto: Projeto): number {
        return 0
    }

    visitarProfissional(profissional: Profissional): number {
        return 0
    }
}
import { Projeto } from "../classes/concretes/projeto.js";
import type Profissional from "../classes/concretes/profissional.js";

export interface VisitanteProjeto {
    visitarProjeto(projeto: Projeto): any
    visitarProfissional(profissional: Profissional): any
}
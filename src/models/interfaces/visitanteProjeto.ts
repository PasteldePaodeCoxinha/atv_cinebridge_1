import type Profissional from "../classes/concretes/profissional.js";
import type Projeto from "../classes/concretes/projeto.js";

export interface VisitanteProjeto {
    visitarProjeto(projeto: Projeto): any
    visitarProfissional(profissional: Profissional): any
}
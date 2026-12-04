import type Projeto from "../classes/concretes/projeto.ts";
import type MembroEquipe from "../classes/concretes/membroEquipe.ts";

export interface VisitanteProjeto<R = unknown, M = unknown> {
  visitarProjeto(projeto: Projeto): R;
  visitarMembro(membro: MembroEquipe, projeto: Projeto): M;
}

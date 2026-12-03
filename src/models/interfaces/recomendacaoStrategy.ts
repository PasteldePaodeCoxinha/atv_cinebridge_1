import Projeto from "../classes/concretes/projeto.ts";
import type Profissional from "../classes/concretes/profissional.ts";
import type { Papel } from "../enums/papel.js";

export interface RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<Papel, Profissional[]>
}
import type Profissional from "../classes/concretes/profissional.js";
import type Projeto from "../classes/concretes/projeto.js";
import type { Papel } from "../enums/papel.js";

export interface RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<Papel, Profissional[]>
}
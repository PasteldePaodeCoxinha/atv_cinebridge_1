import { Projeto } from "./projeto.js";
import type { Papel } from "../../enums/papel.js";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.js";
import type Profissional from "./profissional.js";

export default class RegrasOrcamento implements RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<Papel, Profissional[]> {
        const recomendacoes = new Map<Papel, Profissional[]>()
        

        return new Map()
    }
}
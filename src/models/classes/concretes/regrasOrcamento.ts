import Projeto from "./projeto.ts";
import type { Papel } from "../../enums/papel.ts";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.ts";
import type Profissional from "./profissional.ts";

export default class RegrasOrcamento implements RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<Papel, Profissional[]> {
        const recomendacoes = new Map<Papel, Profissional[]>()
        

        return new Map()
    }
}
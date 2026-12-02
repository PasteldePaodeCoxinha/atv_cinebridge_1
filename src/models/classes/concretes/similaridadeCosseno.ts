import type { Papel } from "../../enums/papel.js";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.js";
import type Profissional from "./profissional.js";
import type Projeto from "./projeto.js";

export default class SimilaridadeCosseno implements RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<Papel, Profissional[]> {
        const recomedacao = profissionais.map
        return new Map()
    }
}
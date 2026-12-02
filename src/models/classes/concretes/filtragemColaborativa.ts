import type { Papel } from "../../enums/papel.js";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.js";
import type Profissional from "./profissional.js";
import type Projeto from "./projeto.js";

export default class FiltragemColaborativa implements RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<Papel, Profissional[]> {
        return new Map()
    }
}
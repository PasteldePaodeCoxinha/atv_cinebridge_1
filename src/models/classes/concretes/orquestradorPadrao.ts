import type { Papel } from "../../enums/papel.js";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.js";
import OrquestradorEquipe from "../abstracts/orquestradorEquipe.js";
import Avaliacao from "./avaliacao.js";
import Equipe from "./equipe.js";
import Profissional from "./profissional.js";
import type Projeto from "./projeto.js";

export default class OrquestradorPradao extends OrquestradorEquipe {
    public orquestrar(projeto: Projeto, estrategia: RecomendacaoStrategy): Equipe {
        const equipeRecomendadaMap = estrategia.recomendar(projeto, []);

        
        
        return new Equipe("a", new Date(), "", [])
    }

    public validarRestricoes(projeto: Projeto): boolean {
        return false
    }

    public normalizarDados(projeto: Projeto, profissionais: Profissional[]): Profissional {
        return new Profissional("", "", [], [new Avaliacao(0, "", new Date())], "", 0, "", [])
    }

    public posProcessar(recomendacoes: Map<Papel, Profissional[]>): Map<Papel, Profissional[]> {
         return new Map()
    }
}
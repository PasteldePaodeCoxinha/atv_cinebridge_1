import Projeto from "./projeto.ts";
import type { Papel } from "../../enums/papel.ts";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.ts";
import OrquestradorEquipe from "../abstracts/orquestradorEquipe.ts";
import Avaliacao from "./avaliacao.ts";
import Equipe from "./equipe.ts";
import Profissional from "./profissional.ts";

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
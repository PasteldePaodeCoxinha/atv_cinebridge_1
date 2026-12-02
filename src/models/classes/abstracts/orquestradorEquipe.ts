import type { Papel } from "../../enums/papel.js";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.js";
import type Equipe from "../concretes/equipe.js";
import type Profissional from "../concretes/profissional.js";
import type Projeto from "../concretes/projeto.js";

export default abstract class OrquestradorEquipe{
    public abstract orquestrar(projeto: Projeto, estrategia: RecomendacaoStrategy): Equipe
    public abstract normalizarDados(projeto: Projeto, profissionais: Profissional[]): Profissional
    public abstract posProcessar(recomendacoes: Map<Papel, Profissional[]>): Map<Papel, Profissional[]>
    public abstract validarRestricoes(projeto: Projeto): boolean
}
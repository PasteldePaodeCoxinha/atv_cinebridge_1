
import type { Papel } from "../../enums/papel.ts";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.ts";
import type Equipe from "../concretes/equipe.ts";
import type Profissional from "../concretes/profissional.ts";
import Projeto from "../concretes/projeto.ts";

export default abstract class OrquestradorEquipe{
    public abstract orquestrar(projeto: Projeto, estrategia: RecomendacaoStrategy): Equipe
    public abstract normalizarDados(projeto: Projeto, profissionais: Profissional[]): Profissional
    public abstract posProcessar(recomendacoes: Map<Papel, Profissional[]>): Map<Papel, Profissional[]>
    public abstract validarRestricoes(projeto: Projeto): boolean
}
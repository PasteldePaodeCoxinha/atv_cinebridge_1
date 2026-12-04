import type { Papel } from "../../enums/papel.ts";
import type { Candidato, RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.ts";
import { ErroDominio } from "../../erros.ts";
import Equipe from "../concretes/equipe.ts";
import MembroEquipe from "../concretes/membroEquipe.ts";
import type Profissional from "../concretes/profissional.ts";
import type Projeto from "../concretes/projeto.ts";

export interface ResultadoOrquestracao {
  equipe: Equipe;
  recomendacoes: Map<Papel, Candidato[]>;
}

export default abstract class OrquestradorEquipe {
  public orquestrar(
    projeto: Projeto,
    profissionais: Profissional[],
    estrategia: RecomendacaoStrategy,
    papeis?: readonly Papel[],
  ): ResultadoOrquestracao {
    this.validar(projeto);

    const normalizados = this.normalizarDados(projeto, profissionais);
    const brutas = estrategia.recomendar(projeto, normalizados, papeis ? { papeis } : {});
    const recomendacoes = this.posProcessar(projeto, brutas);
    return { recomendacoes, equipe: this.montarEquipe(projeto, recomendacoes) };
  }

  public validar(projeto: Projeto): void {
    const erros = this.validarRestricoes(projeto);
    if (erros.length > 0) throw new ErroDominio("Projeto invalido", 400, erros);
  }

  protected abstract validarRestricoes(projeto: Projeto): string[];
  protected abstract normalizarDados(projeto: Projeto, profissionais: Profissional[]): Profissional[];
  protected abstract posProcessar(
    projeto: Projeto,
    recomendacoes: Map<Papel, Candidato[]>,
  ): Map<Papel, Candidato[]>;

  private montarEquipe(projeto: Projeto, recomendacoes: Map<Papel, Candidato[]>): Equipe {
    const membros: MembroEquipe[] = [];
    for (const [papel, candidatos] of recomendacoes) {
      const escolhido = candidatos[0];
      if (escolhido) membros.push(new MembroEquipe(papel, false, escolhido.profissional, escolhido.score));
    }
    return new Equipe(projeto.id, new Date(), "RECOMENDADA", membros);
  }
}

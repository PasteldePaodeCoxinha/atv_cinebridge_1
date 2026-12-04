import type Projeto from "../classes/concretes/projeto.ts";
import type Profissional from "../classes/concretes/profissional.ts";
import type { Papel } from "../enums/papel.ts";

export interface Candidato {
  profissional: Profissional;
  score: number;
}

export interface OpcoesRecomendacao {
  papeis?: readonly Papel[];
  limite?: number;
}

export interface RecomendacaoStrategy {
  readonly nome: string;
  recomendar(
    projeto: Projeto,
    profissionais: Profissional[],
    opcoes?: OpcoesRecomendacao,
  ): Map<Papel, Candidato[]>;
}

import Projeto from "./projeto.ts";
import type Avaliacao from "./avaliacao.ts";
import type Competencia from "./competencia.ts";

export default class Profissional {
  private id: string;
  public nome: string;
  public vetorCompetencias: number[];
  public avaliacoes: Avaliacao[];
  public disponibilidade: string;
  public precoMedio: number;
  public local: string;

  constructor(
    id: string,
    nome: string,
    vetorCompetencias: number[],
    avaliacoes: Avaliacao[],
    disponibilidade: string,
    precoMedio: number,
    local: string,
  ) {
    this.id = id;
    this.nome = nome;
    this.vetorCompetencias = vetorCompetencias;
    this.avaliacoes = avaliacoes;
    this.disponibilidade = disponibilidade;
    this.precoMedio = precoMedio;
    this.local = local
  }
}

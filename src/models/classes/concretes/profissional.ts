import Projeto from "./projeto.ts";
import type Avaliacao from "./avaliacao.ts";
import type Competencia from "./competencia.ts";

export default class Profissional {
  private id: string;
  public nome: string;
  public competencias: Competencia[];
  public avaliacoes: Avaliacao[];
  public disponibilidade: string;
  public precoMedio: number;
  public local: string;
  public projetos: Projeto[];

  constructor(
    id: string,
    nome: string,
    competencias: Competencia[],
    avaliacoes: Avaliacao[],
    disponibilidade: string,
    precoMedio: number,
    local: string,
    projetos: Projeto[]
  ) {
    this.id = id;
    this.nome = nome;
    this.competencias = competencias;
    this.avaliacoes = avaliacoes;
    this.disponibilidade = disponibilidade;
    this.precoMedio = precoMedio;
    this.local = local
    this.projetos = projetos
  }
}

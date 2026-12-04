import type MembroEquipe from "./membroEquipe.ts";

export default class Equipe {
  public readonly id: number;
  public dataFormacao: Date;
  public status: string;
  public membros: MembroEquipe[];

  constructor(id: number, dataFormacao: Date, status: string, membros: MembroEquipe[]) {
    this.id = id;
    this.dataFormacao = dataFormacao;
    this.status = status;
    this.membros = membros;
  }
}

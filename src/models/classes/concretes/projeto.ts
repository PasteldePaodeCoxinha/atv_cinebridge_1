import type { Papel } from "../../enums/papel.ts";
import Equipe from "./equipe.ts";
import MembroEquipe from "./membroEquipe.ts";
import type Profissional from "./profissional.ts";

export default class Projeto {
  public id: string;
  private genero: string;
  private duracao: number;
  private orcamento: number;
  public prazo: Date;
  public captacao: string;
  public localizacaoDasFilmagens: string;
  public papeisImportantes: string[];
  public equipe: Equipe;

  constructor(
    id: string,
    genero: string,
    duracao: number,
    orcamento: number,
    prazo: Date,
    captacao: string,
    localizacaoDasFilmagens: string,
    papeisImportantes: string[]
  ) {
    this.id = id;
    this.genero = genero;
    this.duracao = duracao;
    this.orcamento = orcamento;
    this.prazo = prazo;
    this.captacao = captacao
    this.localizacaoDasFilmagens = localizacaoDasFilmagens
    this.papeisImportantes = papeisImportantes
  }

  get getGenero(){
    return this.genero
  }
  get getDuracao(){
    return this.duracao
  }
  get getOrcamento(){
    return this.orcamento
  }

  public aceitarRecomendacao(papel: typeof Papel, profissional: Profissional): void {
    this.equipe.membros.push(new MembroEquipe(papel, true, profissional));
  }

  public substituirMembro(papel: typeof Papel, profissional: Profissional): void {
    this.equipe.membros = this.equipe.membros.filter((m) => m.papel != papel);
    this.equipe.membros.push(new MembroEquipe(papel, true, profissional));
  }

  public solicitarReavaliacao(): void {}
}

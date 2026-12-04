import type { Papel } from "../../enums/papel.ts";
import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import Equipe from "./equipe.ts";
import MembroEquipe from "./membroEquipe.ts";
import type Profissional from "./profissional.ts";

export interface PapelPeso {
  papel: Papel;
  peso: number;
}

export default class Projeto {
  public id: number;
  public genero: string;
  public duracao: number;
  public orcamento: number;
  public prazo: Date;
  public captacao: string;
  public localizacaoDasFilmagens: string;
  public papeis: PapelPeso[];
  public estrategia: string;
  public parametros: Record<string, number>;
  public status = "EM_RECOMENDACAO";
  public equipe: Equipe;

  constructor(
    id: number,
    genero: string,
    duracao: number,
    orcamento: number,
    prazo: Date,
    captacao: string,
    localizacaoDasFilmagens: string,
    papeis: PapelPeso[],
    estrategia = "cosseno",
    parametros: Record<string, number> = {},
  ) {
    this.id = id;
    this.genero = genero;
    this.duracao = duracao;
    this.orcamento = orcamento;
    this.prazo = prazo;
    this.captacao = captacao;
    this.localizacaoDasFilmagens = localizacaoDasFilmagens;
    this.papeis = papeis;
    this.estrategia = estrategia;
    this.parametros = parametros;
    this.equipe = new Equipe(id, new Date(), "EM_FORMACAO", []);
  }
  
  public orcamentoDoPapel(papel: Papel): number {
    const total = this.papeis.reduce((soma, p) => soma + p.peso, 0);
    const peso = this.papeis.find((p) => p.papel === papel)?.peso ?? 0;
    return total === 0 ? 0 : (this.orcamento * peso) / total;
  }

  public pesoDoPapel(papel: Papel): number {
    return this.papeis.find((p) => p.papel === papel)?.peso ?? 0;
  }

  public aceitarRecomendacao(papel: Papel, profissional: Profissional, score = 0): void {
    this.substituirMembro(papel, profissional, score);
  }

  public substituirMembro(papel: Papel, profissional: Profissional, score = 0): void {
    this.equipe.membros = this.equipe.membros.filter((m) => m.papel !== papel);
    this.equipe.membros.push(new MembroEquipe(papel, true, profissional, score));
  }

  public solicitarReavaliacao(novoOrcamento?: number, novoPrazo?: Date): void {
    if (novoOrcamento !== undefined) this.orcamento = novoOrcamento;
    if (novoPrazo !== undefined) this.prazo = novoPrazo;
    this.equipe.membros = [];
  }

  public aceitar<R, M>(visitante: VisitanteProjeto<R, M>): R {
    return visitante.visitarProjeto(this);
  }
}

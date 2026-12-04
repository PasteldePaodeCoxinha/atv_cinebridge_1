import { indicePapel, type Papel } from "../../enums/papel.ts";
import { normalizarTexto } from "../../texto.ts";
import type Avaliacao from "./avaliacao.ts";

export interface ParticipacaoAnterior {
  projetoId: number;
  papel: Papel;
  data: Date;
}

export default class Profissional {
  public readonly id: number;
  public nome: string;
  public vetorCompetencias: number[];
  public avaliacoes: Avaliacao[];
  public disponivelAPartirDe: Date;
  public precoMedio: number;
  public local: string;
  public historico: ParticipacaoAnterior[];

  constructor(
    id: number,
    nome: string,
    vetorCompetencias: number[],
    avaliacoes: Avaliacao[],
    disponivelAPartirDe: Date,
    precoMedio: number,
    local: string,
    historico: ParticipacaoAnterior[] = [],
  ) {
    this.id = id;
    this.nome = nome;
    this.vetorCompetencias = vetorCompetencias;
    this.avaliacoes = avaliacoes;
    this.disponivelAPartirDe = disponivelAPartirDe;
    this.precoMedio = precoMedio;
    this.local = local;
    this.historico = historico;
  }

  private cacheLocal: { original: string; normalizado: string } | undefined;

  public get localNormalizado(): string {
    if (this.cacheLocal?.original !== this.local) {
      this.cacheLocal = { original: this.local, normalizado: normalizarTexto(this.local) };
    }
    return this.cacheLocal.normalizado;
  }

  public nivel(papel: Papel): number {
    return this.vetorCompetencias[indicePapel(papel)] ?? 0;
  }

  private cacheNorma: { vetor: number[]; valor: number } | undefined;

  public get normaCompetencias(): number {
    if (this.cacheNorma?.vetor !== this.vetorCompetencias) {
      let soma = 0;
      for (const x of this.vetorCompetencias) soma += x * x;
      this.cacheNorma = { vetor: this.vetorCompetencias, valor: Math.sqrt(soma) };
    }
    return this.cacheNorma.valor;
  }

  public get mediaAvaliacoes(): number {
    if (this.avaliacoes.length === 0) return 0;
    return this.avaliacoes.reduce((soma, a) => soma + a.nota, 0) / this.avaliacoes.length;
  }

  public experiencia(papel: Papel): number {
    let total = 0;
    for (const h of this.historico) if (h.papel === papel) total++;
    return total;
  }
}

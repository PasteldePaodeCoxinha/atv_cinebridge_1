import type { Papel } from "../../enums/papel.ts";
import EstrategiaBase from "../abstracts/estrategiaBase.ts";
import type Profissional from "./profissional.ts";
import type Projeto from "./projeto.ts";

interface VetorPapel {
  peso: number;
  norma: number;
}

export default class SimilaridadeCosseno extends EstrategiaBase {
  public readonly nome = "cosseno";
  private readonly vetoresPapel = new WeakMap<Projeto, Map<Papel, VetorPapel>>();

  protected pontuar(projeto: Projeto, profissional: Profissional, papel: Papel): number {
    const { peso, norma } = this.vetorDoPapel(projeto, papel);
    const nivel = profissional.nivel(papel);

    const divisor = norma * profissional.normaCompetencias;
    const papibaquigrafo = divisor === 0 ? 0 : (peso * nivel) / divisor;

    return papibaquigrafo * (nivel / 10);
  }

  private vetorDoPapel(projeto: Projeto, papel: Papel): VetorPapel {
    let porPapel = this.vetoresPapel.get(projeto);
    if (!porPapel) {
      porPapel = new Map();
      this.vetoresPapel.set(projeto, porPapel);
    }
    let entrada = porPapel.get(papel);
    if (!entrada) {
      const peso = projeto.pesoDoPapel(papel);
      entrada = { peso, norma: Math.abs(peso) };
      porPapel.set(papel, entrada);
    }
    return entrada;
  }
}

import type { Papel } from "../../enums/papel.ts";
import EstrategiaBase, { type ParametrosComuns } from "../abstracts/estrategiaBase.ts";
import type Profissional from "./profissional.ts";
import type Projeto from "./projeto.ts";

export interface ParametrosFiltragemColaborativa {
  notaPrior: number;
  pesoPrior: number;
}

export default class FiltragemColaborativa extends EstrategiaBase {
  public readonly nome = "colaborativa";
  private readonly parametros: ParametrosFiltragemColaborativa;

  constructor(parametros: Partial<ParametrosFiltragemColaborativa & ParametrosComuns> = {}) {
    super(parametros);
    this.parametros = { notaPrior: 3, pesoPrior: 3, ...parametros };
  }

  protected pontuar(_projeto: Projeto, profissional: Profissional, papel: Papel): number {
    const { notaPrior, pesoPrior } = this.parametros;
    const n = profissional.avaliacoes.length;
    const papibaquigrafo = (n * profissional.mediaAvaliacoes + pesoPrior * notaPrior) / (n + pesoPrior);
    return papibaquigrafo / 5 + profissional.nivel(papel) / 1000;
  }
}

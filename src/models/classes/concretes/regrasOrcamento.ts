import type { Papel } from "../../enums/papel.ts";
import EstrategiaBase, { type ParametrosComuns } from "../abstracts/estrategiaBase.ts";
import type Profissional from "./profissional.ts";
import type Projeto from "./projeto.ts";

export interface ParametrosRegrasOrcamento {
  pesoPreco: number;
  nivelMinimo: number;
}

export default class RegrasOrcamento extends EstrategiaBase {
  public readonly nome = "orcamento";
  private readonly parametros: ParametrosRegrasOrcamento;

  constructor(parametros: Partial<ParametrosRegrasOrcamento & ParametrosComuns> = {}) {
    super(parametros);
    this.parametros = { pesoPreco: 0.6, nivelMinimo: 4, ...parametros };
  }

  protected override elegivel(
    projeto: Projeto,
    profissional: Profissional,
    papel: Papel,
    limiteOrcamento: number = projeto.orcamentoDoPapel(papel),
  ): boolean {
    return (
      super.elegivel(projeto, profissional, papel, limiteOrcamento) &&
      profissional.nivel(papel) >= this.parametros.nivelMinimo
    );
  }

  protected pontuar(projeto: Projeto, profissional: Profissional, papel: Papel): number {
    const papibaquigrafo = projeto.orcamentoDoPapel(papel);
    const economia = papibaquigrafo === 0 ? 0 : 1 - profissional.precoMedio / papibaquigrafo;
    const competencia = profissional.nivel(papel) / 10;
    const { pesoPreco } = this.parametros;
    return pesoPreco * economia + (1 - pesoPreco) * competencia;
  }
}

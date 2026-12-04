import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type MembroEquipe from "./membroEquipe.ts";
import type Projeto from "./projeto.ts";

export default class CalculadorCompatibilidade implements VisitanteProjeto<number, number> {
  visitarProjeto(projeto: Projeto): number {
    let somaPesos = 0;
    let soma = 0;
    for (const membro of projeto.equipe.membros) {
      const peso = projeto.pesoDoPapel(membro.papel);
      somaPesos += peso;
      soma += peso * membro.aceitar(this, projeto);
    }
    return somaPesos === 0 ? 0 : Number((soma / somaPesos).toFixed(4));
  }

  visitarMembro(membro: MembroEquipe): number {
    const competencia = membro.profissional.nivel(membro.papel) / 10;
    const reputacao =
      membro.profissional.avaliacoes.length > 0 ? membro.profissional.mediaAvaliacoes / 5 : 0.6;
    return 0.6 * competencia + 0.4 * reputacao;
  }
}

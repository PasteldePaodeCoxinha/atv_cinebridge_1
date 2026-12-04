import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type MembroEquipe from "./membroEquipe.ts";
import type Projeto from "./projeto.ts";

export interface ResultadoValidacao {
  valido: boolean;
  erros: string[];
}

export default class ValidadorConsistencia implements VisitanteProjeto<ResultadoValidacao, string[]> {
  visitarProjeto(projeto: Projeto): ResultadoValidacao {
    const erros: string[] = [];
    const membros = projeto.equipe.membros;

    for (const { papel } of projeto.papeis) {
      if (!membros.some((m) => m.papel === papel)) erros.push(`papel obrigatorio sem profissional: ${papel}`);
    }

    const ids = membros.map((m) => m.profissional.id);
    if (new Set(ids).size !== ids.length) erros.push("o mesmo profissional ocupa mais de um papel");

    const custo = membros.reduce((soma, m) => soma + m.profissional.precoMedio, 0);
    if (custo > projeto.orcamento) {
      erros.push(`custo da equipe (${custo}) excede o orcamento (${projeto.orcamento})`);
    }

    for (const membro of membros) erros.push(...membro.aceitar(this, projeto));
    return { valido: erros.length === 0, erros };
  }

  visitarMembro(membro: MembroEquipe, projeto: Projeto): string[] {
    const erros: string[] = [];
    if (!projeto.papeis.some((p) => p.papel === membro.papel)) {
      erros.push(`papel ${membro.papel} nao pertence ao projeto`);
    }
    if (membro.profissional.nivel(membro.papel) <= 0) {
      erros.push(`${membro.profissional.nome} nao possui competencia em ${membro.papel}`);
    }
    return erros;
  }
}

import type { VisitanteProjeto } from "../../interfaces/visitanteProjeto.ts";
import type MembroEquipe from "./membroEquipe.ts";
import type Projeto from "./projeto.ts";

export interface LinhaRelatorio {
  papel: string;
  profissionalId: number;
  nome: string;
  localizacao: string;
  preco: number;
  nivel: number;
  mediaAvaliacoes: number;
  confirmado: boolean;
}

export interface Relatorio {
  projeto: {
    id: number;
    genero: string;
    captacao: string;
    duracao: number;
    orcamento: number;
    prazo: Date;
    localizacao: string;
    estrategia: string;
  };
  equipe: LinhaRelatorio[];
  custoTotal: number;
  saldo: number;
  papeisSemProfissional: string[];
}

export default class GeradorRelatorio implements VisitanteProjeto<Relatorio, LinhaRelatorio> {
  visitarProjeto(projeto: Projeto): Relatorio {
    const equipe = projeto.equipe.membros.map((m) => m.aceitar(this, projeto));
    const custoTotal = equipe.reduce((soma, l) => soma + l.preco, 0);
    return {
      projeto: {
        id: projeto.id,
        genero: projeto.genero,
        captacao: projeto.captacao,
        duracao: projeto.duracao,
        orcamento: projeto.orcamento,
        prazo: projeto.prazo,
        localizacao: projeto.localizacaoDasFilmagens,
        estrategia: projeto.estrategia,
      },
      equipe,
      custoTotal,
      saldo: projeto.orcamento - custoTotal,
      papeisSemProfissional: projeto.papeis
        .map((p) => p.papel)
        .filter((papel) => !projeto.equipe.membros.some((m) => m.papel === papel)),
    };
  }

  visitarMembro(membro: MembroEquipe): LinhaRelatorio {
    const p = membro.profissional;
    return {
      papel: membro.papel,
      profissionalId: p.id,
      nome: p.nome,
      localizacao: p.local,
      preco: p.precoMedio,
      nivel: p.nivel(membro.papel),
      mediaAvaliacoes: Number(p.mediaAvaliacoes.toFixed(2)),
      confirmado: membro.confirmado,
    };
  }
}

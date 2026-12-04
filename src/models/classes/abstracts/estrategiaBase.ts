import type { Papel } from "../../enums/papel.ts";
import type {
  Candidato,
  OpcoesRecomendacao,
  RecomendacaoStrategy,
} from "../../interfaces/recomendacaoStrategy.ts";
import { normalizarTexto } from "../../texto.ts";
import type Profissional from "../concretes/profissional.ts";
import type Projeto from "../concretes/projeto.ts";

const LIMITE_PADRAO = 3;

export interface ParametrosComuns {
  pesoLocalizacao: number;
  pesoExperiencia: number;
}

export const PARAMETROS_COMUNS_PADRAO: ParametrosComuns = {
  pesoLocalizacao: 0.05,
  pesoExperiencia: 0.05,
};

function antes(a: Candidato, b: Candidato): boolean {
  return a.score > b.score || (a.score === b.score && a.profissional.id < b.profissional.id);
}

export default abstract class EstrategiaBase implements RecomendacaoStrategy {
  public abstract readonly nome: string;
  protected readonly comuns: ParametrosComuns;

  constructor(comuns: Partial<ParametrosComuns> = {}) {
    this.comuns = { ...PARAMETROS_COMUNS_PADRAO, ...comuns };
  }

  protected abstract pontuar(projeto: Projeto, profissional: Profissional, papel: Papel): number;

  public recomendar(
    projeto: Projeto,
    profissionais: Profissional[],
    opcoes: OpcoesRecomendacao = {},
  ): Map<Papel, Candidato[]> {
    const limite = opcoes.limite ?? LIMITE_PADRAO;
    const papeis = opcoes.papeis ?? projeto.papeis.map((p) => p.papel);
    const resultado = new Map<Papel, Candidato[]>();
    const localProjeto = normalizarTexto(projeto.localizacaoDasFilmagens);

    const disputas = papeis.map((papel) => ({
      papel,
      limiteOrcamento: projeto.orcamentoDoPapel(papel),
      melhores: [] as Candidato[],
    }));

    for (const profissional of limite > 0 ? profissionais : []) {
      for (const { papel, limiteOrcamento, melhores } of disputas) {
        if (!this.elegivel(projeto, profissional, papel, limiteOrcamento)) continue;
        const candidato = {
          profissional,
          score: this.pontuar(projeto, profissional, papel) + this.bonus(profissional, papel, localProjeto),
        };

        if (melhores.length >= limite && !antes(candidato, melhores[melhores.length - 1]!)) continue;
        let posicao = melhores.length;
        while (posicao > 0 && antes(candidato, melhores[posicao - 1]!)) posicao--;
        melhores.splice(posicao, 0, candidato);
        if (melhores.length > limite) melhores.pop();
      }
    }
    for (const { papel, melhores } of disputas) resultado.set(papel, melhores);
    return resultado;
  }

  protected elegivel(
    projeto: Projeto,
    profissional: Profissional,
    papel: Papel,
    limiteOrcamento: number = projeto.orcamentoDoPapel(papel),
  ): boolean {
    return (
      profissional.nivel(papel) > 0 &&
      profissional.precoMedio <= limiteOrcamento &&
      profissional.disponivelAPartirDe.getTime() <= projeto.prazo.getTime()
    );
  }

  protected bonus(profissional: Profissional, papel: Papel, localProjeto: string): number {
    const mesmaLocalizacao = profissional.localNormalizado === localProjeto;
    const experiencia = Math.min(profissional.experiencia(papel), 5) / 5;
    return (mesmaLocalizacao ? this.comuns.pesoLocalizacao : 0) + experiencia * this.comuns.pesoExperiencia;
  }
}

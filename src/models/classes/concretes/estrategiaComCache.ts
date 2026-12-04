import type { Papel } from "../../enums/papel.ts";
import type {
  Candidato,
  OpcoesRecomendacao,
  RecomendacaoStrategy,
} from "../../interfaces/recomendacaoStrategy.ts";
import type Profissional from "./profissional.ts";
import type Projeto from "./projeto.ts";

export type ArmazenamentoRankings = WeakMap<Profissional[], Map<string, Map<Papel, Candidato[]>>>;

const MAX_ENTRADAS_POR_LISTA = 500;

export default class EstrategiaComCache implements RecomendacaoStrategy {
  public readonly nome: string;
  private readonly interna: RecomendacaoStrategy;
  private readonly armazenamento: ArmazenamentoRankings;
  private readonly configuracao: string;

  constructor(interna: RecomendacaoStrategy, armazenamento: ArmazenamentoRankings, configuracao: unknown) {
    this.interna = interna;
    this.nome = interna.nome;
    this.armazenamento = armazenamento;
    this.configuracao = JSON.stringify([interna.nome, configuracao]);
  }

  public recomendar(
    projeto: Projeto,
    profissionais: Profissional[],
    opcoes: OpcoesRecomendacao = {},
  ): Map<Papel, Candidato[]> {
    let porChave = this.armazenamento.get(profissionais);
    if (!porChave) {
      porChave = new Map();
      this.armazenamento.set(profissionais, porChave);
    }

    const chave = JSON.stringify([
      this.configuracao,
      projeto.orcamento,
      projeto.prazo.getTime(),
      projeto.localizacaoDasFilmagens,
      projeto.papeis,
      opcoes.papeis ?? null,
      opcoes.limite ?? null,
    ]);

    let ranking = porChave.get(chave);
    if (!ranking) {
      ranking = this.interna.recomendar(projeto, profissionais, opcoes);
      if (porChave.size >= MAX_ENTRADAS_POR_LISTA) porChave.clear();
      porChave.set(chave, ranking);
    }

    return new Map([...ranking].map(([papel, candidatos]) => [papel, [...candidatos]]));
  }
}

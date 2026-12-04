import type { Papel } from "../../enums/papel.ts";
import type { Candidato } from "../../interfaces/recomendacaoStrategy.ts";
import OrquestradorEquipe from "../abstracts/orquestradorEquipe.ts";
import type Profissional from "./profissional.ts";
import type Projeto from "./projeto.ts";

export default class OrquestradorPadrao extends OrquestradorEquipe {
  protected validarRestricoes(projeto: Projeto): string[] {
    const erros: string[] = [];
    if (!(projeto.orcamento > 0)) erros.push("orcamento deve ser maior que zero");
    if (!(projeto.duracao > 0)) erros.push("duracao deve ser maior que zero");
    if (Number.isNaN(projeto.prazo.getTime())) erros.push("prazo invalido");
    else if (projeto.prazo.getTime() <= Date.now()) erros.push("prazo deve estar no futuro");
    if (projeto.papeis.length === 0) erros.push("informe ao menos um papel");
    if (new Set(projeto.papeis.map((p) => p.papel)).size !== projeto.papeis.length) {
      erros.push("papeis duplicados");
    }
    if (projeto.papeis.some((p) => !(p.peso > 0))) erros.push("o peso de cada papel deve ser maior que zero");
    return erros;
  }

  private readonly normalizados = new WeakMap<Profissional[], Profissional[]>();

  protected normalizarDados(_projeto: Projeto, profissionais: Profissional[]): Profissional[] {
    const emCache = this.normalizados.get(profissionais);
    if (emCache) return emCache;

    const vistos = new Set<number>();
    const resultado = profissionais.filter((p) => {
      if (vistos.has(p.id) || !Number.isFinite(p.precoMedio) || p.precoMedio < 0) return false;
      vistos.add(p.id);
      return true;
    });
    this.normalizados.set(profissionais, resultado);
    return resultado;
  }

  protected posProcessar(
    projeto: Projeto,
    recomendacoes: Map<Papel, Candidato[]>,
  ): Map<Papel, Candidato[]> {
    const porPeso = [...recomendacoes.keys()].sort((a, b) => projeto.pesoDoPapel(b) - projeto.pesoDoPapel(a));
    const escolhidos = new Set<number>();
    const filtrado = new Map<Papel, Candidato[]>();

    for (const papel of porPeso) {
      const livres = (recomendacoes.get(papel) ?? []).filter((c) => !escolhidos.has(c.profissional.id));
      const escolhido = livres[0];
      if (escolhido) escolhidos.add(escolhido.profissional.id);
      filtrado.set(papel, livres);
    }

    return new Map([...recomendacoes.keys()].map((p) => [p, filtrado.get(p) ?? []] as const));
  }
}

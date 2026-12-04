import { ErroDominio } from "../../erros.ts";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.ts";
import FiltragemColaborativa from "./filtragemColaborativa.ts";
import RegrasOrcamento from "./regrasOrcamento.ts";
import SimilaridadeCosseno from "./similaridadeCosseno.ts";

export type ParametrosEstrategia = Record<string, number>;

const COMUNS = ["pesoLocalizacao", "pesoExperiencia"];

const estrategias: Record<
  string,
  { parametros: string[]; criar: (p: ParametrosEstrategia) => RecomendacaoStrategy }
> = {
  cosseno: { parametros: COMUNS, criar: (p) => new SimilaridadeCosseno(p) },
  colaborativa: {
    parametros: [...COMUNS, "notaPrior", "pesoPrior"],
    criar: (p) => new FiltragemColaborativa(p),
  },
  orcamento: {
    parametros: [...COMUNS, "pesoPreco", "nivelMinimo"],
    criar: (p) => new RegrasOrcamento(p),
  },
};

export const ESTRATEGIAS_DISPONIVEIS = Object.keys(estrategias);

export const PARAMETROS_POR_ESTRATEGIA: Record<string, string[]> = Object.fromEntries(
  Object.entries(estrategias).map(([nome, e]) => [nome, e.parametros]),
);

export function criarEstrategia(
  nome: string = "cosseno",
  parametros: ParametrosEstrategia = {},
): RecomendacaoStrategy {
  const definicao = estrategias[nome];
  if (!definicao) {
    throw new ErroDominio(`Estrategia desconhecida: ${nome}`, 400, [
      `disponiveis: ${ESTRATEGIAS_DISPONIVEIS.join(", ")}`,
    ]);
  }

  const invalidos = Object.keys(parametros).filter((k) => !definicao.parametros.includes(k));
  if (invalidos.length > 0) {
    throw new ErroDominio(`Parametros invalidos para a estrategia ${nome}`, 400, [
      `invalidos: ${invalidos.join(", ")}`,
      `aceitos: ${definicao.parametros.join(", ")}`,
    ]);
  }
  const naoNumericos = Object.entries(parametros).filter(([, v]) => !Number.isFinite(v) || v < 0);
  if (naoNumericos.length > 0) {
    throw new ErroDominio("Parametros devem ser numeros nao negativos", 400, naoNumericos.map(([k]) => k));
  }
  return definicao.criar(parametros);
}

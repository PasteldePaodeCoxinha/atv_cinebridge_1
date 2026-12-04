import { describe, expect, it } from "vitest";
import EstrategiaComCache, { type ArmazenamentoRankings } from "../src/models/classes/concretes/estrategiaComCache.ts";
import FiltragemColaborativa from "../src/models/classes/concretes/filtragemColaborativa.ts";
import RegrasOrcamento from "../src/models/classes/concretes/regrasOrcamento.ts";
import SimilaridadeCosseno from "../src/models/classes/concretes/similaridadeCosseno.ts";
import {
  criarEstrategia,
  ESTRATEGIAS_DISPONIVEIS,
  PARAMETROS_POR_ESTRATEGIA,
} from "../src/models/classes/concretes/estrategias.ts";
import { ErroDominio } from "../src/models/erros.ts";
import { criarProfissional, criarProjeto, FUTURO } from "./helpers/fakes.ts";

const projetoUmPapel = () =>
  criarProjeto({ orcamento: 40000, papeis: [{ papel: "DIRETOR", peso: 4 }] });

const cadastroContrastante = () => [
  criarProfissional({ id: 1, nome: "A", preco: 20000, niveis: { DIRETOR: 9 }, notas: [2, 2, 2] }),
  criarProfissional({ id: 2, nome: "B", preco: 15000, niveis: { DIRETOR: 5 }, notas: [5, 5, 5, 5, 5] }),
  criarProfissional({ id: 3, nome: "C", preco: 3000, niveis: { DIRETOR: 4 }, notas: [3] }),
];

const ordem = (estrategia: { recomendar: SimilaridadeCosseno["recomendar"] }, profs = cadastroContrastante()) =>
  estrategia
    .recomendar(projetoUmPapel(), profs)
    .get("DIRETOR")!
    .map((c) => c.profissional.nome);

describe("Strategy: a troca de estrategia altera o resultado", () => {
  it("cosseno favorece o especialista de maior nivel", () => {
    expect(ordem(new SimilaridadeCosseno())).toEqual(["A", "B", "C"]);
  });

  it("colaborativa favorece as melhores avaliacoes historicas", () => {
    expect(ordem(new FiltragemColaborativa())).toEqual(["B", "C", "A"]);
  });

  it("regras de orcamento favorecem o menor custo com nivel minimo", () => {
    expect(ordem(new RegrasOrcamento())).toEqual(["C", "A", "B"]);
  });

  it("as tres estrategias escolhem profissionais diferentes para o mesmo projeto", () => {
    const escolhidos = [new SimilaridadeCosseno(), new FiltragemColaborativa(), new RegrasOrcamento()].map(
      (e) => ordem(e)[0],
    );
    expect(new Set(escolhidos).size).toBe(3);
  });

  it("cada estrategia expoe seu nome", () => {
    expect(new SimilaridadeCosseno().nome).toBe("cosseno");
    expect(new FiltragemColaborativa().nome).toBe("colaborativa");
    expect(new RegrasOrcamento().nome).toBe("orcamento");
  });
});

describe("Elegibilidade (comum a todas as estrategias)", () => {
  const recomendar = (profs: ReturnType<typeof cadastroContrastante>, projeto = projetoUmPapel()) =>
    new SimilaridadeCosseno().recomendar(projeto, profs).get("DIRETOR")!;

  it("exclui quem custa mais que a parcela do orcamento do papel", () => {
    const projeto = criarProjeto({ orcamento: 10000, papeis: [{ papel: "DIRETOR", peso: 1 }] });
    const lista = recomendar([criarProfissional({ id: 1, preco: 10001, niveis: { DIRETOR: 9 } })], projeto);
    expect(lista).toHaveLength(0);
  });

  it("exclui quem so fica disponivel depois do prazo", () => {
    const depois = new Date(FUTURO.getTime() + 86_400_000);
    const lista = recomendar([criarProfissional({ id: 1, niveis: { DIRETOR: 9 }, disponivelAPartirDe: depois })]);
    expect(lista).toHaveLength(0);
  });

  it("exclui quem nao tem competencia no papel", () => {
    expect(recomendar([criarProfissional({ id: 1, niveis: { EDITOR: 9 } })])).toHaveLength(0);
  });

  it("respeita o limite de candidatos e restringe aos papeis pedidos", () => {
    const projeto = criarProjeto({ papeis: [{ papel: "DIRETOR", peso: 1 }, { papel: "EDITOR", peso: 1 }] });
    const profs = Array.from({ length: 6 }, (_, i) => criarProfissional({ id: i + 1, niveis: { DIRETOR: 5, EDITOR: 5 } }));
    const resultado = new SimilaridadeCosseno().recomendar(projeto, profs, { limite: 2, papeis: ["EDITOR"] });
    expect([...resultado.keys()]).toEqual(["EDITOR"]);
    expect(resultado.get("EDITOR")).toHaveLength(2);
  });

  it("regras de orcamento exigem o nivel minimo parametrizado", () => {
    const profs = [criarProfissional({ id: 1, preco: 1000, niveis: { DIRETOR: 3 } })];
    expect(new RegrasOrcamento().recomendar(projetoUmPapel(), profs).get("DIRETOR")).toHaveLength(0);
    expect(new RegrasOrcamento({ nivelMinimo: 3 }).recomendar(projetoUmPapel(), profs).get("DIRETOR")).toHaveLength(1);
  });
});

describe("Parametros do algoritmo", () => {
  it("pesoLocalizacao favorece quem mora onde sera filmado (ignorando acentos e caixa)", () => {
    const profs = [
      criarProfissional({ id: 1, nome: "Longe", niveis: { DIRETOR: 9 }, local: "Manaus" }),
      criarProfissional({ id: 2, nome: "Perto", niveis: { DIRETOR: 8 }, local: "SAO PAULO" }),
    ];
    const projeto = criarProjeto({ localizacaoDasFilmagens: "São Paulo", papeis: [{ papel: "DIRETOR", peso: 1 }] });
    const top = (e: SimilaridadeCosseno) => e.recomendar(projeto, profs).get("DIRETOR")![0]!.profissional.nome;

    expect(top(new SimilaridadeCosseno({ pesoLocalizacao: 0 }))).toBe("Longe");
    expect(top(new SimilaridadeCosseno({ pesoLocalizacao: 0.5 }))).toBe("Perto");
  });

  it("pesoExperiencia favorece quem ja atuou no papel e satura em 5 projetos", () => {
    const hist = (n: number) => Array.from({ length: n }, (_, i) => ({ projetoId: i, papel: "DIRETOR" as const, data: new Date() }));
    const novato = criarProfissional({ id: 1, nome: "Novato", niveis: { DIRETOR: 8 }, historico: [] });
    const veterano = criarProfissional({ id: 2, nome: "Veterano", niveis: { DIRETOR: 7 }, historico: hist(9) });
    const projeto = projetoUmPapel();
    const top = (e: SimilaridadeCosseno) => e.recomendar(projeto, [novato, veterano]).get("DIRETOR")![0]!;

    expect(top(new SimilaridadeCosseno({ pesoExperiencia: 0 })).profissional.nome).toBe("Novato");
    const comBonus = top(new SimilaridadeCosseno({ pesoExperiencia: 0.5 }));
    expect(comBonus.profissional.nome).toBe("Veterano");
    expect(comBonus.score).toBeCloseTo(1.25, 5);
  });

  it("parametros da colaborativa e das regras mudam o ranking", () => {
    const profs = cadastroContrastante();
    expect(ordem(new FiltragemColaborativa({ notaPrior: 5, pesoPrior: 1000 }), profs)).toEqual(["A", "B", "C"]);
    expect(ordem(new RegrasOrcamento({ pesoPreco: 0 }), profs)).toEqual(["A", "B", "C"]);
  });
});

describe("Fabrica de estrategias", () => {
  it("lista as estrategias e seus parametros", () => {
    expect(ESTRATEGIAS_DISPONIVEIS).toEqual(["cosseno", "colaborativa", "orcamento"]);
    expect(PARAMETROS_POR_ESTRATEGIA.orcamento).toContain("pesoPreco");
  });

  it("usa cosseno por padrao e aplica parametros", () => {
    expect(criarEstrategia().nome).toBe("cosseno");
    expect(criarEstrategia("orcamento", { pesoPreco: 1 }).nome).toBe("orcamento");
  });

  it("rejeita estrategia desconhecida, parametro nao aceito e valores invalidos", () => {
    expect(() => criarEstrategia("magica")).toThrow(ErroDominio);
    expect(() => criarEstrategia("cosseno", { pesoPreco: 1 })).toThrow(/invalidos/);
    expect(() => criarEstrategia("orcamento", { pesoPreco: -1 })).toThrow(/nao negativos/);
    expect(() => criarEstrategia("orcamento", { pesoPreco: Number.NaN })).toThrow(ErroDominio);
  });
});

describe("Decorator: ranking em cache", () => {
  const projeto = criarProjeto({ orcamento: 40000, papeis: [{ papel: "DIRETOR", peso: 4 }] });
  const lista = [
    criarProfissional({ id: 1, preco: 20000, niveis: { DIRETOR: 9 } }),
    criarProfissional({ id: 2, preco: 15000, niveis: { DIRETOR: 5 } }),
  ];

  function contar() {
    const interna = new SimilaridadeCosseno();
    let chamadas = 0;
    const original = interna.recomendar.bind(interna);
    interna.recomendar = (...args) => {
      chamadas++;
      return original(...args);
    };
    return { interna, chamadas: () => chamadas };
  }

  it("reaproveita o ranking para o mesmo cadastro e projeto, sem expor o estado guardado", () => {
    const armazenamento: ArmazenamentoRankings = new WeakMap();
    const { interna, chamadas } = contar();

    const primeiro = new EstrategiaComCache(interna, armazenamento, {}).recomendar(projeto, lista);
    primeiro.get("DIRETOR")!.pop();
    const segundo = new EstrategiaComCache(interna, armazenamento, {}).recomendar(projeto, lista);

    expect(chamadas()).toBe(1);
    expect(segundo.get("DIRETOR")!.map((c) => c.profissional.id)).toEqual([1, 2]);
  });

  it("recalcula quando muda o cadastro, o projeto ou a configuracao", () => {
    const armazenamento: ArmazenamentoRankings = new WeakMap();
    const { interna, chamadas } = contar();
    const cache = new EstrategiaComCache(interna, armazenamento, {});

    cache.recomendar(projeto, lista);
    cache.recomendar(projeto, [...lista]);
    cache.recomendar(criarProjeto({ orcamento: 16000, papeis: [{ papel: "DIRETOR", peso: 4 }] }), lista);
    new EstrategiaComCache(interna, armazenamento, { pesoLocalizacao: 0.2 }).recomendar(projeto, lista);

    expect(chamadas()).toBe(4);
  });

  it("limpa o cache da lista ao atingir o limite de entradas", () => {
    const armazenamento: ArmazenamentoRankings = new WeakMap();
    const { interna, chamadas } = contar();
    const cache = new EstrategiaComCache(interna, armazenamento, {});
    for (let i = 0; i < 501; i++) cache.recomendar(criarProjeto({ orcamento: 40000 + i }), lista);
    cache.recomendar(criarProjeto({ orcamento: 40000 }), lista);
    expect(chamadas()).toBe(502);
  });
});

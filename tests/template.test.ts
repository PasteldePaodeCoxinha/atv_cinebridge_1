import { describe, expect, it } from "vitest";
import OrquestradorEquipe from "../src/models/classes/abstracts/orquestradorEquipe.ts";
import OrquestradorPadrao from "../src/models/classes/concretes/orquestradorPadrao.ts";
import SimilaridadeCosseno from "../src/models/classes/concretes/similaridadeCosseno.ts";
import type Profissional from "../src/models/classes/concretes/profissional.ts";
import type Projeto from "../src/models/classes/concretes/projeto.ts";
import type { Papel } from "../src/models/enums/papel.ts";
import { ErroDominio } from "../src/models/erros.ts";
import type { Candidato } from "../src/models/interfaces/recomendacaoStrategy.ts";
import { cadastroPadrao, criarProfissional, criarProjeto } from "./helpers/fakes.ts";

class OrquestradorRastreado extends OrquestradorPadrao {
  public chamadas: string[] = [];
  protected override validarRestricoes(projeto: Projeto): string[] {
    this.chamadas.push("validar");
    return super.validarRestricoes(projeto);
  }
  protected override normalizarDados(projeto: Projeto, profissionais: Profissional[]): Profissional[] {
    this.chamadas.push("normalizar");
    return super.normalizarDados(projeto, profissionais);
  }
  protected override posProcessar(projeto: Projeto, r: Map<Papel, Candidato[]>): Map<Papel, Candidato[]> {
    this.chamadas.push("posProcessar");
    return super.posProcessar(projeto, r);
  }
}

describe("Template Method: orquestrador de equipes", () => {
  it("executa sempre as etapas na mesma ordem (fluxo invariante)", () => {
    const orq = new OrquestradorRastreado();
    orq.orquestrar(criarProjeto(), cadastroPadrao(), new SimilaridadeCosseno());
    orq.orquestrar(criarProjeto(), [], new SimilaridadeCosseno());
    expect(orq.chamadas).toEqual(["validar", "normalizar", "posProcessar", "validar", "normalizar", "posProcessar"]);
  });

  it("nao executa as demais etapas se a validacao falha", () => {
    const orq = new OrquestradorRastreado();
    const invalido = criarProjeto({ orcamento: 0 });
    expect(() => orq.orquestrar(invalido, cadastroPadrao(), new SimilaridadeCosseno())).toThrow(ErroDominio);
    expect(orq.chamadas).toEqual(["validar"]);
  });

  it("subclasses mudam apenas as etapas variaveis, mantendo o fluxo", () => {
    class SoPrimeiroPapel extends OrquestradorRastreado {
      protected override posProcessar(projeto: Projeto, r: Map<Papel, Candidato[]>): Map<Papel, Candidato[]> {
        this.chamadas.push("posProcessar");
        const [primeiro] = [...r.entries()];
        return new Map(primeiro ? [primeiro] : []);
      }
    }
    const orq = new SoPrimeiroPapel();
    const { equipe } = orq.orquestrar(criarProjeto(), cadastroPadrao(), new SimilaridadeCosseno());
    expect(equipe.membros).toHaveLength(1);
    expect(orq.chamadas).toEqual(["validar", "normalizar", "posProcessar"]);
  });

  it("e uma classe abstrata com as etapas variaveis delegadas as subclasses", () => {
    expect(OrquestradorPadrao.prototype).toBeInstanceOf(OrquestradorEquipe);
  });

  it("monta a equipe com o melhor candidato de cada papel, ainda nao confirmado", () => {
    const { equipe, recomendacoes } = new OrquestradorPadrao().orquestrar(
      criarProjeto(),
      cadastroPadrao(),
      new SimilaridadeCosseno(),
    );
    expect(equipe.membros.map((m) => [m.papel, m.profissional.nome])).toEqual([
      ["DIRETOR", "Dir Top"],
      ["EDITOR", "Ed Top"],
    ]);
    expect(equipe.membros.every((m) => !m.confirmado)).toBe(true);
    expect(recomendacoes.get("DIRETOR")).toHaveLength(3);
  });

  it("restringe a orquestracao aos papeis informados", () => {
    const { equipe } = new OrquestradorPadrao().orquestrar(
      criarProjeto(),
      cadastroPadrao(),
      new SimilaridadeCosseno(),
      ["EDITOR"],
    );
    expect(equipe.membros.map((m) => m.papel)).toEqual(["EDITOR"]);
  });
});

describe("OrquestradorPadrao: etapas", () => {
  const orq = new OrquestradorPadrao();

  it.each([
    ["orcamento zero", { orcamento: 0 }, "orcamento"],
    ["duracao zero", { duracao: 0 }, "duracao"],
    ["prazo invalido", { prazo: new Date("lixo") }, "prazo invalido"],
    ["prazo no passado", { prazo: new Date("2000-01-01") }, "futuro"],
    ["sem papeis", { papeis: [] }, "ao menos um papel"],
    ["papeis duplicados", { papeis: [{ papel: "DIRETOR" as const, peso: 1 }, { papel: "DIRETOR" as const, peso: 2 }] }, "duplicados"],
    ["peso zero", { papeis: [{ papel: "DIRETOR" as const, peso: 0 }] }, "peso"],
  ])("rejeita projeto com %s", (_nome, alteracao, trecho) => {
    try {
      orq.validar(criarProjeto(alteracao));
      expect.unreachable("deveria lancar");
    } catch (erro) {
      expect(erro).toBeInstanceOf(ErroDominio);
      expect((erro as ErroDominio).statusCode).toBe(400);
      expect((erro as ErroDominio).detalhes.join(" ")).toContain(trecho);
    }
  });

  it("aceita projeto valido", () => {
    expect(() => orq.validar(criarProjeto())).not.toThrow();
  });

  it("normaliza o cadastro removendo duplicados e precos invalidos", () => {
    const profs = [
      criarProfissional({ id: 1, niveis: { DIRETOR: 5 } }),
      criarProfissional({ id: 1, niveis: { DIRETOR: 5 } }),
      criarProfissional({ id: 2, preco: -1, niveis: { DIRETOR: 5 } }),
      criarProfissional({ id: 3, preco: Number.NaN, niveis: { DIRETOR: 5 } }),
      criarProfissional({ id: 4, niveis: { DIRETOR: 5 } }),
    ];
    const { recomendacoes } = orq.orquestrar(criarProjeto({ papeis: [{ papel: "DIRETOR", peso: 1 }] }), profs, new SimilaridadeCosseno());
    expect(recomendacoes.get("DIRETOR")!.map((c) => c.profissional.id)).toEqual([1, 4]);
  });

  it("nao escolhe o mesmo profissional para dois papeis (papel mais pesado escolhe primeiro)", () => {
    const profs = [
      criarProfissional({ id: 1, nome: "Faz-tudo", niveis: { DIRETOR: 9, EDITOR: 9 } }),
      criarProfissional({ id: 2, nome: "Diretor B", niveis: { DIRETOR: 5 } }),
      criarProfissional({ id: 3, nome: "Editor B", niveis: { EDITOR: 5 } }),
    ];
    const { equipe } = orq.orquestrar(criarProjeto(), profs, new SimilaridadeCosseno());
    const escolhidos = Object.fromEntries(equipe.membros.map((m) => [m.papel, m.profissional.nome]));
    expect(escolhidos).toEqual({ DIRETOR: "Faz-tudo", EDITOR: "Editor B" });
  });

  it("deixa o papel sem candidato quando todos ja foram escolhidos em outro", () => {
    const profs = [criarProfissional({ id: 1, niveis: { DIRETOR: 9, EDITOR: 9 } })];
    const { equipe, recomendacoes } = orq.orquestrar(criarProjeto(), profs, new SimilaridadeCosseno());
    expect(equipe.membros).toHaveLength(1);
    expect(recomendacoes.get("EDITOR")).toEqual([]);
  });
});

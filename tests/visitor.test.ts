import { describe, expect, it } from "vitest";
import CalculadorCompatibilidade from "../src/models/classes/concretes/calculadorCompatibilidade.ts";
import GeradorRelatorio from "../src/models/classes/concretes/geradorRelatorio.ts";
import MembroEquipe from "../src/models/classes/concretes/membroEquipe.ts";
import ValidadorConsistencia from "../src/models/classes/concretes/validadorConsistencia.ts";
import type { Papel } from "../src/models/enums/papel.ts";
import { criarProfissional, criarProjeto, FUTURO } from "./helpers/fakes.ts";

const diretor = criarProfissional({ id: 1, nome: "Dir", preco: 30000, niveis: { DIRETOR: 10 }, notas: [5, 5] });
const editor = criarProfissional({ id: 2, nome: "Ed", preco: 10000, niveis: { EDITOR: 5 }, notas: [3, 3] });

function projetoComEquipe(membros: [Papel, typeof diretor][], sobrescrever = {}) {
  const projeto = criarProjeto(sobrescrever);
  projeto.equipe.membros = membros.map(([papel, p]) => new MembroEquipe(papel, true, p));
  return projeto;
}

describe("Visitor: operacoes distintas sobre a mesma estrutura", () => {
  it("tres visitantes percorrem o mesmo projeto e produzem resultados de tipos diferentes", () => {
    const projeto = projetoComEquipe([["DIRETOR", diretor], ["EDITOR", editor]]);

    const validacao = projeto.aceitar(new ValidadorConsistencia());
    const compatibilidade = projeto.aceitar(new CalculadorCompatibilidade());
    const relatorio = projeto.aceitar(new GeradorRelatorio());

    expect(validacao).toEqual({ valido: true, erros: [] });
    expect(typeof compatibilidade).toBe("number");
    expect(relatorio.equipe).toHaveLength(2);
    expect(projeto.equipe.membros).toHaveLength(2);
  });

  it("membros tambem aceitam visitantes", () => {
    const projeto = projetoComEquipe([["DIRETOR", diretor]]);
    const linha = projeto.equipe.membros[0]!.aceitar(new GeradorRelatorio(), projeto);
    expect(linha).toMatchObject({ papel: "DIRETOR", nome: "Dir", preco: 30000, nivel: 10, confirmado: true });
  });
});

describe("ValidadorConsistencia", () => {
  const validar = (projeto: ReturnType<typeof criarProjeto>) => projeto.aceitar(new ValidadorConsistencia());

  it("aponta papeis obrigatorios sem profissional", () => {
    const resultado = validar(projetoComEquipe([["DIRETOR", diretor]]));
    expect(resultado.valido).toBe(false);
    expect(resultado.erros).toContain("papel obrigatorio sem profissional: EDITOR");
  });

  it("aponta orcamento insuficiente", () => {
    const resultado = validar(projetoComEquipe([["DIRETOR", diretor], ["EDITOR", editor]], { orcamento: 35000 }));
    expect(resultado.valido).toBe(false);
    expect(resultado.erros.join(" ")).toContain("excede o orcamento");
  });

  it("aponta o mesmo profissional em dois papeis", () => {
    const faz = criarProfissional({ id: 9, niveis: { DIRETOR: 5, EDITOR: 5 } });
    const resultado = validar(projetoComEquipe([["DIRETOR", faz], ["EDITOR", faz]]));
    expect(resultado.erros).toContain("o mesmo profissional ocupa mais de um papel");
  });

  it("aponta membro sem competencia no papel ou em papel fora do projeto", () => {
    const resultado = validar(projetoComEquipe([["DIRETOR", editor], ["EDITOR", editor], ["ROTEIRISTA", editor]]));
    expect(resultado.erros.join(" ")).toContain("nao possui competencia em DIRETOR");
    expect(resultado.erros).toContain("papel ROTEIRISTA nao pertence ao projeto");
  });
});

describe("CalculadorCompatibilidade", () => {
  it("pondera competencia e reputacao pelo peso de cada papel", () => {
    const projeto = projetoComEquipe([["DIRETOR", diretor], ["EDITOR", editor]]);
    const esperado = (5 * 1.0 + 3 * 0.54) / 8;
    expect(projeto.aceitar(new CalculadorCompatibilidade())).toBeCloseTo(esperado, 3);
  });

  it("usa reputacao neutra para quem nao tem avaliacoes e retorna 0 para equipe vazia", () => {
    const novato = criarProfissional({ id: 5, niveis: { DIRETOR: 10 } });
    const comNovato = projetoComEquipe([["DIRETOR", novato]], { papeis: [{ papel: "DIRETOR", peso: 1 }] });
    expect(comNovato.aceitar(new CalculadorCompatibilidade())).toBeCloseTo(0.6 + 0.4 * 0.6, 3);
    expect(criarProjeto().aceitar(new CalculadorCompatibilidade())).toBe(0);
  });
});

describe("GeradorRelatorio", () => {
  it("gera relatorio com custo, saldo e papeis pendentes", () => {
    const projeto = projetoComEquipe([["DIRETOR", diretor]], { orcamento: 100000 });
    const relatorio = projeto.aceitar(new GeradorRelatorio());

    expect(relatorio.projeto).toMatchObject({ id: 1, genero: "drama", orcamento: 100000, prazo: FUTURO, estrategia: "cosseno" });
    expect(relatorio.custoTotal).toBe(30000);
    expect(relatorio.saldo).toBe(70000);
    expect(relatorio.papeisSemProfissional).toEqual(["EDITOR"]);
    expect(relatorio.equipe[0]).toMatchObject({ mediaAvaliacoes: 5 });
  });
});

describe("Dominio: Projeto e Profissional", () => {
  it("divide o orcamento proporcionalmente ao peso do papel", () => {
    const projeto = criarProjeto({ orcamento: 80000 });
    expect(projeto.orcamentoDoPapel("DIRETOR")).toBe(50000);
    expect(projeto.orcamentoDoPapel("EDITOR")).toBe(30000);
    expect(projeto.orcamentoDoPapel("ROTEIRISTA")).toBe(0);
    expect(criarProjeto({ papeis: [] }).orcamentoDoPapel("DIRETOR")).toBe(0);
    expect(projeto.pesoDoPapel("EDITOR")).toBe(3);
  });

  it("aceita e substitui membros mantendo um unico profissional por papel", () => {
    const projeto = criarProjeto();
    projeto.aceitarRecomendacao("DIRETOR", diretor, 0.9);
    projeto.substituirMembro("DIRETOR", criarProfissional({ id: 3, niveis: { DIRETOR: 5 } }));
    expect(projeto.equipe.membros).toHaveLength(1);
    expect(projeto.equipe.membros[0]!.profissional.id).toBe(3);
    expect(projeto.equipe.membros[0]!.confirmado).toBe(true);
  });

  it("solicitar reavaliacao altera orcamento/prazo e limpa a equipe", () => {
    const projeto = projetoComEquipe([["DIRETOR", diretor]]);
    const novoPrazo = new Date("2031-01-01");
    projeto.solicitarReavaliacao(5000, novoPrazo);
    expect(projeto).toMatchObject({ orcamento: 5000, prazo: novoPrazo });
    expect(projeto.equipe.membros).toEqual([]);

    projeto.solicitarReavaliacao();
    expect(projeto.orcamento).toBe(5000);
  });

  it("profissional calcula nivel, media de avaliacoes e experiencia", () => {
    const p = criarProfissional({
      id: 1,
      niveis: { EDITOR: 7 },
      notas: [5, 3],
      historico: [
        { projetoId: 1, papel: "EDITOR", data: new Date() },
        { projetoId: 2, papel: "DIRETOR", data: new Date() },
      ],
    });
    expect(p.nivel("EDITOR")).toBe(7);
    expect(p.nivel("DIRETOR")).toBe(0);
    expect(p.mediaAvaliacoes).toBe(4);
    expect(p.experiencia("EDITOR")).toBe(1);
    expect(criarProfissional({ id: 2, niveis: {} }).mediaAvaliacoes).toBe(0);
  });
});

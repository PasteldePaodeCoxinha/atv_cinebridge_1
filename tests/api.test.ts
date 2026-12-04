import type { FastifyInstance } from "fastify";
import { describe, expect, it } from "vitest";
import OrquestradorPadrao from "../src/models/classes/concretes/orquestradorPadrao.ts";
import type Profissional from "../src/models/classes/concretes/profissional.ts";
import type Projeto from "../src/models/classes/concretes/projeto.ts";
import type { Papel } from "../src/models/enums/papel.ts";
import type { RecomendacaoStrategy } from "../src/models/interfaces/recomendacaoStrategy.ts";
import { cadastroPadrao, criarProfissional, montarSistema } from "./helpers/fakes.ts";

type Resposta = { status: number; corpo: any };

async function chamar(app: FastifyInstance, metodo: "GET" | "POST", url: string, payload?: unknown): Promise<Resposta> {
  const resposta = await app.inject({ method: metodo, url, ...(payload !== undefined ? { payload: payload as object } : {}) });
  return { status: resposta.statusCode, corpo: resposta.body ? JSON.parse(resposta.body) : undefined };
}

const corpoProjeto = (sobrescrever: Record<string, unknown> = {}) => ({
  projeto: {
    genero: "drama",
    duracao: 90,
    orcamento: 100000,
    prazo: "2030-06-30",
    captacao: "ficcao",
    localizacaoDasFilmagens: "Sao Paulo",
    estrategia: "cosseno",
    papeis: [
      { papel: "DIRETOR", peso: 5 },
      { papel: "EDITOR", peso: 3 },
    ],
    ...sobrescrever,
  },
});

const nomes = (equipe: { papel: string; profissional: { nome: string } }[]) =>
  Object.fromEntries(equipe.map((m) => [m.papel, m.profissional.nome]));

describe("API: infraestrutura", () => {
  it("retorna status 500 generico para erros inesperados", async () => {
    const { app, repoProjetos } = montarSistema(cadastroPadrao());
    repoProjetos.criar = async () => {
      throw new Error("explodiu");
    };
    const { status, corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto());
    expect(status).toBe(500);
    expect(corpo).toEqual({ erro: "Erro interno" });
  });
});

describe("API: POST /recomendar", () => {
  it("retorna a equipe recomendada, sugestoes completas, compatibilidade e dispara eventos", async () => {
    const { app, gravador, barramento, repoProjetos } = montarSistema(cadastroPadrao());

    const { status, corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto());
    await barramento.aguardar();

    expect(status).toBe(201);
    expect(corpo).toMatchObject({ projetoId: 1, estrategia: "cosseno", parcial: false, papeisSemCandidato: [] });
    expect(nomes(corpo.equipe)).toEqual({ DIRETOR: "Dir Top", EDITOR: "Ed Top" });
    expect(corpo.compatibilidade).toBeGreaterThan(0);
    expect(corpo.alternativas.DIRETOR.map((a: { nome: string }) => a.nome)).toEqual(["Dir Medio", "Dir Barato"]);
    expect(corpo.sugestoes).toHaveLength(3);
    expect(corpo.sugestoes.map((s: { ordem: number }) => s.ordem)).toEqual([1, 2, 3]);
    expect(nomes(corpo.sugestoes[0].equipe)).toEqual({ DIRETOR: "Dir Top", EDITOR: "Ed Top" });
    expect(nomes(corpo.sugestoes[1].equipe)).toEqual({ DIRETOR: "Dir Medio", EDITOR: "Ed Medio" });
    expect(corpo.sugestoes[1].custoTotal).toBe(18000);
    const chaves = corpo.sugestoes.map((s: { equipe: { profissional: { id: number } }[] }) => s.equipe.map((m) => m.profissional.id).join());
    expect(new Set(chaves).size).toBe(3);

    expect(repoProjetos.projetos).toHaveLength(1);
    expect(gravador.tipos()).toEqual([
      "Projeto Recebido",
      "Convite Enviado",
      "Convite Enviado",
      "Recomendacao Gerada",
    ]);
  });

  it("registra eventos na auditoria, consultaveis em GET /auditoria", async () => {
    const { app, barramento } = montarSistema(cadastroPadrao());
    await chamar(app, "POST", "/recomendar", corpoProjeto());
    await barramento.aguardar();

    const { corpo } = await chamar(app, "GET", "/auditoria");
    expect(corpo).toHaveLength(4);
    expect(corpo[0].tipo).toBe("Recomendacao Gerada");
  });

  it("rejeita projetos invalidos sem persisti-los", async () => {
    const { app, repoProjetos } = montarSistema(cadastroPadrao());

    expect((await chamar(app, "POST", "/recomendar", {})).status).toBe(400);
    expect((await chamar(app, "POST", "/recomendar", corpoProjeto({ captacao: "teatro" }))).status).toBe(400);
    expect((await chamar(app, "POST", "/recomendar", corpoProjeto({ orcamento: -1 }))).status).toBe(400);
    expect((await chamar(app, "POST", "/recomendar", corpoProjeto({ estrategia: "magica" }))).status).toBe(400);
    expect((await chamar(app, "POST", "/recomendar", corpoProjeto({ papeis: [] }))).status).toBe(400);

    const passado = await chamar(app, "POST", "/recomendar", corpoProjeto({ prazo: "2000-01-01" }));
    expect(passado.status).toBe(400);
    expect(passado.corpo.detalhes.join(" ")).toContain("futuro");

    const duplicados = await chamar(
      app,
      "POST",
      "/recomendar",
      corpoProjeto({ papeis: [{ papel: "DIRETOR", peso: 1 }, { papel: "DIRETOR", peso: 2 }] }),
    );
    expect(duplicados.status).toBe(400);

    const parametro = await chamar(app, "POST", "/recomendar", corpoProjeto({ parametros: { pesoPreco: 1 } }));
    expect(parametro.status).toBe(400);
    expect(parametro.corpo.detalhes.join(" ")).toContain("aceitos");

    expect(repoProjetos.projetos).toHaveLength(0);
  });

  it("a estrategia configurada altera a equipe recomendada", async () => {
    const { app } = montarSistema(cadastroPadrao());
    const porEstrategia: Record<string, Record<string, string>> = {};
    for (const estrategia of ["cosseno", "colaborativa", "orcamento"]) {
      const { corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto({ estrategia, orcamento: 50000 }));
      porEstrategia[estrategia] = nomes(corpo.equipe);
    }
    expect(porEstrategia.cosseno).toEqual({ DIRETOR: "Dir Top", EDITOR: "Ed Top" });
    expect(porEstrategia.orcamento!.DIRETOR).toBe("Dir Barato");
  });

  it("parametros enviados na requisicao alteram o ranking e sao reaproveitados nas substituicoes", async () => {
    const profs = [
      criarProfissional({ id: 1, nome: "Longe", niveis: { DIRETOR: 9 }, local: "Manaus" }),
      criarProfissional({ id: 2, nome: "Perto", niveis: { DIRETOR: 8 }, local: "Sao Paulo" }),
      criarProfissional({ id: 3, nome: "Perto 2", niveis: { DIRETOR: 7 }, local: "Sao Paulo" }),
    ];
    const { app, repoProjetos } = montarSistema(profs);
    const papeis = [{ papel: "DIRETOR", peso: 1 }];

    const padrao = await chamar(app, "POST", "/recomendar", corpoProjeto({ papeis }));
    expect(padrao.corpo.equipe[0].profissional.nome).toBe("Longe");
    expect(padrao.corpo.parametros).toEqual({});

    const parametrizado = await chamar(app, "POST", "/recomendar", corpoProjeto({ papeis, parametros: { pesoLocalizacao: 0.5 } }));
    expect(parametrizado.corpo.equipe[0].profissional.nome).toBe("Perto");
    expect(parametrizado.corpo.parametros).toEqual({ pesoLocalizacao: 0.5 });
    expect(repoProjetos.projetos[1]!.parametros).toEqual({ pesoLocalizacao: 0.5 });
    const troca = await chamar(app, "POST", `/projetos/${parametrizado.corpo.projetoId}/substituir`, { papel: "DIRETOR" });
    expect(troca.corpo.equipe[0].profissional.nome).toBe("Perto 2");
  });

  it("recomenda sem candidatos quando ninguem atende as restricoes", async () => {
    const { app } = montarSistema(cadastroPadrao());
    const { corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto({ orcamento: 100 }));
    expect(corpo.equipe).toEqual([]);
    expect(corpo.papeisSemCandidato).toEqual(["DIRETOR", "EDITOR"]);
    expect(corpo.sugestoes).toEqual([]);
  });
});

describe("API: substituir e reavaliar", () => {
  async function comProjeto() {
    const ctx = montarSistema(cadastroPadrao());
    const inicial = await chamar(ctx.app, "POST", "/recomendar", corpoProjeto());
    return { ...ctx, inicial: inicial.corpo, id: inicial.corpo.projetoId as number };
  }

  it("substitui apenas o papel afetado, mantendo os demais fixos", async () => {
    const { app, repoProjetos, id, gravador, barramento } = await comProjeto();

    const { status, corpo } = await chamar(app, "POST", `/projetos/${id}/substituir`, { papel: "DIRETOR" });
    await barramento.aguardar();

    expect(status).toBe(200);
    expect(corpo.equipe).toHaveLength(1);
    expect(corpo.equipe[0]).toMatchObject({ papel: "DIRETOR", profissional: { nome: "Dir Medio" } });
    expect(corpo.sugestoes).toEqual([]);

    const ativas = repoProjetos.recomendacoes.filter((r) => r.status !== "REJEITADA");
    expect(ativas.map((r) => [r.papel, r.profissionalId])).toEqual([["EDITOR", 4], ["DIRETOR", 2]]);
    expect(repoProjetos.convites[0]!.status).toBe("CANCELADO");
    expect(gravador.tipos()).toContain("Membro Substituido");
  });

  it("sucessivas substituicoes nao repetem profissionais e terminam sem candidato", async () => {
    const { app, id } = await comProjeto();
    const trocar = () => chamar(app, "POST", `/projetos/${id}/substituir`, { papel: "DIRETOR" });

    expect((await trocar()).corpo.equipe[0].profissional.nome).toBe("Dir Medio");
    expect((await trocar()).corpo.equipe[0].profissional.nome).toBe("Dir Barato");
    const esgotado = await trocar();
    expect(esgotado.corpo.equipe).toEqual([]);
    expect(esgotado.corpo.papeisSemCandidato).toEqual(["DIRETOR"]);
  });

  it("valida projeto e papel", async () => {
    const { app, id } = await comProjeto();
    expect((await chamar(app, "POST", "/projetos/99/substituir", { papel: "DIRETOR" })).status).toBe(404);
    expect((await chamar(app, "POST", `/projetos/${id}/substituir`, { papel: "ROTEIRISTA" })).status).toBe(400);
    expect((await chamar(app, "POST", `/projetos/${id}/substituir`, { papel: "MAGICO" })).status).toBe(400);
    expect((await chamar(app, "POST", "/projetos/abc/substituir", { papel: "EDITOR" })).status).toBe(400);
  });

  it("reavalia toda a equipe quando o orcamento muda", async () => {
    const { app, id, repoProjetos } = await comProjeto();

    const { status, corpo } = await chamar(app, "POST", `/projetos/${id}/reavaliar`, { orcamento: 30000 });
    expect(status).toBe(200);
    expect(nomes(corpo.equipe)).toEqual({ DIRETOR: "Dir Medio", EDITOR: "Ed Top" });
    expect(repoProjetos.projetos[0]!.orcamento).toBe(30000);
    expect(repoProjetos.recomendacoes.filter((r) => r.status === "REJEITADA")).toHaveLength(2);
  });

  it("reavalia com novo prazo e valida os dados", async () => {
    const { app, id } = await comProjeto();
    expect((await chamar(app, "POST", `/projetos/${id}/reavaliar`, { prazo: "2031-01-01" })).status).toBe(200);
    expect((await chamar(app, "POST", `/projetos/${id}/reavaliar`, {})).status).toBe(400);
    expect((await chamar(app, "POST", `/projetos/${id}/reavaliar`, { prazo: "lixo" })).status).toBe(400);
    expect((await chamar(app, "POST", `/projetos/${id}/reavaliar`, { orcamento: -5 })).status).toBe(400);
    expect((await chamar(app, "POST", "/projetos/99/reavaliar", { orcamento: 10 })).status).toBe(404);
  });
});

describe("API: convites, consenso e finalizacao", () => {
  async function comProjeto() {
    const ctx = montarSistema(cadastroPadrao());
    const inicial = await chamar(ctx.app, "POST", "/recomendar", corpoProjeto());
    const convites: Record<string, number> = Object.fromEntries(
      inicial.corpo.equipe.map((m: { papel: string; conviteId: number }) => [m.papel, m.conviteId]),
    );
    return { ...ctx, id: inicial.corpo.projetoId as number, convites };
  }

  it("recusa dispara automaticamente nova recomendacao para o papel afetado (Observer)", async () => {
    const { app, convites, gravador } = await comProjeto();

    const { status, corpo } = await chamar(app, "POST", `/convites/${convites.DIRETOR}/responder`, { aceito: false });

    expect(status).toBe(200);
    expect(corpo.status).toBe("RECUSADO");
    expect(corpo.substituicao).toMatchObject({ papel: "DIRETOR", semCandidato: false });
    expect(corpo.substituicao.novoMembro.profissional.nome).toBe("Dir Medio");
    expect(corpo.substituicao.novoMembro.conviteId).not.toBe(convites.DIRETOR);
    expect(gravador.tipos()).toEqual(expect.arrayContaining(["Convite Recusado", "Membro Substituido"]));
  });

  it("informa quando nao ha mais candidatos apos a recusa", async () => {
    const { app, convites } = await comProjeto();
    let conviteAtual = convites.DIRETOR!;
    let ultimo: any;
    for (let i = 0; i < 3; i++) {
      ultimo = (await chamar(app, "POST", `/convites/${conviteAtual}/responder`, { aceito: false })).corpo;
      conviteAtual = ultimo.substituicao.novoMembro?.conviteId;
    }
    expect(ultimo.substituicao).toEqual({ papel: "DIRETOR", semCandidato: true, novoMembro: null });
  });

  it("o relatorio de projeto em andamento mostra membros sugeridos como nao confirmados", async () => {
    const { app, id } = await comProjeto();
    const { corpo } = await chamar(app, "GET", `/projetos/${id}/relatorio`);
    expect(corpo.relatorio.equipe.map((l: { confirmado: boolean }) => l.confirmado)).toEqual([false, false]);
    expect((await chamar(app, "GET", "/projetos/99/relatorio")).status).toBe(404);
  });

  it("valida respostas de convite", async () => {
    const { app, convites } = await comProjeto();
    expect((await chamar(app, "POST", "/convites/99/responder", { aceito: true })).status).toBe(404);
    expect((await chamar(app, "POST", `/convites/${convites.DIRETOR}/responder`, { aceito: "talvez" })).status).toBe(400);

    await chamar(app, "POST", `/convites/${convites.DIRETOR}/responder`, { aceito: true });
    const repetido = await chamar(app, "POST", `/convites/${convites.DIRETOR}/responder`, { aceito: false });
    expect(repetido.status).toBe(409);
  });
});

describe("Desempenho e tolerancia a falhas", () => {
  it("requisicoes simultaneas compartilham a mesma leitura do cadastro", async () => {
    const { app, repoProfissionais } = montarSistema(cadastroPadrao());
    const respostas = await Promise.all(
      Array.from({ length: 25 }, () => chamar(app, "POST", "/recomendar", corpoProjeto())),
    );
    expect(respostas.every((r) => r.status === 201)).toBe(true);
    expect(repoProfissionais.leituras).toBe(1);
  });

  it("repositorio indisponivel: usa o ultimo cadastro em cache e marca a resposta como parcial", async () => {
    const { app, repoProfissionais, gravador } = montarSistema(cadastroPadrao(), { ttlCacheMs: 0 });
    await chamar(app, "POST", "/recomendar", corpoProjeto());

    repoProfissionais.indisponivel = true;
    const { status, corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto());

    expect(status).toBe(201);
    expect(corpo.parcial).toBe(true);
    expect(corpo.aviso).toContain("em cache");
    expect(nomes(corpo.equipe)).toEqual({ DIRETOR: "Dir Top", EDITOR: "Ed Top" });
    expect(gravador.tipos()).toContain("Falha Repositorio Profissionais");
  });

  it("repositorio indisponivel sem cache: recomendacao parcial sem candidatos (nao falha)", async () => {
    const { app, repoProfissionais } = montarSistema(cadastroPadrao());
    repoProfissionais.indisponivel = true;

    const { status, corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto());

    expect(status).toBe(201);
    expect(corpo).toMatchObject({ parcial: true, equipe: [], papeisSemCandidato: ["DIRETOR", "EDITOR"] });
    expect(corpo.aviso).toContain("sem candidatos");
  });

  it("estrategia que falha cai no fallback definido (cosseno) e a resposta e marcada como parcial", async () => {
    class OrquestradorInstavel extends OrquestradorPadrao {
      private falhou = false;
      override orquestrar(projeto: Projeto, profs: Profissional[], estrategia: RecomendacaoStrategy, papeis?: readonly Papel[]) {
        if (!this.falhou) {
          this.falhou = true;
          throw new Error("estrategia quebrou");
        }
        return super.orquestrar(projeto, profs, estrategia, papeis);
      }
    }
    const { app, gravador } = montarSistema(cadastroPadrao(), {}, new OrquestradorInstavel());

    const { status, corpo } = await chamar(app, "POST", "/recomendar", corpoProjeto({ estrategia: "orcamento" }));

    expect(status).toBe(201);
    expect(corpo).toMatchObject({ estrategia: "cosseno", parcial: true });
    expect(corpo.aviso).toContain("fallback");
    expect(nomes(corpo.equipe)).toEqual({ DIRETOR: "Dir Top", EDITOR: "Ed Top" });
    expect(gravador.tipos()).toContain("Fallback Estrategia");
  });
});

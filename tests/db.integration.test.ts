import "dotenv/config";
import { execFileSync } from "node:child_process";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import pg from "pg";
import { beforeEach, describe, expect, it } from "vitest";
import { construirApp } from "../src/app.ts";
import AuditoriaRecomendacao from "../src/models/classes/concretes/auditoriaRecomendacao.ts";
import BarramentoEventos from "../src/models/classes/concretes/barramentoEventos.ts";
import OrquestradorPadrao from "../src/models/classes/concretes/orquestradorPadrao.ts";
import ReatorConvites from "../src/models/classes/concretes/reatorConvites.ts";
import { AuditoriaRepositorioDrizzle } from "../src/repositorios/auditoriaRepositorio.ts";
import {
  NovoProfissional,
  ProfissionalRepositorioDrizzle,
} from "../src/repositorios/profissionalRepositorio.ts";
import { ProjetoRepositorioDrizzle } from "../src/repositorios/projetoRepositorio.ts";
import SistemaRecomendacao from "../src/servicos/sistemaRecomendacao.ts";

async function prepararBanco(): Promise<string | undefined> {
  const base = process.env.DATABASE_URL;
  if (!base) return undefined;
  const nomeBanco = "cinebridge_test";
  const urlTeste = new URL(base);
  urlTeste.pathname = `/${nomeBanco}`;
  const urlAdmin = new URL(base);
  urlAdmin.pathname = "/postgres";

  const admin = new pg.Client({
    connectionString: urlAdmin.toString(),
    connectionTimeoutMillis: 3000,
  });
  try {
    await admin.connect();
    const existe = await admin.query(
      "select 1 from pg_database where datname = $1",
      [nomeBanco],
    );
    if (existe.rowCount === 0)
      await admin.query(`create database ${nomeBanco}`);
  } catch {
    return undefined;
  } finally {
    await admin.end().catch(() => {});
  }

  execFileSync(
    process.execPath,
    ["node_modules/drizzle-kit/bin.cjs", "push", "--force"],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: urlTeste.toString() },
      stdio: "pipe",
    },
  );
  return urlTeste.toString();
}

const urlTeste = await prepararBanco();

describe.skipIf(!urlTeste)("Integracao com PostgreSQL", () => {
  const db = drizzle(urlTeste!);
  const profissionais = new ProfissionalRepositorioDrizzle(db);
  const projetos = new ProjetoRepositorioDrizzle(db);
  const auditoriaRepo = new AuditoriaRepositorioDrizzle(db);

  function montar(ttlCacheMs = 0) {
    const barramento = new BarramentoEventos();
    barramento.inscrever(new AuditoriaRecomendacao(auditoriaRepo));
    const sistema = new SistemaRecomendacao(
      profissionais,
      projetos,
      barramento,
      new OrquestradorPadrao(),
      { ttlCacheMs },
    );
    barramento.inscrever(new ReatorConvites(sistema));
    return {
      barramento,
      app: construirApp({ sistema, auditoria: auditoriaRepo }, false),
    };
  }

  const post = async (
    app: ReturnType<typeof montar>["app"],
    url: string,
    payload?: object,
  ) => {
    const r = await app.inject({
      method: "POST",
      url,
      ...(payload ? { payload } : {}),
    });
    return { status: r.statusCode, corpo: JSON.parse(r.body) };
  };
  const get = async (app: ReturnType<typeof montar>["app"], url: string) => {
    const r = await app.inject({ method: "GET", url });
    return { status: r.statusCode, corpo: JSON.parse(r.body) };
  };

  const cadastrar = async (app: ReturnType<typeof montar>["app"]) => {
    const profissionalRepositorio = new ProfissionalRepositorioDrizzle(db)

    const dados: NovoProfissional[] = [
      {
        nome: "Dir Top",
        faixaPreco: 20000,
        localizacao: "Sao Paulo",
        competencias: [{ papel: "DIRETOR", nivel: 9 }],
        avaliacoes: [5, 5, 4].map((nota) => ({ nota, comentario: "ok" })),
      },
      {
        nome: "Dir Medio",
        faixaPreco: 12000,
        localizacao: "Sao Paulo",
        competencias: [{ papel: "DIRETOR", nivel: 6 }],
        avaliacoes: [4, 3].map((nota) => ({ nota, comentario: "ok" })),
      },
      {
        nome: "Dir Barato",
        faixaPreco: 6000,
        localizacao: "Sao Paulo",
        competencias: [{ papel: "DIRETOR", nivel: 4 }],
        avaliacoes: [3].map((nota) => ({ nota, comentario: "ok" })),
      },
      {
        nome: "Ed Top",
        faixaPreco: 9000,
        localizacao: "Sao Paulo",
        competencias: [{ papel: "EDITOR", nivel: 9 }],
        avaliacoes: [5, 5].map((nota) => ({ nota, comentario: "ok" })),
      },
      {
        nome: "Ed Medio",
        faixaPreco: 6000,
        localizacao: "Sao Paulo",
        competencias: [{ papel: "EDITOR", nivel: 6 }],
        avaliacoes: [4].map((nota) => ({ nota, comentario: "ok" })),
      },
    ] as const;

    for(const d of dados){
      const r = await profissionalRepositorio.criar(d)
      expect(r.nome).toBe(d.nome);
    }
  };

  const corpoProjeto = {
    projeto: {
      genero: "drama",
      duracao: 90,
      orcamento: 100000,
      prazo: "2030-06-30",
      captacao: "ficcao",
      localizacaoDasFilmagens: "Sao Paulo",
      estrategia: "cosseno",
      parametros: { pesoExperiencia: 0.1 },
      papeis: [
        { papel: "DIRETOR", peso: 5 },
        { papel: "EDITOR", peso: 3 },
      ],
    },
  };

  beforeEach(async () => {
    await db.execute(
      sql`truncate table auditoria, membro_equipe, equipe, recomendacao, convite, historico_profissional_projeto, avaliacao, competencia, papel_projeto, projeto, profissional restart identity cascade`,
    );
  });

  it("fluxo completo de ponta a ponta no banco: recomendar, substituir, recusar, aceitar e finalizar", async () => {
    const { app, barramento } = montar();
    await cadastrar(app);

    const rec = await post(app, "/recomendar", corpoProjeto);
    expect(rec.status).toBe(201);
    expect(
      rec.corpo.equipe.map(
        (m: { profissional: { nome: string } }) => m.profissional.nome,
      ),
    ).toEqual(["Dir Top", "Ed Top"]);
    expect(rec.corpo.sugestoes.length).toBeGreaterThanOrEqual(2);
    expect(rec.corpo.parametros).toEqual({ pesoExperiencia: 0.1 });
    const id = rec.corpo.projetoId;

    const projeto = await projetos.buscar(id);
    expect(projeto).toMatchObject({
      genero: "drama",
      orcamento: 100000,
      estrategia: "cosseno",
      status: "EM_RECOMENDACAO",
    });
    expect(projeto!.parametros).toEqual({ pesoExperiencia: 0.1 });
    expect(projeto!.papeis).toEqual([
      { papel: "DIRETOR", peso: 5 },
      { papel: "EDITOR", peso: 3 },
    ]);

    const troca = await post(app, `/projetos/${id}/substituir`, {
      papel: "DIRETOR",
    });
    expect(troca.corpo.equipe[0].profissional.nome).toBe("Dir Medio");

    const recusa = await post(
      app,
      `/convites/${troca.corpo.equipe[0].conviteId}/responder`,
      { aceito: false },
    );
    expect(recusa.corpo.substituicao.novoMembro.profissional.nome).toBe(
      "Dir Barato",
    );

    const sugeridas = await projetos.listarRecomendacoes(id, ["SUGERIDA"]);
    expect(sugeridas.map((r) => r.papel).sort()).toEqual(["DIRETOR", "EDITOR"]);
    for (const r of sugeridas) {
      const resposta = await post(app, `/convites/${r.conviteId}/responder`, {
        aceito: true,
      });
      expect(resposta.status).toBe(200);
    }

    await barramento.aguardar();

    const relatorio = await get(app, `/projetos/${id}/relatorio`);
    expect(relatorio.corpo.validacao.valido).toBe(true);
    expect(relatorio.corpo.relatorio.equipe).toHaveLength(2);

    const auditoria = await get(app, "/auditoria");
    const tipos = auditoria.corpo.map((a: { tipo: string }) => a.tipo);
    expect(tipos).toEqual(
      expect.arrayContaining([
        "Projeto Recebido",
        "Convite Enviado",
        "Membro Substituido",
        "Convite Recusado",
        "Convite Aceito",
        "Equipe Consensual",
      ]),
    );

  });

  it("reavaliacao atualiza orcamento e prazo no banco e gera nova equipe", async () => {
    const { app } = montar();
    await cadastrar(app);
    const rec = await post(app, "/recomendar", corpoProjeto);
    const id = rec.corpo.projetoId;

    const reavaliacao = await post(app, `/projetos/${id}/reavaliar`, {
      orcamento: 30000,
      prazo: "2031-01-01",
    });
    expect(reavaliacao.status).toBe(200);
    expect(reavaliacao.corpo.equipe[0].profissional.nome).toBe("Dir Medio");

    const projeto = await projetos.buscar(id);
    expect(projeto!.orcamento).toBe(30000);
    expect(projeto!.prazo.toISOString()).toContain("2031-01-01");
    expect(
      await projetos.profissionaisJaRecomendados(id, "DIRETOR"),
    ).toHaveLength(2);
    expect(await projetos.buscarConvite(9999)).toBeUndefined();
    expect(await projetos.buscar(9999)).toBeUndefined();

    await projetos.atualizar(id, {});
  });
});

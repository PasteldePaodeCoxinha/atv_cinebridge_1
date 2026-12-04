import Fastify, { type FastifyInstance } from "fastify";
import {
  ESTRATEGIAS_DISPONIVEIS,
  PARAMETROS_POR_ESTRATEGIA,
} from "./models/classes/concretes/estrategias.ts";
import type Profissional from "./models/classes/concretes/profissional.ts";
import { PAPEIS, type Papel } from "./models/enums/papel.ts";
import { ErroDominio } from "./models/erros.ts";
import type { AuditoriaRepositorio } from "./repositorios/auditoriaRepositorio.ts";
import type { NovoProfissional } from "./repositorios/profissionalRepositorio.ts";
import type SistemaRecomendacao from "./servicos/sistemaRecomendacao.ts";

interface Dependencias {
  sistema: SistemaRecomendacao;
  auditoria: AuditoriaRepositorio;
}

const idParams = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "integer", minimum: 1 } },
};

const papelSchema = { type: "string", enum: [...PAPEIS] };

const projetoSchema = {
  type: "object",
  required: ["genero", "duracao", "orcamento", "prazo", "captacao", "localizacaoDasFilmagens", "papeis"],
  additionalProperties: false,
  properties: {
    genero: { type: "string", minLength: 1 },
    duracao: { type: "integer", minimum: 1, description: "duracao estimada em minutos" },
    orcamento: { type: "number", exclusiveMinimum: 0 },
    prazo: { type: "string", minLength: 8, description: "data de entrega (ISO 8601)" },
    captacao: { type: "string", enum: ["documentario", "ficcao", "animacao"] },
    localizacaoDasFilmagens: { type: "string", minLength: 1 },
    estrategia: { type: "string", enum: ESTRATEGIAS_DISPONIVEIS },
    parametros: {
      type: "object",
      description: "parametros do algoritmo (ver GET /estrategias)",
      additionalProperties: { type: "number", minimum: 0 },
    },
    papeis: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["papel", "peso"],
        additionalProperties: false,
        properties: { papel: papelSchema, peso: { type: "integer", minimum: 1 } },
      },
    },
  },
} as const;

const profissionalSchema = {
  type: "object",
  required: ["nome", "faixaPreco", "localizacao", "competencias"],
  additionalProperties: false,
  properties: {
    nome: { type: "string", minLength: 1 },
    faixaPreco: { type: "number", minimum: 0 },
    localizacao: { type: "string", minLength: 1 },
    disponivelAPartirDe: { type: "string" },
    competencias: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["papel", "nivel"],
        additionalProperties: false,
        properties: { papel: papelSchema, nivel: { type: "integer", minimum: 0, maximum: 10 } },
      },
    },
    avaliacoes: {
      type: "array",
      items: {
        type: "object",
        required: ["nota"],
        additionalProperties: false,
        properties: { nota: { type: "integer", minimum: 1, maximum: 5 }, comentario: { type: "string" } },
      },
    },
  },
} as const;

function serializarProfissional(p: Profissional) {
  return {
    id: p.id,
    nome: p.nome,
    faixaPreco: p.precoMedio,
    localizacao: p.local,
    disponivelAPartirDe: p.disponivelAPartirDe,
    competencias: Object.fromEntries(PAPEIS.filter((papel) => p.nivel(papel) > 0).map((papel) => [papel, p.nivel(papel)])),
    mediaAvaliacoes: Number(p.mediaAvaliacoes.toFixed(2)),
    totalAvaliacoes: p.avaliacoes.length,
  };
}

export function construirApp({ sistema, auditoria }: Dependencias, logger = true): FastifyInstance {
  const app = Fastify({ logger });

  app.addContentTypeParser("application/json", { parseAs: "string" }, (_request, corpo, done) => {
    const texto = String(corpo).trim();
    if (texto === "") return done(null, {});
    try {
      done(null, JSON.parse(texto));
    } catch {
      const erro = new Error("JSON invalido no corpo da requisicao") as Error & { statusCode: number };
      erro.statusCode = 400;
      done(erro, undefined);
    }
  });
  app.addContentTypeParser("*", { parseAs: "string" }, (_request, corpo, done) => {
    if (String(corpo).trim() === "") return done(null, {});
    const erro = new Error("Content-Type nao suportado: use application/json") as Error & { statusCode: number };
    erro.statusCode = 415;
    done(erro, undefined);
  });

  app.setErrorHandler((erro, _request, reply) => {
    if (erro instanceof ErroDominio) {
      return reply.status(erro.statusCode).send({ erro: erro.message, detalhes: erro.detalhes });
    }
    const status = (erro as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) app.log.error(erro);
    return reply.status(status).send({ erro: status >= 500 ? "Erro interno" : (erro as Error).message });
  });

  app.get("/saude", async () => ({ status: "ok" }));

  app.post("/profissionais", { schema: { body: profissionalSchema } }, async (request, reply) => {
    const corpo = request.body as {
      nome: string;
      faixaPreco: number;
      localizacao: string;
      disponivelAPartirDe?: string;
      competencias: { papel: Papel; nivel: number }[];
      avaliacoes?: { nota: number; comentario?: string }[];
    };

    const dados: NovoProfissional = {
      nome: corpo.nome,
      faixaPreco: corpo.faixaPreco,
      localizacao: corpo.localizacao,
      competencias: corpo.competencias,
    };
    if (corpo.disponivelAPartirDe) {
      const data = new Date(corpo.disponivelAPartirDe);
      if (Number.isNaN(data.getTime())) throw new ErroDominio("disponivelAPartirDe invalida", 400);
      dados.disponivelAPartirDe = data;
    }
    if (corpo.avaliacoes) {
      dados.avaliacoes = corpo.avaliacoes.map((a) => (a.comentario ? { nota: a.nota, comentario: a.comentario } : { nota: a.nota }));
    }

    const criado = await sistema.cadastrarProfissional(dados);
    return reply.status(201).send(serializarProfissional(criado));
  });

  app.get("/profissionais", async () => {
    const lista = await sistema.listarProfissionais();
    return lista.map(serializarProfissional);
  });

  app.post(
    "/recomendar",
    { schema: { body: { type: "object", required: ["projeto"], properties: { projeto: projetoSchema } } } },
    async (request, reply) => {
      const { projeto } = request.body as {
        projeto: {
          genero: string;
          duracao: number;
          orcamento: number;
          prazo: string;
          captacao: string;
          localizacaoDasFilmagens: string;
          estrategia?: string;
          parametros?: Record<string, number>;
          papeis: { papel: Papel; peso: number }[];
        };
      };

      const resultado = await sistema.recomendar({
        parametros: projeto.parametros ?? {},
        genero: projeto.genero,
        duracao: projeto.duracao,
        orcamento: projeto.orcamento,
        prazo: new Date(projeto.prazo),
        captacao: projeto.captacao,
        localizacaoDasFilmagens: projeto.localizacaoDasFilmagens,
        papeis: projeto.papeis,
        estrategia: projeto.estrategia ?? "cosseno",
      });
      return reply.status(201).send(resultado);
    },
  );

  app.post(
    "/projetos/:id/substituir",
    {
      schema: {
        params: idParams,
        body: { type: "object", required: ["papel"], properties: { papel: papelSchema } },
      },
    },
    async (request) => {
      const { id } = request.params as { id: number };
      const { papel } = request.body as { papel: Papel };
      return sistema.substituir(id, papel);
    },
  );

  app.post(
    "/projetos/:id/reavaliar",
    {
      schema: {
        params: idParams,
        body: {
          type: "object",
          additionalProperties: false,
          properties: { orcamento: { type: "number", exclusiveMinimum: 0 }, prazo: { type: "string" } },
        },
      },
    },
    async (request) => {
      const { id } = request.params as { id: number };
      const corpo = request.body as { orcamento?: number; prazo?: string };
      const alteracoes: { orcamento?: number; prazo?: Date } = {};
      if (corpo.orcamento !== undefined) alteracoes.orcamento = corpo.orcamento;
      if (corpo.prazo !== undefined) alteracoes.prazo = new Date(corpo.prazo);
      return sistema.reavaliar(id, alteracoes);
    },
  );

  app.post(
    "/convites/:id/responder",
    {
      schema: {
        params: idParams,
        body: { type: "object", required: ["aceito"], properties: { aceito: { type: "boolean" } } },
      },
    },
    async (request) => {
      const { id } = request.params as { id: number };
      const { aceito } = request.body as { aceito: boolean };
      return sistema.responderConvite(id, aceito);
    },
  );

  app.post("/projetos/:id/finalizar", { schema: { params: idParams } }, async (request) => {
    const { id } = request.params as { id: number };
    return sistema.finalizar(id);
  });

  app.get("/projetos/:id/relatorio", { schema: { params: idParams } }, async (request) => {
    const { id } = request.params as { id: number };
    return sistema.relatorio(id);
  });

  app.get("/projetos/:id/metricas", { schema: { params: idParams } }, async (request) => {
    const { id } = request.params as { id: number };
    return sistema.metricasProjeto(id);
  });

  app.get("/metricas/estrategias", async () => sistema.metricasEstrategias());

  app.get("/estrategias", async () =>
    ESTRATEGIAS_DISPONIVEIS.map((nome) => ({ nome, parametros: PARAMETROS_POR_ESTRATEGIA[nome] })),
  );

  app.get("/auditoria", async () => auditoria.listar());

  return app;
}

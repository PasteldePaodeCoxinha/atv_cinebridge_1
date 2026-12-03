"use strict";

import Fastify from "fastify";
import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import SimilaridadeCosseno from "./models/classes/concretes/similaridadeCosseno.ts";
import Projeto from "./models/classes/concretes/projeto.ts";
import Profissional from "./models/classes/concretes/profissional.ts";
import { Papel } from "./models/enums/papel.ts";

const db = drizzle(process.env.DATABASE_URL!);

const fastify = Fastify({
  logger: true,
});

const projetoBodyJsonSchema = {
  type: "object",
  required: ["projeto"],
  properties: {
    projeto: { type: "object" },
  },
};

const schema = {
  body: projetoBodyJsonSchema,
};

fastify.post("/recomendar", { schema }, async (request, reply) => {
  const projetoObj: Record<string, any> = (request.body as any).projeto;
  
  const projeto = new Projeto(
    "",
    projetoObj.genero as string,
    projetoObj.duracao as number,
    projetoObj.orcamento as number,
    new Date(projetoObj.prazo as string),
    projetoObj.captacao as string,
    projetoObj.localizacaoDasFilmagens as string,
    projetoObj.papeisImportante as string[]
  );

  return reply.status(200).send({ hello: "foi" });
});

const start = async () => {
  try {
    await fastify.listen({ port: 3000 });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};
start();

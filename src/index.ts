"use strict";

import Fastify from "fastify";
import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";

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

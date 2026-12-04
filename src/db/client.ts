import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL nao definida. Copie .env.example para .env.");
}

export const db = drizzle({
  connection: { connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_MAX ?? 20) },
});
export type Banco = typeof db;

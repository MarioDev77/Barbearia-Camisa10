import "dotenv/config";
import pg from "pg";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { phoneCrypto, encryptOldPhones } from "./phone.js";
import { applyMigrations } from "./schema.js";
import { poolConfig, safeError } from "./db-config.js";

export const demoMode = !process.env.DATABASE_URL;
if (demoMode && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL necessária em produção.");
// A chave fixa vale só para o banco de demonstração local.
export const phones = phoneCrypto(process.env.PHONE_KEY || (demoMode ? "chave-somente-para-demonstracao-local" : undefined));
type Row = Record<string, any>;
type Database = { query: (sql: string, values?: any[]) => Promise<{ rows: Row[] }> };

async function connect(): Promise<Database> {
  if (!demoMode) {
    const pool = new pg.Pool(poolConfig(process.env.DATABASE_URL!));
    // sem isto, a queda de uma conexão parada derruba o servidor
    pool.on("error", error => console.error("[banco] conexão perdida:", safeError(error)));
    return { query: (sql, values) => pool.query(sql, values) };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  await mkdir(resolve(".data"), { recursive: true });
  const db = new PGlite(process.env.DEMO_DATA || resolve(".data/demo"));
  await applyMigrations((sql, values) => db.query<Row>(sql, values), sql => db.exec(sql));
  await encryptOldPhones((sql, values) => db.query(sql, values), phones);
  return { query: (sql, values) => db.query(sql, values) };
}

export const pool = await connect();

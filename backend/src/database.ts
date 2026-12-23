import "dotenv/config";
import pg from "pg";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { phoneCrypto, encryptOldPhones } from "./phone.js";
import { repairSql } from "./repair.js";
import { barbersSql } from "./barbers-sql.js";

export const demoMode = !process.env.DATABASE_URL;
if (demoMode && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL necessária em produção.");
// A chave fixa vale só para o banco de demonstração local.
export const phones = phoneCrypto(process.env.PHONE_KEY || (demoMode ? "chave-somente-para-demonstracao-local" : undefined));
type Row = Record<string, any>;
type Database = { query: (sql: string, values?: any[]) => Promise<{ rows: Row[] }> };

async function connect(): Promise<Database> {
  if (!demoMode) {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await pool.query(repairSql);
      await pool.query(barbersSql);
      await encryptOldPhones((sql, values) => pool.query(sql, values), phones);
      console.log("[banco] esquema conferido");
    } catch (error) {
      console.error("[banco] falha ao atualizar o esquema:", error);
    }
    return { query: (sql, values) => pool.query(sql, values) };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  await mkdir(resolve(".data"), { recursive: true });
  const db = new PGlite(resolve(".data/demo"));
  const existing = await db.query<{ name: string | null }>("select to_regclass('public.services')::text as name");
  if (!existing.rows[0].name) {
    await db.exec(await readFile(resolve("railway/migrations/001_initial.sql"), "utf8"));
    await db.exec(`insert into services(name,description,price,duration_minutes) values
      ('Corte','Máquina e tesoura, com acabamento.',35,40),
      ('Barba','Desenho e alinhamento.',25,30),
      ('Corte e barba','Atendimento completo.',55,70);
      insert into business_hours(weekday,opening_time,closing_time,break_start,break_end,is_open)
      select n,'09:00','19:00','12:00','13:00',true from generate_series(2,5) n;
      insert into business_hours(weekday,opening_time,closing_time,is_open) values (6,'08:00','18:00',true);
      insert into business_hours(weekday,opening_time,closing_time,is_open) values (0,'09:00','19:00',false),(1,'09:00','19:00',false);`);
  }
  const column = await db.query("select 1 from information_schema.columns where table_name='clients' and column_name='phone_hash'");
  if (!column.rows.length) await db.exec(await readFile(resolve("railway/migrations/003_telefone_criptografado.sql"), "utf8"));
  await db.exec(repairSql);
  await db.exec(barbersSql);
  await encryptOldPhones((sql, values) => db.query(sql, values), phones);
  return { query: (sql, values) => db.query(sql, values) };
}

export const pool = await connect();

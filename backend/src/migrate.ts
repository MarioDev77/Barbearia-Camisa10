import "dotenv/config";
import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { phoneCrypto, encryptOldPhones } from "./phone.js";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL ausente.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const crypto = phoneCrypto(process.env.PHONE_KEY);
const client = await pool.connect();
try {
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(101011)");
  await client.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const directory = resolve("railway/migrations");
  const files = (await readdir(directory)).filter(name => /^\d+.*\.sql$/.test(name)).sort();
  for (const name of files) {
    const applied = await client.query("select 1 from schema_migrations where name=$1", [name]);
    if (applied.rows.length) continue;
    await client.query(await readFile(join(directory, name), "utf8"));
    await client.query("insert into schema_migrations(name) values ($1)", [name]);
    console.log("Migração aplicada:", name);
  }
  await encryptOldPhones((sql, values) => client.query(sql, values), crypto);
  await client.query("commit");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  client.release();
  await pool.end();
}

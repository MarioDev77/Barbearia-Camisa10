import "dotenv/config";
import pg from "pg";
import { applyMigrations } from "./schema.js";
import { phoneCrypto, encryptOldPhones } from "./phone.js";
import { dbConfig } from "./db-config.js";
import { ensureAppRole } from "./roles.js";

const url = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente.");
const pool = new pg.Pool(dbConfig(url));
const crypto = phoneCrypto(process.env.PHONE_KEY);
const client = await pool.connect();
try {
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(101011)");
  const run = (sql: string, values?: any[]) => client.query(sql, values);
  await applyMigrations(run, run);
  await encryptOldPhones((sql, values) => client.query(sql, values), crypto);
  if (process.env.MIGRATE_DATABASE_URL && process.env.DATABASE_URL) {
    await ensureAppRole(run, process.env.MIGRATE_DATABASE_URL, process.env.DATABASE_URL);
  }
  await client.query("commit");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  client.release();
  await pool.end();
}

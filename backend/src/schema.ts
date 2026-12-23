import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";

type Query = (sql: string, values?: any[]) => Promise<{ rows: Record<string, any>[] }>;

// Aplica as migrações pendentes. "exec" aceita vários comandos de uma vez.
export async function applyMigrations(query: Query, exec: (sql: string) => Promise<unknown>) {
  await exec("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const mark = (name: string) => query("insert into schema_migrations(name) values ($1) on conflict do nothing", [name]);

  // Banco que já existia (criado pelo SQL Editor ou pela versão antiga): registra o que já está lá.
  if ((await query("select to_regclass('public.clients')::text as t")).rows[0].t) {
    await mark("001_initial.sql");
    await mark("002_dados_iniciais.sql");
    const hash = await query("select 1 from information_schema.columns where table_schema='public' and table_name='clients' and column_name='phone_hash'");
    if (hash.rows.length) await mark("003_telefone_criptografado.sql");
  }

  const directory = resolve("railway/migrations");
  for (const name of (await readdir(directory)).filter(n => /^\d+.*\.sql$/.test(n)).sort()) {
    if ((await query("select 1 from schema_migrations where name=$1", [name])).rows.length) continue;
    await exec(await readFile(join(directory, name), "utf8"));
    await mark(name);
    console.log("Migração aplicada:", name);
  }
}

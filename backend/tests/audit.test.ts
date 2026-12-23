import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { applyMigrations } from "../src/schema.js";

test("auditoria e RLS no estilo Supabase", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; grant usage on schema public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated");
    const run = () => applyMigrations((s, v) => db.query<any>(s, v), s => db.exec(s));
    await run();
    await run(); // repetir não quebra
    await db.exec("update services set price = price + 1");
    assert.ok((await db.query("select 1 from audit_log where table_name='services' and action='UPDATE'")).rows.length);
    await assert.rejects(db.exec("delete from audit_log"));
    await assert.rejects(db.exec("update audit_log set action='x'"));
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      for (const table of ["clients", "appointments", "services", "audit_log"]) await assert.rejects(db.query(`select * from ${table}`));
      await db.exec("reset role");
    }
  } finally { await db.close(); }
});

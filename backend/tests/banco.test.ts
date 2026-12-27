import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { dbConfig, safeError } from "../src/db-config.js";
import { GRANTS } from "../src/roles.js";

test("TLS obrigatório fora da rede privada", () => {
  const ssl = (url: string) => dbConfig(url, {}).ssl;
  assert.equal(ssl("postgresql://a:b@localhost/x"), false);
  assert.equal(ssl("postgresql://a:b@postgres.railway.internal/x"), false);
  for (const url of ["postgresql://a:b@db.exemplo.com/x", "postgresql://a:b@db.exemplo.com/x?sslmode=no-verify", "postgresql://a:b@localhost/x?host=db.exemplo.com"])
    assert.deepEqual(ssl(url), { rejectUnauthorized: true, ca: undefined });
  assert.throws(() => dbConfig("postgresql://a:b@db.exemplo.com/x?sslmode=disable", {}), /TLS/);
  assert.ok(!dbConfig("postgresql://a:b@db.exemplo.com/x?sslmode=require", {}).connectionString!.includes("sslmode"));
});

test("log de erro não leva dados pessoais", () => {
  const text = JSON.stringify(safeError(Object.assign(new Error('invalid input: "Maria 75999990000"'), { code: "22P02", detail: "Maria" })));
  assert.ok(!text.includes("Maria") && !text.includes("75999990000"));
});

// Os testes abaixo exigem um PostgreSQL DESCARTÁVEL: PG_TEST_URL=postgresql://dono:senha@localhost:5432/postgres
const admin = process.env.PG_TEST_URL;

test("PostgreSQL real: permissões, injeção, acesso, auditoria e backup", { skip: !admin && "defina PG_TEST_URL" }, async t => {
  const name = "c10_teste_" + Date.now(), restored = name + "_r", role = name + "_app";
  const password = "senha-longa-de-teste-com-32-chars";
  const url = (db: string, user?: string, pass?: string) => { const u = new URL(admin!); u.pathname = "/" + db; if (user) { u.username = user; u.password = pass!; } return u.toString(); };
  const root = new pg.Client(admin); await root.connect();
  await root.query(`create database ${name}`); await root.query(`create database ${restored}`);
  const dir = mkdtempSync(join(tmpdir(), "c10-"));
  const env = { ...process.env, MIGRATE_DATABASE_URL: url(name), DATABASE_URL: url(name, role, password), PHONE_KEY: "k".repeat(40),
    SESSION_SECRET: "s".repeat(40), ADMIN_PASSWORD: "senha-de-teste-123", ADMIN_PASSWORD_HASH: "", PROXY_SECRET: "proxy", PORT: "4781", FRONTEND_URL: "" };
  const migrate = () => spawnSync(process.execPath, ["--import", "tsx", "src/migrate.ts"], { env, encoding: "utf8" });
  let server: ReturnType<typeof spawn> | undefined, logs = "";
  const owner = new pg.Client(url(name)), app = new pg.Client(url(name, role, password));
  t.after(async () => {
    server?.kill(); await owner.end(); await app.end();
    for (const db of [name, restored]) await root.query(`drop database ${db} with (force)`);
    await root.query(`drop role ${role}`); await root.end(); rmSync(dir, { recursive: true, force: true });
  });
  for (let i = 0; i < 2; i++) { const r = migrate(); assert.equal(r.status, 0, r.stderr); }
  await owner.connect(); await app.connect();

  await t.test("permissões exatamente como listadas", async () => {
    const { rows } = await owner.query("select table_name, string_agg(lower(privilege_type), ', ') as p from information_schema.role_table_grants where grantee=$1 group by table_name", [role]);
    const sorted = (s: string) => s.split(", ").sort().join();
    assert.deepEqual(Object.fromEntries(rows.map(r => [r.table_name, sorted(r.p)])), Object.fromEntries(Object.entries(GRANTS).map(([k, v]) => [k, sorted(v)])));
  });
  await t.test("escalada de privilégios é recusada", async () => {
    for (const sql of ["create table x(a int)", "drop table clients", "truncate appointments", "delete from clients", "delete from appointments",
      "select * from audit_log", "insert into audit_log(action,table_name,record_id) values ('a','b','c')", "alter table clients disable trigger all",
      "create role invasor", `alter role ${role} superuser`, "create database invasor", "copy clients to '/tmp/x'", "select pg_read_file('/etc/passwd')", "select * from pg_authid"])
      await assert.rejects(app.query(sql), sql);
  });
  await t.test("senha errada não conecta", async () => {
    const wrong = new pg.Client(url(name, role, "errada"));
    await assert.rejects(wrong.connect(), { code: "28P01" });
  });
  await t.test("migração recusa promover um usuário privilegiado", () => {
    const r = spawnSync(process.execPath, ["--import", "tsx", "src/migrate.ts"], { env: { ...env, DATABASE_URL: url(name, "postgres", password) }, encoding: "utf8" });
    if (new URL(admin!).username !== "postgres") assert.match(r.stderr, /privilégios demais/);
  });

  server = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], { env });
  server.stdout!.on("data", d => logs += d); server.stderr!.on("data", d => logs += d);
  const base = "http://127.0.0.1:4781";
  const call = async (path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: await r.json() as any };
  };
  for (let i = 0; i < 150; i++) { try { await call("/health"); break; } catch { await new Promise(r => setTimeout(r, 200)); } }

  const token = (await call("/admin/login", { password: "senha-de-teste-123" })).data.token;
  const auth: Record<string, string> = { authorization: "Bearer " + token };
  auth["x-csrf-token"] = (await call("/admin/csrf", undefined, auth)).data.csrfToken;
  const serviceId = (await call("/services")).data[0].id, barberId = (await call("/barbers")).data[0].id;
  let date = "", times: string[] = [];
  for (let n = 3; n < 20 && times.length < 6; n++) {
    date = new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    times = (await call(`/availability?serviceId=${serviceId}&date=${date}&barberId=${barberId}`)).data.times;
  }
  let id = "";

  await t.test("o site e o painel funcionam com o usuário restrito", async () => {
    const booked = await call("/appointments", { accepted: true, serviceId, barberId, date, time: times[0], name: "Maria Teste", phone: "75999990000" });
    assert.equal(booked.status, 201); id = booked.data.id;
    const ok = async (path: string, body?: unknown) => { const r = await call(path, body, auth); assert.ok(r.status < 300, `${path}: ${r.status}`); return r.data; };
    for (const path of ["/admin/overview", "/admin/barbers", "/admin/services", "/admin/products", "/admin/shop", "/admin/settings", "/admin/blocks", "/admin/waitlist", "/admin/push", `/admin/entries?month=${date.slice(0, 7)}`]) await ok(path);
    await ok("/admin/barbers", { name: "Outro", active: true, work_days: [1, 2], photo: null });
    await ok("/admin/services", { name: "Novo", description: "", price: 10, duration_minutes: 30, active: true, photo: null });
    await ok("/admin/products", { name: "Pomada", type: "Cabelo", price: 10, active: true, photo: null });
    await ok("/admin/shop", { phone: "", address: "Rua de teste, 1", map_url: "", about: "", logo: null });
    await ok("/admin/hours", { days: (await call("/business-hours")).data.map((d: any) => ({ ...d, opening_time: d.opening_time.slice(0, 5), closing_time: d.closing_time.slice(0, 5), break_start: d.break_start?.slice(0, 5) ?? null, break_end: d.break_end?.slice(0, 5) ?? null })) });
    await ok("/admin/settings", { cancellation_hours: 2 });
    await ok("/admin/blocks", { date: "2030-01-01" });
    await ok("/admin/blocks/" + (await ok("/admin/blocks"))[0].id, {});
    await ok("/admin/entries", { date, kind: "despesa", description: "Lâminas", amount: 5, payment_method: "pix" });
    await ok("/admin/entries/" + (await ok(`/admin/entries?month=${date.slice(0, 7)}`))[0].id, {});
    await ok("/admin/appointments", { serviceId, barberId, date, time: times[4], name: "Balcão", phone: "" });
    assert.equal((await call("/appointments/" + id + "/reschedule", { date, time: times[2] })).status, 200);
    assert.equal((await call("/waitlist", { accepted: true, serviceId, date, name: "Espera", phone: "75999991111" })).status, 201);
    const [w] = await ok("/admin/waitlist"); await ok(`/admin/waitlist/${w.id}/warned`, {}); await ok(`/admin/waitlist/${w.id}/remove`, {});
    await ok(`/admin/appointments/${id}/reminded`, {});
    await ok(`/admin/appointments/${id}/status`, { status: "cancelled", paidAmount: 0 });
    await ok(`/admin/appointments/${id}/erase`, {});
  });
  await t.test("SQL Injection não altera nada", async () => {
    const before = (await owner.query("select count(*)::int as n from clients")).rows[0].n;
    const bad = "' or 1=1; drop table clients; --";
    for (const path of [`/availability?serviceId=${encodeURIComponent(bad)}&date=${date}`, `/admin/entries?month=${encodeURIComponent(bad)}`]) assert.equal((await call(path, undefined, auth)).status, 400, path);
    assert.equal((await call("/appointments/lookup", { ids: [bad] })).status, 400);
    assert.equal((await call(`/appointments/${encodeURIComponent(bad)}/cancel`, {})).status, 400);
    assert.equal((await call("/appointments", { accepted: true, serviceId, barberId, date, time: times[3], name: bad, phone: "75999992222" })).status, 201);
    assert.equal((await owner.query("select count(*)::int as n from clients where name=$1", [bad])).rows[0].n, 1, "guardado como texto");
    assert.equal((await owner.query("select count(*)::int as n from clients")).rows[0].n, before + 1);
  });
  await t.test("acesso cruzado e sem autorização", async () => {
    assert.equal((await call("/admin/overview")).status, 401);
    assert.equal((await call("/admin/overview", undefined, { authorization: "Bearer " + "A".repeat(43) })).status, 401);
    assert.deepEqual((await call("/appointments/lookup", { ids: [randomUUID()] })).data, []);
    assert.equal((await call(`/appointments/${randomUUID()}/cancel`, {})).status, 409);
    const mine = JSON.stringify((await call("/appointments/lookup", { ids: [id] })).data);
    assert.ok(!mine.includes("Maria") && !mine.includes("75999990000"));
  });
  await t.test("dados sensíveis protegidos e auditoria", async () => {
    const stored = (await owner.query("select phone from clients")).rows.map(r => r.phone);
    assert.ok(stored.every(p => p.startsWith("v1:")));
    await call("/admin/login", { password: "errada-xyz" });
    await call("/admin/settings", { cancellation_hours: 2 }, { authorization: auth.authorization });
    await new Promise(r => setTimeout(r, 500));
    const rows = (await owner.query("select action, table_name, coalesce(old_data::text,'') || coalesce(new_data::text,'') as d from audit_log")).rows;
    const actions = new Set(rows.map(r => r.action));
    for (const a of ["login_ok", "login_falhou", "csrf_recusado", "permissoes_aplicadas", "DELETE", "UPDATE"]) assert.ok(actions.has(a), a);
    assert.ok(rows.some(r => r.table_name === "clients"));
    const all = JSON.stringify(rows) + logs;
    for (const secret of ["errada-xyz", token, "75999990000", "v1:", "127.0.0.1"]) assert.ok(!all.includes(secret), secret.slice(0, 6));
    await assert.rejects(owner.query("delete from audit_log"));
  });
  await t.test("conexão derrubada não derruba a API", async () => {
    await owner.query("select pg_terminate_backend(pid) from pg_stat_activity where usename=$1 and application_name='camisa10-api'", [role]);
    await new Promise(r => setTimeout(r, 500));
    assert.equal((await call("/health")).status, 200);
  });
  await t.test("backup criptografado e restauração", async () => {
    const key = join(dir, "chave.txt"), out = join(dir, "bk");
    assert.equal(spawnSync("age-keygen", ["-o", key]).status, 0, "instale o age");
    const recipient = readFileSync(key, "utf8").match(/age1[a-z0-9]+/)![0];
    spawnSync("mkdir", [out]); const old = join(out, "camisa10-antigo.dump.age"); writeFileSync(old, "x"); utimesSync(old, new Date(0), new Date(0));
    const b = spawnSync("bash", ["scripts/backup.sh"], { env: { ...env, BACKUP_DATABASE_URL: url(name), AGE_RECIPIENT: recipient, BACKUP_DIR: out }, encoding: "utf8" });
    assert.equal(b.status, 0, b.stderr);
    const files = readdirSync(out); assert.equal(files.length, 1, "o antigo foi removido");
    assert.ok(!readFileSync(join(out, files[0])).includes("appointments"), "não está em texto puro");
    const restore = () => spawnSync("bash", ["scripts/restaurar.sh", join(out, files[0])], { env: { ...env, RESTORE_DATABASE_URL: url(restored), AGE_IDENTITY: key }, encoding: "utf8" });
    const r = restore(); assert.equal(r.status, 0, r.stderr);
    const copy = new pg.Client(url(restored)); await copy.connect();
    for (const table of [...Object.keys(GRANTS), "audit_log"]) {
      const count = async (c: pg.Client) => (await c.query(`select count(*)::int as n from ${table}`)).rows[0].n;
      assert.equal(await count(copy), await count(owner), table);
    }
    await copy.end();
    assert.match(restore().stderr, /não está vazio/);
  });
});

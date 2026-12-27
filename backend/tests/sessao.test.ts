import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const PORT = 5100 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${PORT}`;
const password = "senha-de-teste-123";
const site = "https://site.exemplo";

async function call(path: string, { body, raw, headers = {} }: { body?: unknown; raw?: string; headers?: Record<string, string> } = {}) {
  const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body));
  const r = await fetch(base + path, { method: payload === undefined ? "GET" : "POST", body: payload,
    headers: { "content-type": "application/json", ...headers } });
  const text = await r.text();
  let data: any; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, headers: r.headers };
}

test("sessão, CSRF, CORS, limites e erros pela API", async t => {
  const server = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: { ...process.env, DATABASE_URL: "", DEMO_DATA: "memory://", PORT: String(PORT), ADMIN_PASSWORD: password, ADMIN_PASSWORD_HASH: "",
      SESSION_SECRET: "x".repeat(40), FRONTEND_URL: site, PROXY_SECRET: "proxy", RATE_LIMIT_MAX: "60" }, stdio: "ignore" });
  t.after(() => server.kill());
  for (let i = 0; i < 150; i++) { try { await call("/health"); break; } catch { await new Promise(r => setTimeout(r, 200)); } }

  const bearer = (token: string) => ({ authorization: "Bearer " + token });
  const login = async (previous?: string) => (await call("/admin/login", { body: { password }, headers: previous ? bearer(previous) : {} })).data.token as string;
  const csrfOf = async (token: string) => (await call("/admin/csrf", { headers: bearer(token) })).data.csrfToken as string;
  const post = (token: string, csrf?: string) => call("/admin/settings", { body: { cancellation_hours: 3 }, headers: { ...bearer(token), ...(csrf ? { "x-csrf-token": csrf } : {}) } });
  const overview = (token: string) => call("/admin/overview", { headers: bearer(token) });

  let token = "", csrf = "";
  await t.test("1 e 6: login válido dá acesso", async () => {
    token = await login();
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal((await overview(token)).status, 200);
  });
  await t.test("2: login inválido tem mensagem genérica e não cria sessão", async () => {
    const r = await call("/admin/login", { body: { password: "errada" } });
    assert.equal(r.status, 401);
    assert.deepEqual(r.data, { error: "Senha incorreta." });
  });
  await t.test("3: novo login troca o identificador e invalida o anterior", async () => {
    const next = await login(token);
    assert.notEqual(next, token);
    assert.equal((await overview(token)).status, 401);
    token = next;
  });
  await t.test("5: rota privada sem autenticação", async () => {
    for (const path of ["/admin/overview", "/admin/csrf", "/admin/entries", "/admin/waitlist"]) assert.equal((await call(path)).status, 401);
  });
  await t.test("7, 8 e 9: CSRF ausente, inválido, de outra sessão e válido", async () => {
    csrf = await csrfOf(token);
    const other = await csrfOf(await login());
    for (const value of [undefined, "invalido", other]) {
      const r = await post(token, value);
      assert.equal(r.status, 403);
      assert.equal(r.data.code, "csrf");
    }
    assert.equal((await post(token, csrf)).status, 200);
    assert.equal((await call("/admin/logout", { body: {}, headers: bearer(token) })).status, 403);
  });
  await t.test("4: logout invalida a sessão no servidor", async () => {
    assert.equal((await call("/admin/logout", { body: {}, headers: { ...bearer(token), "x-csrf-token": csrf } })).status, 200);
    assert.equal((await overview(token)).status, 401);
  });
  await t.test("controle de sessões: no máximo 5 aparelhos", async () => {
    const tokens: string[] = [];
    for (let i = 0; i < 6; i++) tokens.push(await login());
    assert.equal((await overview(tokens[0])).status, 401);
    assert.equal((await overview(tokens[5])).status, 200);
  });
  await t.test("11 e 12: CORS e cabeçalhos", async () => {
    const ok = await call("/services", { headers: { origin: site } });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("access-control-allow-origin"), site);
    const no = await call("/services", { headers: { origin: "https://outro.exemplo" } });
    assert.equal(no.status, 403);
    assert.equal(no.headers.get("access-control-allow-origin"), null);
    assert.ok(ok.headers.get("content-security-policy"));
    assert.ok(ok.headers.get("strict-transport-security"));
  });
  await t.test("14: erros sem detalhes internos", async () => {
    const bad = await call("/appointments", { raw: "{" });
    assert.deepEqual([bad.status, bad.data], [400, { error: "JSON inválido." }]);
    const big = await call("/appointments", { raw: JSON.stringify({ a: "x".repeat(20_000) }) });
    assert.deepEqual([big.status, big.data], [413, { error: "Arquivo grande demais." }]);
  });
  await t.test("13: limite de login e limite geral", async () => {
    const from = { "x-proxy-secret": "proxy", "x-client-ip": "9.9.9.9" };
    const tries = await Promise.all(Array.from({ length: 15 }, () => call("/admin/login", { body: { password: "errada" }, headers: from })));
    assert.equal(tries.filter(r => r.status === 401).length, 10);
    assert.equal(tries.filter(r => r.status === 429).length, 5);
    let last = 0;
    for (let i = 0; i < 60; i++) last = (await call("/meta", { headers: from })).status;
    assert.equal(last, 429);
  });
});

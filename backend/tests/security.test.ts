import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const PORT = 4600 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${PORT}`;
const password = "senha-de-teste-123";

async function call(path: string, body?: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, data: await r.json() as any };
}
const from = (ip: string) => ({ "x-proxy-secret": "segredo-do-proxy", "x-client-ip": ip });
const day = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + n * 864e5));

test("segurança pela API", async t => {
  const server = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: { ...process.env, DATABASE_URL: "", DEMO_DATA: "memory://", PORT: String(PORT), ADMIN_PASSWORD: password,
      SESSION_SECRET: "segredo-de-sessao", PROXY_SECRET: "segredo-do-proxy" }, stdio: "ignore" });
  t.after(() => server.kill());
  for (let i = 0; i < 150; i++) { try { await call("/health"); break; } catch { await new Promise(r => setTimeout(r, 200)); } }

  const service = (await call("/services")).data[0].id, barber = (await call("/barbers")).data[0].id;
  const slots = async (d: string) => (await call(`/availability?serviceId=${service}&date=${d}&barberId=${barber}`)).data.times as string[];
  let date = "", times: string[] = [];
  for (let n = 3; n < 20 && times.length < 8; n++) { date = day(n); times = await slots(date); }
  const book = (time: string, name: string, d = date) =>
    call("/appointments", { accepted: true, serviceId: service, barberId: barber, date: d, time, name, phone: "75988887777" }, from("1.1.1.1"));

  await t.test("área administrativa nega sem login ou com token falso", async () => {
    for (const path of ["/admin/overview", "/admin/barbers", "/admin/services"]) {
      assert.equal((await call(path)).status, 401);
      assert.equal((await call(path, undefined, { authorization: "Bearer 9999999999999.abc" })).status, 401);
    }
  });
  await t.test("recusa data fora da janela e valores inválidos", async () => {
    assert.equal((await book(times[0], "Teste", day(400))).status, 400);
    assert.equal((await book("25:00", "Teste")).status, 400);
    assert.equal((await book(times[0], "x")).status, 400);
  });
  await t.test("limita 3 horários abertos por celular", async () => {
    for (const name of ["Primeiro", "Segundo", "Terceiro"]) assert.equal((await book((await slots(date))[0], name)).status, 201);
    assert.equal((await book((await slots(date))[0], "Quarto")).status, 409);
  });

  const login = await call("/admin/login", { password }, from("2.2.2.2"));
  const auth: Record<string, string> = { authorization: "Bearer " + login.data.token };
  auth["x-csrf-token"] = (await call("/admin/csrf", undefined, auth)).data.csrfToken;
  const list = async () => (await call(`/admin/overview?month=${date.slice(0, 7)}`, undefined, auth)).data.appointments.filter((a: any) => a.date === date);

  await t.test("cada agendamento guarda o nome informado", async () => {
    assert.deepEqual((await list()).map((a: any) => a.name), ["Primeiro", "Segundo", "Terceiro"]);
  });
  await t.test("cancelado não volta e valor absurdo é recusado", async () => {
    const path = `/admin/appointments/${(await list())[0].id}/status`;
    assert.equal((await call(path, { status: "cancelled", paidAmount: 0 }, auth)).status, 200);
    assert.equal((await call(path, { status: "completed", paidAmount: 10 }, auth)).status, 409);
    assert.equal((await call(path, { status: "confirmed", paidAmount: 0 }, auth)).status, 400);
    assert.equal((await call(path, { status: "completed", paidAmount: 1e12 }, auth)).status, 400);
  });
  await t.test("força bruta de um IP não tranca os outros", async () => {
    for (let i = 0; i < 10; i++) await call("/admin/login", { password: "errada" }, from("6.6.6.6"));
    assert.equal((await call("/admin/login", { password }, from("6.6.6.6"))).status, 429);
    assert.equal((await call("/admin/login", { password }, from("2.2.2.2"))).status, 200);
  });
});

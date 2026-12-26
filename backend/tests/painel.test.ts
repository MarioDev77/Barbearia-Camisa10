import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";

test("bloqueio e agendamento pelo painel", async () => {
  const dir = ".data/painel-test", port = "4399", base = "http://127.0.0.1:" + port;
  rmSync(dir, { recursive: true, force: true });
  const server = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], { env: { ...process.env, DATABASE_URL: "", PORT: port, DEMO_DATA: dir, ADMIN_PASSWORD: "senha-de-teste-longa" }, stdio: "inherit" });
  try {
    for (let i = 0; i < 100; i++) { try { await fetch(base + "/meta"); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
    let token = "";
    const call = async (path: string, body?: unknown) => {
      const r = await fetch(base + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, data: await r.json() as any };
    };
    assert.equal((await call("/admin/blocks")).status, 401);
    token = (await call("/admin/login", { password: "senha-de-teste-longa" })).data.token;
    const serviceId = (await call("/services")).data[0].id, barberId = (await call("/barbers")).data[0].id;
    const day = new Date(Date.now() + 3 * 864e5);
    while (day.getUTCDay() < 2 || day.getUTCDay() > 5) day.setUTCDate(day.getUTCDate() + 1);
    const date = day.toISOString().slice(0, 10), free = async () => (await call(`/availability?serviceId=${serviceId}&date=${date}`)).data.times.length;
    const before = await free();
    assert.equal((await call("/admin/blocks", { date })).status, 201);
    assert.equal(await free(), 0);
    const [block] = (await call("/admin/blocks")).data;
    await call("/admin/blocks/" + block.id, {});
    assert.equal(await free(), before);
    const walkIn = { serviceId, barberId, date, time: "09:40", name: "Balcão", phone: "" };
    assert.equal((await call("/admin/appointments", walkIn)).status, 201);
    assert.equal((await call("/admin/appointments", walkIn)).status, 409);
    for (const time of ["13:00", "14:00", "15:00", "16:00"]) assert.equal((await call("/admin/appointments", { ...walkIn, time })).status, 201);
    assert.equal((await call("/admin/blocks", { date })).data.conflicts, 5);
    const item = (await call("/admin/overview?month=" + date.slice(0, 7))).data.appointments[0];
    assert.equal(item.phone, "");
    assert.equal((await call(`/admin/appointments/${item.id}/status`, { status: "completed", paidAmount: 35 })).status, 409);
  } finally { server.kill(); rmSync(dir, { recursive: true, force: true }); }
});

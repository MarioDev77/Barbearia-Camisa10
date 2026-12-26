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
    const next = new Date(day.getTime() + 7 * 864e5).toISOString().slice(0, 10);
    const slots = async () => (await call(`/availability?serviceId=${serviceId}&date=${next}`)).data.times as string[];
    assert.equal((await call("/admin/appointments", { ...walkIn, date: next, time: "09:00" })).status, 201);
    const duration = (await call("/services")).data[0].duration_minutes, end = `${String(9 + Math.floor(duration / 60)).padStart(2, "0")}:${String(duration % 60).padStart(2, "0")}`;
    assert.ok((await slots()).includes(end), "horário logo após o anterior");
    const booked = (await call("/appointments", { serviceId, barberId, date: next, time: "14:00", name: "Cliente", phone: "75999999999" })).data;
    const path = `/appointments/${booked.id}/reschedule`;
    assert.equal((await call(path, { date: next, time: "09:00" })).status, 409);
    assert.equal((await call("/appointments/lookup", { ids: [booked.id] })).data[0].status, "confirmed");
    assert.equal((await call(path, { date: next, time: "14:30" })).status, 200);
    assert.equal((await call("/appointments/lookup", { ids: [booked.id] })).data[0].time.slice(0, 5), "14:30");
    assert.equal((await call(`/admin/appointments/${booked.id}/reschedule`, { date: next, time: "09:00" })).status, 409);
    assert.equal((await call("/admin/settings", { cancellation_hours: 3 })).status, 200);
    const entry = { date, kind: "despesa", description: "Lâminas", amount: 20, payment_method: "pix" };
    assert.equal((await call("/admin/entries", entry)).status, 201);
    assert.equal((await call("/admin/entries", { ...entry, amount: 0 })).status, 400);
    const [saved] = (await call("/admin/entries?month=" + date.slice(0, 7))).data;
    assert.equal(saved.amount, 20);
    await call("/admin/entries/" + saved.id, {});
    assert.equal((await call("/admin/entries?month=" + date.slice(0, 7))).data.length, 0);
    const auto = (await call("/appointments", { serviceId, barberId, date: next, time: "16:00", name: "Auto", phone: "+55 (75) 98888-7777" })).data;
    assert.equal((await call("/appointments/lookup", { ids: [auto.id] })).data[0].confirmed_by_barber, true);
    assert.equal((await call(`/admin/appointments/${auto.id}/status`, { status: "no_show", paidAmount: 0 })).status, 409);
    const past = (await call("/admin/appointments", { ...walkIn, date: "2026-01-06", time: "10:00", phone: "75977776666" }));
    assert.equal(past.status, 201);
    const old = (await call("/admin/overview?month=2026-01")).data.appointments[0];
    assert.equal((await call(`/admin/appointments/${old.id}/status`, { status: "no_show", paidAmount: 0 })).status, 200);
    assert.equal((await call(`/admin/appointments/${old.id}/erase`, {})).status, 200);
    const erased = (await call("/admin/overview?month=2026-01")).data.appointments[0];
    assert.deepEqual([erased.name, erased.phone, erased.no_shows], ["Removido", "", 1]);
    assert.equal((await call(`/admin/appointments/${auto.id}/erase`, {})).status, 409);
  } finally { server.kill(); rmSync(dir, { recursive: true, force: true }); }
});

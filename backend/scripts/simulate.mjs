import assert from "node:assert/strict";

const base = process.env.SIMULATION_API || "http://127.0.0.1:4317/api";
async function request(path, body) {
  const response = await fetch(base + "/" + path, { method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, data: await response.json() };
}
const meta = await request("meta");
assert.equal(meta.data.demo, true, "Simulação permitida apenas no banco local de demonstração.");
const services = await request("services");
assert.equal(services.status, 200);
const service = services.data.find(s => s.name === "Corte") || services.data[0];
assert.ok(service);
const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
const part = type => parts.find(p => p.type === type).value;
const today = new Date(part("year") + "-" + part("month") + "-" + part("day") + "T12:00:00Z");
let date = "", times = [];
for (let i = 2; i < 14; i++) {
  const d = new Date(today); d.setUTCDate(d.getUTCDate() + i);
  const candidate = d.toISOString().slice(0,10);
  const slots = await request("availability?serviceId=" + service.id + "&date=" + candidate);
  if (slots.data.times?.length >= 8) { date = candidate; times = slots.data.times; break; }
}
assert.ok(date, "Sem disponibilidade suficiente para a simulação.");
const bookings = [];
for (let i = 0; i < 3; i++) {
  const available = await request("availability?serviceId=" + service.id + "&date=" + date);
  const time = available.data.times[0];
  assert.ok(time);
  const body = { serviceId: service.id, date, time, name: "Simulação Cliente " + (i + 1), phone: "1100000000" + i };
  const booking = await request("appointments", body);
  assert.equal(booking.status, 201, JSON.stringify(booking));
  bookings.push(booking.data);
  const duplicate = await request("appointments", body);
  assert.equal(duplicate.status, 409, "Reserva duplicada deve ser recusada.");
}
const past = await request("availability?serviceId=" + service.id + "&date=2000-01-01");
assert.deepEqual(past.data.times, []);
const cancelled = await request("appointments/" + bookings[2].id + "/cancel", {});
assert.equal(cancelled.status, 200);
const completed = await request("admin/appointments/" + bookings[0].id + "/status", {
  status: "completed", paidAmount: Number(bookings[0].total_price)
});
assert.equal(completed.status, 200);
const overview = await request("admin/overview");
assert.ok(overview.data.appointments.some(a => a.id === bookings[0].id && a.status === "completed"));
console.log(JSON.stringify({ date, bookings: bookings.map(b => b.id), tests: "Reserva, duplicidade, passado, cancelamento e conclusão OK" }, null, 2));

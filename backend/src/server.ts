import "dotenv/config";
import express from "express";
import { demoMode, pool } from "./database.js";
import { checkPassword, configured, createToken, validToken } from "./auth.js";
import { bookingInput, validDate, validId } from "./validation.js";

const app = express();
app.use(express.json({ limit: "16kb" }));

app.get("/meta", (_req, res) => res.json({ demo: demoMode }));

app.get("/health", async (_req, res) => {
  await pool.query("select 1");
  res.json({ status: "ok" });
});

app.get("/services", async (_req, res) => {
  const result = await pool.query("select id, name, description, price::float8 as price, duration_minutes from services where active order by name");
  res.json(result.rows);
});

app.get("/business-hours", async (_req, res) => {
  const result = await pool.query("select weekday, opening_time, closing_time, break_start, break_end, is_open from business_hours order by weekday");
  res.json(result.rows);
});

app.get("/availability", async (req, res) => {
  const { serviceId, date } = req.query;
  if (!validId(serviceId) || !validDate(date)) {
    res.status(400).json({ error: "Informe serviceId e date válidos." });
    return;
  }
  const result = await pool.query("select to_char(slot, 'HH24:MI') as time from available_slots($1::uuid, $2::date) slot", [serviceId, date]);
  res.json({ date, times: result.rows.map(row => row.time) });
});

app.post("/appointments", async (req, res) => {
  const input = bookingInput(req.body);
  if (!input) {
    res.status(400).json({ error: "Dados de agendamento inválidos." });
    return;
  }
  try {
    const result = await pool.query("select id, service_name, appointment_date::text, start_time::text, total_price, (select duration_minutes from services where id=$1) as duration_minutes from book_appointment($1::uuid, $2::date, $3::time, $4, $5)",
      [input.serviceId, input.date, input.time, input.name, input.phone]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P0001" || code === "23P01") {
      res.status(409).json({ error: "Horário indisponível ou serviço inativo." });
      return;
    }
    throw error;
  }
});

app.post("/appointments/:id/cancel", async (req, res) => {
  if (!validId(req.params.id)) {
    res.status(400).json({ error: "Código inválido." });
    return;
  }
  const result = await pool.query("select cancel_appointment($1::uuid) as cancelled", [req.params.id]);
  if (!result.rows[0].cancelled) {
    res.status(409).json({ error: "Agendamento inexistente ou fora do prazo de cancelamento." });
    return;
  }
  res.json({ cancelled: true });
});

// Área administrativa: exige ADMIN_PASSWORD (mínimo de 12 caracteres).
let failures = 0;
let windowStart = 0;

app.post("/admin/login", (req, res) => {
  const password = process.env.ADMIN_PASSWORD;
  if (!configured(password)) {
    res.status(503).json({ error: "Defina ADMIN_PASSWORD no backend com pelo menos 12 caracteres." });
    return;
  }
  if (Date.now() - windowStart > 15 * 60 * 1000) { failures = 0; windowStart = Date.now(); }
  if (failures >= 10) {
    res.status(429).json({ error: "Muitas tentativas. Aguarde 15 minutos." });
    return;
  }
  if (!checkPassword(req.body?.password, password)) {
    failures++;
    res.status(401).json({ error: "Senha incorreta." });
    return;
  }
  failures = 0;
  res.json({ token: createToken(password) });
});

app.use("/admin", (req, res, next) => {
  const password = process.env.ADMIN_PASSWORD;
  const token = req.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!configured(password) || !validToken(token, password)) {
    res.status(401).json({ error: "Entre com a senha para continuar." });
    return;
  }
  next();
});

app.get("/admin/overview", async (_req, res) => {
  const appointments = await pool.query("select a.id, c.name, c.phone, s.name as service, a.appointment_date::text as date, a.start_time::text as time, a.end_time::text as end_time, a.status, a.total_price, a.paid_amount from appointments a join clients c on c.id=a.client_id join services s on s.id=a.service_id order by a.appointment_date desc, a.start_time desc limit 200");
  const today = await pool.query("select (now() at time zone 'America/Sao_Paulo')::date::text as date");
  res.json({ demo: demoMode, today: today.rows[0].date, appointments: appointments.rows });
});
app.post("/admin/appointments/:id/status", async (req, res) => {
  const { status, paidAmount } = req.body ?? {};
  if (!validId(req.params.id) || !["completed", "cancelled", "confirmed"].includes(status) ||
      typeof paidAmount !== "number" || !Number.isFinite(paidAmount) || paidAmount < 0) {
    res.status(400).json({ error: "Dados inválidos." });
    return;
  }
  try {
    const result = await pool.query("update appointments set status=$2, paid_amount=$3 where id=$1 returning id", [req.params.id, status, paidAmount]);
    if (!result.rows.length) { res.status(404).json({ error: "Agendamento não encontrado." }); return; }
    res.json({ updated: true });
  } catch { res.status(409).json({ error: "Conflito de horário." }); }
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if ((error as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({ error: "JSON inválido." });
    return;
  }
  res.status(500).json({ error: "Não foi possível concluir a operação." });
});

const port = Number(process.env.PORT || 4318);
app.listen(port, demoMode ? "127.0.0.1" : "0.0.0.0", () => console.log(`API Camisa 10 na porta ${port}`));

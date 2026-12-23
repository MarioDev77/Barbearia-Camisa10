// API da Camisa 10 como Supabase Edge Function (nome da função: api).
import express from "npm:express@^5";
import pg from "npm:pg@^8";
import { bookingInput, validDate, validId } from "./validation.ts";

// SUPABASE_DB_URL já vem configurada dentro das Edge Functions.
const pool = new pg.Pool({ connectionString: Deno.env.get("SUPABASE_DB_URL"), max: 2 });

const app = express();
const api = express.Router();
app.use(express.json({ limit: "16kb" }));
app.use("/api", api); // o Supabase mantém o nome da função no caminho

api.get("/meta", (_req, res) => res.json({ demo: false }));

api.get("/health", async (_req, res) => {
  await pool.query("select 1");
  res.json({ status: "ok" });
});

api.get("/services", async (_req, res) => {
  const result = await pool.query("select id, name, description, price::float8 as price, duration_minutes from services where active order by name");
  res.json(result.rows);
});

api.get("/business-hours", async (_req, res) => {
  const result = await pool.query("select weekday, opening_time, closing_time, break_start, break_end, is_open from business_hours order by weekday");
  res.json(result.rows);
});

api.get("/availability", async (req, res) => {
  const { serviceId, date } = req.query;
  if (!validId(serviceId) || !validDate(date)) {
    res.status(400).json({ error: "Informe serviceId e date válidos." });
    return;
  }
  const result = await pool.query("select to_char(slot, 'HH24:MI') as time from available_slots($1::uuid, $2::date) slot", [serviceId, date]);
  res.json({ date, times: result.rows.map(row => row.time) });
});

api.post("/appointments", async (req, res) => {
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

api.post("/appointments/:id/cancel", async (req, res) => {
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

app.use((error: any, _req: any, res: any, _next: any) => {
  if (error?.type === "entity.parse.failed") {
    res.status(400).json({ error: "JSON inválido." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Não foi possível concluir a operação." });
});

app.listen(3000);

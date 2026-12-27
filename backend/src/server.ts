import "dotenv/config";
import { safeError, unavailable } from "./db-config.js";
import { securityEvent } from "./events.js";
import express from "express";
import { demoMode, pool, phones } from "./database.js";
import { checkPassword, credential } from "./auth.js";
import { createSession, destroySession, readSession } from "./sessions.js";
import { checkEnv, csrf, protect } from "./security.js";
import { admin, listBarbers, listProducts, getShop } from "./admin.js";
import { notifyAppointment, notifyBarber, pushKey, saveSubscription } from "./push.js";
import { clientIp, limiter } from "./limit.js";
import { waitlist, adminWaitlist } from "./waitlist.js";
import { eraseClients } from "./privacy.js";
import { bookingInput, withinHorizon, validDate, validId } from "./validation.js";

checkEnv(demoMode);
// a credencial do dono serve só às migrações: este processo não precisa dela
delete process.env.MIGRATE_DATABASE_URL;
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // um proxy na frente (Railway)
protect(app, demoMode);
const smallBody = express.json({ limit: "16kb" });
// o corpo maior (foto do barbeiro) só é lido depois do login
const withPhoto = ["/admin/barbers", "/admin/services", "/admin/products", "/admin/shop"];
app.use((req, res, next) => withPhoto.some(p => req.path.toLowerCase().startsWith(p)) ? next() : smallBody(req, res, next));

app.get("/meta", (_req, res) => res.json({ demo: demoMode }));

app.get("/health", async (_req, res) => {
  await pool.query("select 1 from barbers limit 1"); // falha se as tabelas não existirem
  res.json({ status: "ok" });
});

app.get("/services", async (_req, res) => {
  const result = await pool.query("select id, name, description, price::float8 as price, duration_minutes, photo from services where active order by name");
  res.json(result.rows);
});

app.get("/business-hours", async (_req, res) => {
  const result = await pool.query("select weekday, opening_time, closing_time, break_start, break_end, is_open from business_hours order by weekday");
  res.json(result.rows);
});

app.get("/products", async (_req, res) => res.json(await listProducts(true)));
app.get("/shop", async (_req, res) => res.json(await getShop()));
app.get("/barbers", async (_req, res) => res.json(await listBarbers(true)));

// sem barberId (site antigo em cache), usa o primeiro barbeiro ativo
const barberOrDefault = async (id: unknown) => validId(id) ? id : (await listBarbers(true))[0]?.id ?? null;

app.get("/availability", async (req, res) => {
  const { serviceId, date } = req.query;
  if (!validId(serviceId) || !validDate(date)) {
    res.status(400).json({ error: "Informe serviceId e date válidos." });
    return;
  }
  const result = await pool.query("select to_char(slot, 'HH24:MI') as time from available_slots($1::uuid, $2::date, $3::uuid) slot", [serviceId, date, await barberOrDefault(req.query.barberId)]);
  res.json({ date, times: result.rows.map(row => row.time) });
});

const bookings = limiter(10, 60 * 60 * 1000);
app.post("/appointments", async (req, res) => {
  const ip = clientIp(req);
  if (bookings.blocked(ip)) {
    res.status(429).json({ error: "Muitos agendamentos seguidos. Tente mais tarde." });
    return;
  }
  const input = bookingInput(req.body);
  if (!input) {
    res.status(400).json({ error: "Dados de agendamento inválidos." });
    return;
  }
  if (!withinHorizon(input.date)) {
    res.status(400).json({ error: "Escolha uma data nos próximos 30 dias." });
    return;
  }
  if (req.body.accepted !== true) {
    res.status(400).json({ error: "Aceite os Termos de Uso para agendar. Se não vir a opção, recarregue a página." });
    return;
  }
  bookings.add(ip);
  try {
    const result = await pool.query("select id, service_name, appointment_date::text, start_time::text, total_price, (select duration_minutes from services where id=$1) as duration_minutes from book_appointment($1::uuid, $2::date, $3::time, $4, $5, $6, $7::uuid)",
      [input.serviceId, input.date, input.time, input.name, phones.encrypt(input.phone), phones.hash(input.phone), await barberOrDefault(req.body.barberId)]);
    // registro do aceite; uma falha aqui não desfaz o horário já marcado
    await pool.query("update appointments set terms_version=$2 where id=$1", [result.rows[0].id, "2026-12"]).catch(e => console.error("[aceite]", safeError(e)));
    res.status(201).json(result.rows[0]);
    void notifyAppointment("novo", result.rows[0].id);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P0002") {
      res.status(409).json({ error: "Este celular já tem 3 horários em aberto." });
      return;
    }
    if (code === "P0001" || code === "23P01") {
      res.status(409).json({ error: "Horário indisponível ou serviço inativo." });
      return;
    }
    throw error;
  }
});

// "Meus agendamentos": quem tem o código vê o horário, sem dados pessoais.
app.post("/appointments/lookup", async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.length > 20 || !ids.every(validId)) {
    res.status(400).json({ error: "Código inválido." });
    return;
  }
  const result = await pool.query("select a.id, s.name as service, a.appointment_date::text as date, a.start_time::text as time, a.status, a.total_price, a.whatsapp_confirmed_at is not null as confirmed_by_barber, a.service_id, (select id from barbers where name=a.barber_name) as barber_id, k.cancellation_hours as cancel_hours, a.status='confirmed' and a.appointment_date + a.start_time >= (now() at time zone 'America/Sao_Paulo') + make_interval(hours => k.cancellation_hours) as can_change from appointments a join services s on s.id=a.service_id cross join booking_settings k where a.id = any($1::uuid[]) order by a.appointment_date desc, a.start_time desc", [ids]);
  res.json(result.rows);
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
  void notifyAppointment("cancelado", req.params.id);
});

app.post("/appointments/:id/reschedule", async (req, res) => {
  const { date, time } = req.body ?? {};
  if (!validId(req.params.id) || !validDate(date) || !withinHorizon(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    res.status(400).json({ error: "Escolha um dia e horário válidos." });
    return;
  }
  const ip = clientIp(req);
  if (bookings.blocked(ip)) { res.status(429).json({ error: "Muitas tentativas. Tente mais tarde." }); return; }
  bookings.add(ip);
  try {
    const result = await pool.query("select reschedule_appointment($1::uuid, $2::date, $3::time) as done", [req.params.id, date, time]);
    if (!result.rows[0].done) { res.status(409).json({ error: "O prazo para remarcar este horário já passou." }); return; }
  } catch (error) {
    if ((error as { code?: string }).code !== "P0001") throw error;
    res.status(409).json({ error: "Horário indisponível. Escolha outro." });
    return;
  }
  res.json({ rescheduled: true });
  void notifyAppointment("remarcado", req.params.id);
});

app.use("/waitlist", waitlist);

// Área administrativa: exige ADMIN_PASSWORD (mínimo de 12 caracteres).
const failures = limiter(10, 15 * 60 * 1000);
const bearer = (req: express.Request) => req.get("authorization")?.replace(/^Bearer /, "") ?? "";

app.post("/admin/login", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const stored = credential();
  if (!stored) {
    res.status(503).json({ error: "Defina ADMIN_PASSWORD (12+ caracteres) ou ADMIN_PASSWORD_HASH no backend." });
    return;
  }
  const ip = clientIp(req);
  if (failures.blocked(ip)) {
    securityEvent("login_bloqueado", req);
    res.status(429).json({ error: "Muitas tentativas. Aguarde 15 minutos." });
    return;
  }
  // conta antes de verificar: tentativas simultâneas não passam do limite
  failures.add(ip);
  if (!(await checkPassword(req.body?.password, stored))) {
    securityEvent("login_falhou", req);
    res.status(401).json({ error: "Senha incorreta." });
    return;
  }
  failures.clear(ip);
  // sempre um identificador novo; o anterior deste aparelho deixa de valer
  if (bearer(req)) await destroySession(bearer(req));
  const token = await createSession(stored);
  securityEvent("login_ok", req);
  res.json({ token });
});

app.use("/admin", async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const stored = credential();
  const session = stored ? await readSession(bearer(req), stored) : null;
  if (!session) {
    if (bearer(req)) securityEvent("acesso_negado", req);
    res.status(401).json({ error: "Entre com a senha para continuar." });
    return;
  }
  req.session = session;
  next();
});
app.use("/admin", csrf);

app.get("/admin/csrf", (req, res) => res.json({ csrfToken: req.session!.csrf }));
app.post("/admin/logout", async (req, res) => {
  await destroySession(bearer(req));
  securityEvent("logout", req);
  res.json({ ok: true });
});

app.use(withPhoto, express.json({ limit: "300kb" }));
app.use("/admin", admin);
app.use("/admin/waitlist", adminWaitlist);

app.get("/admin/push", (_req, res) => res.json({ key: pushKey() }));
app.post("/admin/push", async (req, res) => {
  if (!(await saveSubscription(req.body))) { res.status(400).json({ error: "Inscrição inválida." }); return; }
  const result = await notifyBarber("Notificações ativadas", "Você será avisado a cada novo agendamento.");
  res.json({ saved: true, ...result });
});

app.get("/admin/overview", async (req, res) => {
  const today = (await pool.query("select (now() at time zone 'America/Sao_Paulo')::date::text as date")).rows[0].date;
  const month = typeof req.query.month === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(req.query.month) ? req.query.month : today.slice(0, 7);
  // Inclui 6 dias antes e depois para a visão semanal na virada do mês.
  const result = await pool.query("select a.id, coalesce(a.client_name, c.name) as name, c.phone, s.name as service, a.barber_name, a.appointment_date::text as date, a.start_time::text as time, a.end_time::text as end_time, a.status, a.total_price, a.paid_amount, a.payment_method, a.reminded_at is not null as reminded, (select count(*)::int from appointments x where x.client_id=a.client_id and x.status='no_show') as no_shows, a.whatsapp_confirmed_at is not null as confirmed_by_barber from appointments a join clients c on c.id=a.client_id join services s on s.id=a.service_id where a.appointment_date >= $1::date - 6 and a.appointment_date < $1::date + interval '1 month 6 days' order by a.appointment_date, a.start_time", [month + "-01"]);
  const appointments = result.rows.map(row => {
    try { return { ...row, phone: phones.decrypt(row.phone) }; }
    catch { return { ...row, phone: null }; }
  });
  res.set("Cache-Control", "no-store").json({ demo: demoMode, today, month, appointments });
});
app.post("/admin/appointments/:id/reminded", async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ error: "Código inválido." }); return; }
  await pool.query("update appointments set reminded_at=now() where id=$1 and status='confirmed'", [req.params.id]);
  res.json({ saved: true });
});
app.post("/admin/appointments/:id/status", async (req, res) => {
  const { status, paidAmount, paymentMethod } = req.body ?? {};
  const method = status === "completed" && ["pix", "dinheiro", "cartao"].includes(paymentMethod) ? paymentMethod : null;
  if (!validId(req.params.id) || !["completed", "cancelled", "no_show"].includes(status) ||
      typeof paidAmount !== "number" || !Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > 100000) {
    res.status(400).json({ error: "Dados inválidos." });
    return;
  }
  // aberto -> concluído ou cancelado; concluído -> só corrige o valor; cancelado não volta
  const result = await pool.query("update appointments set status=$2, paid_amount=$3, payment_method=$4 where id=$1 and (status='confirmed' or (status='completed' and $2='completed')) and ($2<>'completed' or appointment_date <= (now() at time zone 'America/Sao_Paulo')::date) and ($2<>'no_show' or appointment_date + start_time <= (now() at time zone 'America/Sao_Paulo')) returning id", [req.params.id, status, paidAmount, method]);
  if (!result.rows.length) { res.status(409).json({ error: "Este agendamento não permite essa mudança." }); return; }
  res.json({ updated: true });
});

app.post("/admin/appointments/:id/erase", async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ error: "Código inválido." }); return; }
  if (!(await eraseClients(req.params.id))) { res.status(409).json({ error: "Cliente com horário em aberto ou já apagado." }); return; }
  res.json({ erased: true });
});

// retenção: apaga dados de quem não aparece há 12 meses
const limpar = () => eraseClients().catch(error => console.error("[privacidade]", safeError(error)));
void limpar();
setInterval(limpar, 24 * 60 * 60 * 1000).unref();

app.use((error: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(`[erro] ${req.method} ${req.path}:`, safeError(error));
  if ((error as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({ error: "JSON inválido." });
    return;
  }
  if ((error as { type?: string }).type === "entity.too.large") {
    res.status(413).json({ error: "Arquivo grande demais." });
    return;
  }
  if (unavailable(error)) {
    res.status(503).json({ error: "Serviço temporariamente indisponível. Tente novamente." });
    return;
  }
  res.status(500).json({ error: "Não foi possível concluir a operação." });
});

if (!demoMode) void pool.query("select rolsuper from pg_roles where rolname = current_user")
  .then(r => { if (r.rows[0]?.rolsuper) console.warn("[banco] a API está conectada como superusuário. Veja RELATORIO_BANCO.md."); })
  .catch(error => console.error("[banco]", safeError(error)));
const port = Number(process.env.PORT || 4318);
app.listen(port, demoMode ? "127.0.0.1" : "0.0.0.0", () => console.log(`API Camisa 10 na porta ${port}`));

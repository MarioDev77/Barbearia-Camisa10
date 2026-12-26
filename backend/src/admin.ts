import { Router } from "express";
import { randomUUID } from "node:crypto";
import { pool, phones } from "./database.js";
import { bookingInput, validDate, validId } from "./validation.js";
import { notifyAppointment } from "./push.js";

export const admin = Router();

const time = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const text = (v: unknown, min: number, max: number) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;

// foto opcional: imagem pequena em data URI
const validPhoto = (p: unknown) => p === null || (typeof p === "string" && p.length <= 250_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p));

export function barberInput(body: any) {
  const days = body?.work_days;
  const start = body?.work_start || null, end = body?.work_end || null;
  const photo = body?.photo || null;
  if (!text(body?.name, 2, 80) || typeof body.active !== "boolean" ||
      !Array.isArray(days) || !days.every(d => Number.isInteger(d) && d >= 0 && d <= 6) ||
      !((start === null && end === null) || (time(start) && time(end) && start < end)) ||
      !validPhoto(photo)) return null;
  return [body.name.trim(), photo, body.active, days, start, end];
}

export function serviceInput(body: any) {
  const { price, duration_minutes: minutes } = body ?? {};
  const photo = body?.photo || null;
  if (!text(body?.name, 2, 120) || typeof (body.description ?? "") !== "string" || typeof body.active !== "boolean" ||
      typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 100000 ||
      !Number.isInteger(minutes) || minutes < 5 || minutes > 720 || !validPhoto(photo)) return null;
  return [body.name.trim(), (body.description ?? "").trim().slice(0, 300), price, minutes, body.active, photo];
}

const barberColumns = "id, name, photo, active, work_days, to_char(work_start,'HH24:MI') as work_start, to_char(work_end,'HH24:MI') as work_end";
export const listBarbers = async (onlyActive: boolean) =>
  (await pool.query(`select ${barberColumns} from barbers ${onlyActive ? "where active" : ""} order by created_at, name`)).rows;

const invalid = { error: "Confira os dados preenchidos." };
const duplicated = { error: "Já existe um barbeiro com esse nome." };

admin.get("/barbers", async (_req, res) => res.json(await listBarbers(false)));
admin.post("/barbers", async (req, res) => {
  const values = barberInput(req.body);
  if (!values) return void res.status(400).json(invalid);
  try {
    await pool.query("insert into barbers(name,photo,active,work_days,work_start,work_end) values ($1,$2,$3,$4,$5,$6)", values);
    res.status(201).json({ saved: true });
  } catch (error) {
    if ((error as { code?: string }).code !== "23505") throw error;
    res.status(409).json(duplicated);
  }
});
admin.post("/barbers/:id", async (req, res) => {
  const values = barberInput(req.body);
  if (!values || !validId(req.params.id)) return void res.status(400).json(invalid);
  try {
    // os agendamentos guardam o nome: renomear precisa levar o histórico junto (tudo num comando só)
    const result = await pool.query(`with old as (select name from barbers where id=$7),
      upd as (update barbers set name=$1,photo=$2,active=$3,work_days=$4,work_start=$5,work_end=$6 where id=$7 returning name),
      ren as (update appointments set barber_name=(select name from upd) where barber_name=(select name from old) and exists (select 1 from upd))
      select name from upd`, [...values, req.params.id]);
    if (!result.rows.length) return void res.status(404).json({ error: "Barbeiro não encontrado." });
    res.json({ saved: true });
  } catch (error) {
    if ((error as { code?: string }).code !== "23505") throw error;
    res.status(409).json(duplicated);
  }
});

admin.get("/services", async (_req, res) => res.json((await pool.query(
  "select id, name, description, price::float8 as price, duration_minutes, active, photo from services order by name")).rows));
admin.post("/services", async (req, res) => {
  const values = serviceInput(req.body);
  if (!values) return void res.status(400).json(invalid);
  await pool.query("insert into services(name,description,price,duration_minutes,active,photo) values ($1,$2,$3,$4,$5,$6)", values);
  res.status(201).json({ saved: true });
});
admin.post("/services/:id", async (req, res) => {
  const values = serviceInput(req.body);
  if (!values || !validId(req.params.id)) return void res.status(400).json(invalid);
  await pool.query("update services set name=$1,description=$2,price=$3,duration_minutes=$4,active=$5,photo=$6 where id=$7", [...values, req.params.id]);
  res.json({ saved: true });
});

export function productInput(body: any) {
  const price = body?.price, photo = body?.photo || null;
  if (!text(body?.name, 2, 120) || !text(body?.type, 2, 40) || typeof body.active !== "boolean" ||
      typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 100000 || !validPhoto(photo)) return null;
  return [body.name.trim(), body.type.trim(), price, photo, body.active];
}
export const listProducts = async (onlyActive: boolean) => (await pool.query(
  `select id, name, type, price::float8 as price, photo, active from products ${onlyActive ? "where active" : ""} order by type, name`)).rows;

admin.get("/products", async (_req, res) => res.json(await listProducts(false)));
admin.post("/products", async (req, res) => {
  const values = productInput(req.body);
  if (!values) return void res.status(400).json(invalid);
  await pool.query("insert into products(name,type,price,photo,active) values ($1,$2,$3,$4,$5)", values);
  res.status(201).json({ saved: true });
});
admin.post("/products/:id", async (req, res) => {
  const values = productInput(req.body);
  if (!values || !validId(req.params.id)) return void res.status(400).json(invalid);
  const result = await pool.query("update products set name=$1,type=$2,price=$3,photo=$4,active=$5 where id=$6 returning id", [...values, req.params.id]);
  if (!result.rows.length) return void res.status(404).json({ error: "Produto não encontrado." });
  res.json({ saved: true });
});

export function shopInput(body: any) {
  const logo = body?.logo || null;
  if (![body?.phone, body?.address, body?.map_url, body?.about].every(v => typeof v === "string") || !validPhoto(logo)) return null;
  const [phone, address, map, about] = [body.phone, body.address, body.map_url, body.about].map(v => v.trim());
  const digits = phone.replace(/\D/g, "");
  if ((phone && !/^\d{10,11}$/.test(digits)) || address.length < 5 || address.length > 200 ||
      (map && !/^https:\/\/[^\s"<>]{4,300}$/.test(map)) || about.length > 1000) return null;
  return [digits, address, map, about, logo];
}
export const getShop = async () =>
  (await pool.query("select phone, address, map_url, about, logo from shop_settings")).rows[0];

admin.get("/shop", async (_req, res) => res.json(await getShop()));
admin.post("/shop", async (req, res) => {
  const values = shopInput(req.body);
  if (!values) return void res.status(400).json({ error: "Confira o telefone (com DDD), o endereço, o link do mapa (https) e o tamanho do logo." });
  await pool.query("update shop_settings set phone=$1,address=$2,map_url=$3,about=$4,logo=$5", values);
  res.json({ saved: true });
});

admin.post("/hours", async (req, res) => {
  const days = req.body?.days;
  const valid = Array.isArray(days) && days.length === 7 && new Set(days.map(d => d?.weekday)).size === 7 && days.every(d =>
    Number.isInteger(d.weekday) && d.weekday >= 0 && d.weekday <= 6 && typeof d.is_open === "boolean" &&
    time(d.opening_time) && time(d.closing_time) && d.opening_time < d.closing_time &&
    ((!d.break_start && !d.break_end) || (time(d.break_start) && time(d.break_end) &&
      d.opening_time <= d.break_start && d.break_start < d.break_end && d.break_end <= d.closing_time)));
  if (!valid) return void res.status(400).json({ error: "Confira os horários: a pausa precisa ficar dentro do expediente." });
  // um único comando: ou salva os sete dias ou nenhum
  await pool.query(`insert into business_hours(weekday,opening_time,closing_time,break_start,break_end,is_open)
    select weekday,opening_time,closing_time,nullif(break_start,'')::time,nullif(break_end,'')::time,is_open
    from jsonb_to_recordset($1::jsonb) as d(weekday int, opening_time time, closing_time time, break_start text, break_end text, is_open boolean)
    on conflict (weekday) do update set opening_time=excluded.opening_time, closing_time=excluded.closing_time,
      break_start=excluded.break_start, break_end=excluded.break_end, is_open=excluded.is_open`, [JSON.stringify(days)]);
  res.json({ saved: true });
});

// Bloqueios valem para a barbearia inteira. Sem horários, bloqueia o dia todo.
export function blockInput(body: any) {
  const start = body?.start || null, end = body?.end || null, reason = body?.reason ?? "";
  if (!validDate(body?.date) || typeof reason !== "string" ||
      !((start === null && end === null) || (time(start) && time(end) && start < end))) return null;
  return [body.date, start ?? "00:00", end ?? "24:00", reason.trim().slice(0, 120)];
}
admin.get("/blocks", async (_req, res) => res.json((await pool.query(
  "select id, blocked_date::text as date, to_char(start_time,'HH24:MI') as start, to_char(end_time,'HH24:MI') as end, reason from blocked_times where blocked_date >= (now() at time zone 'America/Sao_Paulo')::date order by blocked_date, start_time")).rows));
admin.post("/blocks", async (req, res) => {
  const values = blockInput(req.body);
  if (!values) return void res.status(400).json(invalid);
  await pool.query("insert into blocked_times(blocked_date,start_time,end_time,reason) values ($1,$2,$3,$4)", values);
  // o bloqueio não cancela nada sozinho: o painel avisa quantos já estavam marcados
  const { rows } = await pool.query("select count(*)::int as total from appointments where status='confirmed' and appointment_date=$1::date and start_time < $3::time and end_time > $2::time", values.slice(0, 3));
  res.status(201).json({ saved: true, conflicts: rows[0].total });
});
admin.post("/blocks/:id", async (req, res) => {
  if (!validId(req.params.id)) return void res.status(400).json(invalid);
  await pool.query("delete from blocked_times where id=$1", [req.params.id]);
  res.json({ removed: true });
});

// Agendamento feito pelo barbeiro (balcão ou WhatsApp): aceita qualquer horário livre, sem limite por celular.
admin.post("/appointments", async (req, res) => {
  const typed = typeof req.body?.phone === "string" ? req.body.phone.replace(/\D/g, "") : "";
  // o telefone é opcional aqui; o número de enchimento só serve para passar na validação
  const input = bookingInput({ ...req.body, phone: typed || "0000000000" });
  if (!input || !validId(req.body?.barberId)) return void res.status(400).json(invalid);
  try {
    const { rows } = await pool.query(`with s as (select id, price, duration_minutes from services where id=$1 and active),
      b as (select name from barbers where id=$2 and active),
      c as (insert into clients(name,phone,phone_hash) values ($3,$4,$5)
        on conflict (phone_hash) do update set phone_hash=excluded.phone_hash returning id)
      insert into appointments(client_id,service_id,appointment_date,start_time,end_time,total_price,barber_name,client_name,whatsapp_confirmed_at)
      select c.id, s.id, $6::date, $7::time, $7::time + make_interval(mins => s.duration_minutes), s.price, b.name, $3, now() from s, b, c
      returning id`,
      [input.serviceId, req.body.barberId, input.name, phones.encrypt(typed), phones.hash(typed || randomUUID()), input.date, input.time]);
    if (!rows.length) return void res.status(409).json({ error: "Serviço ou barbeiro inativo." });
    res.status(201).json({ saved: true });
    void notifyAppointment("novo", rows[0].id);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== "P0001" && code !== "23514") throw error;
    res.status(409).json({ error: "Esse horário já está ocupado ou passa da meia-noite." });
  }
});

admin.get("/settings", async (_req, res) => res.json((await pool.query("select cancellation_hours from booking_settings where id=1")).rows[0]));
admin.post("/settings", async (req, res) => {
  const hours = req.body?.cancellation_hours;
  if (!Number.isInteger(hours) || hours < 0 || hours > 168) return void res.status(400).json(invalid);
  await pool.query("update booking_settings set cancellation_hours=$1 where id=1", [hours]);
  res.json({ saved: true });
});
// o barbeiro remarca para qualquer horário sem conflito
admin.post("/appointments/:id/reschedule", async (req, res) => {
  const { date, time: start } = req.body ?? {};
  if (!validId(req.params.id) || !validDate(date) || !time(start)) return void res.status(400).json(invalid);
  try {
    const { rows } = await pool.query("update appointments set appointment_date=$2::date, start_time=$3::time, end_time=$3::time + (end_time - start_time), whatsapp_confirmed_at=now() where id=$1 and status='confirmed' returning id", [req.params.id, date, start]);
    if (!rows.length) return void res.status(409).json({ error: "Este agendamento não está mais aberto." });
    res.json({ saved: true });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== "P0001" && code !== "23514") throw error;
    res.status(409).json({ error: "Esse horário já está ocupado ou passa da meia-noite." });
  }
});

const methods = ["pix", "dinheiro", "cartao"];
admin.get("/entries", async (req, res) => {
  const month = String(req.query.month);
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) return void res.status(400).json(invalid);
  res.json((await pool.query("select id, entry_date::text as date, kind, description, amount::float8 as amount, payment_method from entries where entry_date >= $1::date and entry_date < $1::date + interval '1 month' order by entry_date desc, created_at desc", [month + "-01"])).rows);
});
admin.post("/entries", async (req, res) => {
  const { date, kind, description, amount, payment_method } = req.body ?? {};
  if (!validDate(date) || !["corte", "venda", "despesa"].includes(kind) || !text(description, 2, 120) ||
      typeof amount !== "number" || !(amount >= 0.01 && amount <= 100000) || !methods.includes(payment_method)) return void res.status(400).json(invalid);
  await pool.query("insert into entries(entry_date,kind,description,amount,payment_method) values ($1,$2,$3,$4,$5)", [date, kind, description.trim(), amount, payment_method]);
  res.status(201).json({ saved: true });
});
admin.post("/entries/:id", async (req, res) => {
  if (!validId(req.params.id)) return void res.status(400).json(invalid);
  await pool.query("delete from entries where id=$1", [req.params.id]);
  res.json({ removed: true });
});

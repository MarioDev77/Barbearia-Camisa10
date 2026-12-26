import { Router } from "express";
import { pool, phones } from "./database.js";
import { clientIp, limiter } from "./limit.js";
import { bookingInput, withinHorizon, validId } from "./validation.js";

const hoje = "(now() at time zone 'America/Sao_Paulo')::date";
const pedidos = limiter(5, 60 * 60 * 1000);
// dias que já passaram não têm mais uso: o contato é apagado
const limpar = () => pool.query(`delete from waitlist where wish_date < ${hoje}`);

export const waitlist = Router();
waitlist.post("/", async (req, res) => {
  const ip = clientIp(req);
  if (pedidos.blocked(ip)) { res.status(429).json({ error: "Muitos pedidos seguidos. Tente mais tarde." }); return; }
  // mesmas regras de nome, telefone, serviço e data do agendamento (a hora não é usada)
  const input = bookingInput({ ...req.body, time: "00:00" });
  if (!input || !withinHorizon(input.date)) { res.status(400).json({ error: "Confira o nome, o telefone e o dia." }); return; }
  if (req.body.accepted !== true) { res.status(400).json({ error: "Aceite os Termos de Uso para entrar na lista." }); return; }
  pedidos.add(ip);
  const { rows } = await pool.query("select 1 from services where id=$1 and active", [input.serviceId]);
  if (!rows.length) { res.status(409).json({ error: "Serviço indisponível." }); return; }
  await pool.query("insert into waitlist(wish_date, service_id, name, phone, phone_hash) values ($1::date,$2,$3,$4,$5) on conflict (phone_hash, wish_date) do update set service_id=$2, name=$3, phone=$4",
    [input.date, input.serviceId, input.name, phones.encrypt(input.phone), phones.hash(input.phone)]);
  res.status(201).json({ saved: true });
});

export const adminWaitlist = Router();
adminWaitlist.get("/", async (_req, res) => {
  await limpar();
  const { rows } = await pool.query("select w.id, w.name, w.phone, s.name as service, w.wish_date::text as date, w.notified_at is not null as warned from waitlist w join services s on s.id=w.service_id order by w.wish_date, w.created_at");
  res.json(rows.map(row => {
    try { return { ...row, phone: phones.decrypt(row.phone) }; }
    catch { return { ...row, phone: null }; }
  }));
});
adminWaitlist.post("/:id/:acao", async (req, res) => {
  const { id, acao } = req.params;
  if (!validId(id) || !["warned", "remove"].includes(acao)) { res.status(400).json({ error: "Pedido inválido." }); return; }
  await pool.query(acao === "remove" ? "delete from waitlist where id=$1" : "update waitlist set notified_at=now() where id=$1", [id]);
  res.json({ saved: true });
});

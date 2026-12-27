import webpush from "web-push";
import { pool } from "./database.js";
import { safeError } from "./db-config.js";

const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
// uma chave ou e-mail errado desliga só os avisos, sem derrubar o servidor
function configure() {
  if (!publicKey || !privateKey) return false;
  const subject = (process.env.VAPID_SUBJECT || "contato@example.com").trim();
  try {
    webpush.setVapidDetails(/^(mailto:|https:)/.test(subject) ? subject : "mailto:" + subject, publicKey.trim(), privateKey.trim());
    return true;
  } catch (error) {
    console.error("[push] notificações desligadas, confira as variáveis VAPID:", (error as Error).message);
    return false;
  }
}
const enabled = configure();

export const pushKey = () => (enabled ? publicKey.trim() : null);

export async function saveSubscription(body: any) {
  const { endpoint, keys } = body ?? {};
  const ok = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 1000;
  if (!ok(endpoint) || !endpoint.startsWith("https://") || !ok(keys?.p256dh) || !ok(keys?.auth)) return false;
  await pool.query("insert into push_subscriptions(endpoint,p256dh,auth) values ($1,$2,$3) on conflict (endpoint) do update set p256dh=$2, auth=$3", [endpoint, keys.p256dh, keys.auth]);
  return true;
}

// Nunca lança erro: uma falha no aviso não pode atrapalhar o agendamento.
export async function notifyBarber(title: string, body: string, extra: object = {}) {
  const result = { sent: 0, errors: [] as string[] };
  if (!enabled) return result;
  try {
    const { rows } = await pool.query("select endpoint, p256dh, auth from push_subscriptions");
    await Promise.all(rows.map(async row => {
      try {
        await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify({ title, body, ...extra }), { TTL: 86400, urgency: "high", timeout: 10000 });
        result.sent++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        result.errors.push(String(status ?? (error as Error).message));
        if (status === 404 || status === 410) await pool.query("delete from push_subscriptions where endpoint=$1", [row.endpoint]);
        else console.error("[push] falha no envio:", status ?? error);
      }
    }));
  } catch (error) {
    console.error("[push]", safeError(error));
    result.errors.push("banco de dados");
  }
  return result;
}

export async function notifyAppointment(kind: "novo" | "cancelado" | "remarcado", id: string) {
  if (!enabled) return;
  try {
    const { rows } = await pool.query("select coalesce(a.client_name, c.name) as name, s.name as service, a.appointment_date::text as date, a.start_time::text as time from appointments a join clients c on c.id=a.client_id join services s on s.id=a.service_id where a.id=$1", [id]);
    const a = rows[0];
    if (!a) return;
    const [, month, day] = a.date.split("-");
    const semana = new Date(a.date + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
    let espera = "";
    if (kind === "cancelado") {
      const fila = await pool.query("select count(*)::int as n from waitlist where wish_date=$1::date", [a.date]);
      if (fila.rows[0].n) espera = `. ${fila.rows[0].n} na lista de espera`;
    }
    await notifyBarber({ novo: "Novo agendamento", cancelado: "Corte cancelado", remarcado: "Corte remarcado" }[kind],
      `${a.name}, ${a.service} ${semana}, dia ${day}/${month} às ${a.time.slice(0, 5)}${espera}`, { kind, id, date: a.date });
  } catch (error) {
    console.error("[push]", safeError(error));
  }
}

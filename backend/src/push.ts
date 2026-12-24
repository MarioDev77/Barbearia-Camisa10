import webpush from "web-push";
import { pool } from "./database.js";

const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
const enabled = !!(publicKey && privateKey);
if (enabled) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:contato@example.com", publicKey, privateKey);

export const pushKey = () => (enabled ? publicKey : null);

export async function saveSubscription(body: any) {
  const { endpoint, keys } = body ?? {};
  const ok = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 1000;
  if (!ok(endpoint) || !endpoint.startsWith("https://") || !ok(keys?.p256dh) || !ok(keys?.auth)) return false;
  await pool.query("insert into push_subscriptions(endpoint,p256dh,auth) values ($1,$2,$3) on conflict (endpoint) do update set p256dh=$2, auth=$3", [endpoint, keys.p256dh, keys.auth]);
  return true;
}

// Nunca lança erro: uma falha no aviso não pode atrapalhar o agendamento.
export async function notifyBarber(title: string, body: string) {
  if (!enabled) return;
  try {
    const { rows } = await pool.query("select endpoint, p256dh, auth from push_subscriptions");
    await Promise.all(rows.map(async row => {
      try {
        await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify({ title, body }), { TTL: 86400, urgency: "high", timeout: 10000 });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await pool.query("delete from push_subscriptions where endpoint=$1", [row.endpoint]);
        else console.error("[push] falha no envio:", status ?? error);
      }
    }));
  } catch (error) {
    console.error("[push]", error);
  }
}

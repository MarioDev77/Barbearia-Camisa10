import { createHash, createHmac, randomBytes } from "node:crypto";
import { pool } from "./database.js";

const DAY = 24 * 60 * 60 * 1000;
export const IDLE_MS = 14 * DAY;      // sem uso: pede a senha de novo
export const ABSOLUTE_MS = 90 * DAY;  // limite total, mesmo com uso
export const MAX_SESSIONS = 5;        // aparelhos ao mesmo tempo

export type Session = { idHash: string; csrf: string };

const random = () => randomBytes(32).toString("base64url");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const fingerprint = (credential: string) => createHmac("sha256", process.env.SESSION_SECRET ?? "").update(credential).digest("hex");

export async function createSession(credential: string, now = Date.now()) {
  const token = random();
  await pool.query("delete from admin_sessions where last_seen_at <= $1 or created_at <= $2 or credential <> $3",
    [new Date(now - IDLE_MS), new Date(now - ABSOLUTE_MS), fingerprint(credential)]);
  await pool.query("insert into admin_sessions(id_hash, csrf_token, credential, created_at, last_seen_at) values ($1,$2,$3,$4,$4)",
    [hash(token), random(), fingerprint(credential), new Date(now)]);
  await pool.query("delete from admin_sessions where id_hash not in (select id_hash from admin_sessions order by last_seen_at desc limit $1)", [MAX_SESSIONS]);
  return token;
}

export async function readSession(token: string, credential: string, now = Date.now()): Promise<Session | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const idHash = hash(token);
  const row = (await pool.query("select csrf_token, credential, created_at, last_seen_at from admin_sessions where id_hash=$1", [idHash])).rows[0];
  if (!row) return null;
  const seen = new Date(row.last_seen_at).getTime();
  if (row.credential !== fingerprint(credential) || now - seen >= IDLE_MS || now - new Date(row.created_at).getTime() >= ABSOLUTE_MS) {
    await pool.query("delete from admin_sessions where id_hash=$1", [idHash]);
    return null;
  }
  // renovação: grava no máximo a cada 5 minutos
  if (now - seen > 5 * 60 * 1000) await pool.query("update admin_sessions set last_seen_at=$2 where id_hash=$1", [idHash, new Date(now)]);
  return { idHash, csrf: row.csrf_token };
}

export const destroySession = (token: string) => pool.query("delete from admin_sessions where id_hash=$1", [hash(token)]);

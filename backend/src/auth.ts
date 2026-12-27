import { createHash, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";

const digest = (value: string) => createHash("sha256").update(value).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

// ADMIN_PASSWORD_HASH (Argon2id) tem prioridade; ADMIN_PASSWORD continua aceita.
export function credential(env = process.env) {
  if (env.ADMIN_PASSWORD_HASH) return env.ADMIN_PASSWORD_HASH.startsWith("$argon2id$") ? env.ADMIN_PASSWORD_HASH : null;
  return env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 12 ? env.ADMIN_PASSWORD : null;
}

export async function checkPassword(input: unknown, stored: string) {
  if (typeof input !== "string" || input.length > 200) return false;
  if (!stored.startsWith("$argon2id$")) return same(input, stored);
  try { return await argon2.verify(stored, input); } catch { return false; }
}

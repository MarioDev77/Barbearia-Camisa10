import { createHmac, createHash, timingSafeEqual } from "node:crypto";

const SESSION_MS = 90 * 24 * 60 * 60 * 1000;
const digest = (value: string) => createHash("sha256").update(value).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));
const sign = (expires: string, password: string) => createHmac("sha256", password).update("admin:" + expires).digest("hex");

export const configured = (password: string | undefined): password is string => !!password && password.length >= 12;
export const checkPassword = (input: unknown, password: string) => typeof input === "string" && same(input, password);

export function createToken(password: string, now = Date.now()) {
  const expires = String(now + SESSION_MS);
  return expires + "." + sign(expires, password);
}

export function validToken(token: string, password: string, now = Date.now()) {
  const [expires, signature, extra] = token.split(".");
  if (!expires || !signature || extra !== undefined || !(Number(expires) > now)) return false;
  return same(signature, sign(expires, password));
}

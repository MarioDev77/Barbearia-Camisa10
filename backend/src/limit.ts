import { timingSafeEqual, createHash } from "node:crypto";
import type { Request } from "express";

const digest = (v: string) => createHash("sha256").update(v).digest();

// IP do visitante. O cabeçalho enviado pelo proxy só vale se vier com o segredo correto.
export function clientIp(req: Request) {
  const secret = process.env.PROXY_SECRET;
  const sent = req.get("x-proxy-secret");
  const ip = req.get("x-client-ip");
  if (secret && sent && ip && timingSafeEqual(digest(secret), digest(sent))) return ip;
  return req.ip ?? "desconhecido";
}

// Contador em memória: vale para uma única instância do backend.
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; until: number }>();
  const get = (key: string) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
    let item = hits.get(key);
    if (!item || item.until <= now) hits.set(key, item = { count: 0, until: now + windowMs });
    return item;
  };
  return {
    blocked: (key: string) => get(key).count >= max,
    add: (key: string) => { get(key).count++; },
    clear: (key: string) => { hits.delete(key); }
  };
}

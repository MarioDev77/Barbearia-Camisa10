import { createHmac } from "node:crypto";
import type { Request } from "express";
import { pool } from "./database.js";
import { safeError } from "./db-config.js";
import { clientIp, limiter } from "./limit.js";

// teto por visitante, para ninguém encher o banco repetindo falhas
const ceiling = limiter(30, 60 * 60 * 1000);

export type SecurityEvent = "login_ok" | "login_falhou" | "login_bloqueado" | "logout" | "csrf_recusado" | "acesso_negado";

export function securityEvent(event: SecurityEvent, req: Request) {
  // o IP vira um código: dá para correlacionar sem guardar o endereço
  const origin = createHmac("sha256", process.env.SESSION_SECRET ?? "demo").update(clientIp(req)).digest("hex").slice(0, 16);
  const key = event + origin;
  if (ceiling.blocked(key)) return;
  ceiling.add(key);
  void pool.query("select log_security_event($1, $2)", [event, origin]).catch(error => console.error("[auditoria]", safeError(error)));
}

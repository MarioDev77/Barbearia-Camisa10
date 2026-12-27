import cors from "cors";
import helmet from "helmet";
import { csrfSync } from "csrf-sync";
import type { Express, Request, RequestHandler } from "express";
import { clientIp, limiter } from "./limit.js";
import { securityEvent } from "./events.js";
import type { Session } from "./sessions.js";

declare global { namespace Express { interface Request { session?: Session } } }

// Falha na partida, com mensagem clara, em vez de rodar com configuração fraca.
export function checkEnv(demo: boolean, env = process.env) {
  if (env.FRONTEND_URL) for (const url of env.FRONTEND_URL.split(",")) new URL(url.trim());
  if (demo) return;
  if ((env.SESSION_SECRET?.length ?? 0) < 32) throw new Error("Defina SESSION_SECRET com pelo menos 32 caracteres.");
  if (!env.PROXY_SECRET) console.warn("[aviso] defina PROXY_SECRET no backend e no frontend para limitar por visitante");
}

export function protect(app: Express, demo: boolean) {
  app.use(helmet());
  if (!demo) app.use((req, res, next) => {
    if (req.get("x-forwarded-proto") === "http") return void res.status(403).json({ error: "Use HTTPS." });
    next();
  });
  // O site fala com a API pelo servidor da Vercel (sem Origin). Navegadores só entram se listados.
  const allowed = (process.env.FRONTEND_URL ?? "").split(",").map(u => u.trim().replace(/\/+$/, "")).filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.get("origin");
    if (origin && !allowed.includes(origin)) return void res.status(403).json({ error: "Origem não autorizada." });
    next();
  });
  app.use(cors({ origin: allowed, methods: ["GET", "POST"], allowedHeaders: ["content-type", "authorization", "x-csrf-token"] }));

  // Limite geral por visitante. Sem PROXY_SECRET todos teriam o IP da Vercel, então não se aplica.
  if (demo || process.env.PROXY_SECRET) {
    const requests = limiter(Number(process.env.RATE_LIMIT_MAX) || 600, 15 * 60 * 1000);
    app.use((req, res, next) => {
      if (req.path === "/health") return next();
      const ip = clientIp(req);
      if (requests.blocked(ip)) return void res.status(429).json({ error: "Muitas requisições. Aguarde alguns minutos." });
      requests.add(ip);
      next();
    });
  }
}

// Synchronizer token: o valor esperado fica na sessão, no banco.
const { csrfSynchronisedProtection } = csrfSync({
  getTokenFromRequest: (req: Request) => req.get("x-csrf-token"),
  getTokenFromState: (req: Request) => req.session?.csrf,
  storeTokenInState: (req: Request, token?: string | null) => { if (req.session && token) req.session.csrf = token; }
});

export const csrf: RequestHandler = (req, res, next) => csrfSynchronisedProtection(req, res, (error?: unknown) => {
  if (error) securityEvent("csrf_recusado", req);
  if (error) return void res.status(403).json({ error: "Sua sessão de segurança mudou. Tente de novo.", code: "csrf" });
  next();
});

import type { PoolConfig } from "pg";

const privado = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host) || host.endsWith(".railway.internal");

// Fora da própria máquina ou da rede privada do Railway, só com TLS e certificado conferido.
export function dbConfig(connectionString: string, env = process.env): PoolConfig {
  const url = new URL(connectionString);
  const mode = url.searchParams.get("sslmode");
  const external = !privado(url.hostname) || url.searchParams.has("host");
  if (external && mode === "disable") throw new Error("Conexão sem TLS com um banco externo não é permitida.");
  // o pg deixaria estes parâmetros da URL substituírem a configuração abaixo
  for (const name of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) url.searchParams.delete(name);
  const tls = external || !!env.DATABASE_CA || (mode !== null && mode !== "disable");
  return {
    connectionString: url.toString(),
    ssl: tls ? { rejectUnauthorized: true, ca: env.DATABASE_CA?.replace(/\\n/g, "\n") || undefined } : false,
    connectionTimeoutMillis: 5000
  };
}

export const poolConfig = (connectionString: string, env = process.env): PoolConfig => ({
  ...dbConfig(connectionString, env),
  max: Math.min(Math.max(Number(env.DB_POOL_MAX) || 10, 1), 20),
  idleTimeoutMillis: 30_000,
  statement_timeout: 10_000,
  query_timeout: 15_000,
  idle_in_transaction_session_timeout: 10_000,
  application_name: "camisa10-api"
});

// O "detail" de um erro do PostgreSQL pode trazer nome ou telefone: fica fora do log.
export function safeError(error: unknown) {
  const e = error as { name?: string; code?: string; table?: string; constraint?: string; message?: string; stack?: string };
  const message = /^(22|23)/.test(e?.code ?? "") ? "dado recusado pelo banco" : e?.message;
  return { name: e?.name, code: e?.code, table: e?.table, constraint: e?.constraint, message,
    at: e?.stack?.split("\n").filter(l => l.trim().startsWith("at ")).slice(0, 4).map(l => l.trim()) };
}

export const unavailable = (error: unknown) => {
  const e = error as { code?: string; message?: string };
  return /^(08|53|57)|^(ECONN|ETIMEDOUT|ENOTFOUND)/.test(e?.code ?? "") || /timeout|Connection terminated/i.test(e?.message ?? "");
};

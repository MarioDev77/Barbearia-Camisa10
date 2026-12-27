type Query = (sql: string, values?: any[]) => Promise<{ rows: Record<string, any>[] }>;

// Tudo o que a API pode fazer. Tabela fora da lista = nenhum acesso.
export const GRANTS: Record<string, string> = {
  clients: "select, insert, update",
  appointments: "select, insert, update",
  services: "select, insert, update",
  barbers: "select, insert, update",
  business_hours: "select, insert, update",
  products: "select, insert, update",
  blocked_times: "select, insert, delete",
  booking_settings: "select, update",
  shop_settings: "select, update",
  entries: "select, insert, delete",
  push_subscriptions: "select, insert, update, delete",
  waitlist: "select, insert, update, delete",
  admin_sessions: "select, insert, update, delete"
};

// Cria (ou ajusta) o usuário restrito indicado em DATABASE_URL. Roda com o usuário dono.
export async function ensureAppRole(query: Query, ownerUrl: string, appUrl: string) {
  const app = new URL(appUrl), role = decodeURIComponent(app.username), password = decodeURIComponent(app.password);
  if (role === decodeURIComponent(new URL(ownerUrl).username)) {
    console.warn("[banco] a API usa o usuário dono. Veja RELATORIO_BANCO.md para separar.");
    return false;
  }
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(role)) throw new Error("Nome de usuário do banco inválido (use letras minúsculas, números e _).");
  if (password.length < 24) throw new Error("A senha do usuário da aplicação precisa de 24+ caracteres.");
  if ((await query("select 1 from pg_roles where rolname='anon'")).rows.length) throw new Error("No Supabase o RLS bloquearia o usuário restrito. Não use MIGRATE_DATABASE_URL separada ali.");

  // nomes e senha entram por format(), que faz a citação correta no próprio banco
  const run = async (template: string, ...values: string[]) => {
    const params = values.map((_, i) => `$${i + 2}::text`).join(", ");
    const sql = (await query(`select format($1::text, ${params}) as sql`, [template, ...values])).rows[0].sql;
    await query(sql);
  };

  const found = (await query("select rolsuper or rolcreaterole or rolcreatedb or rolbypassrls or rolreplication as forte, exists (select 1 from pg_tables where tableowner=$1) as dono, exists (select 1 from pg_auth_members m join pg_roles r on r.oid=m.member where r.rolname=$1) as membro from pg_roles where rolname=$1", [role])).rows[0];
  if (found && (found.forte || found.dono || found.membro)) throw new Error(`O usuário ${role} tem privilégios demais para ser o da aplicação.`);
  if (!found) await run("create role %I login", role);
  await run("alter role %I with login password %L connection limit 25", role, password);

  await query("revoke create on schema public from public");
  await run("grant usage on schema public to %I", role);
  await run("revoke all on all tables in schema public from %I", role);
  await run("revoke all on all sequences in schema public from %I", role);
  for (const [table, rights] of Object.entries(GRANTS)) await run(`grant ${rights} on %I to %I`, table, role);
  await run("grant execute on function log_security_event(text, text) to %I", role);
  await query("insert into audit_log(action, table_name, record_id, new_data) values ('permissoes_aplicadas','seguranca','-', jsonb_build_object('usuario', $1::text))", [role]);
  return true;
}

-- Sessões do painel: permitem encerrar o acesso de verdade (sair, expirar, trocar a senha).
create table if not exists admin_sessions (
  id_hash text primary key,          -- SHA-256 do identificador; o valor original nunca é gravado
  csrf_token text not null,
  credential text not null,          -- muda quando a senha ou o SESSION_SECRET mudam
  created_at timestamptz not null,
  last_seen_at timestamptz not null
);
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter table admin_sessions enable row level security;
    revoke all on admin_sessions from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant select, insert, update, delete on admin_sessions to camisa10_app;
  end if;
end $do$;

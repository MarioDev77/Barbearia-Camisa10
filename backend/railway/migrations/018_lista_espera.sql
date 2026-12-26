-- 018: lista de espera para dias lotados. Pode rodar mais de uma vez.
create table if not exists waitlist (
  id uuid primary key default gen_random_uuid(),
  wish_date date not null,
  service_id uuid not null references services(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  phone text not null,
  phone_hash text not null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (phone_hash, wish_date)
);
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter table waitlist enable row level security;
    revoke all on waitlist from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant select, insert, update, delete on waitlist to camisa10_app;
  end if;
end $do$;

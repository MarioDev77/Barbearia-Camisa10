-- 008: aparelhos que recebem aviso de novo agendamento. Pode rodar mais de uma vez.
create table if not exists push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter table push_subscriptions enable row level security;
    revoke all on push_subscriptions from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant select, insert, update, delete on push_subscriptions to camisa10_app;
  end if;
end $do$;

-- 013: forma de pagamento, vendas de produtos e despesas. Pode rodar mais de uma vez.
alter table appointments add column if not exists payment_method text check (payment_method in ('pix','dinheiro','cartao'));
create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  kind text not null check (kind in ('venda','despesa')),
  description text not null check (char_length(description) between 2 and 120),
  amount numeric(10,2) not null check (amount > 0 and amount <= 100000),
  payment_method text not null check (payment_method in ('pix','dinheiro','cartao')),
  created_at timestamptz not null default now()
);
drop trigger if exists entries_audit on entries;
create trigger entries_audit after insert or update or delete on entries for each row execute function write_audit();
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter table entries enable row level security;
    revoke all on entries from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant select, insert, delete on entries to camisa10_app;
  end if;
end $do$;

-- 006: produtos da loja e foto nos serviços. Só acrescenta; pode rodar mais de uma vez.
-- Desfazer (apaga os produtos cadastrados): drop table products; alter table services drop column photo;
alter table services add column if not exists photo text;
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  type text not null check (char_length(type) between 2 and 40),
  price numeric(10,2) not null check (price >= 0),
  photo text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
drop trigger if exists products_audit on products;
create trigger products_audit after insert or update or delete on products for each row execute function write_audit();
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter table products enable row level security;
    revoke all on products from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant select, insert, update on products to camisa10_app;
  end if;
end $do$;

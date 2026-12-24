-- 007: dados da barbearia editáveis pelo painel. Uma única linha.
-- Desfazer: drop table shop_settings;
create table if not exists shop_settings (
  id uuid primary key default gen_random_uuid(),
  only_one boolean not null default true unique check (only_one),
  phone text not null default '',
  address text not null,
  map_url text not null default '',
  about text not null default '',
  logo text
);
insert into shop_settings(address, map_url, about) values (
  'R. Trinta e Um de Março, 120 - Crisópolis, BA, 48480-000',
  'https://maps.app.goo.gl/TptG6XfGpExBTmEH9',
  'A Camisa 10 é a barbearia para quem gosta de entrar em campo bem arrumado. Cuidamos do corte e da barba com atenção aos detalhes, em um ambiente tranquilo e com hora marcada, para você ser atendido sem pressa e sem fila.'
) on conflict (only_one) do nothing;
drop trigger if exists shop_settings_audit on shop_settings;
create trigger shop_settings_audit after insert or update or delete on shop_settings for each row execute function write_audit();
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter table shop_settings enable row level security;
    revoke all on shop_settings from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant select, update on shop_settings to camisa10_app;
  end if;
end $do$;

create or replace function write_audit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'photo' - 'logo' - 'client_name' end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'photo' - 'logo' - 'client_name' end;
begin
  insert into audit_log(action, table_name, record_id, old_data, new_data)
  values (tg_op, tg_table_name, coalesce(after_row, before_row) ->> 'id', before_row, after_row);
  return null;
end $fn$;

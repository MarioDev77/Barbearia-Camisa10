// Atualiza um banco antigo para o esquema que o painel usa. Pode rodar várias vezes.
export const repairSql = `
-- Correção do erro 500 no painel. Pode rodar mais de uma vez; não apaga agendamentos.
alter table clients drop constraint if exists clients_phone_check;
alter table clients drop constraint if exists clients_phone_key;
alter table clients add column if not exists phone_hash text unique;
alter table appointments add column if not exists whatsapp_confirmed_at timestamptz;
alter table appointments add column if not exists barber_name text not null default 'Arthur Mendes';
do $do$ begin
  if not exists (select 1 from pg_constraint where conname = 'clients_phone_cifrado') then
    alter table clients add constraint clients_phone_cifrado check (phone like 'v1:%') not valid;
  end if;
end $do$;
drop function if exists book_appointment(uuid, date, time, text, text);
create or replace function book_appointment(p_service uuid, p_date date, p_time time, p_name text, p_phone text, p_phone_hash text)
returns table(id uuid, service_name text, appointment_date date, start_time time, total_price numeric)
language plpgsql as $$
declare
  selected_service services%rowtype;
  client_id_value uuid;
begin
  perform pg_advisory_xact_lock(101010);
  select * into selected_service from services where services.id = p_service and active for share;
  if not found or not exists (select 1 from available_slots(p_service, p_date) s where s.slot = p_time) then
    raise exception 'Horário indisponível';
  end if;
  insert into clients(name, phone, phone_hash) values (p_name, p_phone, p_phone_hash) on conflict (phone_hash) do nothing;
  select c.id into client_id_value from clients c where c.phone_hash = p_phone_hash;
  return query insert into appointments as a(client_id, service_id, appointment_date, start_time, end_time, total_price)
    values (client_id_value, p_service, p_date, p_time,
      (p_date + p_time + make_interval(mins => selected_service.duration_minutes))::time, selected_service.price)
    returning a.id, selected_service.name, a.appointment_date, a.start_time, a.total_price;
end;
$$;

do $do$ begin
  if to_regclass('schema_migrations') is not null then
    insert into schema_migrations(name) values ('003_telefone_criptografado.sql'), ('004_barbeiro_agendamento.sql') on conflict do nothing;
  end if;
end $do$;
`;

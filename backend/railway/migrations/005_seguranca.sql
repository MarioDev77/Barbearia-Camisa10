-- 005: barbeiros, nome por agendamento, auditoria e endurecimento. Não apaga dados. Pode rodar mais de uma vez.
-- Como desfazer: veja rollback/005_desfazer.sql
alter table appointments add column if not exists barber_name text not null default 'Arthur Mendes';
alter table appointments add column if not exists whatsapp_confirmed_at timestamptz;
alter table appointments add column if not exists client_name text;
update appointments a set client_name = c.name from clients c where c.id = a.client_id and a.client_name is null;
-- sobra de versões antigas: chama uma função que não existe mais
drop function if exists book_appointment(uuid, date, time, text, text, text);

create table if not exists barbers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  photo text,
  active boolean not null default true,
  work_days integer[] not null default '{0,1,2,3,4,5,6}',
  work_start time,
  work_end time,
  created_at timestamptz not null default now(),
  check ((work_start is null and work_end is null) or work_start < work_end)
);
insert into barbers(name) select 'Arthur Mendes' where not exists (select 1 from barbers);

-- a trava antiga impedia dois barbeiros no mesmo horário
do $do$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'appointments'::regclass and contype = 'x' loop
    execute format('alter table appointments drop constraint %I', c.conname);
  end loop;
end $do$;

create or replace function check_barber_overlap() returns trigger language plpgsql as $fn$
begin
  if new.status = 'cancelled' then return new; end if;
  perform pg_advisory_xact_lock(101010);
  if exists (select 1 from appointments a where a.id <> new.id and a.status <> 'cancelled'
      and a.barber_name = new.barber_name and a.appointment_date = new.appointment_date
      and a.start_time < new.end_time and a.end_time > new.start_time) then
    raise exception 'Horário indisponível';
  end if;
  return new;
end $fn$;
drop trigger if exists appointments_barber_overlap on appointments;
create trigger appointments_barber_overlap before insert or update of status, appointment_date, start_time, end_time
  on appointments for each row execute function check_barber_overlap();

drop function if exists available_slots(uuid, date);
create or replace function available_slots(p_service uuid, p_date date, p_barber uuid)
returns table(slot time) language sql stable as $fn$
  select candidate::time
  from services s
  join barbers br on br.id = p_barber and br.active and extract(dow from p_date)::integer = any(br.work_days)
  join business_hours h on h.weekday = extract(dow from p_date)::integer and h.is_open
  cross join lateral generate_series(p_date + greatest(h.opening_time, br.work_start),
    p_date + least(h.closing_time, br.work_end) - make_interval(mins => s.duration_minutes), interval '30 minutes') candidate
  where s.id = p_service and s.active
    and candidate > (now() at time zone 'America/Sao_Paulo')
    and (h.break_start is null or candidate >= p_date + h.break_end
      or candidate + make_interval(mins => s.duration_minutes) <= p_date + h.break_start)
    and not exists (select 1 from blocked_times b where b.blocked_date = p_date
      and candidate < p_date + b.end_time and candidate + make_interval(mins => s.duration_minutes) > p_date + b.start_time)
    and not exists (select 1 from appointments a where a.appointment_date = p_date and a.barber_name = br.name
      and a.status <> 'cancelled' and candidate < p_date + a.end_time
      and candidate + make_interval(mins => s.duration_minutes) > p_date + a.start_time)
  order by candidate;
$fn$;

drop function if exists book_appointment(uuid, date, time, text, text, text);
create or replace function book_appointment(p_service uuid, p_date date, p_time time, p_name text, p_phone text, p_phone_hash text, p_barber uuid)
returns table(id uuid, service_name text, appointment_date date, start_time time, total_price numeric)
language plpgsql as $fn$
declare
  selected_service services%rowtype;
  client_id_value uuid;
begin
  perform pg_advisory_xact_lock(101010);
  select * into selected_service from services where services.id = p_service and active for share;
  if not found or not exists (select 1 from available_slots(p_service, p_date, p_barber) s where s.slot = p_time) then
    raise exception 'Horário indisponível';
  end if;
  -- limite de horários em aberto por celular (evita lotar a agenda)
  if (select count(*) from appointments a join clients c on c.id = a.client_id
      where c.phone_hash = p_phone_hash and a.status = 'confirmed'
        and a.appointment_date >= (now() at time zone 'America/Sao_Paulo')::date) >= 3 then
    raise exception 'Limite de agendamentos' using errcode = 'P0002';
  end if;
  insert into clients(name, phone, phone_hash) values (p_name, p_phone, p_phone_hash) on conflict (phone_hash) do nothing;
  select c.id into client_id_value from clients c where c.phone_hash = p_phone_hash;
  return query insert into appointments as a(client_id, service_id, appointment_date, start_time, end_time, total_price, barber_name, client_name)
    values (client_id_value, p_service, p_date, p_time,
      (p_date + p_time + make_interval(mins => selected_service.duration_minutes))::time, selected_service.price,
      (select b.name from barbers b where b.id = p_barber), p_name)
    returning a.id, selected_service.name, a.appointment_date, a.start_time, a.total_price;
end $fn$;

do $do$ begin
  if not exists (select 1 from pg_constraint where conname = 'appointments_paid_amount_max') then
    alter table appointments add constraint appointments_paid_amount_max check (paid_amount <= 100000) not valid;
  end if;
end $do$;

-- Auditoria: somente inclusão. Não guarda telefone, nome de cliente nem foto.
create table if not exists audit_log (
  id bigint generated always as identity primary key,
  action text not null,
  table_name text not null,
  record_id text not null,
  old_data jsonb,
  new_data jsonb,
  db_user text not null default session_user,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_record_idx on audit_log(table_name, record_id);

create or replace function write_audit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'photo' - 'client_name' end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'photo' - 'client_name' end;
begin
  insert into audit_log(action, table_name, record_id, old_data, new_data)
  values (tg_op, tg_table_name, coalesce(after_row, before_row) ->> 'id', before_row, after_row);
  return null;
end $fn$;

create or replace function protect_audit() returns trigger language plpgsql as $fn$
begin
  raise exception 'O histórico de auditoria não pode ser alterado';
end $fn$;
drop trigger if exists audit_log_readonly on audit_log;
create trigger audit_log_readonly before update or delete or truncate on audit_log
  for each statement execute function protect_audit();

do $do$ declare t text; begin
  foreach t in array array['appointments','services','barbers','business_hours'] loop
    execute format('drop trigger if exists %I on %I', t || '_audit', t);
    execute format('create trigger %I after insert or update or delete on %I for each row execute function write_audit()', t || '_audit', t);
  end loop;
end $do$;

-- Supabase: a API automática expõe o schema public. Só o backend deve ler estas tabelas,
-- então o RLS fica ligado SEM nenhuma política (nega tudo para anon/authenticated).
do $do$ declare t text; begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    foreach t in array array['clients','services','business_hours','blocked_times','appointments','booking_settings','barbers','audit_log','schema_migrations'] loop
      execute format('alter table %I enable row level security', t);
      execute format('revoke all on %I from anon, authenticated', t);
    end loop;
  end if;
end $do$;

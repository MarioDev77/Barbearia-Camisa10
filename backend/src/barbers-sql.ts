// Barbeiros, agenda por barbeiro e reserva. Roda a cada início; pode repetir.
export const barbersSql = `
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
  insert into clients(name, phone, phone_hash) values (p_name, p_phone, p_phone_hash) on conflict (phone_hash) do nothing;
  select c.id into client_id_value from clients c where c.phone_hash = p_phone_hash;
  return query insert into appointments as a(client_id, service_id, appointment_date, start_time, end_time, total_price, barber_name)
    values (client_id_value, p_service, p_date, p_time,
      (p_date + p_time + make_interval(mins => selected_service.duration_minutes))::time, selected_service.price,
      (select b.name from barbers b where b.id = p_barber))
    returning a.id, selected_service.name, a.appointment_date, a.start_time, a.total_price;
end $fn$;
`;

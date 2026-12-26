-- 012: próximo horário logo após o anterior, prazo de cancelamento editável e remarcação.
create or replace function available_slots(p_service uuid, p_date date, p_barber uuid)
returns table(slot time) language sql stable as $fn$
  select distinct c.candidate::time
  from services s
  join barbers br on br.id = p_barber and br.active and extract(dow from p_date)::integer = any(br.work_days)
  join business_hours h on h.weekday = extract(dow from p_date)::integer and h.is_open
  cross join lateral (
    select generate_series(p_date + greatest(h.opening_time, br.work_start),
      p_date + least(h.closing_time, br.work_end), interval '30 minutes') as candidate
    union select p_date + a.end_time from appointments a
      where a.appointment_date = p_date and a.barber_name = br.name and a.status <> 'cancelled'
    union select p_date + b.end_time from blocked_times b where b.blocked_date = p_date
    union select p_date + h.break_end where h.break_end is not null
  ) c
  where s.id = p_service and s.active
    and c.candidate >= p_date + greatest(h.opening_time, br.work_start)
    and c.candidate + make_interval(mins => s.duration_minutes) <= p_date + least(h.closing_time, br.work_end)
    and c.candidate > (now() at time zone 'America/Sao_Paulo')
    and (h.break_start is null or c.candidate >= p_date + h.break_end
      or c.candidate + make_interval(mins => s.duration_minutes) <= p_date + h.break_start)
    and not exists (select 1 from blocked_times b where b.blocked_date = p_date
      and c.candidate < p_date + b.end_time and c.candidate + make_interval(mins => s.duration_minutes) > p_date + b.start_time)
    and not exists (select 1 from appointments a where a.appointment_date = p_date and a.barber_name = br.name
      and a.status <> 'cancelled' and c.candidate < p_date + a.end_time
      and c.candidate + make_interval(mins => s.duration_minutes) > p_date + a.start_time)
  order by 1;
$fn$;

-- prazo inicial passa de 24h para 2h (ajustável no painel)
update booking_settings set cancellation_hours = 2 where id = 1 and cancellation_hours = 24;

-- libera o horário atual e ocupa o novo; se o novo não servir, nada muda
create or replace function reschedule_appointment(p_id uuid, p_date date, p_time time) returns boolean
language plpgsql as $fn$
declare a appointments%rowtype; barber uuid;
begin
  perform pg_advisory_xact_lock(101010);
  select * into a from appointments x where x.id = p_id and x.status = 'confirmed'
    and x.appointment_date + x.start_time >= (now() at time zone 'America/Sao_Paulo') +
      make_interval(hours => (select cancellation_hours from booking_settings where id = 1));
  if not found then return false; end if;
  select b.id into barber from barbers b where b.name = a.barber_name;
  update appointments set status = 'cancelled' where id = p_id;
  if not exists (select 1 from available_slots(a.service_id, p_date, barber) s where s.slot = p_time) then
    raise exception 'Horário indisponível';
  end if;
  update appointments set status = 'confirmed', appointment_date = p_date, start_time = p_time,
    end_time = p_time + (a.end_time - a.start_time), whatsapp_confirmed_at = null where id = p_id;
  return true;
end $fn$;

do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant update on booking_settings to camisa10_app;
  end if;
end $do$;

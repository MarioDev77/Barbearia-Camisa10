-- Barbearia Camisa 10. Horários locais da unidade em America/Sao_Paulo.
begin;

create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  phone text not null unique check (phone ~ '^[0-9]{10,11}$'),
  created_at timestamptz not null default now()
);

create table services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 1 and 720),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table business_hours (
  id uuid primary key default gen_random_uuid(),
  weekday integer not null unique check (weekday between 0 and 6),
  opening_time time not null,
  closing_time time not null,
  break_start time,
  break_end time,
  is_open boolean not null default false,
  check (opening_time < closing_time and closing_time < time '24:00'),
  check ((break_start is null and break_end is null) or
         (break_start is not null and break_end is not null and
          opening_time <= break_start and break_start < break_end and break_end <= closing_time))
);

create table blocked_times (
  id uuid primary key default gen_random_uuid(),
  blocked_date date not null,
  start_time time not null default '00:00',
  end_time time not null default '24:00',
  reason text not null default '',
  check (start_time < end_time)
);
create index blocked_times_date_idx on blocked_times(blocked_date);

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id),
  service_id uuid not null references services(id),
  appointment_date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'confirmed' check (status in ('confirmed','completed','cancelled')),
  total_price numeric(10,2) not null check (total_price >= 0),
  paid_amount numeric(10,2) not null default 0 check (paid_amount >= 0),
  created_at timestamptz not null default now(),
  check (start_time < end_time and end_time < time '24:00'),
  exclude using gist (tsrange(appointment_date + start_time, appointment_date + end_time, '[)') with &&)
    where (status <> 'cancelled')
);
create index appointments_date_idx on appointments(appointment_date, start_time);
create index appointments_client_idx on appointments(client_id);
create index appointments_service_idx on appointments(service_id);

create table booking_settings (
  id integer primary key check (id = 1),
  cancellation_hours integer not null check (cancellation_hours >= 0)
);
-- Prazo inicial de 24 horas, ajustável pela barbearia.
insert into booking_settings values (1, 24);

create function available_slots(p_service uuid, p_date date)
returns table(slot time) language sql stable as $$
  select candidate::time
  from services s
  join business_hours h on h.weekday = extract(dow from p_date)::integer and h.is_open
  cross join lateral generate_series(p_date + h.opening_time,
    p_date + h.closing_time - make_interval(mins => s.duration_minutes), interval '30 minutes') candidate
  where s.id = p_service and s.active
    and candidate > (now() at time zone 'America/Sao_Paulo')
    and candidate + make_interval(mins => s.duration_minutes) <= p_date + h.closing_time
    and (h.break_start is null or candidate >= p_date + h.break_end
      or candidate + make_interval(mins => s.duration_minutes) <= p_date + h.break_start)
    and not exists (select 1 from blocked_times b where b.blocked_date = p_date
      and candidate < p_date + b.end_time
      and candidate + make_interval(mins => s.duration_minutes) > p_date + b.start_time)
    and not exists (select 1 from appointments a where a.appointment_date = p_date
      and a.status <> 'cancelled' and candidate < p_date + a.end_time
      and candidate + make_interval(mins => s.duration_minutes) > p_date + a.start_time)
  order by candidate;
$$;

create function book_appointment(p_service uuid, p_date date, p_time time, p_name text, p_phone text)
returns table(id uuid, service_name text, appointment_date date, start_time time, total_price numeric)
language plpgsql as $$
declare
  selected_service services%rowtype;
  client_id_value uuid;
begin
  -- Uma reserva por vez para esta unidade. A restrição de intervalo também impede sobreposição.
  perform pg_advisory_xact_lock(101010);
  select * into selected_service from services where services.id = p_service and active for share;
  if not found or not exists (select 1 from available_slots(p_service, p_date) s where s.slot = p_time) then
    raise exception 'Horário indisponível';
  end if;
  insert into clients(name, phone) values (p_name, p_phone) on conflict (phone) do nothing;
  select c.id into client_id_value from clients c where c.phone = p_phone;
  return query insert into appointments as a(client_id, service_id, appointment_date, start_time, end_time, total_price)
    values (client_id_value, p_service, p_date, p_time,
      (p_date + p_time + make_interval(mins => selected_service.duration_minutes))::time, selected_service.price)
    returning a.id, selected_service.name, a.appointment_date, a.start_time, a.total_price;
end;
$$;

create function cancel_appointment(p_id uuid) returns boolean language plpgsql as $$
begin
  update appointments a set status = 'cancelled'
  where a.id = p_id and a.status = 'confirmed'
    and a.appointment_date + a.start_time >= (now() at time zone 'America/Sao_Paulo') +
      make_interval(hours => (select cancellation_hours from booking_settings where id = 1));
  return found;
end;
$$;

commit;

-- 016: marca quem já recebeu o lembrete. Remarcar zera a marca.
alter table appointments add column if not exists reminded_at timestamptz;
create or replace function reset_reminder() returns trigger language plpgsql as $fn$
begin
  if new.appointment_date <> old.appointment_date or new.start_time <> old.start_time then new.reminded_at := null; end if;
  return new;
end $fn$;
drop trigger if exists appointments_reset_reminder on appointments;
create trigger appointments_reset_reminder before update on appointments for each row execute function reset_reminder();

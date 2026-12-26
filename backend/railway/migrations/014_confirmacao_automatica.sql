-- 014: todo agendamento aberto já nasce confirmado (inclusive após remarcar).
create or replace function auto_confirm() returns trigger language plpgsql as $fn$
begin
  if new.status = 'confirmed' and new.whatsapp_confirmed_at is null then new.whatsapp_confirmed_at := now(); end if;
  return new;
end $fn$;
drop trigger if exists appointments_auto_confirm on appointments;
create trigger appointments_auto_confirm before insert or update on appointments for each row execute function auto_confirm();
update appointments set whatsapp_confirmed_at = now() where status = 'confirmed' and whatsapp_confirmed_at is null;

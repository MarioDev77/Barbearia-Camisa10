-- 021: auditoria complementar. Só acrescenta: não apaga nem altera dados. Pode rodar mais de uma vez.
create or replace function write_audit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'photo' - 'logo' - 'client_name' - 'reason' end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'photo' - 'logo' - 'client_name' - 'reason' end;
begin
  insert into audit_log(action, table_name, record_id, old_data, new_data)
  values (tg_op, tg_table_name, coalesce(after_row, before_row) ->> 'id', before_row, after_row);
  return null;
end $fn$;

-- clientes: registra só o código, nunca nome ou telefone
create or replace function audit_id_only() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
begin
  insert into audit_log(action, table_name, record_id)
  values (tg_op, tg_table_name, case when tg_op = 'DELETE' then to_jsonb(old) ->> 'id' else to_jsonb(new) ->> 'id' end);
  return null;
end $fn$;

drop trigger if exists clients_audit on clients;
create trigger clients_audit after update or delete on clients for each row execute function audit_id_only();
drop trigger if exists blocked_times_audit on blocked_times;
create trigger blocked_times_audit after insert or update or delete on blocked_times for each row execute function write_audit();
drop trigger if exists booking_settings_audit on booking_settings;
create trigger booking_settings_audit after insert or update or delete on booking_settings for each row execute function write_audit();

-- a API não escreve direto no histórico: só registra estes eventos
create or replace function log_security_event(p_event text, p_origin text) returns void
language plpgsql security definer set search_path = public, pg_temp as $fn$
begin
  if p_event not in ('login_ok','login_falhou','login_bloqueado','logout','csrf_recusado','acesso_negado') then
    raise exception 'Evento desconhecido';
  end if;
  insert into audit_log(action, table_name, record_id, new_data)
  values (p_event, 'seguranca', '-', jsonb_build_object('origem', left(p_origin, 32)));
end $fn$;
revoke all on function log_security_event(text, text) from public;
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function log_security_event(text, text) from anon, authenticated;
  end if;
end $do$;

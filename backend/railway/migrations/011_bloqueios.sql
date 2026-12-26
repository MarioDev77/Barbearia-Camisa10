-- 011: o painel passa a criar e remover bloqueios de agenda. Pode rodar mais de uma vez.
do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'camisa10_app') then
    grant insert, delete on blocked_times to camisa10_app;
  end if;
end $do$;

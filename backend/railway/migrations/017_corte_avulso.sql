-- 017: corte sem agendamento vira um tipo de lançamento. Pode rodar mais de uma vez.
alter table entries drop constraint if exists entries_kind_check;
alter table entries add constraint entries_kind_check check (kind in ('corte','venda','despesa'));

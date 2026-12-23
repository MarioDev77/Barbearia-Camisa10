-- Desfaz a auditoria e o limite de valor da migração 005. Faça backup antes.
-- As colunas e a tabela barbers ficam, porque o sistema depende delas e apagá-las perderia dados.
begin;
drop trigger if exists appointments_audit on appointments;
drop trigger if exists services_audit on services;
drop trigger if exists barbers_audit on barbers;
drop trigger if exists business_hours_audit on business_hours;
drop function if exists write_audit();
alter table appointments drop constraint if exists appointments_paid_amount_max;
-- O histórico (audit_log) é mantido de propósito.
commit;

-- 019: versão dos termos aceitos no agendamento pelo site.
alter table appointments add column if not exists terms_version text;

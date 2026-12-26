-- 015: status "não compareceu".
alter table appointments drop constraint if exists appointments_status_check;
alter table appointments add constraint appointments_status_check check (status in ('confirmed','completed','cancelled','no_show'));

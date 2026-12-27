-- OPCIONAL (Railway): usuário do banco só com o que a API precisa. Rode como dono, depois das migrações.
-- Troque a senha. Depois use: DATABASE_URL = este usuário, MIGRATE_DATABASE_URL = usuário dono.
-- Não use este arquivo no Supabase (o RLS bloquearia este usuário).
create role camisa10_app login password 'TROQUE-POR-UMA-SENHA-FORTE';
revoke create on schema public from public;
grant usage on schema public to camisa10_app;
grant select on blocked_times, booking_settings to camisa10_app;
grant insert, delete on blocked_times to camisa10_app;
grant update on booking_settings to camisa10_app;
grant select, insert, update on business_hours, clients, services, barbers, appointments, products to camisa10_app;
grant select, update on shop_settings to camisa10_app;
grant select, insert, delete on entries to camisa10_app;
grant select, insert, update, delete on push_subscriptions to camisa10_app;
grant select, insert, update, delete on waitlist to camisa10_app;
grant select, insert, update, delete on admin_sessions to camisa10_app;
